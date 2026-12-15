import { placedBuildings } from '../layout';
import { useCampus } from '@/store/useCampus';
import { useMailbox } from '../mailbox';
import { getMarket, findQuote, fmtPrice, sayPct, unit, type Market, type Quote } from './market';
import { unreadSummary, searchMail, hasMail, MailError, type JMail } from './mail';
import { geminiKey, route, type Routed } from './gemini';

/** What Jarvis shows in its hologram next to the spoken answer. */
export type Visual =
  | { kind: 'idle' }
  | { kind: 'market'; market: Market; focus?: 'movers' | 'fx' }
  | { kind: 'stock'; quote: Quote; updated: number }
  | { kind: 'mail'; title: string; mails: JMail[]; unread?: number }
  | { kind: 'go'; name: string; color: string };

export interface Reply {
  text: string;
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
  'אני יכול לספר מה קורה בבורסה בתל אביב, לתת שער של מניה כמו טבע או לאומי, להראות מי עלו ומי ירדו היום, לסכם מה חדש במייל, לחפש מיילים, ולקחת אותך לכל בניין בקמפוס. פשוט תגיד, למשל: "מה המצב בבורסה", "חפש מיילים מהבנק" או "קח אותי לטוטו".';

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

/** Built-in understanding of the common Hebrew requests; null when none fits. */
function localRoute(raw: string, lastQuote: Quote | null): Routed | null {
  const t = norm(raw);
  if (has(t, 'עזרה', 'מה אתה יודע', 'מה אתה יכול', 'מי אתה', 'help')) return { intent: 'answer', answer: HELP };
  if (/^ ?(היי|שלום|הי|בוקר טוב|ערב טוב|ג'רוויס|גרוויס) ?$/.test(t)) return { intent: 'answer', answer: 'שלום, אני כאן. ' + HELP };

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

  if (has(t, 'מצב מערכות', 'מצב האתרים', 'בריאות', 'מה למטה', 'נפל', 'זמינות')) return { intent: 'health' };
  if (has(t, 'קח אותי', 'תיקח אותי', 'עבור ל', 'תעבור ל', 'טוס ל', 'לך ל', 'תראה לי את בניין', 'היכנס ל', 'פתח את')) {
    const b = findBuilding(t);
    if (b) return { intent: 'go', arg: b.def.id };
  }

  if (has(t, 'עלו', 'ירדו', 'עולות', 'יורדות', 'מובילות', 'הכי עלתה', 'הכי ירדה', 'מנצחות', 'מפסידות')) return { intent: 'movers' };
  if (has(t, 'תחזית', 'יעלה', 'ירד מחר', 'צפי', 'כדאי לקנות', 'כדאי למכור', 'להשקיע', 'המלצה'))
    return { intent: 'stock', arg: raw, answer: 'forecast' };
  if (has(t, 'דולר', 'אירו', 'יורו', 'מטבע', 'שער החליפין')) return { intent: 'fx' };
  if (has(t, 'בורסה', 'מדד', 'מדדים', 'שוק ההון', 'ת"א', 'תל אביב 35', 'מניות', 'מניה', 'שוק')) return { intent: 'stock', arg: raw, answer: 'maybe' };
  // a bare share name ("טבע", "מה עם לאומי") or a follow-up about the last one ("ובחודש האחרון?")
  if (lastQuote && has(t, 'חודש', 'שבוע', 'שנה', 'מגמה', 'גרף')) return { intent: 'stock', arg: lastQuote.name };
  return null;
}

function stockReply(q: Quote, m: Market, forecast: boolean): Reply {
  const u = unit(q);
  let text = `${q.name}: ${fmtPrice(q)} ${u}, ${sayPct(q.changePct)} היום.`;
  if (q.ch20 != null) text += ` בחודש האחרון ${sayPct(q.ch20)}.`;
  if (q.high52 && q.low52) {
    const pos = Math.round(((q.price - q.low52) / (q.high52 - q.low52)) * 100);
    text += ` המחיר נמצא ב־${pos} אחוז מהטווח של השנה האחרונה.`;
  }
  if (forecast)
    text =
      'אני לא נותן תחזית: אף אחד לא יודע לחזות שער של מניה בטווח הקרוב, ומי שמבטיח זאת מטעה. מה שאני יכול להראות זו המגמה עד היום. ' +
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

async function run(r: Routed, lastQuote: Quote | null): Promise<Reply> {
  switch (r.intent) {
    case 'answer':
      return { text: r.answer || 'לא בטוח שהבנתי. ' + HELP };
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
      const q = findQuote(m, r.arg ?? '') ?? (r.answer === 'forecast' ? lastQuote : null);
      if (q) return stockReply(q, m, r.answer === 'forecast');
      if (r.answer === 'forecast')
        return {
          text: 'אני לא נותן תחזית או המלצת השקעה: אין דרך אמינה לחזות את השוק בטווח הקרוב. אפשר לשאול על מניה מסוימת ואראה לך את המגמה שלה עד היום.',
          visual: { kind: 'market', market: m },
          note: m.source,
        };
      return marketReply(m);
    }
  }
}

export function campusContext() {
  return `בניינים: ${placedBuildings.map((p) => p.def.name).join(', ')}.`;
}

/** Understands a request and carries it out. */
export async function think(text: string, history: { who: string; text: string }[], lastQuote: Quote | null): Promise<Reply> {
  let r = localRoute(text, lastQuote);
  if (!r) {
    // a share's name on its own
    try {
      const m = await getMarket();
      const q = findQuote(m, text);
      if (q) return stockReply(q, m, false);
    } catch {}
    const b = findBuilding(norm(text));
    if (b && text.trim().split(/\s+/).length <= 3) r = { intent: 'go', arg: b.def.id };
  }
  if (!r) {
    if (!geminiKey())
      return {
        text: 'לא הבנתי את הבקשה. ' + HELP,
        note: 'להבנה חופשית של כל בקשה אפשר לחבר מפתח Gemini אישי בהגדרות (גלגל השיניים).',
      };
    try {
      r = await route(text, campusContext(), history);
    } catch (e) {
      return { text: (e as Error).message === 'badkey' ? 'מפתח ה־Gemini לא התקבל. בדוק אותו בהגדרות.' : 'לא הצלחתי להגיע ל־Gemini כרגע. נסה שוב.' };
    }
  }
  return run(r, lastQuote);
}
