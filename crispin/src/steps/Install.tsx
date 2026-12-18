import { useState } from 'react';
import { useT, type Key } from '../i18n';
import type { JobState } from '../shared/types';
import { Bar, Glass, Icon } from '../components/ui';

export function Install({ jobs, logs, onRetry, onSkip, onCancelAll, onFinish }: {
  jobs: JobState[];
  logs: Record<string, string[]>;
  onRetry: (id: string) => void;
  onSkip: (id: string) => void;
  onCancelAll: () => void;
  onFinish: () => void;
}) {
  const { t } = useT();
  const [open, setOpen] = useState<string | null>(null);
  const finished = jobs.filter((j) => j.status === 'done' || j.status === 'failed' || j.status === 'skipped').length;
  const active = jobs.some((j) => j.status === 'queued' || j.status === 'running');
  const overall = jobs.length
    ? Math.round(jobs.reduce((s, j) => s + (j.status === 'running' ? (j.progress ?? 50) : j.status === 'queued' ? 0 : 100), 0) / jobs.length)
    : 0;

  const statusText = (j: JobState) => {
    if (j.status === 'running') {
      const k = `phase_${j.phase}` as Key;
      try { return t(k) + (j.progress !== null ? ` · ${j.progress}%` : ''); } catch { return t('status_running'); }
    }
    return t(`status_${j.status}` as Key) + (j.status === 'done' && j.usedFallback ? ` · ${t('fallbackUsed')}` : '');
  };

  return (
    <div className="page" style={{ flex: 1, minHeight: 0 }}>
      <div className="narrow">
        <Glass className="overall">
          <div className="head">
            <div>
              <div style={{ fontWeight: 650, fontSize: 16 }}>{t('installTitle')}</div>
              <div style={{ color: 'var(--text-2)', fontSize: 12.5 }}>{t('overall', { d: finished, n: jobs.length })}</div>
            </div>
            <div className="pct" dir="ltr">{overall}%</div>
          </div>
          <Bar value={overall} state={active ? undefined : 'done'} />
        </Glass>

        <Glass className="list" style={{ flex: 1 }}>
          {jobs.map((j) => (
            <div key={j.id}>
              <div className="job">
                <div className={`status-ico ${j.status}`}>
                  {j.status === 'done' ? Icon.check(16) : j.status === 'failed' ? Icon.x(16) : j.status === 'running' ? Icon.spin() : j.status === 'skipped' ? Icon.skip() : Icon.clock()}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="top">
                    <span style={{ fontWeight: 600 }}>{j.name}</span>
                    <span className={`st ${j.status}`}>{statusText(j)}</span>
                  </div>
                  <Bar value={j.status === 'skipped' ? 0 : j.progress} state={j.status} />
                  {j.status === 'failed' && j.message && <div className="msg" dir="auto">{j.message}</div>}
                </div>
                <div className="actions">
                  {j.status === 'failed' && <button className="btn sm" onClick={() => onRetry(j.id)}>{t('retry')}</button>}
                  {(j.status === 'queued' || j.status === 'running') && <button className="btn sm ghost" onClick={() => onSkip(j.id)}>{t('skip')}</button>}
                  <button className="btn sm ghost" aria-expanded={open === j.id} onClick={() => setOpen(open === j.id ? null : j.id)}>{t('showLog')}</button>
                </div>
              </div>
              {open === j.id && <div className="logbox">{(logs[j.id] || []).join('\n') || '…'}</div>}
            </div>
          ))}
        </Glass>
      </div>
      <div className="footer">
        <button className="btn ghost" disabled={!active} onClick={onCancelAll}>{t('cancelRest')}</button>
        <span className="spacer" />
        <button className="btn primary" disabled={active} onClick={onFinish}>{t('finish')} {Icon.arrow()}</button>
      </div>
    </div>
  );
}
