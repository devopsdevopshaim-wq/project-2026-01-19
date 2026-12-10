'use client';
import { useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Activity, Building2, ExternalLink, Layers, LocateFixed, RefreshCw, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { monitoredSites, monitoredUrls, type MonitoredSite } from '@/lib/monitored';
import { getStatus, recheckAll, requestCheck, STATUS_COLOR, STATUS_HINT, STATUS_LABEL, statusText, useStatusStore, type SiteStatus, type StatusState } from '@/lib/status';
import { useCampus } from '@/store/useCampus';
import { cn } from '@/lib/utils';

/** Board groups: "answered" (another host replied) counts with the working ones but keeps its own label. */
type Group = 'up' | 'fault' | 'offline' | 'unconfigured' | 'checking';
const groupOf = (s: SiteStatus): Group => (s.state === 'ok' || s.state === 'answered' ? 'up' : s.state);

const GROUPS: { id: Group; label: string; color: string }[] = [
  { id: 'fault', label: 'תקלה', color: STATUS_COLOR.fault },
  { id: 'offline', label: 'לא זמין', color: STATUS_COLOR.offline },
  { id: 'up', label: 'עובד', color: STATUS_COLOR.ok },
  { id: 'unconfigured', label: 'לא מחובר', color: STATUS_COLOR.unconfigured },
  { id: 'checking', label: 'בבדיקה', color: STATUS_COLOR.checking },
];
/** Problems first, so the board answers "what is broken?" at the top. */
const ORDER: Record<StatusState, number> = { fault: 0, offline: 1, checking: 2, answered: 3, ok: 4, unconfigured: 5 };

const time = (t: number) => new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Number of sites with a real problem (fault or unreachable), for the top bar badge. */
export function useProblemCount() {
  return useStatusStore((st) => monitoredUrls.reduce((n, u) => n + (['fault', 'offline'].includes(getStatus(st.results, u).state) ? 1 : 0), 0));
}

function Row({ site, status }: { site: MonitoredSite; status: SiteStatus }) {
  const color = STATUS_COLOR[status.state];
  const goTo = () => {
    useCampus.getState().setHealthOpen(false);
    site.go();
  };
  return (
    <li className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-white/[0.06]" aria-label={`${site.name}, ${site.place}: ${statusText(status)}`}>
      <span className="grid size-8 shrink-0 place-items-center rounded-lg" style={{ background: `${site.color}22`, color: site.color }} aria-hidden>
        {site.kind === 'building' ? <Building2 className="size-4" /> : <Layers className="size-4" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{site.name}</span>
        <span className="block truncate text-xs text-slate-400">{site.place}</span>
        <span className="flex items-center gap-1.5 truncate text-xs sm:hidden" style={{ color }}>
          <span className="size-1.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
          {statusText(status)}
        </span>
      </span>
      <span className="hidden w-28 shrink-0 text-start text-[11px] text-slate-500 tabular-nums md:block">
        {'checkedAt' in status ? `נבדק ${time(status.checkedAt)}` : ''}
      </span>
      <span className="hidden w-44 shrink-0 items-center gap-1.5 text-xs sm:flex" style={{ color }} title={STATUS_HINT[status.state]}>
        <span className={cn('size-2 shrink-0 rounded-full', status.state === 'checking' && 'animate-pulse')} style={{ background: color }} aria-hidden />
        <span className="truncate">{statusText(status)}</span>
      </span>
      <span className="flex shrink-0 items-center gap-0.5">
        {site.url && (
          <button
            onClick={() => requestCheck(site.url, true)}
            aria-label={`בדוק שוב: ${site.name}, ${site.place}`}
            className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <RefreshCw className="size-3.5" />
          </button>
        )}
        <button onClick={goTo} aria-label={`עבור אל ${site.name}, ${site.place}`} className="grid size-8 place-items-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer">
          <LocateFixed className="size-4" />
        </button>
        {site.url ? (
          <a
            href={site.url}
            target="_blank"
            rel="noopener"
            aria-label={`פתח את ${site.name}, ${site.place}, בלשונית חדשה`}
            className="grid size-8 place-items-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <ExternalLink className="size-4" />
          </a>
        ) : (
          <span className="size-8" aria-hidden />
        )}
      </span>
    </li>
  );
}

export default function HealthBoard() {
  const open = useCampus((s) => s.healthOpen);
  const results = useStatusStore((s) => s.results);
  const [filter, setFilter] = useState<Group | 'all'>('all');
  const [q, setQ] = useState('');

  // opening the board checks every site (queued, at most 6 at a time; fresh results are reused)
  useEffect(() => {
    if (open) monitoredUrls.forEach((u) => requestCheck(u));
  }, [open]);

  const rows = useMemo(
    () =>
      monitoredSites
        .map((site) => ({ site, status: getStatus(results, site.url) }))
        .sort((a, b) => ORDER[a.status.state] - ORDER[b.status.state] || (a.site.kind === b.site.kind ? 0 : a.site.kind === 'building' ? -1 : 1)),
    [results],
  );
  const counts = useMemo(() => {
    const c: Record<Group, number> = { up: 0, fault: 0, offline: 0, unconfigured: 0, checking: 0 };
    rows.forEach((r) => c[groupOf(r.status)]++);
    return c;
  }, [rows]);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows.filter(
    (r) => (filter === 'all' || groupOf(r.status) === filter) && words.every((w) => `${r.site.name} ${r.site.place} ${r.site.url}`.toLowerCase().includes(w)),
  );
  const answered = rows.filter((r) => r.status.state === 'answered').length;

  return (
    <Dialog.Root open={open} onOpenChange={(o) => useCampus.getState().setHealthOpen(o)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm" />
        <Dialog.Content
          dir="rtl"
          className="glass fixed inset-x-2 top-2 bottom-2 z-50 mx-auto flex max-w-4xl flex-col overflow-hidden rounded-2xl sm:inset-x-6 sm:top-6 sm:bottom-6"
          aria-describedby="health-desc"
        >
          <header className="flex items-start gap-3 border-b border-white/10 p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-400/15 text-sky-300" aria-hidden>
              <Activity className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-lg font-extrabold">מצב מערכות</Dialog.Title>
              <p id="health-desc" className="text-xs leading-relaxed text-slate-400 max-sm:sr-only">
                כל הבניינים והקומות בקמפוס ({rows.length}). אתרים באותו שרת של הקמפוס נבדקים עם קוד התשובה האמיתי; באתרים חיצוניים רואים רק שהשרת ענה.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => recheckAll(monitoredUrls)}>
              <RefreshCw />
              <span className="max-sm:sr-only">בדוק הכל</span>
            </Button>
            <Dialog.Close asChild>
              <Button variant="ghost" size="iconSm" aria-label="סגור את מצב המערכות">
                <X />
              </Button>
            </Dialog.Close>
          </header>

          <div className="space-y-3 border-b border-white/10 p-4">
            <div role="group" aria-label="סינון לפי מצב" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              <button
                onClick={() => setFilter('all')}
                aria-pressed={filter === 'all'}
                className={cn('rounded-xl border px-3 py-2 text-start cursor-pointer', filter === 'all' ? 'border-white/40 bg-white/10' : 'border-white/10 hover:bg-white/5')}
              >
                <span className="block text-xl font-extrabold tabular-nums">{rows.length}</span>
                <span className="text-xs text-slate-300">הכל</span>
              </button>
              {GROUPS.map((g) => (
                <button
                  key={g.id}
                  data-group={g.id}
                  onClick={() => setFilter(filter === g.id ? 'all' : g.id)}
                  aria-pressed={filter === g.id}
                  className={cn('rounded-xl border px-3 py-2 text-start cursor-pointer', filter === g.id ? 'bg-white/10' : 'border-white/10 hover:bg-white/5')}
                  style={filter === g.id ? { borderColor: g.color } : undefined}
                >
                  <span className="block text-xl font-extrabold tabular-nums" style={{ color: counts[g.id] ? g.color : undefined }}>
                    {counts[g.id]}
                  </span>
                  <span className="text-xs text-slate-300">{g.label}</span>
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 focus-within:border-sky-400/70">
              <Search className="size-4 shrink-0 text-slate-400" aria-hidden />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="חיפוש לפי שם, בניין או כתובת…"
                aria-label="חיפוש אתר"
                className="h-10 w-full bg-transparent text-sm text-white outline-none focus-visible:outline-none placeholder:text-slate-500"
              />
            </label>
          </div>

          <p className="px-4 pt-3 text-xs text-slate-400" role="status" aria-live="polite">
            מוצגים {shown.length} מתוך {rows.length}
            {counts.checking > 0 && ` · ${counts.checking} בבדיקה`}
          </p>
          <ul className="flex-1 overflow-y-auto p-2 scrollbar-thin" aria-label="רשימת האתרים">
            {shown.map((r) => (
              <Row key={r.site.key} site={r.site} status={r.status} />
            ))}
            {shown.length === 0 && <li className="p-8 text-center text-sm text-slate-400">אין אתרים שמתאימים לסינון.</li>}
          </ul>

          <footer className="border-t border-white/10 px-4 py-2.5 max-sm:hidden text-[11px] leading-relaxed text-slate-500">
            <span style={{ color: STATUS_COLOR.ok }}>{STATUS_LABEL.ok}</span> = קוד תקין ·{' '}
            <span style={{ color: STATUS_COLOR.answered }}>{STATUS_LABEL.answered}</span> = שרת חיצוני ענה, בלי אישור שהעמוד תקין
            {answered > 0 && ` (${answered})`} · <span style={{ color: STATUS_COLOR.fault }}>{STATUS_LABEL.fault}</span> = עמוד שגיאה (למשל 404) ·{' '}
            <span style={{ color: STATUS_COLOR.offline }}>{STATUS_LABEL.offline}</span> = אין תשובה בזמן
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
