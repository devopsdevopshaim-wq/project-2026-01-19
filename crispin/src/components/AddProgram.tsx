import { useState } from 'react';
import { useT, type Key } from '../i18n';
import type { Catalog, CustomProgramInput } from '../shared/types';

export function AddProgram({ catalog, onSave, onClose }: {
  catalog: Catalog;
  onSave: (input: CustomProgramInput) => Promise<void>;
  onClose: () => void;
}) {
  const { t, loc } = useT();
  const [f, setF] = useState<CustomProgramInput>({ kind: 'winget', name: '', category: 'utilities', reason: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<CustomProgramInput>) => setF({ ...f, ...patch });
  const essentialsCats = catalog.categories.filter((c) => c.section === 'essentials');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSave(f);
      onClose();
    } catch (err) {
      setError(String((err as Error).message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
    } finally {
      setBusy(false);
    }
  };

  const kinds: [CustomProgramInput['kind'], Key][] = [['winget', 'kindWinget'], ['installer', 'kindInstaller'], ['web', 'kindWeb']];

  return (
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="dialog glass" onSubmit={submit} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <h3>{t('addTitle')}</h3>
        <div className="field">
          <label>{t('addKind')}</label>
          <div className="seg" role="radiogroup">
            {kinds.map(([k, label]) => (
              <button type="button" key={k} role="radio" aria-checked={f.kind === k} className={f.kind === k ? 'on' : ''} onClick={() => set({ kind: k })}>{t(label)}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="ap-name">{t('fName')}</label>
          <input id="ap-name" autoFocus required value={f.name} onChange={(e) => set({ name: e.target.value })} />
        </div>
        {f.kind === 'winget' ? (
          <div className="field">
            <label htmlFor="ap-id">{t('fWinget')}</label>
            <input id="ap-id" className="ltr" required placeholder="Publisher.Package" value={f.wingetId || ''} onChange={(e) => set({ wingetId: e.target.value })} />
          </div>
        ) : (
          <div className="field">
            <label htmlFor="ap-url">{t('fUrl')}</label>
            <input id="ap-url" className="ltr" required type="url" placeholder="https://" value={f.url || ''} onChange={(e) => set({ url: e.target.value })} />
          </div>
        )}
        {f.kind === 'installer' && (
          <div className="field">
            <label htmlFor="ap-args">{t('fArgs')}</label>
            <input id="ap-args" className="ltr" placeholder="/S  ·  /quiet  ·  /VERYSILENT" value={f.args || ''} onChange={(e) => set({ args: e.target.value })} />
          </div>
        )}
        <div className="field">
          <label htmlFor="ap-cat">{t('fCategory')}</label>
          <select id="ap-cat" value={f.category} onChange={(e) => set({ category: e.target.value })}>
            {essentialsCats.map((c) => <option key={c.id} value={c.id}>{loc(c.label)}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ap-reason">{t('fReason')}</label>
          <input id="ap-reason" value={f.reason} onChange={(e) => set({ reason: e.target.value })} />
        </div>
        {f.kind !== 'web' && (
          <div className="field">
            <label htmlFor="ap-home">{t('fHome')}</label>
            <input id="ap-home" className="ltr" type="url" placeholder="https://" value={f.homepage || ''} onChange={(e) => set({ homepage: e.target.value })} />
          </div>
        )}
        {error && <div className="err" role="alert">{error}</div>}
        <div className="btns">
          <button type="button" className="btn ghost" onClick={onClose}>{t('cancel')}</button>
          <button type="submit" className="btn primary" disabled={busy}>{t('save')}</button>
        </div>
      </form>
    </div>
  );
}
