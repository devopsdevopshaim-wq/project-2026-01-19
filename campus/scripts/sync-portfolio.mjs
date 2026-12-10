/**
 * Pulls the SPIDER portfolio (devops-hub/portfolio/projects.json) into
 * src/data/portfolio.json, so every project in SPIDER becomes a building.
 * Runs before every build. If the network is unavailable the committed copy is kept.
 * Private projects are never copied: the campus is a public page.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = 'https://raw.githubusercontent.com/devopsdevopshaim-wq/devops-hub/main/portfolio/projects.json';
/**
 * Normalises characters the 3D label font does not contain (hyphen variants, soft hyphen,
 * zero-width marks). A missing glyph would make the text renderer fetch a fallback font
 * from a CDN, which the campus must never do.
 */
const clean = (t) =>
  String(t ?? '')
    .replace(/[\u2010-\u2012\u2212]/g, '-')
    .replace(/[\u00AD\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '')
    .trim();

const out = join(dirname(fileURLToPath(import.meta.url)), '../src/data/portfolio.json');

try {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  const r = await fetch(SOURCE, { signal: ctl.signal });
  clearTimeout(t);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const d = await r.json();
  const owner = d.owner || 'devopsdevopshaim-wq';
  /**
   * The address SPIDER itself opens: an explicit https `url`, or else the project's GitHub Pages
   * site built from `repo` (+ `start` page). Same rule as SPIDER's cards and its link check, so a
   * project that is live in SPIDER is never shown as "under construction" in the campus.
   */
  const addressOf = (p) => {
    if (typeof p.url === 'string' && p.url.startsWith('https://')) return p.url;
    if (p.private || p.localhost || typeof p.repo !== 'string' || !/^[\w.-]+$/.test(p.repo)) return '';
    return `https://${owner}.github.io/${p.repo}/${p.start ? encodeURIComponent(p.start) : ''}`;
  };
  const projects = (d.projects ?? [])
    .filter((p) => !p.private)
    .map((p) => ({
      id: String(p.id),
      title: clean(p.title ?? p.id),
      desc: clean(p.desc),
      category: String(p.category ?? 'other'),
      url: addressOf(p),
      features: Array.isArray(p.features) ? p.features.map(clean).slice(0, 4) : [],
      tech: Array.isArray(p.tech) ? p.tech.map(clean).slice(0, 6) : [],
    }));
  const categories = Object.fromEntries(Object.entries(d.categories ?? {}).map(([k, v]) => [k, clean(v)]));
  const data = { syncedFrom: SOURCE, categories, projects };
  const next = JSON.stringify(data, null, 1) + '\n';
  let prev = '';
  try {
    prev = readFileSync(out, 'utf8');
  } catch {}
  if (prev !== next) writeFileSync(out, next);
  console.log(`✓ portfolio: ${projects.length} projects (${(d.projects ?? []).length - projects.length} private skipped)${prev === next ? ', unchanged' : ', updated'}`);
} catch (e) {
  console.warn(`⚠ portfolio sync skipped (${e.message}); using the committed copy.`);
}
