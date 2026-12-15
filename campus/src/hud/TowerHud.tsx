'use client';
import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, ExternalLink, FastForward, MonitorPlay, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { canEmbed, floors, isSleepyHost, type Floor } from '@/data/floors';
import { districtById, districts } from '@/data/districts';

const bName = (f: Floor) => districtById.get(f.district)?.name ?? f.categoryName;
import { useCampus } from '@/store/useCampus';
import { buildingById } from '@/lib/layout';
import StatusPill from './StatusPill';

/** Hovering a floor in 3D: which project it is. */
export function FloorTooltip() {
  const i = useCampus((s) => s.hoveredFloor);
  const f = i !== null ? floors[i] : null;
  return (
    <AnimatePresence>
      {f && (
        <motion.div
          key={f.id}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="glass pointer-events-none absolute left-1/2 top-20 z-30 flex max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-xl px-4 py-2.5"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg text-sm font-extrabold tabular-nums" style={{ background: `${f.color}26`, color: f.color }}>
            {f.number}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold">{f.title}</span>
            <span className="block truncate text-xs text-slate-400">
              {bName(f)} · קומה {f.number} · {f.url ? 'לחץ כדי להיכנס' : 'בבנייה'}
            </span>
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** While a person is on the way: where to, and a way to skip straight there. */
export function VisitBanner() {
  const visit = useCampus((s) => s.visit);
  const entry = useCampus((s) => (s.entry && !s.entry.skip ? s.entry : null));
  const f = visit ? floors[visit.floor] : null;
  const b = entry ? buildingById.get(entry.building) : null;
  return (
    <AnimatePresence>
      {b && !f && (
        <motion.div
          key={`e${entry!.id}`}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="glass absolute left-1/2 top-20 z-30 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-2xl py-2 ps-4 pe-2"
          role="status"
        >
          <span className="size-2 shrink-0 animate-pulse rounded-full" style={{ background: b.def.color }} />
          <span className="min-w-0 truncate text-sm">
            בדרך ל{b.def.name} · לובי, מעלית וקומה <b className="tabular-nums">2</b>
          </span>
          <Button size="sm" variant="outline" onClick={() => useCampus.getState().skipVisit()}>
            <FastForward />
            דלג
          </Button>
        </motion.div>
      )}
      {f && (
        <motion.div
          key={visit!.id}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="glass absolute left-1/2 top-20 z-30 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-2xl py-2 ps-4 pe-2"
          role="status"
        >
          <span className="size-2 shrink-0 animate-pulse rounded-full" style={{ background: f.color }} />
          <span className="min-w-0 truncate text-sm">
            בדרך ל{bName(f)}, קומה <b className="tabular-nums">{f.number}</b> · {f.title}
          </span>
          <Button size="sm" variant="outline" onClick={() => useCampus.getState().skipVisit()}>
            <FastForward />
            דלג
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** After arriving (or picking a floor): the project, its features and the ways in. */
export function FloorPanel() {
  const i = useCampus((s) => s.activeFloor);
  const dirOpen = useCampus((s) => s.directoryOpen);
  const f = i !== null && !dirOpen ? floors[i] : null;
  return (
    <AnimatePresence>
      {f && (
        <motion.aside
          key={f.id}
          initial={{ x: 40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 40, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          className="glass pointer-events-auto absolute z-20 flex flex-col overflow-hidden rounded-2xl max-sm:inset-x-3 max-sm:bottom-[84px] max-sm:max-h-[48vh] sm:top-20 sm:right-4 lg:right-[5.5rem] sm:w-[360px] sm:max-h-[calc(100vh-190px)]"
          aria-label={`קומה ${f.number}: ${f.title}`}
        >
          <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, transparent, ${f.color})` }} />
          <header className="flex items-start gap-3 p-4 pb-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl text-lg font-extrabold tabular-nums" style={{ background: `${f.color}26`, color: f.color }}>
              {f.number}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium" style={{ color: f.color }}>
                שכונת SPIDER · {bName(f)} · קומה {f.number}
              </p>
              <h2 className="mt-0.5 text-lg font-extrabold leading-tight">{f.title}</h2>
            </div>
            <Button variant="ghost" size="iconSm" onClick={() => useCampus.getState().setActiveFloor(null)} aria-label="סגור">
              <X />
            </Button>
          </header>
          <div className="flex-1 space-y-3 overflow-y-auto px-4 pb-4 scrollbar-thin">
            {f.desc && <p className="text-sm leading-relaxed text-slate-300">{f.desc}</p>}
            {f.features.length > 0 && (
              <ul className="space-y-1.5">
                {f.features.map((x) => (
                  <li key={x} className="flex gap-2 text-sm text-slate-200">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full" style={{ background: f.color }} />
                    {x}
                  </li>
                ))}
              </ul>
            )}
            {f.url ? (
              <div className="space-y-2">
                <StatusPill url={f.url} />
                {isSleepyHost(f.url) && (
                  <p className="rounded-lg bg-white/5 px-3 py-2 text-xs text-slate-300">האתר מתארח בשרת חינמי שנרדם כשלא משתמשים בו: הטעינה הראשונה יכולה לקחת עד דקה.</p>
                )}
                <Button
                  className="w-full justify-start"
                  onClick={() => {
                    const st = useCampus.getState();
                    st.skipVisit();
                    if (canEmbed(f.url)) st.openEmbed({ url: f.url, title: `${bName(f)} · קומה ${f.number} · ${f.title}` });
                    else window.open(f.url, '_blank', 'noopener');
                  }}
                >
                  <MonitorPlay />
                  {canEmbed(f.url) ? 'כניסה לאתר (בתוך הקמפוס)' : 'כניסה לאתר (נפתח בלשונית חדשה)'}
                </Button>
                <Button variant="outline" className="w-full justify-start" onClick={() => window.open(f.url, '_blank', 'noopener')}>
                  <ExternalLink />
                  פתח בלשונית חדשה
                </Button>
              </div>
            ) : (
              <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
                הקומה בבנייה: לפרויקט עוד אין כתובת באוויר. כשתתווסף לו כתובת ב-SPIDER, הקומה תיפתח.
              </p>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

/** All buildings and their floors, with search. Picking a floor sends a person there. */
export function TowerDirectory() {
  const open = useCampus((s) => s.directoryOpen);
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const match = (f: Floor) => {
      const hay = `${f.title} ${f.desc} ${f.categoryName} ${f.number} ${f.features.join(' ')}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    };
    const out: { name: string; color: string; items: Floor[] }[] = [];
    // top floor first, like a building directory
    [...floors].reverse().forEach((f) => {
      if (!match(f)) return;
      const name = `${bName(f)} · ${districtById.get(f.district)?.floors.length ?? 0} קומות`;
      let g = out.find((x) => x.name === name);
      if (!g) out.push((g = { name, color: f.color, items: [] }));
      g.items.push(f);
    });
    return out;
  }, [q]);
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ x: 40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 40, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          className="glass pointer-events-auto absolute z-20 flex flex-col overflow-hidden rounded-2xl max-sm:inset-x-3 max-sm:bottom-[84px] max-sm:top-20 sm:top-20 sm:right-4 lg:right-[5.5rem] sm:w-[360px] sm:bottom-24"
          aria-label="מדריך בנייני שכונת SPIDER"
        >
          <header className="flex items-center gap-2 p-4 pb-2">
            <Building2 className="size-5 text-sky-300" />
            <h2 className="flex-1 text-base font-extrabold">שכונת SPIDER · {districts.length} בניינים · {floors.length} קומות</h2>
            <Button variant="ghost" size="iconSm" onClick={() => useCampus.getState().setDirectoryOpen(false)} aria-label="סגור">
              <X />
            </Button>
          </header>
          <div className="px-4 pb-2">
            <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3">
              <Search className="size-4 text-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="חפש אתר או קומה…"
                className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-slate-500"
                aria-label="חיפוש קומה"
              />
            </label>
          </div>
          <div className="flex-1 overflow-y-auto px-2 pb-3 scrollbar-thin">
            {groups.length === 0 && <p className="p-4 text-center text-sm text-slate-400">לא נמצאה קומה.</p>}
            {groups.map((g) => (
              <section key={g.name} className="mb-2">
                <h3 className="sticky top-0 z-10 bg-slate-950/70 px-2 py-1 text-xs font-bold backdrop-blur" style={{ color: g.color }}>
                  {g.name}
                </h3>
                <ul>
                  {g.items.map((f) => (
                    <li key={f.id}>
                      <button
                        onClick={() => useCampus.getState().startVisit(f.index)}
                        onMouseEnter={() => useCampus.getState().setHoveredFloor(f.index)}
                        onMouseLeave={() => useCampus.getState().setHoveredFloor(null)}
                        className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-start hover:bg-white/8 cursor-pointer"
                      >
                        <span className="w-7 shrink-0 text-center text-xs font-bold tabular-nums text-slate-400">{f.number}</span>
                        <span className="min-w-0 flex-1 truncate text-sm">{f.title}</span>
                        {!f.url && <span className="shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] text-amber-300">בבנייה</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
