import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { LangContext, translate, type Key } from './i18n';
import type { Catalog, CustomProgramInput, DetectResult, JobState, Lang, Platform } from './shared/types';
import { Icon, Mark } from './components/ui';
import { AddProgram } from './components/AddProgram';
import { Welcome } from './steps/Welcome';
import { Choose, type Selection } from './steps/Choose';
import { Review } from './steps/Review';
import { Install } from './steps/Install';
import { Finish } from './steps/Finish';

type Step = 'welcome' | 'choose' | 'review' | 'install' | 'finish';
const STEPS: [Step, Key][] = [['welcome', 'stepWelcome'], ['choose', 'stepChoose'], ['review', 'stepReview'], ['install', 'stepInstall'], ['finish', 'stepFinish']];

const stored = <T extends string>(k: string, d: T, ok: readonly T[]): T => {
  const v = localStorage.getItem(k) as T | null;
  return v && ok.includes(v) ? v : d;
};

export default function App() {
  const [lang, setLang] = useState<Lang>(() => stored('crispin.lang', 'he', ['he', 'en'] as const));
  const [theme, setTheme] = useState<'dark' | 'light'>(() => stored('crispin.theme', 'dark', ['dark', 'light'] as const));
  const [step, setStep] = useState<Step>('welcome');
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [detected, setDetected] = useState<DetectResult | null>(null);
  const [selection, setSelection] = useState<Selection>(new Map());
  const [jobs, setJobs] = useState<JobState[]>([]);
  const [logs, setLogs] = useState<Record<string, string[]>>({});
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
    document.title = translate(lang, 'appName');
    localStorage.setItem('crispin.lang', lang);
  }, [lang]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('crispin.theme', theme);
    void api.setTheme(theme);
  }, [theme]);

  const refresh = useCallback(async () => {
    setDetected(null);
    const c = await api.catalog();
    setCatalog(c);
    setDetected(await api.detect());
  }, []);

  useEffect(() => {
    void api.platform().then(setPlatform);
    void refresh();
    return api.onJob(({ job, log }) => {
      setJobs((list) => {
        const i = list.findIndex((j) => j.id === job.id);
        if (i < 0) return [...list, job];
        const next = list.slice();
        next[i] = job;
        return next;
      });
      if (log) setLogs((l) => ({ ...l, [job.id]: [...(l[job.id] || []).slice(-400), log] }));
    });
  }, [refresh]);

  const startInstall = async () => {
    const items = [...selection].map(([id, action]) => ({ id, action }));
    setJobs([]);
    setLogs({});
    setStep('install');
    await api.install(items);
  };

  const addCustom = async (input: CustomProgramInput) => {
    const p = await api.addCustom(input);
    setCatalog(await api.catalog());
    setDetected((d) => ({ ...(d || {}), [p.id]: { installed: false } }));
    setSelection((s) => new Map(s).set(p.id, 'install'));
  };
  const removeCustom = async (id: string) => {
    await api.removeCustom(id);
    setSelection((s) => { const n = new Map(s); n.delete(id); return n; });
    setCatalog(await api.catalog());
  };

  const t = (k: Key) => translate(lang, k);
  const stepIndex = STEPS.findIndex(([s]) => s === step);
  const counts = useMemo(() => ({
    total: catalog?.programs.length ?? 0,
    mine: catalog?.programs.filter((p) => p.section === 'crispin').length ?? 0,
  }), [catalog]);

  return (
    <LangContext.Provider value={lang}>
      <div className="app">
        <header className="titlebar">
          <span className="brand"><Mark size={18} /> <span dir="ltr">CRISPIN</span></span>
          <span>{t('appName')}</span>
          <span className="spacer" />
          <button className="chip-btn" onClick={() => setLang(lang === 'he' ? 'en' : 'he')} aria-label="Language">{Icon.globe()} {t('language')}</button>
          <button className="chip-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={t('theme')}>
            {theme === 'dark' ? Icon.sun() : Icon.moon()}
          </button>
        </header>

        <nav className="stepper" aria-label="Steps">
          {STEPS.map(([s, label], i) => (
            <div key={s} style={{ display: 'contents' }}>
              {i > 0 && <span className="line" />}
              <span className={`s ${i === stepIndex ? 'active' : i < stepIndex ? 'done' : ''}`} aria-current={i === stepIndex ? 'step' : undefined}>
                <span className="dot">{i < stepIndex ? Icon.check(11) : i + 1}</span>{t(label)}
              </span>
            </div>
          ))}
        </nav>

        {step === 'welcome' && <Welcome onStart={() => setStep('choose')} total={counts.total} mine={counts.mine} platform={platform} />}
        {step === 'choose' && catalog && (
          <Choose catalog={catalog} detected={detected} selection={selection} setSelection={setSelection}
            onAdd={() => setAdding(true)} onRemoveCustom={removeCustom} onNext={() => setStep('review')} />
        )}
        {step === 'review' && catalog && <Review catalog={catalog} selection={selection} onBack={() => setStep('choose')} onInstall={startInstall} />}
        {step === 'install' && (
          <Install jobs={jobs} logs={logs} onRetry={(id) => void api.retry(id)} onSkip={(id) => void api.skip(id)}
            onCancelAll={() => void api.cancelAll()} onFinish={() => setStep('finish')} />
        )}
        {step === 'finish' && (
          <Finish jobs={jobs} onLogs={() => void api.openLogs()}
            onRestart={() => { setSelection(new Map()); setStep('choose'); void refresh(); }} />
        )}
        {adding && catalog && <AddProgram catalog={catalog} onSave={addCustom} onClose={() => setAdding(false)} />}
      </div>
    </LangContext.Provider>
  );
}
