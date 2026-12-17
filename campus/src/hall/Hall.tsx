'use client';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, ExternalLink, Home, LayoutGrid, List, Map, Maximize2, Search, X } from 'lucide-react';
import JarvisPanel from '@/hud/JarvisPanel';
import LiveAvatarPanel from '@/hud/LiveAvatarPanel';
import { setSiteNavigator } from '@/lib/jarvis/brain';
import { getStatus, requestCheck, statusText, STATUS_COLOR, useStatusStore } from '@/lib/status';
import { shotUrl, useShots } from '@/lib/shots';
import { asset } from '@/lib/utils';
import HallScene from './HallScene';
import { N, SCREENS, screenOf, selectScreen, stepScreen, useHall } from './layout';

const HALL_EXAMPLES = ['קח אותי לטוטו', 'איפה החניון הרובוטי?', 'איזה אתר לחשבונות הבית?', 'הבא', 'מבט מהרחוב', 'מה המצב בבורסה?'];

/** The selected site: its screenshot, what it does, its state, and the ways to go there. */
function SiteCard({ shots }: { shots: ReturnType<typeof useShots> }) {
  const i = useHall((h) => h.selected);
  const s = i === null ? null : SCREENS[i];
  const st = useStatusStore((x) => (s ? getStatus(x.results, s.url) : null));
  if (!s || !st) return null;
  const img = shotUrl(shots, s.key);
  return (
    <section className="absolute inset-x-3 bottom-3 z-30 mx-auto max-w-xl rounded-2xl border bg-slate-950/90 p-3 text-slate-100 shadow-2xl backdrop-blur" style={{ borderColor: s.color + '88' }}>
      <div className="flex gap-3">
        {img && (
          <a href={s.url} target="_blank" rel="noreferrer" className="hidden w-40 shrink-0 overflow-hidden rounded-lg border border-white/10 sm:block">
            {/* eslint-disable-next-line @next/next/no-img-element -- static export: plain image from the data branch */}
            <img src={img} alt="" className="aspect-[16/10] w-full object-cover object-top" />
          </a>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-extrabold">{s.name}</h2>
              <p className="truncate text-xs text-slate-400">
                {s.group} · {s.place}
              </p>
            </div>
            <button onClick={() => selectScreen(null)} aria-label="סגור" className="rounded-lg p-1 hover:bg-white/10">
              <X className="size-5" />
            </button>
          </div>
          {s.desc && <p className="mt-1 line-clamp-2 text-sm text-slate-300">{s.desc}</p>}
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-300">
            <span className="size-2 rounded-full" style={{ background: STATUS_COLOR[st.state] }} />
            {statusText(st)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <a href={s.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold text-slate-950" style={{ background: s.color }}>
          <ExternalLink className="size-4" /> פתח את האתר
        </a>
        <button onClick={() => useHall.setState({ close: !useHall.getState().close })} className="flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 hover:bg-white/10">
          <Maximize2 className="size-4" /> מקרוב
        </button>
        <a href={asset(`/real/?site=${encodeURIComponent(s.key)}`)} className="flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 hover:bg-white/10">
          <Map className="size-4" /> על המפה
        </a>
        <span className="flex-1" />
        <button onClick={() => stepScreen(-1)} aria-label="הקודם" className="rounded-lg border border-white/15 p-1.5 hover:bg-white/10">
          <ChevronRight className="size-4" />
        </button>
        <span className="text-xs text-slate-400">
          {i! + 1}/{N}
        </span>
        <button onClick={() => stepScreen(1)} aria-label="הבא" className="rounded-lg border border-white/15 p-1.5 hover:bg-white/10">
          <ChevronLeft className="size-4" />
        </button>
      </div>
    </section>
  );
}

/** The list of every site, by tower, with search: picking one sends the guide there. */
function SiteList({ onPick }: { onPick: () => void }) {
  const [q, setQ] = useState('');
  const selected = useHall((h) => h.selected);
  const results = useStatusStore((x) => x.results);
  const shown = useMemo(() => {
    const w = q.trim().toLowerCase();
    return SCREENS.map((s, i) => ({ s, i })).filter(({ s }) => !w || `${s.name} ${s.group} ${s.desc} ${s.words} ${s.url}`.toLowerCase().includes(w));
  }, [q]);
  return (
    <div className="flex h-full flex-col">
      <label className="m-2 flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5">
        <Search className="size-4 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חפש אתר…" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500" />
      </label>
      <ul className="flex-1 overflow-y-auto px-1 pb-2 text-sm">
        {shown.map(({ s, i }, k) => (
          <li key={s.key}>
            {(k === 0 || shown[k - 1].s.groupId !== s.groupId) && <p className="px-2 pb-1 pt-3 text-[11px] font-bold text-slate-400">{s.group}</p>}
            <button
              onClick={() => {
                selectScreen(i);
                onPick();
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start hover:bg-white/10 ${selected === i ? 'bg-white/15' : ''}`}
            >
              <span className="h-4 w-1 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="min-w-0 flex-1 truncate">{s.name}</span>
              <span className="size-2 shrink-0 rounded-full" style={{ background: STATUS_COLOR[getStatus(results, s.url).state] }} />
            </button>
          </li>
        ))}
        {!shown.length && <li className="p-3 text-slate-400">לא נמצא אתר כזה.</li>}
      </ul>
    </div>
  );
}

export default function Hall() {
  const shots = useShots();
  const [low, setLow] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 768px) and (pointer: coarse)').matches;
    setLow(mobile);
    setListOpen(!mobile);
    for (const s of SCREENS) requestCheck(s.url);
    const site = new URLSearchParams(location.search).get('site');
    if (site && screenOf(site) >= 0) selectScreen(screenOf(site));
    // Jarvis walks the hall too: "קח אותי ל…", "הבא", "מבט מקרוב"
    setSiteNavigator({
      select: (key) => selectScreen(key === null ? null : screenOf(key) >= 0 ? screenOf(key) : null),
      step: stepScreen,
      street: () => useHall.getState().selected !== null && useHall.setState({ close: true }),
    });
    const esc = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'Escape') selectScreen(null);
      if (e.key === 'ArrowLeft') stepScreen(1);
      if (e.key === 'ArrowRight') stepScreen(-1);
    };
    addEventListener('keydown', esc);
    return () => {
      setSiteNavigator(null);
      removeEventListener('keydown', esc);
    };
  }, []);
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#070b16] text-slate-100">
      <div dir="ltr" className="absolute inset-0">
        <HallScene shots={shots} low={low} />
      </div>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start gap-2 p-3">
        <div className="pointer-events-auto rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 backdrop-blur">
          <h1 className="text-base font-extrabold">אולם האתרים</h1>
          <p className="text-xs text-slate-400">{N} אתרים · לחץ על מסך, או בחר מהרשימה והמדריכה תיקח אותך</p>
        </div>
        <span className="flex-1" />
        <div className="pointer-events-auto flex gap-2 text-sm">
          <button onClick={() => setListOpen((o) => !o)} className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/80 px-3 py-1.5 hover:bg-white/10">
            <List className="size-4" /> <span className="hidden sm:inline">רשימה</span>
          </button>
          <a href={asset('/villas/')} className="flex items-center gap-1.5 rounded-lg border border-emerald-300/50 bg-slate-950/80 px-3 py-1.5 hover:bg-white/10">
            <Home className="size-4 text-emerald-300" /> <span className="hidden sm:inline">שכונת הווילות</span>
          </a>
          <a href={asset('/gallery/')} className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/80 px-3 py-1.5 hover:bg-white/10">
            <LayoutGrid className="size-4" /> <span className="hidden sm:inline">גלריה</span>
          </a>
          <a href={asset('/real/')} className="hidden items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/80 px-3 py-1.5 hover:bg-white/10 sm:flex">
            <Map className="size-4" /> מפה
          </a>
          <a href={asset('/')} target="_top" className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/80 px-3 py-1.5 hover:bg-white/10">
            <ArrowRight className="size-4" /> <span className="hidden sm:inline">לקמפוס</span>
          </a>
        </div>
      </header>
      {listOpen && (
        <aside className="absolute bottom-24 start-3 top-20 z-20 w-64 overflow-hidden rounded-xl border border-white/10 bg-slate-950/85 backdrop-blur">
          <SiteList onPick={() => window.innerWidth < 768 && setListOpen(false)} />
        </aside>
      )}
      <SiteCard shots={shots} />
      <JarvisPanel examples={HALL_EXAMPLES} />
      <LiveAvatarPanel />
    </main>
  );
}
