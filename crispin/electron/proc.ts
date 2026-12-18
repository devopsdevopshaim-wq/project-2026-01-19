// Process helpers. Values that come from the catalog (URLs, paths, names) are passed to
// PowerShell through environment variables, never spliced into script text.
import { spawn, type ChildProcess } from 'node:child_process';

export interface RunResult { code: number; out: string }
export interface RunOptions {
  env?: Record<string, string>;
  onChunk?: (text: string) => void;
  onSpawn?: (child: ChildProcess) => void;
  timeoutMs?: number;
}

export function run(cmd: string, args: string[], opts: RunOptions = {}): Promise<RunResult> {
  return new Promise((resolve) => {
    let out = '';
    let child: ChildProcess;
    try {
      child = spawn(cmd, args, { windowsHide: true, env: { ...process.env, ...opts.env } });
    } catch (e) {
      resolve({ code: -1, out: String(e) });
      return;
    }
    opts.onSpawn?.(child);
    const timer = opts.timeoutMs ? setTimeout(() => kill(child), opts.timeoutMs) : null;
    const take = (b: Buffer) => { const t = b.toString('utf8'); out += t; opts.onChunk?.(t); };
    child.stdout?.on('data', take);
    child.stderr?.on('data', take);
    child.on('error', (e) => { out += String(e); });
    child.on('close', (code) => { if (timer) clearTimeout(timer); resolve({ code: code ?? -1, out }); });
  });
}

export function powershell(script: string, env: Record<string, string> = {}, opts: RunOptions = {}) {
  return run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { ...opts, env: { ...env, ...opts.env } });
}

export function kill(child: ChildProcess) {
  if (!child.pid) return;
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
  else child.kill('SIGTERM');
}

/** Splits a raw installer argument string into argv, keeping "quoted parts" together. */
export function splitArgs(s: string): string[] {
  // A token is a run of non-space characters and "quoted parts", so PROP="a b" stays one argument.
  return (s.match(/(?:[^\s"]+|"[^"]*")+/g) || []).map((t) => t.replace(/"/g, ''));
}
