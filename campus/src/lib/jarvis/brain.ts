import { placedBuildings } from '../layout';
import { useCampus } from '@/store/useCampus';
import { useMailbox } from '../mailbox';
import { getMarket, findQuote, fmtPrice, sayPct, unit, screen, stats, type Market, type Quote, type Stats } from './market';
import { unreadSummary, searchMail, hasMail, MailError, type JMail } from './mail';
import { geminiKey, route, answerWith, type Routed } from './gemini';
import { catalog, checkAllSites, gatherSites, siteList, type SiteInfo } from './sites';
import { AREAS, linksOf, SITES, siteByKey, useLinks, useNav, type RealSite } from '@/real/sites';
import { getFunds, parseFundQuery, isFundRequest, selectFunds, KIND_NAME, METRIC, periodName, type Fund, type FundQuery } from './funds';

/** What Jarvis shows in its hologram next to the spoken answer. */
export type Visual =
  | { kind: 'idle' }
  | { kind: 'market'; market: Market; focus?: 'movers' | 'fx' }
  | { kind: 'stock'; quote: Quote; updated: number }
  | { kind: 'mail'; title: string; mails: JMail[]; unread?: number }
  | { kind: 'go'; name: string; color: string }
  | { kind: 'funds'; title: string; funds: Fund[]; sort: FundQuery['sort'] }
  | { kind: 'fund'; fund: Fund }
  | { kind: 'picks'; picks: Stats[]; title: string }
  | { kind: 'sites'; sites: SiteInfo[] };

export interface Reply {
  text: string;
  /** a button under the answer: 'gemini' opens the key settings */
  action?: 'gemini';
  visual?: Visual;
  /** extra lines shown (not spoken), e.g. the data source */
  note?: string;
}

const norm = (s: string) =>
  ` ${s
    .toLowerCase()
    .replace(/[״"]/g, '"')
    .replace(/[?!.,:;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
const has = (t: string, ...words: string[]) => words.some((w) => t.includes(w));

const HELP =
  'אני יכול לספר מה קורה בבורסה בתל אביב, לתת שער של מניה כמו טבע או לאומי, להראות מי עלו ומי ירדו היום, להשוות קרנות פנסיה, גמל והשתלמות, לסכם מה חדש במייל, לחפש מיילים, ולקחת אותך לכל בניין בקמפוס. פשוט תגיד, למשל: "מה המצב בבורסה", "חפש מיילים מהבנק" או "קח אותי לטוטו".';

const GENERIC = new Set(['בניין', 'מערכת', 'אתר', 'של', 'ניהול', 'חכם', 'חכמה', 'מרכז', 'the']);
const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The building a sentence names: a whole name wins, else the most distinctive words it shares. */
export function findBuilding(t: string) {
  t = t.replace(/ספיידר/g, 'spider');
  let best: (typeof placedBuildings)[number] | null = null;
  let score = 0;
  for (const p of placedBuildings) {
    const names = [p.def.name, p.def.id.replace(/-/g, ' ')].map((n) => n.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim());
    let sc = 0;
    for (const n of names) {
      if (n.length >= 2 && new RegExp(`[\\sלבהמו]${esc(n)}(?=\\s)`).test(t)) sc = Math.max(sc, 100 + n.length);
      for (const w of n.split(' '))
        if (w.length >= 3 && !GENERIC.has(w) && new RegExp(`[\\sלבהמו]${esc(w)}(?=\\s)`).test(t)) sc = Math.max(sc, w.length);
    }
    if (sc > score) {
      score = sc;
      best = p;
    }
  }
  return best;
}

/* ---------- the real-city map: find a site, fly to it, follow its links ---------- */

export interface SiteNavigator {
  select: (key: string | null) => void;
  step: (dir: 1 | -1) => void;
  street: () => void;
}
let nav: SiteNavigator | null = null;
/** The map page registers itself here while it is open, so Jarvis can fly it. */
export function setSiteNavigator(n: SiteNavigator | null) {
  nav = n;
}

const STOP = new Set(['איפה', 'איזה', 'אתר', 'האתר', 'אתרים', 'לאן', 'לפנות', 'צריך', 'רוצה', 'מחפש', 'אותי', 'תיקח', 'הראה', 'תראה', 'נמצא', 'יש', 'שלי', 'אני', 'לי', 'את', 'של', 'עם', 'על', 'מה', 'זה', 'הוא', 'היא', 'כדי', 'בשביל', 'באיזה', 'למי', 'משהו', 'בבקשה', 'מערכת', 'קח', 'לך', 'טוס', 'עבור', 'תעבור', 'לפנות', 'פנות', 'צריכה', 'אפשר', 'רוצים', 'מקושר', 'מקשר', 'קשור']);
const PREFIX = /^(ו?(ה|ל|ב|מ|ש|כ)?)/;
const FINAL: Record<string, string> = { ן: 'נ', ם: 'מ', ץ: 'צ', ף: 'פ', ך: 'כ' };
/** Hebrew words compared loosely: final letters as regular ones, no punctuation. */
const plain = (s: string) => s.replace(/[ןםץףך]/g, (c) => FINAL[c]);
const stem = (w: string) => plain(w.replace(/[^\p{L}\p{N}]/gu, ''));
const STOP_P = new Set([...STOP].map(plain));
/** A word and its likely base forms: without a prefix letter, without a plural/feminine ending. */
function forms(w: string) {
  const out = new Set([w]);
  const bare = w.length > 3 ? w.replace(PREFIX, '') : w;
  for (const v of [w, bare]) {
    out.add(v);
    if (v.length >= 5) out.add(v.replace(/(ות|ים|יות)$/, ''));
    if (v.length >= 4) out.add(v.replace(/(ה|ת)$/, ''));
  }
  return [...out].filter((v) => v.length >= 2 && !STOP_P.has(v));
}

/** Sites the sentence is about, best first: a whole name wins, then name words, then what the site does. */
export function findSites(text: string): { site: RealSite; score: number }[] {
  const t = norm(text.replace(/ספיידר/g, 'spider'));
  const words = t
    .split(' ')
    .map(stem)
    .filter((w) => w.length >= 2 && !STOP_P.has(w));
  const out: { site: RealSite; score: number }[] = [];
  for (const site of SITES) {
    const rawName = norm(site.name).replace(/[^\p{L}\p{N} ]/gu, ' ');
    const name = plain(rawName);
    const hay = plain(norm(`${site.desc} ${site.words} ${site.group} ${site.key.slice(2).replace(/-/g, ' ')}`));
    let sc = 0;
    if (rawName.trim().length >= 2 && new RegExp(`[\\sלבהמו]${esc(rawName.trim())}(?=\\s)`).test(t)) sc += 100 + rawName.length;
    for (const w of words) {
      let best = 0;
      for (const v of forms(w)) {
        if (name.includes(` ${v}`)) best = Math.max(best, v.length * 3);
        else if (v.length >= 3 && name.includes(v)) best = Math.max(best, v.length * 2);
        else if (v.length >= 4 && new RegExp(`\\s[והלבמשכ]{0,2}${esc(v)}`).test(hay)) best = Math.max(best, v.length);
      }
      sc += best;
    }
    if (sc > 0) out.push({ site, score: sc });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** The catalogue of the map's sites, for the language model. */
function realCatalog() {
  const pages = useLinks.getState().data?.pages ?? {};
  return SITES.map((s) => `[${s.key}] ${s.name}: ${(s.desc || pages[s.key]?.desc || pages[s.key]?.title || '').slice(0, 90)} (${s.group}, ${AREAS[s.area].name})`).join('\n');
}

const listHe = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ו${xs[xs.length - 1]}`);

function siteReply(arg: string): Reply {
  if (!nav) return { text: 'את האתרים על המפה האמיתית אני מראה מתוך דף הבניינים האמיתיים. פתח "בניינים אמיתיים" מהסרגל העליון ושאל שוב.' };
  const cur = useNav.getState().selected;
  if (arg === '__next' || arg === '__prev') {
    nav.step(arg === '__next' ? 1 : -1);
    const s = siteByKey.get(useNav.getState().selected ?? '');
    return s ? { text: `${s.name}. ${s.desc}`.slice(0, 220), visual: { kind: 'go', name: s.name, color: s.color } } : { text: 'אין אתר נבחר.' };
  }
  if (arg === '__street') {
    if (!cur) return { text: 'קודם בחר אתר, ואז אוריד אותך לרחוב שמולו.' };
    nav.street();
    return { text: `ירדתי לרחוב מול ${siteByKey.get(cur)!.name}. גרור כדי להסתכל מסביב, ולחץ על הבית בכרטיס כדי לחזור למעלה.` };
  }
  if (arg === '__open') {
    const s = cur ? siteByKey.get(cur) : null;
    if (!s?.url) return { text: 'קודם בחר אתר. אחר כך "פתח את האתר" בכרטיס פותח אותו.' };
    window.open(s.url, '_blank', 'noopener');
    return { text: `פותח את ${s.name}. אם הדפדפן חסם את החלון, לחץ "פתח את האתר" בכרטיס.` };
  }
  const exact = siteByKey.get(arg.trim());
  const found = exact ? [{ site: exact, score: 999 }] : findSites(arg);
  // two equally weak matches: ask rather than fly to the wrong one
  if (found.length > 1 && found[0].score < 10 && found[1].score === found[0].score)
    return { text: `יש כמה אתרים שמתאימים: ${listHe(found.slice(0, 3).map((f) => f.site.name))}. לאיזה מהם?` };
  if (!found.length || found[0].score < 4)
    return { text: 'לא מצאתי אתר שמתאים לזה. נסה במילים אחרות, למשל "איפה החניון הרובוטי" או "איזה אתר לחשבונות", או חפש ברשימה מימין.' };
  const s = found[0].site;
  nav.select(s.key);
  const { out, inn } = linksOf(s.key, useLinks.getState().data);
  const nm = (k: string) => siteByKey.get(k)!.name;
  const first = s.desc ? s.desc.split(/(?<=[.!?:])\s/)[0].replace(/[.:]$/, '').slice(0, 140) : '';
  const where = s.key.startsWith('b:') ? 'בניין במתחם הראשי' : `${s.place} במגדל ${s.group}`;
  let text = `${s.name}${first ? `: ${first}` : ''}. הוא נמצא באזור ${AREAS[s.area].name}, ${where}, ומסומן במפה בצבע שלו.`;
  if (out.length) text += ` הוא מקשר אל ${listHe(out.slice(0, 3).map(nm))}.`;
  if (inn.length) text += ` מקשרים אליו: ${listHe(inn.slice(0, 3).map(nm))}.`;
  const others = found.slice(1, 3).filter((f) => f.score >= found[0].score * 0.6 && f.score < 999);
  if (others.length) text += ` אם התכוונת למשהו אחר: ${listHe(others.map((f) => f.site.name))}.`;
  return {
    text,
    visual: { kind: 'go', name: s.name, color: s.color },
    note: 'אפשר לומר: "פתח את האתר", "מבט מהרחוב", "הבא" או "הקודם".',
  };
}

/** Built-in understanding of the common Hebrew requests; null when none fits. */
function localRoute(raw: string, lastQuote: Quote | null): Routed | null {
  const t = norm(raw);
  if (has(t, 'עזרה', 'מה אתה יודע', 'מה אתה יכול', 'מי אתה', 'help')) return { intent: 'answer', answer: HELP };
  if (/^ ?(היי|שלום|הי|בוקר טוב|ערב טוב|ג'רוויס|גרוויס) ?$/.test(t)) return { intent: 'answer', answer: 'שלום, אני כאן. ' + HELP };

  if (isFundRequest(t)) return { intent: 'funds', arg: raw, answer: has(t, 'המלצ', 'כדאי', 'להעביר', 'לעבור ל', 'לבחור', 'הכי טוב לי', 'תחזית', 'יהיה לי') ? 'advice' : undefined };

  const mailWord = has(t, 'מייל', 'מיילים', 'דואר', 'ג\'ימייל', 'גימייל', 'אימייל', 'הודעות', 'תיבה', 'gmail');
  const searchWord = has(t, 'חפש', 'תחפש', 'מצא', 'תמצא', 'חיפוש', 'יש מייל', 'יש מיילים');
  if (mailWord && searchWord) {
    let q = raw
      .replace(/[?!.,]/g, ' ')
      .replace(/(תחפש|חפש|תמצא|מצא|חיפוש|לי|את|כל|ה?מיילים|ה?מייל|ה?דואר|ה?אימייל|בג'ימייל|בגימייל|יש|בבקשה|ה?הודעות|ב?תיבה|אחרי|על|של)(?=\s|$)/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    // "מהבנק" / "מדני" (from the bank / from Dani): search both the word and it without the prefix
    // (Gmail's {a b} means a OR b), since "משכורת" also starts with מ
    const from = q.match(/^(מ(?:ה)?)(\S{2,})(.*)$/);
    if (from) q = `{${from[1]}${from[2]} ${from[2]}}${from[3]}`.trim();
    return { intent: 'mail_search', arg: q || raw };
  }
  if (mailWord) {
    if (has(t, 'פתח', 'תפתח', 'תראה את תיבת')) return { intent: 'go', arg: '__mail' };
    return { intent: 'mail_summary' };
  }

  if (nav) {
    if (/^ ?(הבא|האתר הבא|אתר הבא|הלאה|תמשיך|המשך|קדימה) ?$/.test(t)) return { intent: 'site', arg: '__next' };
    if (/^ ?(הקודם|האתר הקודם|אתר קודם|אחורה|חזור) ?$/.test(t)) return { intent: 'site', arg: '__prev' };
    if (has(t, 'מהרחוב', 'מבט רחוב', 'ברחוב', 'רד לרחוב', 'מגובה הרחוב')) return { intent: 'site', arg: '__street' };
    if (/^ ?(תפתח|פתח) (אותו|אותה|את האתר|את זה|אתר) ?$/.test(t)) return { intent: 'site', arg: '__open' };
    if (has(t, 'איפה', 'איזה אתר', 'באיזה אתר', 'לאן', 'קח אותי', 'תיקח אותי', 'טוס ל', 'תראה לי', 'הראה לי', 'אני צריך', 'אני מחפש', 'צריך אתר', 'מה מקושר', 'מקשר', 'קשור ל', 'עבור ל', 'תעבור ל', 'לך ל'))
      if (findSites(raw)[0]?.score >= 4) return { intent: 'site', arg: raw };
  }
  if (has(t, 'מצב מערכות', 'מצב האתרים', 'בריאות', 'מה למטה', 'נפל', 'זמינות')) return { intent: 'health' };
  if (has(t, 'קח אותי', 'תיקח אותי', 'עבור ל', 'תעבור ל', 'טוס ל', 'לך ל', 'תראה לי את בניין', 'היכנס ל', 'פתח את')) {
    const b = findBuilding(t);
    if (b) return { intent: 'go', arg: b.def.id };
  }

  if (has(t, 'עלו', 'ירדו', 'עולות', 'יורדות', 'מובילות', 'הכי עלתה', 'הכי ירדה', 'מנצחות', 'מפסידות')) return { intent: 'movers' };
  // "which shares should I buy / what will make me money": answer that question, with the data
  // only when the sentence is about shares or investing: "which site should I build" is not a stock question
  if (has(t, 'מני', 'בורסה', 'שוק ההון', 'להשקיע', 'השקעה', 'תיק השקעות') && has(t, 'לקנות', 'לרכוש', 'להשקיע', 'להרוויח', 'רווח', 'מומלצ', 'המלצ', 'שווה', 'כדאי', 'הזדמנו'))
    return { intent: 'picks', arg: raw };
  if (has(t, 'מני', 'בורסה', 'מדד') && has(t, 'תחזית', 'יעלה', 'ירד מחר', 'צפי', 'כדאי לקנות', 'כדאי למכור'))
    return { intent: 'stock', arg: raw, answer: 'forecast' };
  if (has(t, 'דולר', 'אירו', 'יורו', 'מטבע', 'שער החליפין')) return { intent: 'fx' };
  if (has(t, 'בורסה', 'מדד', 'מדדים', 'שוק ההון', 'ת"א', 'תל אביב 35', 'מניות', 'מניה')) return { intent: 'stock', arg: raw, answer: 'maybe' };
  // a bare share name ("טבע", "מה עם לאומי") or a follow-up about the last one ("ובחודש האחרון?")
  if (lastQuote && has(t, 'חודש', 'שבוע', 'שנה', 'מגמה', 'גרף')) return { intent: 'stock', arg: lastQuote.name };
  return null;
}

const n1 = (x: number | null) => (x == null ? '?' : Math.abs(x).toFixed(Math.abs(x) < 1 ? 1 : 0));
const upDown = (x: number | null, male = false) => (x == null ? 'לא ידוע' : `${x >= 0 ? (male ? 'עלה' : 'עלתה') : male ? 'ירד' : 'ירדה'} ${n1(x)} אחוז`);

/** "Which shares to buy": no promise of profit, but a real screen of the data and the honest base rate. */
function picksReply(m: Market): Reply {
  const { trend, fallen, index } = screen(m);
  const top = trend.slice(0, 3);
  const parts: string[] = ['רווח אף אחד לא יכול להבטיח, ולא אמציא לך. מה שאני כן יכול זה לסנן את 20 המניות הגדולות לפי הנתונים.'];
  if (top.length)
    parts.push(
      `במגמת עלייה הכי יציבה ביחס לסיכון כרגע: ${top
        .map((x) => `${x.q.name}, ${upDown(x.m3)} בשלושה חודשים, ${n1(x.vsMa50)} אחוז מעל הממוצע של 50 יום, תנודתיות ${n1(x.vol)} אחוז בשנה`)
        .join('; ')}.`,
    );
  else parts.push('כרגע אין מניה גדולה שנמצאת במגמת עלייה ברורה: כולן מתחת לממוצע של 50 יום או ירדו בשלושה חודשים.');
  const f = fallen[0];
  if (f && (f.offHigh ?? 0) > 10)
    parts.push(`בצד השני, הכי רחוקה מהשיא השנתי: ${f.q.name}, ${n1(f.offHigh)} אחוז מתחתיו. זולה יותר, אבל ירידה כזאת יכולה גם להימשך.`);
  if (index?.m6 != null)
    parts.push(
      `ולמבחן המציאות: מדד תל אביב 125 ${upDown(index.m6, true)} בחצי השנה האחרונה. רוב מי שבוחר מניות בודדות לא מנצח את המדד לאורך זמן, ולכן קרן מחקה מדד היא בדרך כלל הבסיס הנבון, ומניות בודדות רק חלק קטן מהתיק, בסכום שאפשר להפסיד.`,
    );
  return {
    text: parts.join(' '),
    visual: { kind: 'picks', picks: (top.length ? trend : fallen).slice(0, 8), title: top.length ? 'מגמה ביחס לסיכון (3 חודשים)' : 'הכי רחוקות מהשיא' },
    note: 'הסינון: מעל ממוצע 50 יום ובעלייה ב־3 חודשים, מדורג לפי עלייה חלקי תנודתיות. מגמה היא עובדה על העבר, לא הבטחה לעתיד. ' + m.source,
  };
}

/** One share, with what the numbers say about it (trend, risk, distance from the high). */
function analysisText(q: Quote) {
  const s = stats(q);
  if (s.vsMa50 == null) return '';
  const trend =
    (s.vsMa50 ?? 0) > 0 && (s.m3 ?? 0) > 0 ? 'במגמת עלייה' : (s.vsMa50 ?? 0) < 0 && (s.m3 ?? 0) < 0 ? 'במגמת ירידה' : 'בלי מגמה ברורה';
  return ` לפי הנתונים היא ${trend}: ${upDown(s.m3)} בשלושה חודשים, ${n1(s.vsMa50)} אחוז ${(s.vsMa50 ?? 0) >= 0 ? 'מעל ' : 'מתחת ל'}ממוצע 50 יום, תנודתיות ${n1(s.vol)} אחוז בשנה${s.offHigh != null ? `, ${n1(s.offHigh)} אחוז מתחת לשיא השנתי` : ''}.`;
}

function stockReply(q: Quote, m: Market, forecast: boolean): Reply {
  const u = unit(q);
  let text = `${q.name}: ${fmtPrice(q)} ${u}, ${sayPct(q.changePct)} היום.`;
  if (q.ch20 != null) text += ` בחודש האחרון ${sayPct(q.ch20)}.`;
  if (q.high52 && q.low52) {
    const pos = Math.round(((q.price - q.low52) / (q.high52 - q.low52)) * 100);
    text += ` המחיר נמצא ב־${pos} אחוז מהטווח של השנה האחרונה.`;
  }
  if (!q.sym.endsWith('=X')) text += analysisText(q);
  if (forecast)
    text =
      'תחזית אמינה אין לאף אחד, ומי שמבטיח מטעה; אבל הנה מה שהנתונים אומרים. ' +
      text;
  return { text, visual: { kind: 'stock', quote: q, updated: m.updated }, note: m.source };
}

function marketReply(m: Market, focus?: 'movers' | 'fx'): Reply {
  const [ta35, ta125] = m.indices;
  const sorted = [...m.stocks].filter((s) => s.changePct != null).sort((a, b) => b.changePct! - a.changePct!);
  const up = sorted[0];
  const down = sorted[sorted.length - 1];
  const usd = m.fx.find((f) => f.sym === 'ILS=X');
  const age = Math.round((Date.now() - m.updated) / 60000);
  const when = age < 2 ? 'עכשיו' : age < 90 ? `לפני ${age} דקות` : `ב־${new Date(m.updated).toLocaleString('he-IL', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}`;
  let text: string;
  if (focus === 'movers')
    text = `המובילות היום: ${sorted
      .slice(0, 3)
      .map((s) => `${s.name} ${sayPct(s.changePct)}`)
      .join(', ')}. בצד היורד: ${sorted
      .slice(-3)
      .reverse()
      .map((s) => `${s.name} ${sayPct(s.changePct)}`)
      .join(', ')}.`;
  else if (focus === 'fx')
    text = m.fx.map((f) => `${f.name}: ${f.price.toFixed(3)}, ${sayPct(f.changePct)} היום`).join('. ') + '.';
  else
    text = `${ta35 ? `מדד תל אביב 35 עומד על ${fmtPrice(ta35)} נקודות, ${sayPct(ta35.changePct)}.` : ''} ${ta125 ? `תל אביב 125: ${sayPct(ta125.changePct)}.` : ''} ${
      up ? `הכי עלתה ${up.name}, ${sayPct(up.changePct)}; הכי ירדה ${down.name}, ${sayPct(down.changePct)}.` : ''
    } ${usd ? `הדולר ${usd.price.toFixed(2)} שקלים.` : ''}`;
  return { text: `${text.trim()} (מעודכן ${when})`, visual: { kind: 'market', market: m, focus }, note: m.source };
}

const mailFail = (e: unknown): Reply => {
  const msg = (e as Error).message;
  if (msg === 'nokey' || msg === 'badkey')
    return { text: 'הדואר עוד לא מחובר במכשיר הזה. פתח את הדואר מהסרגל העליון וחבר אותו פעם אחת, ואז אוכל לסכם ולחפש.' };
  return { text: 'לא הצלחתי להגיע לג׳ימייל כרגע. נסה שוב בעוד רגע.' };
};

/** Checks the sites the question is about (live status, what their pages say) and answers from that. */
async function sitesReply(question: string, ids: string, history: { who: string; text: string }[]): Promise<Reply> {
  checkAllSites();
  await new Promise((res) => setTimeout(res, 1500)); // let the live checks report
  const { sites, facts } = await gatherSites(
    ids
      .split(/[,\s]+/)
      .map((x) => x.replace(/[[\]]/g, '').trim())
      .filter(Boolean),
  );
  try {
    const text = await answerWith(question, facts, history);
    return { text: text || 'לא הצלחתי לנסח תשובה. נסה לשאול שוב.', visual: { kind: 'sites', sites }, note: `בדקתי ${sites.length} אתרים: מצב חי, ומה שכתוב בדפים שנמצאים באותו דומיין.` };
  } catch (e) {
    return { text: (e as Error).message === 'badkey' ? 'מפתח ה־Gemini לא התקבל. בדוק אותו בהגדרות.' : 'לא הצלחתי להגיע ל־Gemini כרגע. נסה שוב.', visual: { kind: 'sites', sites } };
  }
}

const pc = (x: number | null) => (x == null ? 'לא ידוע' : `${x.toFixed(1)} אחוז`);
/** average annual return with its period, e.g. "8.8 אחוז בשנה בממוצע ב־5 שנים" */
const avg = (f: Fund) => (f.y5 != null ? `${pc(f.y5)} בשנה בממוצע ב־5 שנים` : f.y3 != null ? `${pc(f.y3)} בשנה בממוצע ב־3 שנים (המסלול צעיר מ־5 שנים)` : 'אין עדיין תשואה רב־שנתית');
const ORD = ['ראשונה', 'שנייה', 'שלישית', 'רביעית', 'חמישית'];

async function fundsReply(text: string, advice: boolean): Promise<Reply> {
  let data;
  try {
    data = await getFunds();
  } catch {
    return { text: 'נתוני הקרנות עוד לא זמינים. נסה שוב בעוד כמה דקות.' };
  }
  const q = parseFundQuery(norm(text));
  // a company on its own: show its main tracks (largest first) rather than a ranking
  const explicitSort = /דמי ניהול|זול|השנה|שארפ|סיכון|גדול|שנים|תשואה|הכי טוב|מוביל/.test(text);
  if (q.company && !explicitSort) q.sort = 'assets';
  const { kind, list, total } = selectFunds(data.funds, q, q.company ? 8 : 8);
  const when = periodName(data.period);
  const what = `${KIND_NAME[kind]}${q.track ? `, מסלול ${q.track}` : ''}${q.company ? ` ב${q.company}` : ''}`;
  const pre = advice
    ? 'אני לא יועץ פנסיוני ולא נותן המלצה אישית או תחזית: הבחירה תלויה בגיל, בשכר, בכיסויים הביטוחיים ובדמי הניהול שסיכמת, ותשואות העבר לא מבטיחות את העתיד. לבחירה אישית כדאי יועץ פנסיוני בעל רישיון. מה שאני כן יכול זה להשוות מהנתונים הרשמיים. '
    : '';
  if (!list.length) return { text: `${pre}לא מצאתי נתונים עבור ${what}.`, note: data.source };
  if (list.length === 1 || (q.company && q.track)) {
    const f = list[0];
    return {
      text: `${pre}${f.name}: ${avg(f)}, ${pc(f.ytd)} מתחילת השנה. דמי ניהול ממוצעים ${f.fee ?? '?'} אחוז מהצבירה. חשיפה למניות ${f.stocks ?? '?'} אחוז. היקף ${Math.round(f.assets / 1000).toLocaleString('he-IL')} מיליארד שקל. (נתוני ${when})`,
      visual: { kind: 'fund', fund: f },
      note: data.source,
    };
  }
  const spoken = list
    .slice(0, 3)
    .map((f, i) =>
      q.sort === 'fee'
        ? `${ORD[i]}: ${f.name}, ${f.fee} אחוז`
        : q.sort === 'assets'
          ? `${f.name}: ${avg(f)}, דמי ניהול ${f.fee} אחוז`
          : `${ORD[i]}: ${f.name}, ${pc(f[q.sort])}, דמי ניהול ${f.fee} אחוז`,
    )
    .join('. ');
  const head =
    q.sort === 'assets'
      ? `ב${what.replace(` ב${q.company}`, '')} של ${q.company} יש ${total} מסלולים. הגדולים: `
      : `ב${what}, לפי ${METRIC[q.sort]} (נתוני ${when}). `;
  const riskNote =
    q.sort === 'y5' || q.sort === 'y3' || q.sort === 'ytd'
      ? ' שים לב: בראש הרשימה בדרך כלל מסלולים עם יותר מניות, כלומר יותר תנודתיות.'
      : q.sort === 'fee'
        ? ' אלה דמי הניהול הממוצעים שנגבו בפועל; את שלך אפשר להוריד במשא ומתן.'
        : '';
  return {
    text: `${pre}${head}${spoken}.${riskNote}`,
    visual: { kind: 'funds', title: `${what} · ${METRIC[q.sort]}`, funds: list, sort: q.sort },
    note: `${data.source}${q.company ? '' : ' בהשוואה נכללו רק קרנות מעל 300 מיליון שקל'}${!q.company && q.sort === 'y5' ? ' ורק מסלולים עם היסטוריה של 5 שנים.' : q.company ? '' : '.'}`,
  };
}

async function run(r: Routed, lastQuote: Quote | null, question = '', history: { who: string; text: string }[] = []): Promise<Reply> {
  switch (r.intent) {
    case 'answer':
      return { text: r.answer || 'לא בטוח שהבנתי. ' + HELP };
    case 'funds':
      return fundsReply(r.arg ?? '', r.answer === 'advice');
    case 'sites':
      return sitesReply(question, r.arg ?? '', history);
    case 'site':
      return siteReply(r.arg ?? question);
    case 'health':
      useCampus.getState().setHealthOpen(true);
      return { text: 'פתחתי את לוח מצב המערכות: כל האתרים והמצב האמיתי שלהם.' };
    case 'go': {
      if (r.arg === '__mail') {
        useMailbox.getState().setOpen(true);
        return { text: 'פתחתי את הדואר.' };
      }
      const b = placedBuildings.find((p) => p.def.id === r.arg) ?? findBuilding(norm(r.arg ?? ''));
      if (!b) return { text: 'לא מצאתי בניין בשם הזה בקמפוס.' };
      useCampus.getState().goBuilding(b.def.id);
      return { text: `טס אל ${b.def.name}.`, visual: { kind: 'go', name: b.def.name, color: b.def.color } };
    }
    case 'mail_summary': {
      if (!hasMail()) return mailFail(new MailError('nokey'));
      try {
        const s = await unreadSummary();
        if (!s.unread) return { text: 'אין מיילים שלא נקראו בתיבה. הכל נקי.', visual: { kind: 'mail', title: 'אין חדש', mails: [], unread: 0 } };
        const latest = s.mails
          .slice(0, 3)
          .map((m) => `מ${m.from}: ${m.subject}`)
          .join('. ');
        return {
          text: `יש ${s.unread} מיילים שלא נקראו. האחרונים: ${latest}.`,
          visual: { kind: 'mail', title: `${s.unread} לא נקראו`, mails: s.mails, unread: s.unread },
        };
      } catch (e) {
        return mailFail(e);
      }
    }
    case 'mail_search': {
      if (!hasMail()) return mailFail(new MailError('nokey'));
      const q = (r.arg ?? '').trim();
      const shown = q.replace(/\{\S+ (\S+)\}/g, '$1'); // "{מהבנק בנק}" reads as "בנק"
      try {
        const res = await searchMail(q);
        if (!res.mails.length) return { text: `לא מצאתי מיילים עבור "${shown}".`, visual: { kind: 'mail', title: `חיפוש: ${shown}`, mails: [] } };
        return {
          text: `מצאתי ${res.estimate > res.mails.length ? `בערך ${res.estimate}` : res.mails.length} מיילים עבור "${shown}". הראשון: מ${res.mails[0].from}, ${res.mails[0].subject}.`,
          visual: { kind: 'mail', title: `חיפוש: ${shown}`, mails: res.mails },
        };
      } catch (e) {
        return mailFail(e);
      }
    }
    default: {
      let m: Market;
      try {
        m = await getMarket();
      } catch {
        return { text: 'נתוני הבורסה עוד לא זמינים. הם מתעדכנים כל רבע שעה בשעות המסחר; נסה שוב בעוד כמה דקות.' };
      }
      if (r.intent === 'movers') return marketReply(m, 'movers');
      if (r.intent === 'fx') return marketReply(m, 'fx');
      if (r.intent === 'market') return marketReply(m);
      if (r.intent === 'picks') {
        const one = findQuote(m, r.arg ?? '');
        return one && !one.sym.endsWith('=X') ? stockReply(one, m, true) : picksReply(m);
      }
      const q = findQuote(m, r.arg ?? '') ?? (r.answer === 'forecast' ? lastQuote : null);
      if (q) return stockReply(q, m, r.answer === 'forecast');
      if (r.answer === 'forecast')
        return {
          text: 'אני לא נותן תחזית או המלצת השקעה: אין דרך אמינה לחזות את השוק בטווח הקרוב. אפשר לשאול על מניה מסוימת ואראה לך את המגמה שלה עד היום.',
          visual: { kind: 'market', market: m },
          note: m.source,
        };
      const SECTORS: [RegExp, string][] = [[/בנק/, 'בנקים'], [/ביטוח/, 'ביטוח'], [/טכנולוג|הייטק|שבבים/, 'טכנולוגיה'], [/אנרגי|דלק|נפט/, 'אנרגיה'], [/נדל/, 'נדל"ן'], [/ביטחון|נשק/, 'ביטחון']];
      const sector = SECTORS.find(([re]) => re.test(r.arg ?? ''))?.[1];
      if (sector) {
        const list = m.stocks.filter((q) => q.sector === sector).map(stats).sort((a, b) => (b.m3 ?? 0) - (a.m3 ?? 0));
        if (list.length)
          return {
            text: `מניות ה${sector} הגדולות: ${list.map((x) => `${x.q.name}, ${sayPct(x.q.changePct)} היום, ${upDown(x.m3)} בשלושה חודשים`).join('; ')}.`,
            visual: { kind: 'picks', picks: list, title: `${sector}: שינוי ב־3 חודשים` },
            note: m.source,
          };
      }
      // only a question about the market as a whole gets the overview; anything else is not guessed at
      if (/מצב|מה קורה|סקירה|איך|היום|עכשיו|מה עם הבורסה|בורסה\s*$/.test(r.arg ?? '') || (r.arg ?? '').trim().split(/\s+/).length <= 3) return marketReply(m);
      return {
        text: 'לא בטוח מה בדיוק לבדוק. אפשר לשאול: "מה המצב בבורסה", "מה עם טבע", "מי עלו היום", או "איזה מניות כדאי לקנות" ואסנן לך לפי הנתונים.',
        note: geminiKey() ? undefined : 'עם מפתח Gemini (גלגל השיניים) אני מבין כל ניסוח ומנהל שיחה חופשית.',
      };
    }
  }
}

export async function campusContext() {
  let ctx = '';
  try {
    const m = await getMarket();
    ctx += ` בורסת תל אביב (${new Date(m.updated).toLocaleString('he-IL')}): ${[...m.indices, ...m.fx, ...m.stocks]
      .map((q) => {
        const s = stats(q);
        return `${q.name} ${fmtPrice(q)} היום ${q.changePct ?? '?'}% 3ח' ${s.m3?.toFixed(1) ?? '?'}% 6ח' ${s.m6?.toFixed(1) ?? '?'}% מול ממוצע50 ${s.vsMa50?.toFixed(1) ?? '?'}% תנודתיות ${s.vol?.toFixed(0) ?? '?'}%`;
      })
      .join('; ')}.`;
  } catch {}
  return ctx;
}

/** Understands a request and carries it out. */
export async function think(text: string, history: { who: string; text: string }[], lastQuote: Quote | null): Promise<Reply> {
  // with a Gemini key every request is understood by the model, which has the live data and the tools;
  // the built-in rules are the fallback (no key, or Gemini unreachable)
  if (geminiKey()) {
    try {
      const r = await route(text, await campusContext(), history, catalog(), nav ? realCatalog() : '');
      return await run(r, lastQuote, text, history);
    } catch (e) {
      if ((e as Error).message === 'badkey') return { text: 'מפתח ה־Gemini לא התקבל. בדוק אותו בהגדרות.', action: 'gemini' };
      // fall through to the built-in rules
    }
  }
  let r = localRoute(text, lastQuote);
  if (!r) {
    // a share's name on its own
    try {
      const m = await getMarket();
      const q = findQuote(m, text);
      if (q) return stockReply(q, m, false);
    } catch {}
    const b = findBuilding(norm(text));
    if (nav) {
      const f = findSites(text)[0];
      if (f && f.score >= 6) r = { intent: 'site', arg: text };
    } else if (b && text.trim().split(/\s+/).length <= 3) r = { intent: 'go', arg: b.def.id };
  }
  if (!r) {
    const t = norm(text);
    const aboutSites = has(t, 'אתר', 'אתרים', 'מערכת', 'מערכות', 'בניין', 'פרויקט', 'רעיון', 'לבנות', 'לעשות');
    if (aboutSites) checkAllSites();
    return {
      text: aboutSites
        ? `על שאלה כזאת אני רוצה לענות לך באמת: לבדוק את ${siteList().length} האתרים שלך, מה יש בהם ומה המצב שלהם, ולתת דעה מנומקת. בשביל זה אני צריך מוח של מודל שפה: מפתח Gemini חינמי. לחץ על "חבר Gemini", הדבק את המפתח, ושאל שוב.`
        : 'את השאלה הזאת אני לא יודע לענות בלי מודל שפה. אני יודע בלעדיו: בורסה, מניות, קרנות פנסיה וגמל, מייל וניווט בקמפוס. כדי שאבין כל שאלה ואנהל שיחה אמיתית, חבר מפתח Gemini חינמי.',
      action: 'gemini',
      note: 'מפתח חינמי: נכנסים ל־aistudio.google.com/apikey עם חשבון Google, לוחצים Create API key ומעתיקים. המפתח נשמר רק בדפדפן שלך.',
    };
  }
  return run(r, lastQuote, text, history);
}
