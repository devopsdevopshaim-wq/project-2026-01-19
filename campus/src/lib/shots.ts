'use client';
import { useEffect, useState } from 'react';

/* ---------- screenshots (weekly, by .github/workflows/site-shots.yml, on the 'site-shots' branch) ---------- */

const SHOTS = 'https://raw.githubusercontent.com/devopsdevopshaim-wq/project-2026-01-19/site-shots/';
export interface Shot {
  file: string;
  at: string;
  /** false: this week's attempt failed, the picture is from an earlier week */
  ok: boolean;
}
/** ?shotsBase= points at another copy (tests). */
const shotsBase = () => (typeof location === 'undefined' ? SHOTS : new URLSearchParams(location.search).get('shotsBase') || SHOTS);

export function useShots() {
  const [shots, setShots] = useState<{ base: string; v: string; shots: Record<string, Shot> } | null>(null);
  useEffect(() => {
    const base = shotsBase();
    fetch(base + 'shots.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.shots && setShots({ base, v: String(Date.parse(d.updated) || 0), shots: d.shots }))
      .catch(() => {});
  }, []);
  return shots;
}


/** The address of a site's screenshot, or undefined when it has none. */
export function shotUrl(shots: ReturnType<typeof useShots>, key: string) {
  const s = shots?.shots[key];
  return s ? `${shots!.base}${s.file}?v=${shots!.v}` : undefined;
}
