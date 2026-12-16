'use client';
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, RefreshCw, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import { fmtPct, fmtPrice, getMarket, screen, stats, type Market, type Quote, type Stats } from '@/lib/jarvis/market';
import { cn } from '@/lib/utils';
import { FloorShell } from './FloorShell';

/**
 * The market floor: the Tel Aviv Stock Exchange snapshot (indices, currencies, the 20 largest
 * shares) with what the numbers say, and data-screened recommendations with their reasons and
 * their limits. A screen of the past, not a forecast and not personal investment advice.
 */

const up = (x: number | null | undefined) => (x ?? 0) >= 0;
const pctClass = (x: number | null | undefined) => (x == null ? 'text-slate-400' : x >= 0 ? 'text-emerald-400' : 'text-rose-400');
const n1 = (x: number | null) => (x == null ? '—' : `${x.toFixed(1)}%`);

function Spark({ data, w = 120, h = 34 }: { data: number[]; w?: number; h?: number }) {
  if (data.length < 2) return <svg width={w} height={h} />;
  const lo = Math.min(...data);
  const hi = Math.max(...data);
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - 2 - ((v - lo) / (hi - lo || 1)) * (h - 4)}`).join(' ');
  const rising = data[data.length - 1] >= data[0];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className="overflow-visible">
      <polyline points={pts} fill="none" stroke={rising ? '#34d399' : '#fb7185'} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function QuoteCard({ q }: { q: Quote }) {
  const s = stats(q);
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-sm text-slate-400">{q.name}</div>
          <div className="mt-0.5 text-2xl font-extrabold tabular-nums" dir="ltr">
            {fmtPrice(q)}
          </div>
        </div>
        <span className={cn('flex items-center gap-0.5 rounded-lg px-2 py-1 text-sm font-bold tabular-nums', up(q.changePct) ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300')} dir="ltr">
          {up(q.changePct) ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />}
          {fmtPct(q.changePct)}
        </span>
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <Spark data={q.closes} />
        <div className="text-end text-xs text-slate-400">
          <div>
            3 חודשים <span className={pctClass(s.m3)}>{n1(s.m3)}</span>
          </div>
          <div>
            6 חודשים <span className={pctClass(s.m6)}>{n1(s.m6)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Pick({ s, why, tone }: { s: Stats; why: string; tone: 'up' | 'down' | 'risk' }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <Spark data={s.q.closes} w={84} h={30} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="font-bold">{s.q.name}</span>
          <span className="text-xs text-slate-500">{s.q.sector}</span>
          <span className="ms-auto text-sm font-bold tabular-nums" dir="ltr">
            {fmtPrice(s.q)}
          </span>
        </div>
        <p className={cn('mt-0.5 text-xs', tone === 'up' ? 'text-emerald-200/90' : tone === 'down' ? 'text-rose-200/90' : 'text-amber-200/90')}>{why}</p>
      </div>
    </li>
  );
}

type SortKey = 'name' | 'changePct' | 'ch5' | 'm3' | 'm6' | 'vsMa50' | 'vol' | 'offHigh';
const COLS: [SortKey, string][] = [
  ['name', 'מניה'],
  ['changePct', 'היום'],
  ['ch5', 'שבוע'],
  ['m3', '3 חודשים'],
  ['m6', '6 חודשים'],
  ['vsMa50', 'מול ממוצע 50'],
  ['vol', 'תנודתיות שנתית'],
  ['offHigh', 'מתחת לשיא השנתי'],
];

function StocksTable({ m }: { m: Market }) {
  const [key, setKey] = useState<SortKey>('m3');
  const [asc, setAsc] = useState(false);
  const rows = useMemo(() => {
    const all = m.stocks.map(stats);
    const val = (s: Stats): number | string => (key === 'name' ? s.q.name : key === 'changePct' ? (s.q.changePct ?? -1e9) : key === 'ch5' ? (s.q.ch5 ?? -1e9) : ((s[key] as number | null) ?? -1e9));
    return all.sort((a, b) => {
      const x = val(a);
      const y = val(b);
      const c = typeof x === 'string' ? x.localeCompare(y as string, 'he') : x - (y as number);
      return asc ? c : -c;
    });
  }, [m, key, asc]);
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/10">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="bg-white/[0.05] text-xs text-slate-400">
          <tr>
            {COLS.map(([k, label]) => (
              <th key={k} className="px-3 py-2 text-start font-medium">
                <button
                  onClick={() => (k === key ? setAsc(!asc) : (setKey(k), setAsc(k === 'name' || k === 'vol')))}
                  className={cn('cursor-pointer hover:text-white', k === key && 'font-bold text-sky-300')}
                >
                  {label} {k === key ? (asc ? '▲' : '▼') : ''}
                </button>
              </th>
            ))}
            <th className="px-3 py-2 text-start font-medium">מחיר</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.q.sym} className="border-t border-white/5 hover:bg-white/[0.03]">
              <td className="px-3 py-2">
                <div className="font-bold">{s.q.name}</div>
                <div className="text-[11px] text-slate-500">{s.q.sector}</div>
              </td>
              {[s.q.changePct, s.q.ch5, s.m3, s.m6, s.vsMa50].map((x, i) => (
                <td key={i} className={cn('px-3 py-2 tabular-nums', pctClass(x))} dir="ltr" style={{ textAlign: 'right' }}>
                  {i < 2 ? fmtPct(x) : n1(x)}
                </td>
              ))}
              <td className="px-3 py-2 tabular-nums text-slate-300" dir="ltr" style={{ textAlign: 'right' }}>
                {n1(s.vol)}
              </td>
              <td className="px-3 py-2 tabular-nums text-slate-300" dir="ltr" style={{ textAlign: 'right' }}>
                {n1(s.offHigh)}
              </td>
              <td className="px-3 py-2 tabular-nums" dir="ltr" style={{ textAlign: 'right' }}>
                {fmtPrice(s.q)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The recommendations, each with its reason from the numbers; and the honest base rate next to them. */
function Recommendations({ m }: { m: Market }) {
  const { trend, fallen, index } = useMemo(() => screen(m), [m]);
  const down = useMemo(
    () =>
      m.stocks
        .map(stats)
        .filter((s) => (s.vsMa50 ?? 1) < 0 && (s.m3 ?? 1) < 0)
        .sort((a, b) => (a.m3 ?? 0) - (b.m3 ?? 0)),
    [m],
  );
  const steady = trend.slice(0, 5);
  const far = fallen.filter((s) => (s.offHigh ?? 0) > 10).slice(0, 4);
  return (
    <section aria-labelledby="recs" className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 id="recs" className="text-xl font-extrabold">
          המלצות לפי הנתונים
        </h2>
        <span className="text-xs text-slate-400">סינון של 20 המניות הגדולות לפי מגמה וסיכון. מתעדכן עם כל עדכון של הנתונים.</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.06] p-4">
          <h3 className="mb-1 flex items-center gap-1.5 font-bold text-emerald-300">
            <TrendingUp className="size-4" /> מגמת עלייה יציבה ביחס לסיכון
          </h3>
          <p className="mb-3 text-xs text-slate-400">מעל הממוצע של 50 יום, בעלייה ב־3 חודשים, מדורגות לפי העלייה חלקי התנודתיות.</p>
          {steady.length ? (
            <ol className="space-y-2">
              {steady.map((s, i) => (
                <Pick
                  key={s.q.sym}
                  s={s}
                  tone="up"
                  why={`${i + 1}. עלתה ${n1(s.m3)} ב־3 חודשים, ${n1(s.vsMa50)} מעל ממוצע 50 יום, תנודתיות ${n1(s.vol)} בשנה.`}
                />
              ))}
            </ol>
          ) : (
            <p className="text-sm text-slate-300">כרגע אף מניה גדולה לא במגמת עלייה ברורה: כולן מתחת לממוצע של 50 יום או ירדו ב־3 חודשים.</p>
          )}
        </div>

        <div className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.06] p-4">
          <h3 className="mb-1 flex items-center gap-1.5 font-bold text-amber-300">
            <AlertTriangle className="size-4" /> רחוקות מהשיא: זולות יותר, מסוכנות יותר
          </h3>
          <p className="mb-3 text-xs text-slate-400">הכי רחוקות מהשיא של 52 שבועות. לפעמים הזדמנות, לפעמים ירידה שעוד לא נגמרה.</p>
          {far.length ? (
            <ul className="space-y-2">
              {far.map((s) => (
                <Pick key={s.q.sym} s={s} tone="risk" why={`${n1(s.offHigh)} מתחת לשיא השנתי. ב־3 חודשים: ${n1(s.m3)}. תנודתיות ${n1(s.vol)}.`} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-300">אף מניה גדולה לא נמצאת יותר מ־10% מתחת לשיא השנתי שלה.</p>
          )}
        </div>

        <div className="rounded-2xl border border-rose-400/25 bg-rose-500/[0.06] p-4">
          <h3 className="mb-1 flex items-center gap-1.5 font-bold text-rose-300">
            <TrendingDown className="size-4" /> במגמת ירידה: להיזהר
          </h3>
          <p className="mb-3 text-xs text-slate-400">מתחת לממוצע של 50 יום וגם בירידה ב־3 חודשים.</p>
          {down.length ? (
            <ul className="space-y-2">
              {down.slice(0, 4).map((s) => (
                <Pick key={s.q.sym} s={s} tone="down" why={`ירדה ${n1(Math.abs(s.m3 ?? 0))} ב־3 חודשים, ${n1(Math.abs(s.vsMa50 ?? 0))} מתחת לממוצע 50 יום.`} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-300">אין כרגע מניה גדולה במגמת ירידה ברורה.</p>
          )}
        </div>
      </div>

      <div className="flex gap-3 rounded-2xl border border-sky-400/25 bg-sky-500/[0.06] p-4 text-sm leading-relaxed text-slate-200">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-sky-300" />
        <div>
          <p className="font-bold text-sky-200">ההמלצה הבסיסית, לפני כל מניה</p>
          <p>
            {index?.m6 != null && (
              <>
                מדד ת&quot;א 125 {up(index.m6) ? 'עלה' : 'ירד'} {n1(Math.abs(index.m6))} בחצי השנה האחרונה.{' '}
              </>
            )}
            רוב מי שבוחר מניות בודדות לא מנצח את המדד לאורך זמן. לכן הבסיס הנבון לרוב הוא קרן מחקה מדד רחבה בדמי ניהול נמוכים, ומניות בודדות רק כחלק קטן מהתיק ובסכום שאפשר להפסיד. מגמה היא עובדה על העבר ולא
            הבטחה לעתיד.
          </p>
          <p className="mt-1 text-xs text-slate-400">זה מידע ולא ייעוץ השקעות אישי: ההחלטה תלויה בגיל, ביעדים, בטווח הזמן ובסיכון שמתאים לך. להחלטה אישית כדאי יועץ השקעות בעל רישיון.</p>
        </div>
      </div>
    </section>
  );
}

export default function MarketFloor() {
  const [m, setM] = useState<Market | null>(null);
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = () => {
    setBusy(true);
    getMarket()
      .then((d) => (setM(d), setErr(false)))
      .catch(() => setErr(true))
      .finally(() => setBusy(false));
  };
  useEffect(() => {
    load();
    const t = setInterval(load, 5 * 60_000);
    return () => clearInterval(t);
  }, []);

  return (
    <FloorShell
      title="בורסה ומדדים"
      subtitle={m ? `בורסת תל אביב · עודכן ${new Date(m.updated).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}` : 'בורסת תל אביב'}
      color="#2dd4bf"
      actions={
        <button onClick={load} className="flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-sm hover:bg-white/10" aria-label="רענן">
          <RefreshCw className={cn('size-4', busy && 'animate-spin')} /> רענן
        </button>
      }
    >
      {err && !m && (
        <div role="alert" className="rounded-xl border border-rose-400/30 bg-rose-950/60 p-4 text-rose-100">
          נתוני הבורסה עוד לא זמינים. הם מתעדכנים כל רבע שעה בשעות המסחר; נסה לרענן בעוד כמה דקות.
        </div>
      )}
      {!m && !err && <div className="py-20 text-center text-slate-400">טוען את נתוני הבורסה…</div>}
      {m && (
        <div className="space-y-8">
          <section aria-label="מדדים ומטבעות" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[...m.indices, ...m.fx].map((q) => (
              <QuoteCard key={q.sym} q={q} />
            ))}
          </section>
          <Recommendations m={m} />
          <section aria-labelledby="all" className="space-y-3">
            <h2 id="all" className="text-xl font-extrabold">
              כל המניות
            </h2>
            <StocksTable m={m} />
            <p className="text-xs text-slate-500">{m.source}. לחיצה על כותרת ממיינת.</p>
          </section>
        </div>
      )}
    </FloorShell>
  );
}
