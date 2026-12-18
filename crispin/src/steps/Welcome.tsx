import { useT } from '../i18n';
import type { Platform } from '../shared/types';
import { Icon, markUrl } from '../components/ui';

export function Welcome({ onStart, total, mine, platform }: { onStart: () => void; total: number; mine: number; platform: Platform | null }) {
  const { t } = useT();
  return (
    <div className="page welcome">
      <div className="hero">
        <img className="mark" src={markUrl} alt="" draggable={false} />
        <div>
          <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: '0.06em', lineHeight: 1, direction: 'ltr' }}>CRISPIN</div>
          <div style={{ fontSize: 22, fontWeight: 500, marginTop: 8, direction: 'ltr', color: 'var(--accent-text)', letterSpacing: '0.01em' }}>
            Software Home
          </div>
        </div>
        <p className="tag">{t('tagline')}</p>
        <button className="btn primary lg" onClick={onStart} autoFocus>
          {t('getStarted')} {Icon.arrow()}
        </button>
        <div className="meta">{t('welcomeStats', { n: total, m: mine })}</div>
        {platform?.mock && <div className="notice">{t('mockNotice')}</div>}
        {platform && !platform.mock && !platform.wingetAvailable && <div className="notice">{t('noWinget')}</div>}
      </div>
    </div>
  );
}
