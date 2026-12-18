// Install queue. One package at a time (winget does not like parallel installs).
// winget first; on failure, the direct download from the official URL in the catalog,
// checked (SHA-256 from the winget manifest when known, Authenticode signature) before it runs.
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { appendFileSync, createWriteStream, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ChildProcess } from 'node:child_process';
import type { JobAction, JobEvent, JobState, Program } from '../src/shared/types';
import { kill, powershell, run, splitArgs } from './proc';
import { DOWNLOADS_DIR, START_MENU_DIR, safeFileName, shortcutPath } from './system';
import { classifyExit, cleanLog, hex, parseProgress, wingetArgs } from './winget';

type Fetcher = (url: string) => Promise<Response>;

export interface InstallerOptions {
  mock: boolean;
  logDir: string;
  iconPath: string; // icon for web-app shortcuts
  fetcher: Fetcher;
}

class Skipped extends Error {}

export class Installer extends EventEmitter {
  private jobs = new Map<string, JobState>();
  private programs = new Map<string, Program>();
  private queue: string[] = [];
  private running: string | null = null;
  private child: ChildProcess | null = null;
  private skipRequested = new Set<string>();
  private attempts = new Map<string, number>();

  constructor(private opts: InstallerOptions) { super(); }

  enqueue(items: { program: Program; action: JobAction }[]) {
    for (const { program, action } of items) {
      this.programs.set(program.id, program);
      this.jobs.set(program.id, { id: program.id, name: program.name, action, status: 'queued', progress: 0, phase: 'queued' });
      if (!this.queue.includes(program.id)) this.queue.push(program.id);
      this.emitJob(program.id);
    }
    void this.pump();
  }

  retry(id: string) {
    const job = this.jobs.get(id);
    if (!job || job.status === 'running' || job.status === 'queued') return;
    Object.assign(job, { status: 'queued', progress: 0, phase: 'queued', message: undefined, usedFallback: false });
    this.skipRequested.delete(id);
    this.queue.push(id);
    this.emitJob(id, 'Retry requested');
    void this.pump();
  }

  skip(id: string) {
    const job = this.jobs.get(id);
    if (!job) return;
    if (job.status === 'queued') {
      this.queue = this.queue.filter((q) => q !== id);
      Object.assign(job, { status: 'skipped', phase: 'skipped', progress: null });
      this.emitJob(id, 'Skipped by user');
    } else if (job.status === 'running') {
      this.skipRequested.add(id);
      if (this.child) kill(this.child);
    }
  }

  cancelAll() {
    for (const id of [...this.queue]) this.skip(id);
    if (this.running) this.skip(this.running);
  }

  // ---------- internals ----------
  private emitJob(id: string, log?: string) {
    const job = this.jobs.get(id)!;
    if (log) this.writeLog(job.name, log);
    this.emit('job', { job: { ...job }, log } satisfies JobEvent);
  }

  private writeLog(name: string, text: string) {
    try {
      mkdirSync(this.opts.logDir, { recursive: true });
      const day = new Date().toISOString().slice(0, 10);
      appendFileSync(join(this.opts.logDir, `install-${day}.log`), `[${new Date().toISOString()}] ${name}: ${text}\n`);
    } catch { /* logging must never break an install */ }
  }

  private update(id: string, patch: Partial<JobState>, log?: string) {
    Object.assign(this.jobs.get(id)!, patch);
    this.emitJob(id, log);
  }

  private checkSkip(id: string) {
    if (this.skipRequested.has(id)) throw new Skipped();
  }

  private async pump() {
    if (this.running) return;
    const id = this.queue.shift();
    if (!id) return;
    this.running = id;
    const program = this.programs.get(id)!;
    const job = this.jobs.get(id)!;
    this.attempts.set(id, (this.attempts.get(id) ?? 0) + 1);
    this.update(id, { status: 'running', phase: 'start' }, `${job.action} started`);
    try {
      const result = this.opts.mock ? await this.mockRun(program) : await this.runProgram(program, job.action);
      this.update(id, { status: 'done', progress: 100, phase: 'done', ...result }, result.message || 'Done');
    } catch (e) {
      if (e instanceof Skipped) this.update(id, { status: 'skipped', phase: 'skipped', progress: null }, 'Stopped and skipped by user');
      else this.update(id, { status: 'failed', phase: 'failed', message: (e as Error).message }, `Failed: ${(e as Error).message}`);
    } finally {
      this.skipRequested.delete(id);
      this.child = null;
      this.running = null;
      void this.pump();
    }
  }

  private async runProgram(p: Program, action: JobAction): Promise<Partial<JobState>> {
    const m = p.install;
    if (m.method === 'web-shortcut') return this.createShortcut(p, m.url);
    if (m.method === 'download') {
      const file = await this.download(p, m.url, DOWNLOADS_DIR());
      return { message: `Saved to ${file}` };
    }
    if (m.method === 'exe') {
      // The owner's own releases are not code-signed yet, so an unsigned file is allowed here only.
      const file = await this.download(p, m.url, this.tempDir());
      await this.verifySignature(p, file, { allowUnsigned: true });
      return this.runInstaller(p, 'exe', file, m.args);
    }
    // winget, then the fallback
    let wingetError = '';
    if (m.wingetId) {
      this.update(p.id, { phase: 'winget', progress: null }, `winget ${wingetArgs(action, m.wingetId).join(' ')}`);
      const r = await run('winget', wingetArgs(action, m.wingetId), {
        onSpawn: (c) => { this.child = c; },
        onChunk: (t) => {
          const pr = parseProgress(t);
          const clean = cleanLog(t);
          if (pr !== null || clean) this.update(p.id, pr !== null ? { progress: pr } : {}, clean || undefined);
        },
      });
      this.checkSkip(p.id);
      const outcome = classifyExit(r.code);
      if (outcome === 'ok') return { message: 'Installed with winget' };
      if (outcome === 'ok-reboot') return { message: 'Installed; restart Windows to finish', rebootRequired: true };
      if (outcome === 'already') return { message: action === 'update' ? 'Already up to date' : 'Already installed' };
      wingetError = `winget exit ${hex(r.code)}`;
      this.writeLog(p.name, `${wingetError}; trying the direct download`);
    }
    const fb = m.fallback;
    if (!fb) throw new Error(wingetError || 'No install source');
    if (fb.type === 'manual') throw new Error(`${wingetError}. This package has no silent direct installer: use the download page (${fb.url})`);
    const file = await this.download(p, fb.url, this.tempDir(), fb.sha256 || undefined);
    await this.verifySignature(p, file, { allowUnsigned: false });
    const res = await this.runInstaller(p, fb.type, file, fb.args);
    return { ...res, usedFallback: true };
  }

  private tempDir() {
    const d = join(tmpdir(), 'crispin-software-home');
    mkdirSync(d, { recursive: true });
    return d;
  }

  private async download(p: Program, url: string, dir: string, sha256?: string): Promise<string> {
    this.update(p.id, { phase: 'download', progress: 0 }, `Downloading ${url}`);
    const res = await this.opts.fetcher(url);
    if (!res.ok || !res.body) throw new Error(`Download failed: HTTP ${res.status}`);
    const name = safeFileName(decodeURIComponent(new URL(res.url || url).pathname.split('/').pop() || `${p.id}.exe`)) || `${p.id}.exe`;
    const file = join(dir, name);
    const total = Number(res.headers.get('content-length')) || 0;
    const hash = createHash('sha256');
    const out = createWriteStream(file);
    let done = 0, lastPct = -1;
    const reader = res.body.getReader();
    try {
      for (;;) {
        this.checkSkip(p.id);
        const { value, done: end } = await reader.read();
        if (end) break;
        hash.update(value);
        done += value.length;
        if (!out.write(value)) await new Promise((r) => out.once('drain', r));
        const pct = total ? Math.round((done / total) * 100) : null;
        if (pct !== null && pct !== lastPct) { lastPct = pct; this.update(p.id, { progress: pct }); }
      }
    } finally {
      await new Promise((r) => out.end(r));
    }
    const got = hash.digest('hex');
    if (sha256 && got.toLowerCase() !== sha256.toLowerCase()) {
      throw new Error(`SHA-256 mismatch (expected ${sha256.slice(0, 12)}…, got ${got.slice(0, 12)}…): the file was not run`);
    }
    this.writeLog(p.name, `Downloaded ${(done / 1048576).toFixed(1)} MB to ${file}${sha256 ? ' (SHA-256 verified)' : ''}`);
    return file;
  }

  private async verifySignature(p: Program, file: string, { allowUnsigned }: { allowUnsigned: boolean }) {
    this.update(p.id, { phase: 'verify', progress: null }, 'Checking the digital signature');
    const r = await powershell('(Get-AuthenticodeSignature -LiteralPath $env:CRISPIN_FILE).Status.ToString()', { CRISPIN_FILE: file }, { timeoutMs: 60000 });
    const status = r.out.trim();
    if (status === 'Valid') return this.writeLog(p.name, 'Signature: Valid');
    if (allowUnsigned && status === 'NotSigned') return this.writeLog(p.name, 'Signature: NotSigned (own release, allowed)');
    throw new Error(`Signature check failed (${status || 'unknown'}): the file was not run`);
  }

  private async runInstaller(p: Program, type: 'exe' | 'msiexec', file: string, args: string): Promise<Partial<JobState>> {
    this.update(p.id, { phase: 'run', progress: null }, `Running installer silently: ${args}`);
    const [cmd, argv] = type === 'msiexec' ? ['msiexec.exe', ['/i', file, ...splitArgs(args)]] : [file, splitArgs(args)];
    const r = await run(cmd, argv, { onSpawn: (c) => { this.child = c; }, onChunk: (t) => this.writeLog(p.name, cleanLog(t)) });
    this.checkSkip(p.id);
    const outcome = classifyExit(r.code);
    if (outcome === 'ok') return { message: 'Installed from the direct download' };
    if (outcome === 'ok-reboot') return { message: 'Installed; restart Windows to finish', rebootRequired: true };
    throw new Error(`Installer exit code ${r.code} (${hex(r.code)})`);
  }

  private async createShortcut(p: Program, url: string): Promise<Partial<JobState>> {
    this.update(p.id, { phase: 'shortcut', progress: 50 }, 'Creating Start menu and desktop shortcuts');
    const script = `
$ErrorActionPreference = 'Stop'
$edge = (Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\msedge.exe' -ErrorAction SilentlyContinue).'(default)'
if (-not $edge) { $edge = Join-Path \${env:ProgramFiles(x86)} 'Microsoft\\Edge\\Application\\msedge.exe' }
if (-not (Test-Path $edge)) { throw 'Microsoft Edge was not found' }
New-Item -ItemType Directory -Force -Path $env:CRISPIN_DIR | Out-Null
$shell = New-Object -ComObject WScript.Shell
foreach ($path in @($env:CRISPIN_LNK, (Join-Path ([Environment]::GetFolderPath('Desktop')) ([IO.Path]::GetFileName($env:CRISPIN_LNK))))) {
  $s = $shell.CreateShortcut($path)
  $s.TargetPath = $edge
  $s.Arguments = '--app="' + $env:CRISPIN_URL + '"'
  $s.IconLocation = $env:CRISPIN_ICON
  $s.Description = $env:CRISPIN_NAME
  $s.Save()
}`;
    const r = await powershell(script, {
      CRISPIN_DIR: START_MENU_DIR(), CRISPIN_LNK: shortcutPath(p), CRISPIN_URL: url,
      CRISPIN_ICON: existsSync(this.opts.iconPath) ? this.opts.iconPath : '', CRISPIN_NAME: p.name,
    }, { timeoutMs: 60000 });
    if (r.code !== 0) throw new Error(`Shortcut failed: ${cleanLog(r.out).slice(0, 300)}`);
    return { message: 'Shortcuts created in the Start menu and on the desktop' };
  }

  /** Simulated install for development and screenshots on Linux/macOS. */
  private async mockRun(p: Program): Promise<Partial<JobState>> {
    const step = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const failFirst = /Docker/.test(p.id) && this.attempts.get(p.id) === 1;
    this.update(p.id, { phase: p.install.method === 'winget' ? 'winget' : 'download', progress: 0 },
      p.install.method === 'winget' ? `[mock] winget ${wingetArgs('install', p.id).join(' ')}` : `[mock] downloading ${p.downloadUrl}`);
    for (let i = 1; i <= 10; i++) {
      await step(120 + Math.random() * 120);
      this.checkSkip(p.id);
      this.update(p.id, { progress: i * 10 }, i % 4 === 0 ? `[mock] ${i * 10}%` : undefined);
      if (failFirst && i === 6) throw new Error('[mock] winget exit 0x8A15010B; direct download: HTTP 503');
    }
    return { message: '[mock] Installed' };
  }
}
