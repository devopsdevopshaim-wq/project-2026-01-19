import { useMemo, useState } from 'react';
import { useT } from '../i18n';
import type { Catalog, DetectResult, JobAction, Program } from '../shared/types';
import { Glass, Icon, Tile } from '../components/ui';

export type Selection = Map<string, JobAction>;

interface Props {
  catalog: Catalog;
  detected: DetectResult | null;
  selection: Selection;
  setSelection: (s: Selection) => void;
  onAdd: () => void;
  onRemoveCustom: (id: string) => void;
  onNext: () => void;
}

/** A program can be picked when it is not installed, or installed with an update. */
export function selectableAction(p: Program, d: DetectResult | null): JobAction | null {
  const st = d?.[p.id];
  if (!st?.installed) return 'install';
  return st.updateAvailable ? 'update' : null;
}

export function Choose({ catalog, detected, selection, setSelection, onAdd, onRemoveCustom, onNext }: Props) {
  const { t, loc, lang } = useT();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>('all'); // 'all' | 'section:<id>' | '<categoryId>'

  const catLabel = useMemo(() => Object.fromEntries(catalog.categories.map((c) => [c.id, c.label])), [catalog]);

  const matchesQuery = (p: Program) => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return [p.name, p.reason.en, p.reason.he, p.id, p.publisher || '', loc(catLabel[p.category])].some((s) => s.toLowerCase().includes(q));
  };
  const matchesFilter = (p: Program) =>
    filter === 'all' || (filter.startsWith('section:') ? p.section === filter.slice(8) : p.category === filter && p.section !== 'custom');

  // Same order as the sidebar: your own software first, then the recommended programs, then added ones.
  const sectionRank = useMemo(() => Object.fromEntries(catalog.sections.map((s, i) => [s.id, i])), [catalog]);
  const visible = catalog.programs
    .filter((p) => matchesFilter(p) && matchesQuery(p))
    .sort((a, b) => (sectionRank[a.section] ?? 99) - (sectionRank[b.section] ?? 99));

  const toggle = (p: Program, action?: JobAction) => {
    const a = action ?? selectableAction(p, detected);
    if (!a) return;
    const next = new Map(selection);
    if (next.get(p.id) === a) next.delete(p.id);
    else next.set(p.id, a);
    setSelection(next);
  };
  const pick = (list: Program[]) => {
    const next = new Map(selection);
    for (const p of list) { const a = selectableAction(p, detected); if (a) next.set(p.id, a); }
    setSelection(next);
  };

  const count = (pred: (p: Program) => boolean) => catalog.programs.filter(pred).length;
  const selCount = (pred: (p: Program) => boolean) => catalog.programs.filter((p) => pred(p) && selection.has(p.id)).length;

  const Cat = ({ id, label, pred }: { id: string; label: string; pred: (p: Program) => boolean }) => {
    const n = count(pred);
    if (!n) return null;
    const s = selCount(pred);
    return (
      <button className={`cat ${filter === id ? 'on' : ''}`} onClick={() => setFilter(id)}>
        <span>{label}</span>
        {s > 0 && <span className="sel">{s}</span>}
        <span className="n">{n}</span>
      </button>
    );
  };

  return (
    <div className="page" style={{ flex: 1 }}>
      <div className="choose" style={{ flex: 1, minHeight: 0 }}>
        <Glass className="sidebar">
          <Cat id="all" label={t('all')} pred={() => true} />
          {catalog.sections.map((sec) => (
            <div key={sec.id}>
              <h4>{loc(sec.label)}</h4>
              <Cat id={`section:${sec.id}`} label={t('all')} pred={(p) => p.section === sec.id} />
              {sec.id !== 'custom' && catalog.categories.filter((c) => c.section === sec.id).map((c) => (
                <Cat key={c.id} id={c.id} label={loc(c.label)} pred={(p) => p.category === c.id && p.section === sec.id} />
              ))}
            </div>
          ))}
        </Glass>

        <div className="main">
          <div className="toolbar">
            <div className="search">
              {Icon.search()}
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('search')} aria-label={t('search')} />
            </div>
            <button className="btn sm" onClick={() => pick(catalog.programs.filter((p) => p.recommended))}>{t('selectRecommended')}</button>
            <button className="btn sm" onClick={() => pick(visible)}>{t('selectAll')}</button>
            <button className="btn sm ghost" onClick={() => setSelection(new Map())} disabled={!selection.size}>{t('clear')}</button>
            <button className="btn sm" onClick={onAdd}>{Icon.plus()} {t('addProgram')}</button>
          </div>

          <div className="grid">
            {!detected && <div className="empty">{t('checking')}</div>}
            {detected && visible.length === 0 && <div className="empty">{t('noResults')}</div>}
            {detected && visible.map((p, i) => {
              const st = detected[p.id];
              const action = selectableAction(p, detected);
              const on = selection.has(p.id);
              const locked = action === null;
              return (
                <div key={p.id} className={`card glass ${on ? 'on' : ''} ${locked ? 'locked' : ''}`}
                  style={{ animationDelay: `${Math.min(i, 18) * 18}ms` }}
                  role="checkbox" aria-checked={on} aria-disabled={locked} tabIndex={0}
                  onClick={() => toggle(p)} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(p); } }}>
                  <span className="check">{(on || locked) && Icon.check()}</span>
                  <Tile program={p} />
                  <div style={{ minWidth: 0 }}>
                    <div className="name">
                      <span>{p.name}</span>
                      {p.version && <span className="version" dir="ltr">{st?.installed && st.version ? st.version : p.version}</span>}
                    </div>
                    <div className="reason">{loc(p.reason)}</div>
                    <div className="foot">
                      {p.recommended && <span className="badge rec">{t('recommended')}</span>}
                      {p.section === 'crispin' && <span className="badge mine">{t('myOwn')}</span>}
                      {st?.installed && !st.updateAvailable && <span className="badge ok">{t('installed')}</span>}
                      {st?.installed && st.updateAvailable && (
                        <span className={`badge up ${on ? 'on' : ''}`} dir={lang === 'he' ? 'rtl' : 'ltr'}>
                          {t('updateTo', { v: st.updateAvailable })}
                        </span>
                      )}
                      {p.section === 'crispin' && p.liveChecked === null && <span className="badge">{t('unverified')}</span>}
                      {p.section === 'custom' && (
                        <button className="btn sm ghost" style={{ height: 22, padding: '0 8px' }}
                          onClick={(e) => { e.stopPropagation(); onRemoveCustom(p.id); }}>{t('remove')}</button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="footer">
        <span className="count">{t('selectedCount', { n: selection.size })}</span>
        <span className="spacer" />
        <button className="btn primary" disabled={!selection.size} onClick={onNext}>{t('next')} {Icon.arrow()}</button>
      </div>
    </div>
  );
}
