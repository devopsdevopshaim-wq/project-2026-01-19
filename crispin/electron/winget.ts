// winget helpers: argument lists, progress parsing, exit codes and output parsing.
// Kept free of Electron imports so the unit tests can run them under plain Node.

export const WINGET_COMMON = ['--accept-source-agreements', '--disable-interactivity'];

export function wingetArgs(action: 'install' | 'update', id: string): string[] {
  return [
    action === 'update' ? 'upgrade' : 'install',
    '--id', id, '--exact', '--silent', '--source', 'winget',
    '--accept-package-agreements', ...WINGET_COMMON,
  ];
}

// winget exit codes (HRESULTs, read as unsigned 32-bit).
export const WINGET = {
  NO_APPLICATIONS_FOUND: 0x8a150014,
  UPDATE_NOT_APPLICABLE: 0x8a15002b,
  PACKAGE_ALREADY_INSTALLED: 0x8a150061,
} as const;

export type Outcome = 'ok' | 'ok-reboot' | 'already' | 'not-found' | 'error';

export function classifyExit(code: number): Outcome {
  const u = code >>> 0;
  if (u === 0) return 'ok';
  if (u === 3010 || u === 1641) return 'ok-reboot';
  if (u === WINGET.UPDATE_NOT_APPLICABLE || u === WINGET.PACKAGE_ALREADY_INSTALLED) return 'already';
  if (u === WINGET.NO_APPLICATIONS_FOUND) return 'not-found';
  return 'error';
}

export const hex = (code: number) => '0x' + (code >>> 0).toString(16).toUpperCase();

const UNIT: Record<string, number> = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 };

/** Reads the last progress value from a chunk of winget output (percent or "x MB / y MB"). */
export function parseProgress(text: string): number | null {
  let last: number | null = null;
  for (const piece of text.split(/[\r\n]+/)) {
    const size = piece.match(/(\d+(?:\.\d+)?)\s*(B|KB|MB|GB)\s*\/\s*(\d+(?:\.\d+)?)\s*(B|KB|MB|GB)/);
    if (size) {
      const done = Number(size[1]) * UNIT[size[2]], total = Number(size[3]) * UNIT[size[4]];
      if (total > 0) last = Math.min(100, Math.round((done / total) * 100));
      continue;
    }
    const pct = piece.match(/(\d{1,3})\s*%/);
    if (pct) last = Math.min(100, Number(pct[1]));
  }
  return last;
}

/** Strips progress-bar noise so a chunk can go into the log. */
export function cleanLog(text: string): string {
  return text
    .split(/[\r\n]+/)
    .map((l) => l.replace(/[█▒▓░]+/g, '').replace(/^\s*[-\\|/]\s*$/, '').trimEnd())
    .filter((l) => l.trim().length > 0)
    .join('\n');
}

/** Parses `winget export` JSON into id -> version. */
export function parseExport(json: string): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  try {
    const data = JSON.parse(json);
    for (const src of data.Sources || []) for (const p of src.Packages || []) out[p.PackageIdentifier] = p.Version ?? null;
  } catch { /* empty */ }
  return out;
}

/**
 * Parses the table that `winget upgrade` prints. Column headers are localized
 * (Hebrew Windows prints Hebrew headers), so rows are matched by the known ids
 * instead: the two tokens after the id are the installed and available versions.
 * Ids that winget truncated with an ellipsis are matched by prefix.
 */
export function parseUpgradeTable(text: string, knownIds: string[]): Record<string, { version: string; available: string }> {
  const out: Record<string, { version: string; available: string }> = {};
  const lower = knownIds.map((id) => [id, id.toLowerCase()] as const);
  for (const line of text.split(/\r?\n/)) {
    const tokens = line.trim().split(/\s+/);
    for (let i = 0; i < tokens.length - 2; i++) {
      const t = tokens[i].toLowerCase();
      const hit = lower.find(([, l]) => l === t || (t.endsWith('…') && l.startsWith(t.slice(0, -1))));
      if (hit) {
        out[hit[0]] = { version: tokens[i + 1], available: tokens[i + 2] };
        break;
      }
    }
  }
  return out;
}
