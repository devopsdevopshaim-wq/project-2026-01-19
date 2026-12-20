#!/usr/bin/env node
// Builds data/catalog.json from:
//   tools/essentials.json       curated third-party programs (reasons, categories)
//   data/winget-verified.json   output of verify-winget.mjs (official manifest data)
//   data/inventory.json         output of scan-github.mjs (the owner's own software)
// Programs whose winget id failed verification are left out and reported.
import { readFileSync, writeFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const essentials = read('./essentials.json');
const verified = read('../data/winget-verified.json');
const inventory = read('../data/inventory.json');

// Silent switches for the direct-download fallback, by installer technology.
// Manifest-provided switches win; these are the documented defaults of each technology.
export function fallbackArgs(type, sw = {}) {
  const custom = sw.Custom ? ' ' + sw.Custom : '';
  switch (type) {
    case 'inno': return (sw.Silent || '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-') + custom;
    case 'nullsoft': return (sw.Silent || '/S') + custom;
    case 'msi': case 'wix': return '/qn /norestart' + custom;
    case 'burn': return (sw.Silent || '/quiet /norestart') + custom;
    case 'exe': return sw.Silent ? sw.Silent + custom : null;
    default: return null; // msix/appx/zip/portable: handled by winget only
  }
}
const runnerOf = (type) => ({ msi: 'msiexec', wix: 'msiexec', msix: 'appx', appx: 'appx' }[type] || 'exe');

// Personal only, never offered in the installer: the lotto and Toto sites (owner's request, 2026-12-20).
// They stay in data/inventory.json (the GitHub scan); this only keeps them out of the catalog.
const EXCLUDED_CATEGORIES = new Set(['lotto']);

const categories = [
  // Your own software (from the GitHub scan)
  { id: 'desktop', section: 'crispin', label: { en: 'Desktop programs', he: 'תוכנות למחשב' } },
  { id: 'web', section: 'crispin', label: { en: 'Web apps', he: 'אפליקציות רשת' } },
  { id: 'tools', section: 'crispin', label: { en: 'Tools', he: 'כלים' } },
  { id: 'devops', section: 'crispin', label: { en: 'Engineering & DevOps', he: 'הנדסה ו-DevOps' } },
  { id: 'ai', section: 'crispin', label: { en: 'AI', he: 'בינה מלאכותית' } },
  { id: 'data', section: 'crispin', label: { en: 'Data & inventory', he: 'נתונים ומלאי' } },
  { id: 'home', section: 'crispin', label: { en: 'Home & finance', he: 'בית וכספים' } },
  { id: 'study', section: 'crispin', label: { en: 'Study & Torah', he: 'לימוד ותורה' } },
  { id: 'mobile', section: 'crispin', label: { en: 'Android apps', he: 'אפליקציות אנדרואיד' } },
  { id: 'other', section: 'crispin', label: { en: 'Other', he: 'אחר' } },
  // Recommended third-party programs
  { id: 'browsers', section: 'essentials', label: { en: 'Browsers', he: 'דפדפנים' } },
  { id: 'development', section: 'essentials', label: { en: 'Development', he: 'פיתוח' } },
  { id: 'media', section: 'essentials', label: { en: 'Media', he: 'מדיה' } },
  { id: 'utilities', section: 'essentials', label: { en: 'Utilities', he: 'כלי עזר' } },
  { id: 'security', section: 'essentials', label: { en: 'Security', he: 'אבטחה' } },
  { id: 'communication', section: 'essentials', label: { en: 'Communication', he: 'תקשורת' } },
  { id: 'office', section: 'essentials', label: { en: 'Office', he: 'משרד' } },
  { id: 'gaming', section: 'essentials', label: { en: 'Gaming', he: 'משחקים' } },
  { id: 'design', section: 'essentials', label: { en: 'Design', he: 'עיצוב' } },
];

const programs = [];
const rejected = [];
for (const e of essentials) {
  const v = verified.packages[e.id];
  if (!v?.verified) { rejected.push(e.id); continue; }
  const args = fallbackArgs(v.installerType, v.switches);
  programs.push({
    id: e.id,
    name: e.name,
    section: 'essentials',
    category: e.category,
    recommended: e.recommended,
    reason: e.reason,
    publisher: v.publisher,
    homepage: e.homepage,
    downloadUrl: v.installerUrl,
    version: v.version,
    license: v.license,
    install: {
      method: 'winget',
      wingetId: e.id,
      command: `winget install --id ${e.id} -e --silent --accept-package-agreements --accept-source-agreements`,
      fallback: args === null
        ? { type: 'manual', url: e.homepage, note: `${v.installerType} package: winget only, otherwise open the download page` }
        : { type: runnerOf(v.installerType), url: v.installerUrl, sha256: v.installerSha256, args },
    },
    detect: { wingetId: e.id },
    verified: { source: v.source, wingetPkgsCommit: verified.wingetPkgsCommit, checkedAt: verified.checkedAt },
  });
}

for (const i of inventory.items) {
  if (i.live === false || !i.installPath) continue; // private or down: nothing to install
  if (EXCLUDED_CATEGORIES.has(i.category)) continue; // personal, not for installation
  const base = {
    id: `crispin.${i.id}`,
    name: i.name,
    section: 'crispin',
    category: categories.some((c) => c.id === i.category) ? i.category : 'other',
    recommended: !!i.featured,
    icon: i.icon,
    reason: { he: i.description, en: i.description },
    publisher: i.publisher,
    homepage: i.repo ? `https://github.com/${i.repo}${i.sourceDir ? '/tree/main/' + i.sourceDir : ''}` : i.installPath,
    downloadUrl: i.installPath,
    version: i.version,
    liveChecked: i.live, // true or null (host not reachable from the scanner)
  };
  if (i.kind === 'exe') {
    programs.push({ ...base, install: { method: 'exe', url: i.installPath, args: '/S', note: 'electron-builder NSIS, per-user' },
      detect: { registryName: i.registryName } });
  } else if (i.kind === 'apk') {
    programs.push({ ...base, install: { method: 'download', url: i.installPath, note: 'Android package: saved to Downloads for the phone' },
      detect: { downloadedFile: i.installPath.split('/').pop() } });
  } else {
    programs.push({ ...base, install: { method: 'web-shortcut', url: i.installPath,
      note: 'Creates Start menu and desktop shortcuts that open the site in its own app window (Edge --app)' },
      detect: { shortcut: i.id } });
  }
}

const catalog = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  sections: [
    { id: 'crispin', label: { en: 'My software', he: 'התוכנות שלי' } },
    { id: 'essentials', label: { en: 'Recommended for developers', he: 'מומלצות למפתחים' } },
  ],
  categories,
  programs,
};
writeFileSync(new URL('../data/catalog.json', import.meta.url), JSON.stringify(catalog, null, 2) + '\n');
const count = (s) => programs.filter((p) => p.section === s).length;
console.log(`catalog.json: ${programs.length} programs (essentials ${count('essentials')}, crispin ${count('crispin')})`);
if (rejected.length) console.log('left out (winget id not verified):', rejected.join(', '));
