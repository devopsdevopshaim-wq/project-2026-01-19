/**
 * Israeli pension, provident, study and investment funds: Pensia-Net and Gemel-Net of the Capital Market
 * Authority (data.gov.il), written daily by .github/workflows/funds-data.yml to the 'funds-data' branch.
 * ?fundsUrl=<url> points elsewhere (used by the end-to-end test).
 */
export type Kind = 'pension' | 'pension-general' | 'hishtalmut' | 'gemel' | 'gemel-invest' | 'child' | 'other';
export interface Fund {
  id: number;
  name: string;
  company: string;
  kind: Kind;
  spec: string | null;
  /** million shekels */
  assets: number;
  /** average annual management fee on savings, % */
  fee: number | null;
  /** average fee on deposits, % */
  depositFee: number | null;
  month: number | null;
  ytd: number | null;
  /** average annual return, last 3 / 5 years, % */
  y3: number | null;
  y5: number | null;
  sd: number | null;
  sharpe: number | null;
  /** exposure to shares / abroad, % of assets */
  stocks: number | null;
  foreign: number | null;
  monthly: [number, number | null][];
}
export interface Funds {
  updated: number;
  period: number;
  source: string;
  funds: Fund[];
}

const URL_DEFAULT = 'https://raw.githubusercontent.com/devopsdevopshaim-wq/project-2026-01-19/funds-data/funds.json';
let cache: Funds | null = null;

export async function getFunds(): Promise<Funds> {
  if (cache) return cache;
  const url = new URLSearchParams(location.search).get('fundsUrl') || URL_DEFAULT;
  const r = await fetch(`${url}${url.includes('?') ? '&' : '?'}d=${new Date().toISOString().slice(0, 10)}`);
  if (!r.ok) throw new Error('funds');
  cache = (await r.json()) as Funds;
  return cache;
}

export const KIND_NAME: Record<Kind, string> = {
  pension: 'קרנות פנסיה מקיפות',
  'pension-general': 'קרנות פנסיה כלליות (משלימות)',
  hishtalmut: 'קרנות השתלמות',
  gemel: 'קופות גמל לתגמולים ופיצויים',
  'gemel-invest': 'קופות גמל להשקעה',
  child: 'חיסכון לכל ילד',
  other: 'קופות אחרות',
};

/** Investment tracks, by the words in a fund's name or specialisation. */
const TRACKS: [string, RegExp, RegExp][] = [
  // [name, what the viewer says, what the fund's name says]
  ['S&P 500', /s&p|אס אנד פי|500/i, /s&p\s*500/i],
  ['מניות', /מניות|מנייתי/, /מניות|מנייתי/],
  ['עוקב מדדים', /עוקב|מדדים|פסיבי/, /עוקב|מדדים/],
  ['הלכה', /הלכ|כשר/, /הלכ/],
  ['אשראי ואג"ח', /אג"ח|אגח|אג״ח|אג'ח|אשראי/, /אג"ח|אג''ח|אשראי/],
  ['שקלי', /שקלי|כספי/, /שקלי|כספי/],
  ['לבני 50 ומטה', /50 ומטה|עד 50|מתחת ל.?50|צעיר/, /50 ומטה|עד 50|גילאי 50 ומטה/],
  ['לבני 50-60', /50.?60|50 עד 60/, /50.?60|50 עד 60/],
  ['לבני 60 ומעלה', /60 ומעלה|מעל 60/, /60 ומעלה/],
  ['משולב סחיר', /משולב|סחיר/, /משולב סחיר/],
  ['מבטיח תשואה', /מבטיח/, /מבטיח/],
  ['קיימות', /קיימות|ירוק/, /קיימות/],
  ['מקבלי קצבה', /מקבלי קצבה|פנסיונר/, /מקבלי קצבה/],
  ['כללי', /כללי/, /כללי/],
];
export const trackOf = (f: Fund) => TRACKS.find(([, , re]) => re.test(`${f.name} ${f.spec ?? ''}`))?.[0] ?? null;

/** Managing companies, by the names people use for them. */
const COMPANIES: [string, RegExp][] = [
  ['מנורה', /מנורה/],
  ['הראל', /הראל/],
  ['מיטב', /מיטב/],
  ['מגדל', /מגדל/],
  ['הפניקס', /פניקס/],
  ['כלל', /(^|\s|ב|ל|של)כלל(\s|$)/],
  ['מור', /(^|\s|ב|ל)מור(\s|$)/],
  ['אלטשולר', /אלטשולר/],
  ['אינפיניטי', /אינפיניטי/],
  ['אנליסט', /אנליסט/],
  ['ילין', /ילין/],
  ['איילון', /איילון/],
];

export interface FundQuery {
  kind: Kind | null;
  company: string | null;
  track: string | null;
  sort: 'y5' | 'y3' | 'ytd' | 'fee' | 'sharpe' | 'assets';
}

export function parseFundQuery(t: string): FundQuery {
  let kind: Kind | null = null;
  if (/השתלמות/.test(t)) kind = 'hishtalmut';
  else if (/גמל להשקעה|קופה להשקעה/.test(t)) kind = 'gemel-invest';
  else if (/חיסכון לכל ילד|חסכון לילד|חיסכון לילד/.test(t)) kind = 'child';
  else if (/פנסי/.test(t)) kind = /כללית|משלימה/.test(t) ? 'pension-general' : 'pension';
  else if (/גמל|קופ/.test(t)) kind = 'gemel';
  const company = COMPANIES.find(([, re]) => re.test(t))?.[0] ?? null;
  const track = TRACKS.find(([, said]) => said.test(t))?.[0] ?? null;
  const sort: FundQuery['sort'] = /דמי ניהול|זול|עמל/.test(t)
    ? 'fee'
    : /השנה|מתחילת השנה/.test(t)
      ? 'ytd'
      : /שארפ|סיכון|יציב/.test(t)
        ? 'sharpe'
        : /גדול|הכי גדולה|נכסים/.test(t)
          ? 'assets'
          : /3 שנים|שלוש שנים/.test(t)
            ? 'y3'
            : 'y5';
  return { kind, company, track, sort };
}

export const isFundRequest = (t: string) => /פנסי|גמל|השתלמות|חיסכון לכל ילד|חסכון לילד|קופ(ה|ות) |דמי ניהול/.test(t);

const companyRe = (c: string) => COMPANIES.find(([n]) => n === c)?.[1];

/** Funds that fit the query, best first. Rankings skip funds under 300 million shekels (too small to compare). */
export function selectFunds(all: Fund[], q: FundQuery, limit = 8) {
  const kind = q.kind ?? 'pension';
  let list = all.filter((f) => f.kind === kind);
  if (q.company) {
    const re = companyRe(q.company)!;
    list = list.filter((f) => re.test(f.company) || re.test(f.name));
  }
  if (q.track) list = list.filter((f) => trackOf(f) === q.track);
  if (!q.company) list = list.filter((f) => f.assets >= 300);
  // a 5-year ranking takes only funds with 5 years of history (younger tracks have only 3-year figures);
  // when none has, it falls back to 3 years and says so
  if (q.sort === 'y5' && !list.some((f) => f.y5 != null)) q.sort = 'y3';
  const val = (f: Fund) => f[q.sort];
  list = list.filter((f) => val(f) != null);
  list.sort((a, b) => (q.sort === 'fee' ? val(a)! - val(b)! : val(b)! - val(a)!));
  return { kind, list: list.slice(0, limit), total: list.length };
}

export const METRIC: Record<FundQuery['sort'], string> = {
  y5: 'תשואה שנתית ממוצעת ב־5 שנים',
  y3: 'תשואה שנתית ממוצעת ב־3 שנים',
  ytd: 'תשואה מתחילת השנה',
  fee: 'דמי ניהול מהצבירה',
  sharpe: 'מדד שארפ (תשואה ביחס לסיכון)',
  assets: 'גודל (נכסים מנוהלים)',
};

export const periodName = (p: number) => `${['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'][(p % 100) - 1]} ${Math.floor(p / 100)}`;

/** A name short enough for a 3D label. */
export const shortName = (f: Fund) =>
  f.name
    .replace(/ ?- ?מסלול| מסלול/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 26);
