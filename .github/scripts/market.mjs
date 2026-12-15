// Tel Aviv Stock Exchange snapshot for the campus assistant (Jarvis).
// Usage: node market.mjs OUT.json
// Reads Yahoo Finance's public chart endpoint (the same data finance.yahoo.com shows; quotes can lag
// the exchange by about 20 minutes). Prices quoted in agorot (ILA) are converted to shekels.
// Writes only public market data: no keys, no personal data.
import { writeFileSync } from 'node:fs';

const OUT = process.argv[2] || 'market.json';

const INDICES = [
  ['TA35.TA', 'ת"א 35'],
  ['^TA125.TA', 'ת"א 125'],
];
const FX = [
  ['ILS=X', 'דולר / שקל'],
  ['EURILS=X', 'אירו / שקל'],
];
const STOCKS = [
  ['TEVA.TA', 'טבע', 'פארמה'],
  ['LUMI.TA', 'בנק לאומי', 'בנקים'],
  ['POLI.TA', 'בנק הפועלים', 'בנקים'],
  ['DSCT.TA', 'בנק דיסקונט', 'בנקים'],
  ['MZTF.TA', 'מזרחי טפחות', 'בנקים'],
  ['FIBI.TA', 'הבינלאומי', 'בנקים'],
  ['NICE.TA', 'נייס', 'טכנולוגיה'],
  ['NVMI.TA', 'נובה', 'טכנולוגיה'],
  ['TSEM.TA', 'טאואר', 'טכנולוגיה'],
  ['ESLT.TA', 'אלביט מערכות', 'ביטחון'],
  ['ICL.TA', 'כיל', 'כימיקלים'],
  ['BEZQ.TA', 'בזק', 'תקשורת'],
  ['AZRG.TA', 'עזריאלי', 'נדל"ן'],
  ['ELAL.TA', 'אל על', 'תעופה'],
  ['PHOE.TA', 'הפניקס', 'ביטוח'],
  ['HARL.TA', 'הראל', 'ביטוח'],
  ['CLIS.TA', 'כלל ביטוח', 'ביטוח'],
  ['MGDL.TA', 'מגדל', 'ביטוח'],
  ['DLEKG.TA', 'קבוצת דלק', 'אנרגיה'],
  ['ORA.TA', 'אורמת', 'אנרגיה'],
];

const round = (x, d = 2) => (x == null || !isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d);
const pct = (a, b) => (a && b ? ((a - b) / b) * 100 : null);

async function chart(sym) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=6mo&interval=1d`;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (campus-market-snapshot)' } });
      if (r.ok) {
        const j = await r.json();
        const res = j?.chart?.result?.[0];
        if (res) return res;
      }
    } catch {}
    await new Promise((s) => setTimeout(s, 1500 * (i + 1)));
  }
  return null;
}

async function quote([sym, name, sector]) {
  const res = await chart(sym);
  if (!res) return { sym, name, sector, error: true };
  const m = res.meta;
  const k = m.currency === 'ILA' ? 0.01 : 1; // agorot -> shekels
  const ts = res.timestamp || [];
  const cl = res.indicators?.quote?.[0]?.close || [];
  const days = ts.map((t, i) => [t, cl[i]]).filter(([, c]) => c != null);
  const closes = days.map(([, c]) => round(c * k, 4));
  const price = round(m.regularMarketPrice * k, 4);
  const prev = closes.length > 1 ? closes[closes.length - 2] : null;
  const changePct = m.regularMarketChangePercent ?? pct(price, prev);
  const back = (n) => (closes.length > n ? closes[closes.length - 1 - n] : closes[0]);
  return {
    sym,
    name,
    sector,
    currency: m.currency === 'ILA' ? 'ILS' : m.currency,
    price,
    changePct: round(changePct),
    dayHigh: round(m.regularMarketDayHigh * k, 4),
    dayLow: round(m.regularMarketDayLow * k, 4),
    high52: round(m.fiftyTwoWeekHigh * k, 4),
    low52: round(m.fiftyTwoWeekLow * k, 4),
    ch5: round(pct(price, back(5))),
    ch20: round(pct(price, back(20))),
    ch60: round(pct(price, back(60))),
    time: m.regularMarketTime ? m.regularMarketTime * 1000 : null,
    days: days.slice(-120).map(([t]) => t * 1000),
    closes: closes.slice(-120),
  };
}

const all = async (list) => {
  const out = [];
  for (const it of list) out.push(await quote(it)); // one at a time: polite to the endpoint
  return out;
};

const data = {
  updated: Date.now(),
  source: 'Yahoo Finance (finance.yahoo.com). שערים עשויים להתעכב בכ־20 דקות. לא ייעוץ השקעות.',
  indices: await all(INDICES),
  fx: await all(FX),
  stocks: await all(STOCKS),
};
const ok = [...data.indices, ...data.stocks].filter((q) => !q.error).length;
if (ok < 5) {
  console.error(`only ${ok} quotes came back; not writing`);
  process.exit(1);
}
writeFileSync(OUT, JSON.stringify(data));
console.log(`wrote ${OUT}: ${ok} quotes`);
