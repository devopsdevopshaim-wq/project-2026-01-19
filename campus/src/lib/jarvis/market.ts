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
