import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const w = require('../dist-electron/electron/winget.js');
const { splitArgs } = require('../dist-electron/electron/proc.js');

test('install and update use the exact id, silent, and accept agreements', () => {
  const a = w.wingetArgs('install', 'Git.Git');
  assert.deepEqual(a.slice(0, 5), ['install', '--id', 'Git.Git', '--exact', '--silent']);
  assert.ok(a.includes('--accept-package-agreements') && a.includes('--accept-source-agreements') && a.includes('--disable-interactivity'));
  assert.equal(w.wingetArgs('update', 'Git.Git')[0], 'upgrade');
});

test('exit codes: success, reboot, already installed, not found, error', () => {
  assert.equal(w.classifyExit(0), 'ok');
  assert.equal(w.classifyExit(3010), 'ok-reboot');
  assert.equal(w.classifyExit(0x8a15002b), 'already');
  assert.equal(w.classifyExit(0x8a15002b | 0), 'already'); // signed form
  assert.equal(w.classifyExit(0x8a150061 | 0), 'already');
  assert.equal(w.classifyExit(0x8a150014), 'not-found');
  assert.equal(w.classifyExit(1603), 'error');
  assert.equal(w.hex(-1978335189), '0x8A15002B');
});

test('progress: sizes and percentages, last value wins', () => {
  assert.equal(w.parseProgress('  ██████▒▒▒▒  10.0 MB / 40.0 MB\r  ████████▒▒  20.0 MB / 40.0 MB'), 50);
  assert.equal(w.parseProgress('  ███████  73%'), 73);
  assert.equal(w.parseProgress('Found Git [Git.Git] Version 2.56.1'), null);
  assert.equal(w.parseProgress('512 KB / 1.00 MB'), 50);
});

test('log cleaning drops progress bars and spinner frames', () => {
  assert.equal(w.cleanLog('  -\r  \\\r  ████▒▒ 1 MB / 2 MB\nSuccessfully installed'), '   1 MB / 2 MB\nSuccessfully installed');
});

test('export JSON parsing', () => {
  const json = JSON.stringify({ Sources: [{ Packages: [{ PackageIdentifier: 'Git.Git', Version: '2.51.0' }, { PackageIdentifier: '7zip.7zip' }] }] });
  assert.deepEqual(w.parseExport(json), { 'Git.Git': '2.51.0', '7zip.7zip': null });
  assert.deepEqual(w.parseExport('not json'), {});
});

test('upgrade table is parsed by id, also with Hebrew headers and truncated ids', () => {
  const table = [
    'שם                     מזהה                         גרסה        זמין         מקור',
    '------------------------------------------------------------------------------------',
    'Git                    Git.Git                      2.51.0      2.56.1.2     winget',
    'Microsoft Visual Studio Code  Microsoft.VisualStud…  1.150.0     1.151.0      winget',
    '2 upgrades available.',
  ].join('\r\n');
  const r = w.parseUpgradeTable(table, ['Git.Git', 'Microsoft.VisualStudioCode', 'Mozilla.Firefox']);
  assert.deepEqual(r['Git.Git'], { version: '2.51.0', available: '2.56.1.2' });
  assert.deepEqual(r['Microsoft.VisualStudioCode'], { version: '1.150.0', available: '1.151.0' });
  assert.equal(r['Mozilla.Firefox'], undefined);
});

test('installer switches keep quoted parts together', () => {
  assert.deepEqual(splitArgs('/S /quiet'), ['/S', '/quiet']);
  assert.deepEqual(splitArgs('/qn /norestart INSTALLDIR="C:\\Apps\\My App"'), ['/qn', '/norestart', 'INSTALLDIR=C:\\Apps\\My App']);
  assert.deepEqual(splitArgs('  "C:\\a b\\setup.exe"  /S '), ['C:\\a b\\setup.exe', '/S']);
});
