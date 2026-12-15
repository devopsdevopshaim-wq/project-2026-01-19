/**
 * Tel Aviv Stock Exchange snapshot written every 15 minutes of trading by the market-data workflow
 * (.github/workflows/market-data.yml) to the 'market-data' branch. Public data only.
 * ?marketUrl=<url> points elsewhere (used by the end-to-end test).
 */
export interface Quote {
  sym: string;
  name: string;
  sector?: string;
  currency?: string;
  price: number;
  changePct: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  high52: number | null;
  low52: number | null;
  ch5: number | null;
  ch20: number | null;
  ch60: number | null;
  time: number | null;
  days: number[];
  closes: number[];
  error?: boolean;
}
export interface Market {
  updated: number;
  source: string;
  indices: Quote[];
  fx: Quote[];
  stocks: Quote[];
}

const URL_DEFAULT = 'https://raw.githubusercontent.com/devopsdevopshaim-wq/project-2026-01-19/market-data/market.json';
let cache: { at: number; data: Market } | null = null;

export async function getMarket(): Promise<Market> {
  if (cache && Date.now() - cache.at < 120_000) return cache.data;
  const url = new URLSearchParams(location.search).get('marketUrl') || URL_DEFAULT;
  const r = await fetch(`${url}${url.includes('?') ? '&' : '?'}t=${Math.floor(Date.now() / 60_000)}`);
  if (!r.ok) throw new Error('market');
  const data = (await r.json()) as Market;
  data.indices = data.indices.filter((q) => !q.error);
  data.fx = data.fx.filter((q) => !q.error);
  data.stocks = data.stocks.filter((q) => !q.error);
  cache = { at: Date.now(), data };
  return data;
}

/** Hebrew and English names a viewer may say for each share. */
const ALIASES: Record<string, string[]> = {
  'TEVA.TA': ['טבע', 'teva'],
  'LUMI.TA': ['לאומי', 'בנק לאומי', 'leumi'],
  'POLI.TA': ['הפועלים', 'פועלים', 'בנק הפועלים', 'hapoalim'],
  'DSCT.TA': ['דיסקונט', 'discount'],
  'MZTF.TA': ['מזרחי', 'טפחות', 'mizrahi'],
  'FIBI.TA': ['הבינלאומי', 'בינלאומי'],
  'NICE.TA': ['נייס', 'nice'],
  'NVMI.TA': ['נובה', 'nova'],
  'TSEM.TA': ['טאואר', 'tower'],
  'ESLT.TA': ['אלביט', 'elbit'],
  'ICL.TA': ['כיל', 'icl'],
  'BEZQ.TA': ['בזק', 'bezeq'],
  'AZRG.TA': ['עזריאלי', 'azrieli'],
  'ELAL.TA': ['אל על', 'אלעל', 'elal', 'el al'],
  'PHOE.TA': ['הפניקס', 'פניקס', 'phoenix'],
  'HARL.TA': ['הראל', 'harel'],
  'CLIS.TA': ['כלל', 'clal'],
  'MGDL.TA': ['מגדל', 'migdal'],
  'DLEKG.TA': ['דלק', 'delek'],
  'ORA.TA': ['אורמת', 'ormat'],
  'TA35.TA': ['ת"א 35', 'תא 35', 'ת״א 35', 'תל אביב 35', '35'],
  '^TA125.TA': ['ת"א 125', 'תא 125', 'ת״א 125', 'תל אביב 125', '125'],
  'ILS=X': ['דולר', 'dollar', 'usd'],
  'EURILS=X': ['אירו', 'יורו', 'euro', 'eur'],
};

export function findQuote(m: Market, text: string): Quote | null {
  const t = ` ${text.toLowerCase().replace(/[״"]/g, '"').replace(/[?!.,]/g, ' ')} `;
  const all = [...m.indices, ...m.fx, ...m.stocks];
  // longer aliases first, so "בנק לאומי" wins over a bare number
  const pairs = all.flatMap((q) => (ALIASES[q.sym] ?? [q.name]).map((a) => [a.toLowerCase(), q] as const));
  pairs.sort((a, b) => b[0].length - a[0].length);
  for (const [a, q] of pairs) {
    const re = new RegExp(`(^|[\\sבלמהו])${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[\\s]|$)`);
    if (re.test(t)) return q;
  }
  return null;
}

export const fmtPrice = (q: Quote) =>
  q.sym.endsWith('=X') ? q.price.toFixed(3) : q.price >= 1000 ? Math.round(q.price).toLocaleString('he-IL') : q.price.toLocaleString('he-IL', { maximumFractionDigits: 2 });

export const fmtPct = (x: number | null) => (x == null ? '—' : `${x > 0 ? '+' : ''}${x.toFixed(2)}%`);

/** Spoken form of a percentage, in Hebrew. */
export const sayPct = (x: number | null) =>
  x == null ? 'לא ידוע' : `${x >= 0 ? 'עלייה של' : 'ירידה של'} ${Math.abs(x).toFixed(1)} אחוז`;

export const unit = (q: Quote) => (q.sym.endsWith('=X') ? 'שקלים' : q.sym.startsWith('^') || q.sym === 'TA35.TA' ? 'נקודות' : 'שקלים');

/** Measurable facts about a share's recent behaviour, from its daily closes. */
export interface Stats {
  q: Quote;
  /** change over ~3 months (60 trading days) and ~6 months, % */
  m3: number | null;
  m6: number | null;
  /** price vs its 50-day average, % */
  vsMa50: number | null;
  /** annualised volatility of daily returns, % */
  vol: number | null;
  /** below the 52-week high, % */
  offHigh: number | null;
  /** 3-month change per unit of volatility: trend strength that accounts for risk */
  score: number | null;
}

export function stats(q: Quote): Stats {
  const c = q.closes;
  const last = q.price;
  const back = (n: number) => (c.length > n ? c[c.length - 1 - n] : null);
  const ch = (a: number | null) => (a ? ((last - a) / a) * 100 : null);
  const ma = c.length >= 50 ? c.slice(-50).reduce((s, x) => s + x, 0) / 50 : null;
  const rets = c.slice(1).map((x, i) => Math.log(x / c[i]));
  const mean = rets.reduce((s, x) => s + x, 0) / (rets.length || 1);
  const sd = rets.length > 20 ? Math.sqrt(rets.reduce((s, x) => s + (x - mean) ** 2, 0) / (rets.length - 1)) : null;
  const vol = sd != null ? sd * Math.sqrt(250) * 100 : null;
  const m3 = ch(back(60));
  return {
    q,
    m3,
    m6: ch(c[0] ?? null),
    vsMa50: ma ? ((last - ma) / ma) * 100 : null,
    vol,
    offHigh: q.high52 ? ((q.high52 - last) / q.high52) * 100 : null,
    score: m3 != null && vol ? m3 / vol : null,
  };
}

/**
 * A screen, not a forecast: shares in a steady up-trend (above their 50-day average, up over 3 months),
 * ranked by trend per unit of risk; and shares that fell hardest from their high (cheaper, but riskier).
 */
export function screen(m: Market) {
  const all = m.stocks.map(stats);
  const trend = all
    .filter((s) => s.score != null && (s.vsMa50 ?? -1) > 0 && (s.m3 ?? -1) > 0)
    .sort((a, b) => b.score! - a.score!);
  const fallen = all.filter((s) => s.offHigh != null).sort((a, b) => b.offHigh! - a.offHigh!);
  const index = m.indices.find((q) => q.sym === '^TA125.TA') ?? m.indices[0];
  return { trend, fallen, index: index ? stats(index) : null };
}
