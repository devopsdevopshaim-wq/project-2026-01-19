import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { CatalogStore, toProgram } = require('../dist-electron/electron/catalog-store.js');

const catalogPath = fileURLToPath(new URL('../data/catalog.json', import.meta.url));
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
const verified = JSON.parse(readFileSync(new URL('../data/winget-verified.json', import.meta.url), 'utf8'));
const essentials = catalog.programs.filter((p) => p.section === 'essentials');

test('40-60 recommended programs, all verified against winget-pkgs', () => {
  assert.ok(essentials.length >= 40 && essentials.length <= 60, `got ${essentials.length}`);
  for (const p of essentials) {
    assert.equal(verified.packages[p.id]?.verified, true, p.id);
    assert.equal(p.install.method, 'winget');
    assert.equal(p.install.wingetId, p.id);
  }
});

test('the programs the brief asked for are in the catalog', () => {
  const must = ['Microsoft.VisualStudioCode', 'Git.Git', 'OpenJS.NodeJS.LTS', 'Docker.DockerDesktop', 'Microsoft.WindowsTerminal', 'Microsoft.PowerShell',
    'Postman.Postman', '7zip.7zip', 'Notepad++.Notepad++', 'Google.Chrome', 'Mozilla.Firefox', 'VideoLAN.VLC', 'WinSCP.WinSCP', 'PuTTY.PuTTY',
    'voidtools.Everything', 'Microsoft.PowerToys', 'WinDirStat.WinDirStat', 'Bitwarden.Bitwarden', 'OBSProject.OBSStudio', 'Figma.Figma',
    'SlackTechnologies.Slack', 'Zoom.Zoom'];
  const ids = new Set(catalog.programs.map((p) => p.id));
  for (const id of must) assert.ok(ids.has(id), id);
  assert.ok(catalog.programs.some((p) => p.id.startsWith('Python.Python.3')));
});

test('ids are unique; every entry has a reason, a known category and https links only', () => {
  const ids = catalog.programs.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  const cats = new Set(catalog.categories.map((c) => c.id));
  for (const p of catalog.programs) {
    assert.ok(cats.has(p.category), `${p.id}: ${p.category}`);
    assert.ok(p.reason.en && p.reason.he, p.id);
    for (const u of [p.homepage, p.downloadUrl, p.install.url, p.install.fallback?.url].filter(Boolean)) assert.match(u, /^https:\/\//, `${p.id}: ${u}`);
  }
});

test('every winget program has a fallback: a silent installer or the official page', () => {
  for (const p of essentials) {
    const fb = p.install.fallback;
    assert.ok(fb, p.id);
    if (fb.type === 'manual') assert.ok(fb.url);
    else assert.ok(fb.args && fb.url && ['exe', 'msiexec'].includes(fb.type), p.id);
  }
});

test('own software from the GitHub scan is present', () => {
  const mine = catalog.programs.filter((p) => p.section === 'crispin');
  assert.ok(mine.length >= 50);
  assert.ok(mine.some((p) => p.install.method === 'exe' && /HaratCAD-Setup\.exe$/.test(p.install.url)));
  assert.ok(mine.some((p) => p.install.method === 'exe' && /FrameStudio-Setup\.exe$/.test(p.install.url)));
});

test('custom programs: validation and persistence', () => {
  assert.throws(() => toProgram({ kind: 'winget', name: 'X', category: 'utilities', reason: '', wingetId: 'not an id' }), /Publisher\.Package/);
  assert.throws(() => toProgram({ kind: 'installer', name: 'X', category: 'utilities', reason: '', url: 'http://example.com/a.exe' }), /https/);
  assert.throws(() => toProgram({ kind: 'web', name: ' ', category: 'utilities', reason: '', url: 'https://a.b' }), /Name/);
  const msi = toProgram({ kind: 'installer', name: 'My Tool', category: 'utilities', reason: 'r', url: 'https://example.com/tool.msi' });
  assert.equal(msi.install.fallback.type, 'msiexec');
  assert.equal(msi.install.fallback.args, '/qn /norestart');

  const dir = mkdtempSync(join(tmpdir(), 'crispin-test-'));
  try {
    const store = new CatalogStore(catalogPath, join(dir, 'custom.json'));
    const before = store.load().programs.length;
    store.add({ kind: 'winget', name: 'Rufus', category: 'utilities', reason: 'USB', wingetId: 'Rufus.Rufus' });
    const after = store.load();
    assert.equal(after.programs.length, before + 1);
    assert.ok(after.sections.some((s) => s.id === 'custom'));
    assert.throws(() => store.add({ kind: 'winget', name: 'Git again', category: 'development', reason: '', wingetId: 'Git.Git' }), /already exists/);
    store.remove('Rufus.Rufus');
    assert.equal(store.load().programs.length, before);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the personal lotto and Toto sites are not offered for installation', () => {
  assert.ok(!catalog.categories.some((c) => c.id === 'lotto'));
  for (const p of catalog.programs) {
    assert.notEqual(p.category, 'lotto', p.id);
    assert.doesNotMatch(`${p.id} ${p.name}`, /lotto|toto|לוטו|טוטו/i, p.id);
  }
});
