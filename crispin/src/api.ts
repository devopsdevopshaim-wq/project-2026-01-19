// The renderer talks to Electron through window.crispin (see electron/preload.ts).
// Opened in a plain browser (vite dev server, screenshots), a simulated API is used instead.
import type { Catalog, CrispinApi, CustomProgramInput, JobEvent, JobState, Program } from './shared/types';

type Api = CrispinApi & { setTheme(t: 'dark' | 'light'): Promise<void> };

declare global {
  interface Window { crispin?: Api }
}

function browserApi(): Api {
  const listeners = new Set<(e: JobEvent) => void>();
  const custom: Program[] = JSON.parse(localStorage.getItem('crispin.custom') || '[]');
  const jobs = new Map<string, JobState>();
  const queue: string[] = [];
  const attempts = new Map<string, number>();
  const skips = new Set<string>();
  let running = false;
  let base: Catalog | null = null;
  const load = async () => (base ??= (await import('../data/catalog.json')).default as unknown as Catalog);
  const catalog = (): Catalog => {
    const c = structuredClone(base!) as Catalog;
    if (custom.length) {
      c.sections.push({ id: 'custom', label: { en: 'Added by me', he: 'הוספתי בעצמי' } });
      c.programs.push(...custom);
    }
    return c;
  };
  const emit = (id: string, log?: string) => listeners.forEach((l) => l({ job: { ...jobs.get(id)! }, log }));
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  async function pump() {
    if (running) return;
    const id = queue.shift();
    if (!id) return;
    running = true;
    const j = jobs.get(id)!;
    attempts.set(id, (attempts.get(id) ?? 0) + 1);
    const failFirst = /Docker/.test(id) && attempts.get(id) === 1;
    Object.assign(j, { status: 'running', phase: id.startsWith('crispin.') ? 'download' : 'winget', progress: 0 });
    emit(id, `[demo] ${j.action} started`);
    try {
      for (let i = 1; i <= 10; i++) {
        await sleep(110 + Math.random() * 140);
        if (skips.has(id)) throw new Error('skip');
        j.progress = i * 10;
        emit(id, i % 4 === 0 ? `[demo] ${i * 10}%` : undefined);
        if (failFirst && i === 6) throw new Error('[demo] winget exit 0x8A15010B; direct download: HTTP 503');
      }
      Object.assign(j, { status: 'done', phase: 'done', message: '[demo] Installed' });
      emit(id, 'Done');
    } catch (e) {
      const skipped = (e as Error).message === 'skip';
      Object.assign(j, skipped ? { status: 'skipped', phase: 'skipped', progress: null } : { status: 'failed', phase: 'failed', message: (e as Error).message });
      emit(id, skipped ? 'Skipped' : `Failed: ${(e as Error).message}`);
    } finally {
      skips.delete(id);
      running = false;
      void pump();
    }
  }

  return {
    platform: async () => ({ os: 'browser', mock: true, wingetAvailable: true, version: 'dev' }),
    catalog: async () => { await load(); return catalog(); },
    detect: async () => {
      await load();
      await sleep(600);
      const have: Record<string, [string, string?]> = {
        'Git.Git': ['2.51.0', '2.56.1.2'], 'Microsoft.VisualStudioCode': ['1.151.0'], 'Google.Chrome': ['158.0.8100.12', '159.0.8154.113'],
        '7zip.7zip': ['26.06'], 'Microsoft.WindowsTerminal': ['1.25.3131.0'], 'crispin.frame-studio-desktop': ['1.0.0'],
      };
      return Object.fromEntries(catalog().programs.map((p) => [p.id, have[p.id]
        ? { installed: true, version: have[p.id][0], updateAvailable: have[p.id][1] ?? null } : { installed: false }]));
    },
    install: async (items) => {
      await load();
      const names = new Map(catalog().programs.map((p) => [p.id, p.name]));
      for (const it of items) {
        jobs.set(it.id, { id: it.id, name: names.get(it.id) || it.id, action: it.action, status: 'queued', progress: 0, phase: 'queued' });
        queue.push(it.id);
        emit(it.id);
      }
      void pump();
    },
    retry: async (id) => {
      const j = jobs.get(id);
      if (!j || j.status === 'running' || j.status === 'queued') return;
      Object.assign(j, { status: 'queued', progress: 0, phase: 'queued', message: undefined });
      queue.push(id);
      emit(id, 'Retry requested');
      void pump();
    },
    skip: async (id) => {
      const j = jobs.get(id);
      if (!j) return;
      if (j.status === 'queued') {
        queue.splice(queue.indexOf(id), 1);
        Object.assign(j, { status: 'skipped', phase: 'skipped', progress: null });
        emit(id, 'Skipped');
      } else if (j.status === 'running') skips.add(id);
    },
    cancelAll: async function () { for (const id of [...queue, ...[...jobs.values()].filter((j) => j.status === 'running').map((j) => j.id)]) await this.skip(id); },
    onJob: (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    addCustom: async (input: CustomProgramInput) => {
      const id = input.kind === 'winget' ? (input.wingetId || '').trim() : `custom.${input.name.toLowerCase().replace(/\s+/g, '-')}`;
      if (!input.name.trim()) throw new Error('Name is required');
      if (input.kind === 'winget' && !/^[A-Za-z0-9][\w+-]*(\.[\w+-]+)+$/.test(id)) throw new Error('A winget id looks like Publisher.Package');
      if (input.kind !== 'winget' && !/^https:\/\//.test(input.url || '')) throw new Error('Only https:// addresses are allowed');
      const p: Program = {
        id, name: input.name.trim(), section: 'custom', category: input.category, recommended: false,
        reason: { he: input.reason, en: input.reason }, homepage: input.homepage || null,
        install: input.kind === 'web' ? { method: 'web-shortcut', url: input.url! } : { method: 'winget', wingetId: input.kind === 'winget' ? id : '' },
      };
      custom.push(p);
      localStorage.setItem('crispin.custom', JSON.stringify(custom));
      return p;
    },
    removeCustom: async (id) => {
      const i = custom.findIndex((p) => p.id === id);
      if (i >= 0) custom.splice(i, 1);
      localStorage.setItem('crispin.custom', JSON.stringify(custom));
    },
    openExternal: async (url) => { if (url.startsWith('https://')) window.open(url, '_blank', 'noopener'); },
    openLogs: async () => {},
    setTheme: async () => {},
  };
}

export const api: Api = window.crispin ?? browserApi();
