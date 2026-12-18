// Types shared by the Electron main process and the React renderer.

export type Lang = 'he' | 'en';
export type Localized = { he: string; en: string };

export type InstallMethod =
  | { method: 'winget'; wingetId: string; command?: string; fallback?: Fallback }
  | { method: 'exe'; url: string; args: string; note?: string }
  | { method: 'download'; url: string; note?: string }
  | { method: 'web-shortcut'; url: string; note?: string };

export type Fallback =
  | { type: 'exe' | 'msiexec'; url: string; sha256?: string | null; args: string }
  | { type: 'manual'; url: string; note?: string };

export interface Program {
  id: string;
  name: string;
  section: 'crispin' | 'essentials' | 'custom';
  category: string;
  recommended: boolean;
  reason: Localized;
  icon?: string | null;
  publisher?: string | null;
  homepage?: string | null;
  downloadUrl?: string | null;
  version?: string | null;
  license?: string | null;
  liveChecked?: boolean | null;
  install: InstallMethod;
  detect?: { wingetId?: string; registryName?: string; shortcut?: string; downloadedFile?: string };
}

export interface Category { id: string; section: string; label: Localized }
export interface Section { id: string; label: Localized }

export interface Catalog {
  schemaVersion: number;
  generatedAt: string;
  sections: Section[];
  categories: Category[];
  programs: Program[];
}

/** What the machine already has, per program id. */
export interface InstalledState {
  installed: boolean;
  version?: string | null;
  updateAvailable?: string | null; // the newer version, when winget reports one
}
export type DetectResult = Record<string, InstalledState>;

export type JobStatus = 'queued' | 'running' | 'done' | 'failed' | 'skipped';
export type JobAction = 'install' | 'update';

export interface JobState {
  id: string;
  name: string;
  action: JobAction;
  status: JobStatus;
  progress: number | null; // 0..100, or null when the installer gives no percentage
  phase: string; // short machine-readable phase: winget | download | verify | run | shortcut
  message?: string;
  usedFallback?: boolean;
  rebootRequired?: boolean;
}

export interface JobEvent { job: JobState; log?: string }

export interface CustomProgramInput {
  name: string;
  category: string;
  reason: string;
  homepage?: string;
  wingetId?: string;
  url?: string; // direct installer (.exe/.msi) or site URL
  args?: string; // silent switches for a direct installer
  kind: 'winget' | 'installer' | 'web';
}

export interface Platform {
  os: string;
  mock: boolean; // true when not on Windows or CRISPIN_MOCK=1: installs are simulated
  wingetAvailable: boolean;
  version: string;
}

export interface CrispinApi {
  platform(): Promise<Platform>;
  catalog(): Promise<Catalog>;
  detect(): Promise<DetectResult>;
  install(items: { id: string; action: JobAction }[]): Promise<void>;
  retry(id: string): Promise<void>;
  skip(id: string): Promise<void>;
  cancelAll(): Promise<void>;
  onJob(cb: (e: JobEvent) => void): () => void;
  addCustom(input: CustomProgramInput): Promise<Program>;
  removeCustom(id: string): Promise<void>;
  openExternal(url: string): Promise<void>;
  openLogs(): Promise<void>;
}
