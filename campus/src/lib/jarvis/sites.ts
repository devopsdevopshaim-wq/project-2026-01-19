import { placedBuildings } from '../layout';
import { getStatus, requestCheck, statusText, useStatusStore } from '../status';

/**
 * What Jarvis knows about the owner's sites: every campus building (name, purpose, rooms, address) with its
 * live status from the status board, and, for sites served from this same origin (GitHub Pages), what the
 * page itself says (title, description, headings, opening text), read in this browser.
 */
export interface SiteInfo {
  id: string;
  name: string;
  color: string;
  url: string;
  tagline: string;
  status: string;
  up: boolean | null;
}

export function siteList(): SiteInfo[] {
  const results = useStatusStore.getState().results;
  return placedBuildings.map((p) => {
    const s = p.def.url ? getStatus(results, p.def.url) : { state: 'unconfigured' as const };
    return {
      id: p.def.id,
      name: p.def.name,
      color: p.def.color,
      url: p.def.url ?? '',
      tagline: p.def.tagline ?? '',
      status: statusText(s),
      up: s.state === 'ok' || s.state === 'answered' ? true : s.state === 'fault' || s.state === 'offline' ? false : null,
    };
  });
}

/** Starts a live check of every site (the status board's own checker; results arrive in a few seconds). */
export function checkAllSites() {
  for (const p of placedBuildings) if (p.def.url) requestCheck(p.def.url);
}

/** A short catalogue for the language model. */
export function catalog() {
  return placedBuildings
    .map((p) => {
      const s = siteList().find((x) => x.id === p.def.id)!;
      const rooms = p.cells.map((c) => c.room.name).join(', ');
      return `[${p.def.id}] ${p.def.name}: ${p.def.tagline ?? ''}. כתובת: ${p.def.url || 'אין'}. מצב: ${s.status}. חדרים: ${rooms}`;
    })
    .join('\n');
}

const pageCache = new Map<string, string>();

/** What a page says, when it is on this origin (other origins block reading); '' otherwise. */
export async function readPage(url: string): Promise<string> {
  if (!url) return '';
  let u: URL;
  try {
    u = new URL(url, location.href);
  } catch {
    return '';
  }
  if (u.origin !== location.origin) return '';
  if (pageCache.has(u.href)) return pageCache.get(u.href)!;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(u.href, { signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) return '';
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    doc.querySelectorAll('script,style,noscript,svg').forEach((e) => e.remove());
    const desc = doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
    const heads = [...doc.querySelectorAll('h1,h2,h3')]
      .map((h) => h.textContent?.trim())
      .filter(Boolean)
      .slice(0, 15)
      .join(' | ');
    const body = (doc.body?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 1500);
    const text = `כותרת: ${doc.title}. תיאור: ${desc}. כותרות: ${heads}. תוכן: ${body}`;
    pageCache.set(u.href, text);
    return text;
  } catch {
    return '';
  }
}

/** Facts about the named sites (all when none are named), for a grounded answer. */
export async function gatherSites(ids: string[]) {
  const all = siteList();
  const chosen = ids.length ? all.filter((s) => ids.includes(s.id)) : all;
  const pages = await Promise.all(chosen.slice(0, 6).map((s) => readPage(s.url)));
  return {
    sites: chosen,
    facts: chosen
      .map((s, i) => `[${s.id}] ${s.name}: ${s.tagline}. מצב חי: ${s.status}.${pages[i] ? ` מה שכתוב באתר: ${pages[i]}` : ' (תוכן הדף לא נקרא: אתר בדומיין אחר)'}`)
      .join('\n\n'),
  };
}
