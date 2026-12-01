'use client';
import { useEffect, useState } from 'react';
import { Activity, CircleAlert, CircleCheck, ExternalLink, LoaderCircle, MonitorPlay, RefreshCw, Webhook } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ActionDef } from '@/data/types';
import { formatMetric, readPath } from '@/lib/metrics';
import { STATUS_COLOR, STATUS_LABEL, useSiteStatus } from '@/lib/status';
import { useCampus } from '@/store/useCampus';

function Card({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <span className="text-sky-300 [&_svg]:size-4">{icon}</span>
        {title}
      </div>
      {children}
    </div>
  );
}

function NotConfigured({ what = 'כתובת' }: { what?: string }) {
  return <p className="text-xs text-amber-300/90">ממתין להגדרה: הוסף {what} ב-campusData.ts</p>;
}

function OpenUrl({ a }: { a: Extract<ActionDef, { type: 'open-url' }> }) {
  if (!a.url)
    return (
      <Card icon={<ExternalLink />} title={a.label}>
        <NotConfigured />
      </Card>
    );
  return (
    <Button variant="outline" className="w-full justify-start" onClick={() => window.open(a.url, '_blank', 'noopener')}>
      <ExternalLink />
      {a.label}
    </Button>
  );
}

function Embed({ a, title }: { a: Extract<ActionDef, { type: 'embed' }>; title: string }) {
  if (!a.url)
    return (
      <Card icon={<MonitorPlay />} title={a.label}>
        <NotConfigured />
      </Card>
    );
  return (
    <Button className="w-full justify-start" onClick={() => useCampus.getState().openEmbed({ url: a.url, title })}>
      <MonitorPlay />
      {a.label}
    </Button>
  );
}

function Status({ a }: { a: Extract<ActionDef, { type: 'status' }> }) {
  const { status, refresh } = useSiteStatus(a.url);
  const color = STATUS_COLOR[status.state];
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
      <Activity className="size-4 shrink-0 text-sky-300" />
      <span className="min-w-0 flex-1 truncate text-sm">{a.label}</span>
      <span className="flex items-center gap-1.5 text-xs" style={{ color }}>
        <span className="size-2 rounded-full" style={{ background: color }} />
        {STATUS_LABEL[status.state]}
        {status.state === 'online' && <span className="text-slate-400 tabular-nums">{status.ms}ms</span>}
      </span>
      {a.url && (
        <button onClick={refresh} aria-label="בדוק שוב" className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer">
          <RefreshCw className="size-3.5" />
        </button>
      )}
    </div>
  );
}

type Phase = { s: 'idle' } | { s: 'confirm' } | { s: 'sending' } | { s: 'done'; ok: boolean; msg: string };

function WebhookAction({ a }: { a: Extract<ActionDef, { type: 'webhook' }> }) {
  const [phase, setPhase] = useState<Phase>({ s: 'idle' });
  const needConfirm = a.confirm !== false;

  useEffect(() => {
    if (phase.s !== 'confirm') return;
    const t = setTimeout(() => setPhase({ s: 'idle' }), 4000);
    return () => clearTimeout(t);
  }, [phase.s]);

  const send = async () => {
    setPhase({ s: 'sending' });
    try {
      const method = a.method ?? 'POST';
      const res = await fetch(a.url, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
        body: method === 'POST' ? JSON.stringify({ ...a.body, sentAt: new Date().toISOString() }) : undefined,
      });
      setPhase({ s: 'done', ok: res.ok, msg: res.ok ? `נשלח בהצלחה (${res.status})` : `השרת החזיר ${res.status}` });
    } catch {
      setPhase({ s: 'done', ok: false, msg: 'השליחה נכשלה: אין חיבור, או שהשרת לא מאפשר קריאה מהדפדפן (CORS)' });
    }
  };

  return (
    <Card icon={<Webhook />} title={a.label}>
      {!a.url ? (
        <NotConfigured what="כתובת webhook (בלי טוקנים: היא גלויה לכל גולש)" />
      ) : (
        <div className="space-y-2">
          <Button
            variant={phase.s === 'confirm' ? 'danger' : 'outline'}
            size="sm"
            className="w-full"
            disabled={phase.s === 'sending'}
            onClick={() => (needConfirm && phase.s !== 'confirm' ? setPhase({ s: 'confirm' }) : send())}
          >
            {phase.s === 'sending' ? <LoaderCircle className="animate-spin" /> : <Webhook />}
            {phase.s === 'confirm' ? 'לחץ שוב לאישור השליחה' : phase.s === 'sending' ? 'שולח…' : 'הפעל'}
          </Button>
          {phase.s === 'done' && (
            <p className={`flex items-start gap-1.5 text-xs ${phase.ok ? 'text-emerald-300' : 'text-rose-300'}`} role="status">
              {phase.ok ? <CircleCheck className="mt-px size-3.5 shrink-0" /> : <CircleAlert className="mt-px size-3.5 shrink-0" />}
              {phase.msg}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

function JsonMetrics({ a }: { a: Extract<ActionDef, { type: 'json-metrics' }> }) {
  const [state, setState] = useState<{ s: 'loading' } | { s: 'error' } | { s: 'ok'; data: unknown }>({ s: 'loading' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!a.url) return;
    let alive = true;
    setState({ s: 'loading' });
    const ctl = new AbortController();
    fetch(`${a.url}${a.url.includes('?') ? '&' : '?'}t=${Math.floor(Date.now() / 60000)}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data) => alive && setState({ s: 'ok', data }))
      .catch(() => alive && setState({ s: 'error' }));
    return () => {
      alive = false;
      ctl.abort();
    };
  }, [a.url, tick]);

  return (
    <Card icon={<Activity />} title={a.label}>
      {!a.url ? (
        <NotConfigured what="כתובת JSON" />
      ) : state.s === 'loading' ? (
        <div className="grid grid-cols-2 gap-2">
          {a.fields.map((f) => (
            <div key={f.key} className="h-14 animate-pulse rounded-lg bg-white/5" />
          ))}
        </div>
      ) : state.s === 'error' ? (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-rose-300">לא הצלחתי לקרוא את הנתונים.</p>
          <Button variant="ghost" size="sm" onClick={() => setTick((t) => t + 1)}>
            <RefreshCw />
            נסה שוב
          </Button>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2">
            {a.fields.map((f) => (
              <div key={f.key} className="rounded-lg bg-white/5 px-2.5 py-2">
                <dt className="truncate text-[11px] text-slate-400">{f.label}</dt>
                <dd className="mt-0.5 break-words text-base font-bold leading-snug tabular-nums">{formatMetric(readPath(state.data, f.key), f.format)}</dd>
              </div>
            ))}
          </dl>
          <button onClick={() => setTick((t) => t + 1)} className="mt-2 flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer">
            <RefreshCw className="size-3" />
            רענון
          </button>
        </>
      )}
    </Card>
  );
}

export function ActionView({ a, title }: { a: ActionDef; title: string }) {
  switch (a.type) {
    case 'open-url':
      return <OpenUrl a={a} />;
    case 'embed':
      return <Embed a={a} title={title} />;
    case 'status':
      return <Status a={a} />;
    case 'webhook':
      return <WebhookAction a={a} />;
    case 'json-metrics':
      return <JsonMetrics a={a} />;
  }
}
