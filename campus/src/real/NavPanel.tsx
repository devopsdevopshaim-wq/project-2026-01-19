'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDownLeft, ArrowUpLeft, ChevronLeft, ChevronRight, ExternalLink, Footprints, Home, List, MapPin, Plane, Search, X } from 'lucide-react';
import { getStatus, requestCheck, statusText, STATUS_COLOR, useStatusStore } from '@/lib/status';
import { cn } from '@/lib/utils';
import { AREA_IDS, AREAS, groupsOf, linksOf, selectSite, setArea, SITES, siteByKey, stepSite, useLinks, useNav, type AreaId, type RealSite } from './sites';

const host = (u: string) => {
  try {
    return new URL(u).host + new URL(u).pathname.replace(/\/$/, '');
  } catch {
    return u;
  }
};

function StatusDot({ url }: { url: string }) {
  const st = useStatusStore((s) => getStatus(s.results, url));
  return <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: STATUS_COLOR[st.state] }} title={statusText(st)} />;
}

function open(s: RealSite) {
  if (s.url) window.open(s.url, '_blank', 'noopener');
}

/** The list of every site: both areas, grouped, searchable; click to fly there. */
export function NavPanel() {
  const area = useNav((s) => s.area);
  const selected = useNav((s) => s.selected);
  const [q, setQ] = useState('');
  const [openMobile, setOpenMobile] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    for (const s of SITES) requestCheck(s.url);
  }, []);

  // keyboard: ↓/↑ next/previous site, Enter opens it, Esc back to the overview, / searches
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement;
      if (e.key === '/' && !typing) {
        e.preventDefault();
        search.current?.focus();
      } else if (e.key === 'Escape') {
        if (typing) (e.target as HTMLInputElement).blur();
        else setArea(useNav.getState().area);
      } else if (!typing && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        stepSite(e.key === 'ArrowDown' ? 1 : -1);
      } else if (!typing && e.key === 'Enter') {
        const s = siteByKey.get(useNav.getState().selected ?? '');
        if (s) open(s);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!selected) return;
    list.current?.querySelector(`[data-key="${CSS.escape(selected)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selected]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return SITES;
    return SITES.filter((s) => `${s.name} ${s.group} ${s.url} ${s.desc} ${s.words}`.toLowerCase().includes(t));
  }, [q]);
  const groups = useMemo(() => groupsOf(filtered), [filtered]);

  const areaButton = (id: AreaId) => (
    <button
      key={id}
      onClick={() => setArea(id)}
      aria-pressed={area === id}
      className={cn('rounded-lg px-2 py-1.5 text-start text-xs transition', area === id ? 'bg-sky-500/25 text-white ring-1 ring-sky-400/60' : 'bg-white/5 text-slate-300 hover:bg-white/10')}
    >
      <div className="font-bold" dir="ltr">{AREAS[id].name}</div>
      <div className="text-[11px] text-slate-400">
        {AREAS[id].place} · {SITES.filter((s) => s.area === id).length} אתרים
      </div>
    </button>
  );

  return (
    <>
      <button
        className="fixed bottom-4 start-3 z-40 flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2.5 text-sm font-bold text-white shadow-xl md:hidden"
        onClick={() => setOpenMobile(true)}
        aria-label="רשימת האתרים"
      >
        <List className="size-4" /> האתרים ({SITES.length})
      </button>
      <aside
        aria-label="ניווט בין האתרים"
        className={cn(
          'fixed z-40 flex flex-col border-white/10 bg-slate-950/90 text-slate-100 shadow-2xl backdrop-blur',
          'inset-x-0 bottom-0 max-h-[62dvh] rounded-t-2xl border-t md:inset-x-auto md:bottom-3 md:end-auto md:start-3 md:top-16 md:max-h-none md:w-80 md:rounded-2xl md:border',
          openMobile ? 'flex' : 'hidden md:flex',
        )}
      >
        <div className="flex items-center justify-between px-3 pt-3">
          <div className="text-sm font-bold">
            <MapPin className="me-1 inline size-4 text-sky-300" />
            האתרים שלך · {SITES.length}
          </div>
          <button className="rounded p-1 text-slate-400 hover:text-white md:hidden" onClick={() => setOpenMobile(false)} aria-label="סגור">
            <X className="size-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5 px-3 pt-2">{AREA_IDS.map(areaButton)}</div>
        <div className="px-3 pt-1.5 text-[11px] text-slate-400">בניינים אמיתיים מ-OpenStreetMap · לחיצה על אתר מטיסה אליו</div>
        <label className="mx-3 mt-2 flex items-center gap-2 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5">
          <Search className="size-4 text-slate-400" />
          <input
            ref={search}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered[0]) {
                selectSite(filtered[0].key);
                setOpenMobile(false);
              }
            }}
            placeholder="חיפוש אתר… ( / )"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            aria-label="חיפוש אתר"
          />
        </label>
        <div ref={list} className="mt-2 flex-1 overflow-y-auto px-1.5 pb-3">
          {AREA_IDS.map((a) => {
            const gs = groups.filter((g) => g.area === a);
            if (!gs.length) return null;
            return (
              <section key={a} className="mb-1">
                <div className="sticky top-0 z-10 bg-slate-950/95 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-400" dir="ltr">
                  {AREAS[a].name}
                </div>
                {gs.map((g) => (
                  <div key={g.id} className="mb-1.5">
                    <div className="flex items-center gap-1.5 px-2 py-0.5 text-xs font-bold" style={{ color: g.color }}>
                      <span className="size-1.5 rounded-full" style={{ background: g.color }} />
                      {g.name}
                    </div>
                    {g.sites.map((s) => (
                      <div
                        key={s.key}
                        data-key={s.key}
                        className={cn('group flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm', selected === s.key ? 'bg-sky-500/20 ring-1 ring-sky-400/50' : 'hover:bg-white/5')}
                        onMouseEnter={() => useNav.setState({ hovered: s.key })}
                        onMouseLeave={() => useNav.setState({ hovered: null })}
                      >
                        <button
                          className="flex min-w-0 flex-1 items-center gap-2 text-start"
                          onClick={() => {
                            selectSite(s.key);
                            setOpenMobile(false);
                          }}
                        >
                          <StatusDot url={s.url} />
                          <span className="truncate">{s.name}</span>
                          <span className="ms-auto shrink-0 text-[11px] text-slate-500">{s.place}</span>
                        </button>
                        {s.url && (
                          <a href={s.url} target="_blank" rel="noreferrer" className="shrink-0 rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white" aria-label={`פתח את ${s.name}`}>
                            <ExternalLink className="size-3.5" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </section>
            );
          })}
          {!filtered.length && <div className="p-4 text-center text-sm text-slate-400">לא נמצא אתר כזה</div>}
        </div>
        <div className="hidden border-t border-white/10 px-3 py-2 text-[11px] text-slate-400 md:block">↑ ↓ אתר קודם/הבא · Enter פתיחה · Esc מבט כללי · / חיפוש</div>
      </aside>
    </>
  );
}

/** The selected site: what it is, its live status, and the ways on (open, previous, next, overview). */
function LinkChips({ keys, icon, label }: { keys: string[]; icon: ReactNode; label: string }) {
  const [all, setAll] = useState(false);
  if (!keys.length) return null;
  const shown = all ? keys : keys.slice(0, 8);
  return (
    <div className="mt-2">
      <div className="mb-1 flex items-center gap-1 text-[11px] text-slate-400">
        {icon} {label} ({keys.length})
      </div>
      <div className="flex flex-wrap gap-1">
        {shown.map((k) => {
          const t = siteByKey.get(k)!;
          const away = t.area !== useNav.getState().area;
          return (
            <button
              key={k}
              onClick={() => selectSite(k)}
              className="flex max-w-[12rem] items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] hover:bg-white/10"
              style={{ borderColor: t.color + '88' }}
              title={away ? `${t.name} · ${AREAS[t.area].name}` : t.name}
            >
              <span className="size-1.5 shrink-0 rounded-full" style={{ background: t.color }} />
              <span className="truncate">{t.name}</span>
              {away && <Plane className="size-3 shrink-0 text-slate-400" />}
            </button>
          );
        })}
        {keys.length > shown.length && (
          <button onClick={() => setAll(true)} className="rounded-md px-1.5 py-0.5 text-[11px] text-sky-300 hover:bg-white/10">
            ועוד {keys.length - shown.length}…
          </button>
        )}
      </div>
    </div>
  );
}

/** The chosen site: what it is, where, its live state, its links to and from other sites; open it or look from the street. */
export function SiteCard() {
  const key = useNav((s) => s.selected);
  const street = useNav((s) => s.street);
  const links = useLinks((s) => s.data);
  const s = key ? siteByKey.get(key) : null;
  const st = useStatusStore((x) => (s ? getStatus(x.results, s.url) : null));
  const { out, inn } = useMemo(() => (key ? linksOf(key, links) : { out: [], inn: [] }), [key, links]);
  if (!s) return null;
  const i = SITES.indexOf(s);
  const desc = s.desc || links?.pages[s.key]?.desc || '';
  return (
    <div
      role="region"
      aria-label={`האתר הנבחר: ${s.name}`}
      className="fixed inset-x-3 top-16 z-40 mx-auto max-h-[46dvh] max-w-md overflow-y-auto rounded-2xl border bg-slate-950/92 p-3 text-slate-100 shadow-2xl backdrop-blur md:bottom-6 md:top-auto md:max-h-[60dvh] md:ms-[22rem]"
      style={{ borderColor: s.color }}
    >
      <div className="flex items-start gap-2">
        <span className="mt-1 h-9 w-1.5 shrink-0 rounded-full" style={{ background: s.color }} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-bold">{s.name}</div>
          <div className="text-xs text-slate-400">
            {s.group} · {s.place} · <span dir="ltr">{AREAS[s.area].name}</span> · {i + 1}/{SITES.length}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs">
            {st && <span className="size-2 rounded-full" style={{ background: STATUS_COLOR[st.state] }} />}
            {st && <span>{statusText(st)}</span>}
            <span className="truncate text-slate-500" dir="ltr">
              {host(s.url)}
            </span>
          </div>
        </div>
        <button onClick={() => setArea(s.area)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="מבט כללי">
          <Home className="size-4" />
        </button>
      </div>
      {desc && <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-300">{desc}</p>}
      <div className="mt-2.5 flex gap-2">
        <button onClick={() => stepSite(-1)} className="rounded-lg border border-white/10 px-2.5 py-2 text-sm hover:bg-white/10" aria-label="האתר הקודם">
          <ChevronRight className="size-4" />
        </button>
        <a
          href={s.url || undefined}
          target="_blank"
          rel="noreferrer"
          className={cn('flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-bold text-slate-950', !s.url && 'pointer-events-none opacity-40')}
          style={{ background: s.color }}
        >
          <ExternalLink className="size-4" /> פתח את האתר
        </a>
        <button
          onClick={() => useNav.setState({ street: !street })}
          className={cn('flex items-center gap-1 rounded-lg border px-2.5 py-2 text-sm hover:bg-white/10', street ? 'border-sky-400 text-sky-200' : 'border-white/10')}
          aria-pressed={street}
          title={street ? 'חזרה למבט מלמעלה' : 'מבט מהרחוב מול הבניין'}
        >
          <Footprints className="size-4" /> <span className="hidden sm:inline">{street ? 'למעלה' : 'מהרחוב'}</span>
        </button>
        <button onClick={() => stepSite(1)} className="rounded-lg border border-white/10 px-2.5 py-2 text-sm hover:bg-white/10" aria-label="האתר הבא">
          <ChevronLeft className="size-4" />
        </button>
      </div>
      <LinkChips key={s.key + ">"} keys={out} icon={<ArrowUpLeft className="size-3" />} label="מקשר אל" />
      <LinkChips key={s.key + "<"} keys={inn} icon={<ArrowDownLeft className="size-3" />} label="מקושר מ" />
      {links && !out.length && !inn.length && <p className="mt-2 text-[11px] text-slate-500">לא נמצאו קישורים בין הדף הזה לאתרים האחרים.</p>}
    </div>
  );
}
