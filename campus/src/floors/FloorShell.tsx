import type { ReactNode } from 'react';
import { ArrowRight, Map } from 'lucide-react';
import { asset } from '@/lib/utils';

/** The frame of a campus-served floor (market, skills, gallery): a header and a scrolling page. */
export function FloorShell({ title, subtitle, color, actions, children }: { title: string; subtitle?: string; color: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <main className="h-dvh overflow-y-auto bg-[#060a14] text-slate-100">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#060a14]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-3">
          <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-extrabold">{title}</h1>
            {subtitle && <p className="truncate text-xs text-slate-400">{subtitle}</p>}
          </div>
          {actions}
          <a href={asset('/real/')} target="_top" className="hidden min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 px-3 text-sm hover:bg-white/10 sm:flex">
            <Map className="size-4" /> מפה
          </a>
          <a href={asset('/')} target="_top" className="flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 px-3 text-sm hover:bg-white/10">
            <ArrowRight className="size-4" /> לקמפוס
          </a>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </main>
  );
}
