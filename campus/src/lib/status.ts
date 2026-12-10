'use client';
import { useEffect } from 'react';
import { create } from 'zustand';

/**
 * What a check really learned about a site:
 * - ok / fault: the site is on the campus's own host, so the real HTTP code is readable.
 * - answered:   another host; the browser only learns that the server replied (no code).
 * - offline:    no reply before the timeout (or a network error).
 */
export type SiteStatus =
  | { state: 'unconfigured' }
  | { state: 'checking'; waking?: boolean }
  | { state: 'ok'; ms: number; code: number; checkedAt: number }
  | { state: 'fault'; ms: number; code: number; checkedAt: number }
  | { state: 'answered'; ms: number; checkedAt: number }
  | { state: 'offline'; checkedAt: number; waking?: boolean };

export type StatusState = SiteStatus['state'];

const TTL = 60_000;
const MAX_PARALLEL = 6;
const TIMEOUT = 8_000;
/** Free hosts that sleep when idle can take half a minute to wake up. */
const SLEEPY_TIMEOUT = 35_000;

export function isSleepyUrl(url: string) {
  try {
    return /(^|\.)onrender\.com$/.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

function isSameOrigin(url: string) {
  try {
    return typeof window !== 'undefined' && new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

interface StatusStore {
  results: Record<string, SiteStatus>;
}

/** One shared table of results: every badge, sign and the health board read from it. */
export const useStatusStore = create<StatusStore>(() => ({ results: {} }));

const setResult = (url: string, s: SiteStatus) => useStatusStore.setState((st) => ({ results: { ...st.results, [url]: s } }));

// ---- a small queue so a page with 60+ sites never has more than MAX_PARALLEL requests in flight
const queue: (() => Promise<void>)[] = [];
let running = 0;
const inflight = new Set<string>();
const startedAt = new Map<string, number>();

function pump() {
  while (running < MAX_PARALLEL && queue.length) {
    const job = queue.shift()!;
    running++;
    job().finally(() => {
      running--;
      pump();
    });
  }
}

async function probe(url: string): Promise<SiteStatus> {
  const sleepy = isSleepyUrl(url);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), sleepy ? SLEEPY_TIMEOUT : TIMEOUT);
  const t0 = performance.now();
  try {
    if (isSameOrigin(url)) {
      // Same host: a normal request, so the real status code is visible (404 after a broken deploy = fault).
      let res = await fetch(url, { method: 'HEAD', cache: 'no-store', signal: ctl.signal });
      if (res.status === 405 || res.status === 501) res = await fetch(url, { cache: 'no-store', signal: ctl.signal });
      const ms = Math.round(performance.now() - t0);
      const checkedAt = Date.now();
      return res.ok ? { state: 'ok', ms, code: res.status, checkedAt } : { state: 'fault', ms, code: res.status, checkedAt };
    }
    // Other hosts: no-cors only tells us the server replied, not with what.
    await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ctl.signal });
    return { state: 'answered', ms: Math.round(performance.now() - t0), checkedAt: Date.now() };
  } catch {
    return { state: 'offline', checkedAt: Date.now(), waking: sleepy || undefined };
  } finally {
    clearTimeout(timer);
  }
}

function isFresh(s: SiteStatus | undefined) {
  return !!s && 'checkedAt' in s && Date.now() - s.checkedAt < TTL;
}

/** Queues a check (deduplicated). `force` re-checks even a fresh result. */
export function requestCheck(url: string, force = false) {
  if (!url || inflight.has(url)) return;
  if (!force && isFresh(useStatusStore.getState().results[url])) return;
  inflight.add(url);
  startedAt.set(url, Date.now());
  setResult(url, { state: 'checking', waking: isSleepyUrl(url) || undefined });
  queue.push(async () => {
    try {
      setResult(url, await probe(url));
    } finally {
      inflight.delete(url);
    }
  });
  pump();
}

export function recheckAll(urls: string[]) {
  for (const u of new Set(urls.filter(Boolean))) requestCheck(u, true);
}

export function getStatus(results: Record<string, SiteStatus>, url: string): SiteStatus {
  if (!url) return { state: 'unconfigured' };
  return results[url] ?? { state: 'checking', waking: isSleepyUrl(url) || undefined };
}

export function useSiteStatus(url: string) {
  const status = useStatusStore((s) => getStatus(s.results, url));
  useEffect(() => {
    requestCheck(url);
  }, [url]);
  return { status, refresh: () => requestCheck(url, true) };
}

export const STATUS_LABEL: Record<StatusState, string> = {
  unconfigured: 'לא מחובר',
  checking: 'בודק…',
  ok: 'תקין',
  fault: 'תקלה',
  answered: 'השרת ענה',
  offline: 'לא זמין',
};

/** Longer explanation of what each state means (tooltips and the health board). */
export const STATUS_HINT: Record<StatusState, string> = {
  unconfigured: 'אין כתובת לאתר, לכן לא נבדק.',
  checking: 'הבדיקה רצה.',
  ok: 'האתר ענה עם קוד תקין (נבדק ישירות, באותו שרת של הקמפוס).',
  fault: 'האתר ענה עם קוד שגיאה, למשל עמוד שלא נמצא אחרי פריסה שבורה.',
  answered: 'שרת חיצוני ענה. הדפדפן לא מראה את קוד התשובה, לכן אין כאן אישור שהעמוד תקין.',
  offline: 'לא התקבלה תשובה בזמן, או שאין חיבור.',
};

export const STATUS_COLOR: Record<StatusState, string> = {
  unconfigured: '#64748b',
  checking: '#eab308',
  ok: '#22c55e',
  fault: '#ef4444',
  answered: '#38bdf8',
  offline: '#f97316',
};

/** Short text: state plus what was measured ("תקין · 120ms", "תקלה · 404"). */
export function statusText(s: SiteStatus) {
  switch (s.state) {
    case 'ok':
      return `${STATUS_LABEL.ok} · ${s.ms}ms`;
    case 'fault':
      return `${STATUS_LABEL.fault} · ${s.code}`;
    case 'answered':
      return `${STATUS_LABEL.answered} · ${s.ms}ms`;
    case 'checking':
      return s.waking ? 'בודק… (השרת אולי מתעורר)' : STATUS_LABEL.checking;
    default:
      return STATUS_LABEL[s.state];
  }
}

/** A site that answered in a way we can trust or at least accept (green/blue). */
export function isUp(s: SiteStatus) {
  return s.state === 'ok' || s.state === 'answered';
}
