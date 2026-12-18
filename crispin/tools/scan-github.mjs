#!/usr/bin/env node
// Scans the owner's GitHub (repositories, GitHub Pages sites, the SPIDER portfolio
// list and the desktop/Android release assets) and writes data/inventory.json.
//
//   node tools/scan-github.mjs --owner devopsdevopshaim-wq --hub ../../devops-hub [--no-live]
//
// --hub is a local clone of the repository that holds portfolio/projects.json and
// the desktop apps (desktop/, cad-desktop/). Repository metadata comes from the
// GitHub search API through the `gh` CLI when it is installed, otherwise from the
// public REST API. Every site URL and release asset is probed with a GET/HEAD
// unless --no-live is given. Nothing is installed or written outside data/.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const owner = arg('--owner', 'devopsdevopshaim-wq');
const hub = arg('--hub');
const checkLive = !process.argv.includes('--no-live');
if (!hub || !existsSync(join(hub, 'portfolio/projects.json'))) {
  console.error('usage: scan-github.mjs --owner <user> --hub <clone with portfolio/projects.json>');
  process.exit(2);
}
const PUBLISHER = 'Haim Krispin';
const pagesBase = `https://${owner}.github.io`;
const releaseBase = `https://github.com/${owner}/devops-hub/releases/download`;

// ---------- 1. repositories ----------
function listRepos() {
  const q = `search/repositories?q=${encodeURIComponent('user:' + owner)}&per_page=100`;
  try {
    return JSON.parse(execFileSync('gh', ['api', '-X', 'GET', q], { encoding: 'utf8' })).items;
  } catch {
    return null; // fall back to fetch below
  }
}
let repos = listRepos();
if (!repos) {
  const r = await fetch(`https://api.github.com/search/repositories?q=user:${owner}&per_page=100`);
  repos = (await r.json()).items || [];
}
const repoByName = Object.fromEntries(repos.map((r) => [r.name, r]));

// ---------- 2. sites from the SPIDER portfolio ----------
let portfolio = JSON.parse(readFileSync(join(hub, 'portfolio/projects.json'), 'utf8'));
portfolio = Array.isArray(portfolio) ? portfolio : portfolio.projects;

function sourceOf(url) {
  if (!url) return 'repo-only';
  const h = new URL(url).hostname;
  if (h.endsWith('.github.io')) return 'github-pages';
  if (h.endsWith('.vercel.app')) return 'vercel';
  if (h.endsWith('.onrender.com')) return 'render';
  return 'external';
}

const items = [];
for (const p of portfolio) {
  const repo = p.repo ? repoByName[p.repo] : null;
  let url = p.url || null;
  if (!url && repo?.has_pages) url = `${pagesBase}/${repo.name}/`;
  if (!url && repo?.homepage) url = repo.homepage;
  items.push({
    id: p.id,
    name: p.title,
    kind: 'web',
    version: null,
    updated: repo?.pushed_at ?? null,
    publisher: PUBLISHER,
    category: p.category || 'other',
    featured: !!p.featured,
    icon: p.icon || null,
    description: p.desc || '',
    installPath: url,
    installSource: sourceOf(url),
    repo: p.repo ? `${owner}/${p.repo}` : null,
    repoPrivate: repo ? repo.private : null,
    language: repo?.language ?? null,
    tech: p.tech || [],
  });
}

// Sites that live in this repository but are not in the portfolio yet.
const extras = [
  { id: 'digital-campus-3d', name: 'קמפוס דיגיטלי — מערכת ניהול תלת־ממדית', icon: '🏙️', category: 'web',
    description: 'כל האתרים כבניינים בקמפוס תלת־ממדי: בניין = אתר, חדר = לשונית.', path: '3d/', repo: 'project-2026-01-19' },
];
for (const e of extras) {
  if (items.some((i) => i.id === e.id)) continue;
  const url = `${pagesBase}/${e.repo}/${e.path}`;
  items.push({ id: e.id, name: e.name, kind: 'web', version: null, updated: repoByName[e.repo]?.pushed_at ?? null,
    publisher: PUBLISHER, category: e.category, featured: false, icon: e.icon, description: e.description,
    installPath: url, installSource: 'github-pages', repo: `${owner}/${e.repo}`, repoPrivate: false,
    language: repoByName[e.repo]?.language ?? null, tech: [] });
}

// ---------- 3. desktop and Android programs (GitHub Releases) ----------
const pkgVersion = (dir) => { try { return JSON.parse(readFileSync(join(hub, dir, 'package.json'), 'utf8')).version; } catch { return null; } };
const programs = [
  { id: 'frame-studio-desktop', name: 'Frame Studio (אופטימוס למחשב)', kind: 'exe', icon: '🖼️', category: 'desktop',
    description: 'הסטודיו של פריים מגנטים כתוכנת Windows שעובדת גם בלי אינטרנט.',
    asset: 'desktop-latest/FrameStudio-Setup.exe', version: pkgVersion('desktop'), registryName: 'Frame Studio', sourceDir: 'desktop' },
  { id: 'harat-cad-desktop', name: 'Harat CAD (חרט — סטודיו CAD/CAM)', kind: 'exe', icon: '🛠️', category: 'desktop',
    description: 'סטודיו CAD ו-CAM למחשב: קבצי STEP, חישובי CNC ושליחה למכונה, בלי אינטרנט.',
    asset: 'harat-latest/HaratCAD-Setup.exe', version: pkgVersion('cad-desktop'), registryName: 'Harat CAD', sourceDir: 'cad-desktop' },
  { id: 'optimus-android', name: 'Optimus לאנדרואיד', kind: 'apk', icon: '📱', category: 'mobile',
    description: 'אפליקציית אנדרואיד של סטודיו אופטימוס (TWA).', asset: 'android-latest/Optimus.apk', version: null, sourceDir: 'android-optimus' },
  { id: 'optimus-screen-android', name: 'Optimus Screen לאנדרואיד', kind: 'apk', icon: '🖥️', category: 'mobile',
    description: 'אפליקציית מסך לאנדרואיד.', asset: 'screen-latest/OptimusScreen.apk', version: null, sourceDir: 'screen-app' },
];
for (const p of programs) {
  items.push({ id: p.id, name: p.name, kind: p.kind, version: p.version, updated: repoByName['devops-hub']?.pushed_at ?? null,
    publisher: PUBLISHER, category: p.category, featured: p.kind === 'exe', icon: p.icon, description: p.description,
    installPath: `${releaseBase}/${p.asset}`, installSource: 'github-release', repo: `${owner}/devops-hub`,
    sourceDir: p.sourceDir, registryName: p.registryName ?? null, repoPrivate: false, language: 'JavaScript', tech: [] });
}

// ---------- 4. liveness ----------
async function probe(url) {
  try {
    const r = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(20000) });
    if (r.status === 405) return (await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000) })).ok;
    return r.ok;
  } catch {
    return null; // unreachable from this network: unknown, not dead
  }
}
if (checkLive) {
  await Promise.all(items.map(async (i) => { i.live = i.installPath ? await probe(i.installPath) : false; }));
} else {
  for (const i of items) i.live = null;
}

// ---------- 5. write ----------
const byCategory = {};
for (const i of items) (byCategory[i.category] ??= []).push(i.id);
const inventory = {
  generatedAt: new Date().toISOString(),
  source: { owner, portfolio: `${owner}/devops-hub:portfolio/projects.json`, repositories: repos.length },
  note: 'Inventory of the owner\'s own software on GitHub (sites, desktop programs, Android apps). ' +
        'live=true: answered 2xx; false: error/404; null: host not reachable from the scanning network.',
  summary: {
    total: items.length,
    live: items.filter((i) => i.live === true).length,
    unknown: items.filter((i) => i.live === null).length,
    down: items.filter((i) => i.live === false).length,
  },
  categories: byCategory,
  repositoriesWithoutListing: repos.filter((r) => !items.some((i) => i.repo === `${owner}/${r.name}`)).map((r) => r.name),
  items,
};
writeFileSync(new URL('../data/inventory.json', import.meta.url), JSON.stringify(inventory, null, 2) + '\n');
console.log(`inventory.json: ${items.length} items, live ${inventory.summary.live}, unknown ${inventory.summary.unknown}, down ${inventory.summary.down}`);
