import { useT, type Key } from '../i18n';
import type { Catalog, Program } from '../shared/types';
import { Glass, Icon, Tile } from '../components/ui';
import type { Selection } from './Choose';

export function methodKey(p: Program): Key {
  switch (p.install.method) {
    case 'web-shortcut': return 'methodShortcut';
    case 'download': return 'methodDownload';
    case 'exe': return 'methodExe';
    default: return p.install.wingetId ? 'methodWinget' : 'methodDirect';
  }
}

export function Review({ catalog, selection, onBack, onInstall }: { catalog: Catalog; selection: Selection; onBack: () => void; onInstall: () => void }) {
  const { t, loc } = useT();
  const chosen = catalog.programs.filter((p) => selection.has(p.id));
  const installs = chosen.filter((p) => selection.get(p.id) === 'install');
  const updates = chosen.filter((p) => selection.get(p.id) === 'update');
  const catLabel = Object.fromEntries(catalog.categories.map((c) => [c.id, c.label]));

  const Row = ({ p }: { p: Program }) => (
    <div className="row">
      <Tile program={p} />
      <div style={{ minWidth: 0 }}>
        <div className="t">{p.name}</div>
        <div className="d">{loc(catLabel[p.category])} · {t(methodKey(p))}{p.install.method === 'winget' && p.install.wingetId ? ` · ${p.install.wingetId}` : ''}</div>
      </div>
      {p.version && <span className="version" dir="ltr">{p.version}</span>}
    </div>
  );

  return (
    <div className="page" style={{ flex: 1, minHeight: 0 }}>
      <div className="narrow">
        <div>
          <h2>{t('reviewTitle')}</h2>
          <p className="sub">{t('reviewSub')}</p>
        </div>
        <Glass className="list" style={{ flex: 1 }}>
          {!chosen.length && <div className="empty">{t('nothingSelected')}</div>}
          {installs.length > 0 && <h5>{t('toInstall', { n: installs.length })}</h5>}
          {installs.map((p) => <Row key={p.id} p={p} />)}
          {updates.length > 0 && <h5>{t('toUpdate', { n: updates.length })}</h5>}
          {updates.map((p) => <Row key={p.id} p={p} />)}
        </Glass>
      </div>
      <div className="footer">
        <button className="btn ghost" onClick={onBack}>{t('back')}</button>
        <span className="spacer" />
        <button className="btn primary" disabled={!chosen.length} onClick={onInstall}>{t('installNow')} {Icon.arrow()}</button>
      </div>
    </div>
  );
}
