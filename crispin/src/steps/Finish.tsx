import { useT } from '../i18n';
import type { JobState } from '../shared/types';
import { Icon } from '../components/ui';

export function Finish({ jobs, onLogs, onRestart }: { jobs: JobState[]; onLogs: () => void; onRestart: () => void }) {
  const { t } = useT();
  const ok = jobs.filter((j) => j.status === 'done').length;
  const failed = jobs.filter((j) => j.status === 'failed').length;
  const skipped = jobs.filter((j) => j.status === 'skipped').length;
  const reboot = jobs.some((j) => j.rebootRequired);
  return (
    <div className="page finish">
      <div>
        <div className="ring">{Icon.done()}</div>
        <h2>{t('finishTitle')}</h2>
        <p>{t('finishSub', { ok, failed, skipped })}</p>
        {reboot && <p className="notice" style={{ display: 'inline-block' }}>{t('reboot')}</p>}
        <div className="btns">
          <button className="btn" onClick={onLogs}>{t('openLogs')}</button>
          <button className="btn primary" onClick={onRestart}>{t('backToCatalog')}</button>
        </div>
      </div>
    </div>
  );
}
