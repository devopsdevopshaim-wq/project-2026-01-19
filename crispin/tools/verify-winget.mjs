#!/usr/bin/env node
// Verifies every winget id in tools/essentials.json against a checkout of the
// official manifest repository (github.com/microsoft/winget-pkgs) and records
// the latest version, installer type, official installer URL and silent switches.
//
//   git clone --depth 1 --filter=blob:none --sparse --no-checkout \
//       https://github.com/microsoft/winget-pkgs ../.cache/winget-pkgs
//   node tools/verify-winget.mjs --repo ../.cache/winget-pkgs
//
// Writes data/winget-verified.json. Nothing is installed or executed.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const repo = arg('--repo');
if (!repo) { console.error('usage: verify-winget.mjs --repo <winget-pkgs checkout>'); process.exit(2); }

const git = (...a) => { try { return execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 64 << 20 }); } catch { return null; } };
const vkey = (v) => v.split(/[.\-+]/).map((x) => (/^\d+$/.test(x) ? Number(x) : -1));
const cmp = (a, b) => { const x = vkey(a), y = vkey(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return d; } return 0; };

export function manifestPath(id) { return `manifests/${id[0].toLowerCase()}/${id.split('.').join('/')}`; }

const ids = JSON.parse(readFileSync(new URL('./essentials.json', import.meta.url))).map((x) => x.id);
const out = {};
for (const id of ids) {
  const base = manifestPath(id);
  const ls = git('ls-tree', 'HEAD', base + '/');
  const versions = [];
  for (const line of (ls || '').split('\n').filter(Boolean)) {
    const [meta, full] = line.split('\t');
    if (!meta.includes(' tree ')) continue;
    const name = full.split('/').pop();
    const sub = git('ls-tree', '--name-only', 'HEAD', `${base}/${name}/`) || '';
    if (sub.split('\n').some((s) => s.endsWith(`/${id}.installer.yaml`))) versions.push(name);
  }
  if (!versions.length) { out[id] = { verified: false }; console.log('MISSING', id); continue; }
  const version = versions.sort(cmp).at(-1);
  const inst = parse(git('cat-file', '-p', `HEAD:${base}/${version}/${id}.installer.yaml`) || '') || {};
  const loc = parse(git('cat-file', '-p', `HEAD:${base}/${version}/${id}.locale.en-US.yaml`) || '') || {};
  const list = inst.Installers || [];
  // Prefer an installer that a fallback can run silently (not MSIX/APPX), x64 first.
  const typeOf = (i) => i.InstallerType ?? inst.InstallerType;
  const silentable = (i) => !['msix', 'appx', 'msstore'].includes(typeOf(i));
  const byArch = (pred) => ['x64', 'neutral', 'x86', 'arm64'].map((a) => list.find((i) => i.Architecture === a && pred(i))).find(Boolean);
  const pick = byArch(silentable) || byArch(() => true) || list[0] || {};
  out[id] = {
    verified: true,
    source: `https://github.com/microsoft/winget-pkgs/tree/master/${base}/${version}`,
    version,
    publisher: loc.Publisher ?? null,
    homepage: loc.PackageUrl ?? loc.PublisherUrl ?? null,
    license: loc.License ?? null,
    installerType: pick.InstallerType ?? inst.InstallerType ?? null,
    nestedInstallerType: pick.NestedInstallerType ?? inst.NestedInstallerType ?? null,
    architecture: pick.Architecture ?? null,
    scope: pick.Scope ?? inst.Scope ?? null,
    installerUrl: pick.InstallerUrl ?? null,
    installerSha256: pick.InstallerSha256 ?? null,
    switches: { ...(inst.InstallerSwitches || {}), ...(pick.InstallerSwitches || {}) },
  };
  console.log('OK     ', id, version, out[id].installerType);
}
const head = (git('rev-parse', 'HEAD') || '').trim();
writeFileSync(new URL('../data/winget-verified.json', import.meta.url),
  JSON.stringify({ checkedAt: new Date().toISOString(), wingetPkgsCommit: head, packages: out }, null, 2) + '\n');
