'use client';
import { useEffect, useState } from 'react';

export type SiteStatus =
  | { state: 'unconfigured' }
  | { state: 'checking' }
  | { state: 'online'; ms: number; checkedAt: number }
  | { state: 'offline'; checkedAt: number };

const TTL = 60_000;
const cache = new Map<string, { at: number; promise: Promise<SiteStatus> }>();

/**
 * Real reachability check from the browser. Uses no-cors, so we learn only
 * "the server answered" and how long it took, not the HTTP status code.
 */
export function checkStatus(url: string, force = false): Promise<SiteStatus> {
  if (!url) return Promise.resolve({ state: 'unconfigured' });
  const hit = cache.get(url);
  if (!force && hit && Date.now() - hit.at < TTL) return hit.promise;

  const promise = (async (): Promise<SiteStatus> => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    const t0 = performance.now();
    try {
      await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ctl.signal });
      return { state: 'online', ms: Math.round(performance.now() - t0), checkedAt: Date.now() };
    } catch {
      return { state: 'offline', checkedAt: Date.now() };
    } finally {
      clearTimeout(timer);
    }
  })();
  cache.set(url, { at: Date.now(), promise });
  return promise;
}

export function useSiteStatus(url: string) {
  const [status, setStatus] = useState<SiteStatus>(url ? { state: 'checking' } : { state: 'unconfigured' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    if (!url) {
      setStatus({ state: 'unconfigured' });
      return;
    }
    setStatus({ state: 'checking' });
    checkStatus(url, tick > 0).then((s) => alive && setStatus(s));
    return () => {
      alive = false;
    };
  }, [url, tick]);
  return { status, refresh: () => setTick((t) => t + 1) };
}

export const STATUS_LABEL: Record<SiteStatus['state'], string> = {
  unconfigured: 'לא מחובר',
  checking: 'בודק…',
  online: 'פעיל',
  offline: 'לא זמין',
};

export const STATUS_COLOR: Record<SiteStatus['state'], string> = {
  unconfigured: '#64748b',
  checking: '#eab308',
  online: '#22c55e',
  offline: '#ef4444',
};
