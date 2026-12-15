// Israeli pension and provident funds for the campus assistant (Jarvis).
// Usage: node funds.mjs OUT.json
// Source: the Capital Market Authority's Pensia-Net and Gemel-Net on data.gov.il (monthly, public).
// Keeps the latest month of every fund plus its last 12 monthly returns. Public data only.
import { writeFileSync } from 'node:fs';

const OUT = process.argv[2] || 'funds.json';
const API = 'https://data.gov.il/api/3/action/datastore_search';
const SOURCES = [
  { set: 'pension', id: '6d47d6b5-cb08-488b-b333-f1e717b1e1bd' }, // פנסיה-נט 2024-היום
  { set: 'gemel', id: 'a30dcbea-a1d2-482c-ae29-8f781f5025fb' }, // גמל-נט 2024-היום
];
const MIN_ASSETS = 20; // million shekels: smaller tracks are left out

async function get(params) {
  const q = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(`${API}?${q}`, { headers: { 'User-Agent': 'campus-funds-snapshot' } });
      if (r.ok) {
        const j = await r.json();
        if (j.success) return j.result;
      }
    } catch {}
    await new Promise((s) => setTimeout(s, 2000 * (i + 1)));
  }
  throw new Error('data.gov.il did not answer');
}

const prevPeriods = (p, n) => {
  const out = [];
  let y = Math.floor(p / 100);
  let m = p % 100;
  for (let i = 0; i < n; i++) {
    out.push(y * 100 + m);
    if (--m === 0) {
      m = 12;
      y--;
    }
  }
  return out;
};

const r2 = (x) => (x == null || !isFinite(x) ? null : Math.round(x * 100) / 100);
const clean = (s) =>
  String(s ?? '')
    .replace(/s1;p/gi, 'S&P')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

function kindOf(set, cls) {
  if (set === 'pension') return cls === 'קרנות חדשות' ? 'pension' : 'pension-general';
  if (cls === 'קרנות השתלמות') return 'hishtalmut';
  if (cls === 'תגמולים ואישית לפיצויים') return 'gemel';
  if (cls === 'קופת גמל להשקעה') return 'gemel-invest';
  if (cls?.includes('חסכון לילד')) return 'child';
  return 'other';
}

const funds = [];
let period = 0;
for (const src of SOURCES) {
  const head = await get({ resource_id: src.id, limit: '1', sort: 'REPORT_PERIOD desc', fields: 'REPORT_PERIOD' });
  const latest = head.records[0].REPORT_PERIOD;
  period = Math.max(period, latest);
  const periods = prevPeriods(latest, 12);
  const rows = [];
  for (let offset = 0; ; offset += 32000) {
    const res = await get({ resource_id: src.id, limit: '32000', offset: String(offset), filters: { REPORT_PERIOD: periods } });
    rows.push(...res.records);
    if (res.records.length < 32000) break;
  }
  const byFund = new Map();
  for (const x of rows) {
    if (!byFund.has(x.FUND_ID)) byFund.set(x.FUND_ID, []);
    byFund.get(x.FUND_ID).push(x);
  }
  for (const list of byFund.values()) {
    list.sort((a, b) => a.REPORT_PERIOD - b.REPORT_PERIOD);
    const x = list[list.length - 1];
    if (x.REPORT_PERIOD !== latest || !(x.TOTAL_ASSETS >= MIN_ASSETS)) continue; // closed or tiny
    const assets = x.TOTAL_ASSETS;
    funds.push({
      id: x.FUND_ID,
      name: clean(x.FUND_NAME),
      company: clean(x.MANAGING_CORPORATION).replace(/ בע"?מ$/, ''),
      kind: kindOf(src.set, x.FUND_CLASSIFICATION),
      spec: clean(x.SPECIALIZATION) || null,
      assets: Math.round(assets),
      fee: r2(x.AVG_ANNUAL_MANAGEMENT_FEE),
      depositFee: r2(x.AVG_DEPOSIT_FEE),
      month: r2(x.MONTHLY_YIELD),
      ytd: r2(x.YEAR_TO_DATE_YIELD),
      y3: r2(x.AVG_ANNUAL_YIELD_TRAILING_3YRS),
      y5: r2(x.AVG_ANNUAL_YIELD_TRAILING_5YRS),
      sd: r2(x.STANDARD_DEVIATION),
      sharpe: r2(x.SHARPE_RATIO),
      stocks: assets ? Math.round((x.STOCK_MARKET_EXPOSURE / assets) * 100) : null,
      foreign: assets ? Math.round((x.FOREIGN_EXPOSURE / assets) * 100) : null,
      monthly: list.map((m) => [m.REPORT_PERIOD, r2(m.MONTHLY_YIELD)]),
    });
  }
}

if (funds.length < 100) {
  console.error(`only ${funds.length} funds; not writing`);
  process.exit(1);
}
const data = {
  updated: Date.now(),
  period,
  source: 'פנסיה־נט וגמל־נט, רשות שוק ההון (data.gov.il). תשואות עבר אינן מבטיחות תשואות בעתיד. מידע בלבד, לא ייעוץ פנסיוני.',
  funds,
};
writeFileSync(OUT, JSON.stringify(data));
console.log(`wrote ${OUT}: ${funds.length} funds, period ${period}`);
