'use client';
import { RefreshCw } from 'lucide-react';
import { STATUS_COLOR, STATUS_LABEL, useSiteStatus } from '@/lib/status';

export default function StatusPill({ url }: { url: string }) {
  const { status, refresh } = useSiteStatus(url);
  const color = STATUS_COLOR[status.state];
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 ps-2.5 pe-1 text-xs">
      <span className="relative flex size-2">
        {status.state === 'online' && <span className="absolute inline-flex size-full animate-ping rounded-full opacity-60" style={{ background: color }} />}
        <span className="relative inline-flex size-2 rounded-full" style={{ background: color }} />
      </span>
      <span style={{ color }}>{STATUS_LABEL[status.state]}</span>
      {status.state === 'online' && <span className="text-slate-400 tabular-nums">{status.ms}ms</span>}
      {url && (
        <button onClick={refresh} aria-label="בדוק שוב" className="grid size-6 place-items-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer">
          <RefreshCw className="size-3" />
        </button>
      )}
    </span>
  );
}
