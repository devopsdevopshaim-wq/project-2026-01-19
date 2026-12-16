'use client';
import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Eye, EyeOff, MapPin, Search } from 'lucide-react';
import { getStatus, isUp, requestCheck, statusText, STATUS_COLOR, useStatusStore } from '@/lib/status';
import { canEmbed, floorById } from '@/data/floors';
import { placedBuildings } from '@/lib/layout';
import { SITES, type RealSite } from '@/real/sites';
import { asset, cn } from '@/lib/utils';
import { FloorShell } from './FloorShell';

/**
 * The gallery floor: every site in one place. A card per site with its screenshot (weekly), its live
 * state, what it does, its features and technologies; a live preview inside the card on request; open it, or fly to it
 * on the real-city map.
 */

/* ---------- screenshots (weekly, by .github/workflows/site-shots.yml, on the 'site-shots' branch) ---------- */

const SHOTS = 'https://raw.githubusercontent.com/devopsdevopshaim-wq/project-2026-01-19/site-shots/';
interface Shot {
  file: string;
  at: string;
  /** false: this week's attempt failed, the picture is from an earlier week */
  ok: boolean;
}
/** ?shotsBase= points at another copy (tests). */
const shotsBase = () => (typeof location === 'undefined' ? SHOTS : new URLSearchParams(location.search).get('shotsBase') || SHOTS);

function useShots() {
  const [shots, setShots] = useState<{ base: string; v: string; shots: Record<string, Shot> } | null>(null);
  useEffect(() => {
    const base = shotsBase();
    fetch(base + 'shots.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.shots && setShots({ base, v: String(Date.parse(d.updated) || 0), shots: d.shots }))
      .catch(() => {});
  }, []);
  return shots;
}

const hostOf = (u: string) => {
  try {
    const x = new URL(u);
    return x.host + x.pathname.replace(/\/$/, '');
  } catch {
    return u;
  }
};

function details(s: RealSite) {
  if (s.key.startsWith('f:')) {
    const f = floorById.get(s.key.slice(2));
    return { features: f?.features ?? [], tech: f?.tech ?? [] };
  }
  const b = placedBuildings.find((p) => `b:${p.def.id}` === s.key);
  return { features: b?.def.rooms.map((r) => r.name) ?? [], tech: [] as string[] };
}

/** A live, scaled-down view of the page (only on request: 60+ live pages at once would be heavy). */
function Preview({ url }: { url: string }) {
  return (
    <div className="relative h-44 overflow-hidden rounded-lg border border-white/10 bg-white">
      <iframe src={url} title="תצוגה חיה" loading="lazy" sandbox="allow-scripts allow-same-origin allow-forms" className="pointer-events-none absolute left-0 top-0 h-[400%] w-[400%] border-0" style={{ transform: 'scale(0.25)', transformOrigin: '0 0' }} />
    </div>
  );
}

function Card({ s, shot, shotUrl }: { s: RealSite; shot?: Shot; shotUrl?: string }) {
  const st = useStatusStore((x) => getStatus(x.results, s.url));
  const [live, setLive] = useState(false);
  const [broken, setBroken] = useState(false);
  const { features, tech } = useMemo(() => details(s), [s]);
  const embed = !!s.url && canEmbed(s.url);
  return (
    <article className="flex flex-col rounded-2xl border bg-white/[0.03] p-4" style={{ borderColor: s.color + '55' }}>
      <div className="flex items-start gap-2">
        <span className="mt-1 h-8 w-1.5 shrink-0 rounded-full" style={{ background: s.color }} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-bold">{s.name}</h3>
          <p className="truncate text-xs text-slate-400">
            {s.group} · {s.place}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1 text-[11px] text-slate-300" title={statusText(st)}>
          <span className="size-2 rounded-full" style={{ background: STATUS_COLOR[st.state] }} />
          {statusText(st).split(' · ')[0]}
        </span>
      </div>
      {live && embed ? (
        <div className="mt-3">
          <Preview url={s.url} />
        </div>
      ) : shotUrl && !broken ? (
        <a href={s.url || undefined} target="_blank" rel="noreferrer" className="group relative mt-3 block aspect-[16/10] overflow-hidden rounded-lg border border-white/10 bg-slate-900">
          {/* eslint-disable-next-line @next/next/no-img-element -- static export: plain image from the data branch */}
          <img
            src={shotUrl}
            alt={`צילום מסך של ${s.name}`}
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
            className="size-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
          />
          {shot && (
            <span className="absolute bottom-1 start-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-slate-200">
              {shot.ok ? '' : 'צילום קודם · '}
              {new Date(shot.at).toLocaleDateString('he-IL')}
            </span>
          )}
        </a>
      ) : (
        <div className="mt-3 grid aspect-[16/10] place-items-center rounded-lg border border-white/5 text-center" style={{ background: `linear-gradient(135deg, ${s.color}33, transparent 70%)` }}>
          <span className="px-3 text-sm font-bold" style={{ color: s.color }}>
            {s.name}
          </span>
        </div>
      )}
      {s.desc && <p className="mt-3 line-clamp-3 text-sm text-slate-300">{s.desc}</p>}
      {features.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-xs text-slate-400">
          {features.slice(0, 3).map((f) => (
            <li key={f} className="truncate">
              • {f}
            </li>
          ))}
        </ul>
      )}
      {tech.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1" dir="ltr">
          {tech.slice(0, 5).map((t) => (
            <span key={t} className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-300">
              {t}
            </span>
          ))}
        </div>
      )}
      <p className="mt-2 truncate text-[11px] text-slate-500" dir="ltr">
        {s.url ? hostOf(s.url) : 'אין עדיין כתובת'}
      </p>
      <div className="mt-auto flex gap-2 pt-3">
        <a
          href={s.url || undefined}
          target="_blank"
          rel="noreferrer"
          className={cn('flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-950', !s.url && 'pointer-events-none opacity-40')}
          style={{ background: s.color }}
        >
          <ExternalLink className="size-4" /> פתח
        </a>
        {embed && (
          <button onClick={() => setLive(!live)} className="rounded-lg border border-white/15 px-2.5 py-1.5 text-sm hover:bg-white/10" aria-pressed={live} title={live ? 'הסתר תצוגה חיה' : 'תצוגה חיה'}>
            {live ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
        <a href={asset(`/real/?site=${encodeURIComponent(s.key)}`)} target="_top" className="rounded-lg border border-white/15 px-2.5 py-1.5 text-sm hover:bg-white/10" title="הראה במפה">
          <MapPin className="size-4" />
        </a>
      </div>
    </article>
  );
}

export default function SitesGallery() {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [onlyUp, setOnlyUp] = useState(false);
  const results = useStatusStore((x) => x.results);
  const shots = useShots();
  useEffect(() => {
    for (const s of SITES) if (s.url) requestCheck(s.url);
  }, []);
  const groups = useMemo(() => [...new Map(SITES.map((s) => [s.groupId, { id: s.groupId, name: s.group, color: s.color }])).values()], []);
  const shown = SITES.filter(
    (s) =>
      (!group || s.groupId === group) &&
      (!onlyUp || isUp(getStatus(results, s.url))) &&
      (!q.trim() || `${s.name} ${s.desc} ${s.words} ${s.group} ${s.url}`.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const upCount = SITES.filter((s) => s.url && isUp(getStatus(results, s.url))).length;

  return (
    <FloorShell title="גלריית האתרים" subtitle={`${SITES.length} אתרים · ${upCount} פעילים עכשיו`} color="#60a5fa">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="חיפוש: חניון, חשבונות, AI…"
            aria-label="חיפוש אתר"
            className="w-full rounded-xl border border-white/15 bg-white/5 py-2 pe-3 ps-9 outline-none focus:border-sky-400"
          />
        </div>
        <label className="flex cursor-pointer items-center gap-1.5 text-sm text-slate-300">
          <input type="checkbox" checked={onlyUp} onChange={(e) => setOnlyUp(e.target.checked)} className="accent-emerald-400" /> רק פעילים
        </label>
      </div>
      <div className="mb-5 flex flex-wrap gap-1.5">
        <button onClick={() => setGroup(null)} className={cn('rounded-full border px-3 py-1 text-xs', !group ? 'border-white bg-white text-slate-900' : 'border-white/15 hover:bg-white/10')}>
          הכל ({SITES.length})
        </button>
        {groups.map((g) => (
          <button
            key={g.id}
            onClick={() => setGroup(group === g.id ? null : g.id)}
            className={cn('rounded-full border px-3 py-1 text-xs', group === g.id ? 'text-slate-900' : 'hover:bg-white/10')}
            style={{ borderColor: g.color, background: group === g.id ? g.color : undefined }}
          >
            {g.name} ({SITES.filter((s) => s.groupId === g.id).length})
          </button>
        ))}
      </div>
      {shown.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((s) => (
            <Card key={s.key} s={s} shot={shots?.shots[s.key]} shotUrl={shots?.shots[s.key] ? `${shots.base}${shots.shots[s.key].file}?v=${shots.v}` : undefined} />
          ))}
        </div>
      ) : (
        <p className="py-16 text-center text-slate-400">לא נמצא אתר שמתאים לחיפוש.</p>
      )}
    </FloorShell>
  );
}
