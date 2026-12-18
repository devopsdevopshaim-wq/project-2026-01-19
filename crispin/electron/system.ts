// What the machine has: winget packages, registry Uninstall entries, Crispin shortcuts
// and downloaded files. Read-only: nothing here changes the system.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DetectResult, Program } from '../src/shared/types';
import { powershell, run } from './proc';
import { WINGET_COMMON, parseExport, parseUpgradeTable } from './winget';

export const START_MENU_DIR = () =>
  join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Crispin Home');
export const DOWNLOADS_DIR = () => join(homedir(), 'Downloads');

export const safeFileName = (s: string) => s.replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
export const shortcutPath = (p: Program) => join(START_MENU_DIR(), `${safeFileName(p.name)}.lnk`);

export async function wingetAvailable(): Promise<boolean> {
  if (process.platform !== 'win32') return false;
  const r = await run('winget', ['--version'], { timeoutMs: 15000 });
  return r.code === 0;
}

async function wingetInstalled(): Promise<Record<string, string | null>> {
  const dir = mkdtempSync(join(tmpdir(), 'crispin-'));
  const file = join(dir, 'export.json');
  try {
    await run('winget', ['export', '-o', file, '--include-versions', ...WINGET_COMMON], { timeoutMs: 120000 });
    return existsSync(file) ? parseExport(readFileSync(file, 'utf8')) : {};
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function wingetUpgrades(ids: string[]) {
  const r = await run('winget', ['upgrade', '--include-unknown', ...WINGET_COMMON], { timeoutMs: 120000 });
  return parseUpgradeTable(r.out, ids);
}

const UNINSTALL_PS = `
$keys = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
        'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
        'HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
Get-ItemProperty -Path $keys -ErrorAction SilentlyContinue |
  Where-Object { $_.DisplayName } |
  Select-Object DisplayName, DisplayVersion |
  ConvertTo-Json -Compress`;

async function registryEntries(): Promise<{ DisplayName: string; DisplayVersion?: string }[]> {
  const r = await powershell(UNINSTALL_PS, {}, { timeoutMs: 60000 });
  try {
    const v = JSON.parse(r.out.trim() || '[]');
    return Array.isArray(v) ? v : [v];
  } catch {
    return [];
  }
}

export async function detect(programs: Program[]): Promise<DetectResult> {
  const result: DetectResult = {};
  const wingetIds = programs.map((p) => p.detect?.wingetId).filter((x): x is string => !!x);
  const needRegistry = programs.some((p) => p.detect?.registryName);
  const [installed, upgrades, registry] = await Promise.all([
    wingetIds.length ? wingetInstalled() : Promise.resolve({} as Record<string, string | null>),
    wingetIds.length ? wingetUpgrades(wingetIds) : Promise.resolve({} as ReturnType<typeof parseUpgradeTable>),
    needRegistry ? registryEntries() : Promise.resolve([]),
  ]);
  const installedLower = Object.fromEntries(Object.entries(installed).map(([k, v]) => [k.toLowerCase(), v]));

  for (const p of programs) {
    const d = p.detect || {};
    if (d.wingetId) {
      const key = d.wingetId.toLowerCase();
      const up = upgrades[d.wingetId];
      if (key in installedLower || up) {
        result[p.id] = { installed: true, version: installedLower[key] ?? up?.version ?? null, updateAvailable: up?.available ?? null };
        continue;
      }
    }
    if (d.registryName) {
      const hit = registry.find((e) => e.DisplayName.toLowerCase().startsWith(d.registryName!.toLowerCase()));
      if (hit) { result[p.id] = { installed: true, version: hit.DisplayVersion ?? null }; continue; }
    }
    if (d.shortcut && existsSync(shortcutPath(p))) { result[p.id] = { installed: true }; continue; }
    if (d.downloadedFile && existsSync(join(DOWNLOADS_DIR(), d.downloadedFile))) { result[p.id] = { installed: true }; continue; }
    result[p.id] = { installed: false };
  }
  return result;
}

/** Simulated machine for development on Linux/macOS (CRISPIN_MOCK). */
export function mockDetect(programs: Program[]): DetectResult {
  const have: Record<string, { v: string; up?: string }> = {
    'Git.Git': { v: '2.51.0', up: '2.56.1.2' },
    'Microsoft.VisualStudioCode': { v: '1.151.0' },
    'Google.Chrome': { v: '158.0.8100.12', up: '159.0.8154.113' },
    '7zip.7zip': { v: '26.06' },
    'Microsoft.WindowsTerminal': { v: '1.25.3131.0' },
    'crispin.frame-studio-desktop': { v: '1.0.0' },
  };
  const r: DetectResult = {};
  for (const p of programs) {
    const h = have[p.id];
    r[p.id] = h ? { installed: true, version: h.v, updateAvailable: h.up ?? null } : { installed: false };
  }
  return r;
}
