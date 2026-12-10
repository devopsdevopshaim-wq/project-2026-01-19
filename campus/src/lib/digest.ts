'use client';
import { create } from 'zustand';

/**
 * The morning digest in the campus. The site is public, so the digest is published only
 * encrypted (AES-256-GCM, key from a passphrase with PBKDF2-SHA256): see
 * scripts/publish-digest.mjs and .github/workflows/digest.yml. It is decrypted here, in the
 * owner's browser, with the passphrase they enter (optionally remembered on this device).
 */

export interface DigestItem {
  title: string;
  detail?: string;
  action?: string;
  url?: string;
}
export interface Digest {
  date_title: string;
  subject?: string;
  sentAt?: number;
  today_alert?: { time: string; title: string; note?: string; url?: string } | null;
  stats: { received: number; unread: number; spam: number; urgent: number; suspicious: number; events_today: number };
  urgent: DigestItem[];
  important: DigestItem[];
  fyi?: DigestItem[];
  calendar: {
    today: { time: string; title: string; where?: string; url?: string }[];
    tomorrow: { time: string; title: string; where?: string; url?: string }[];
    week: { date: string; time: string; title: string }[];
    pending_invites?: { when: string; title: string; from: string; url?: string }[];
  };
  people: { name: string; email: string; subject: string; url?: string }[];
  senders: { name: string; domain: string; count: number }[];
  routing: { label: string; count: number; status?: string }[];
  routing_note?: string;
  security: { red: { from: string; subject: string; reason: string; url?: string }[]; orange: { from: string; subject: string; reason: string; url?: string }[]; green: number; note?: string };
}

interface Encrypted {
  v: number;
  iterations: number;
  salt: string;
  iv: string;
  data: string;
  published: number;
}

const URL_ = 'https://raw.githubusercontent.com/devopsdevopshaim-wq/project-2026-01-19/digest-data/digest.enc.json';
const LS = 'campus.digest.pass';

type Status = 'loading' | 'none' | 'locked' | 'wrong' | 'ready' | 'error' | 'badkey';

interface DigestState {
  status: Status;
  data: Digest | null;
  /** The last reports (newest first) when read straight from Gmail. */
  history: Digest[];
  /** Where the data came from: the owner's Gmail (live) or the published encrypted copy. */
  source: 'gmail' | 'file' | null;
  published: number | null;
  open: boolean;
  setOpen: (v: boolean) => void;
  select: (i: number) => void;
  unlock: (pass: string, remember: boolean) => Promise<boolean>;
  /** Connect this browser to Gmail through Maton (the key stays in this browser only). */
  connect: (key: string) => Promise<boolean>;
  lock: () => void;
  load: () => Promise<void>;
}

const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function decrypt(file: Encrypted, pass: string): Promise<Digest> {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(file.salt), iterations: file.iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(file.iv) }, key, unb64(file.data));
  return JSON.parse(new TextDecoder().decode(plain));
}

let file: Encrypted | null = null;
const MATON_LS = 'campus.digest.maton';
const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* private mode: works for this visit only */
  }
};
const stored = () => read(LS);

// personal links: …/3d/#maton=<key> connects this device to Gmail, …/3d/#key=<passphrase> unlocks the
// encrypted copy. Each is stored on the device once and removed from the address bar right away.
if (typeof window !== 'undefined') {
  const m = window.location.hash.match(/^#(maton|key)=(.+)$/);
  if (m) {
    write(m[1] === 'maton' ? MATON_LS : LS, decodeURIComponent(m[2]));
    // the framework's router restores the URL it loaded with, so clear the link once it has started
    const clear = () => {
      if (/^#(maton|key)=/.test(window.location.hash)) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    };
    clear();
    [0, 500, 2000, 6000].forEach((t) => setTimeout(clear, t));
  }
}

/** The Maton key this device was connected with (null when not connected). */
export function matonKey() {
  return read(MATON_LS);
}
/** Maton gateway base (?matonBase=<host> points elsewhere, used by the end-to-end test). */
export function matonBase() {
  return new URLSearchParams(location.search).get('matonBase') || 'https://gateway.maton.ai';
}

/** A link that connects another device (e.g. the phone) without typing: open it there once. */
export function personalLink() {
  const k = read(MATON_LS);
  return k ? `${window.location.origin}${window.location.pathname}#maton=${encodeURIComponent(k)}` : null;
}

/**
 * Reads the last daily reports straight from the owner's Gmail, in their browser, through
 * Maton's gateway (it allows browser requests). The reports carry their data embedded as
 * <!--DIGEST:base64(json)-->, so nothing is ever published anywhere.
 */
async function fromGmail(key: string): Promise<Digest[]> {
  // ?matonBase=<host> points at another Maton host (used by the end-to-end test)
  const base = new URLSearchParams(location.search).get('matonBase') || 'https://gateway.maton.ai';
  const G = `${base}/google-mail/gmail/v1/users/me`;
  const get = async (path: string) => {
    const r = await fetch(`${G}/${path}`, { headers: { Authorization: `Bearer ${key}` } });
    if (r.status === 401 || r.status === 403) throw new Error('badkey');
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  };
  const q = encodeURIComponent('from:me to:me subject:"הדו״ח היומי" newer_than:14d');
  const list = await get(`messages?q=${q}&maxResults=10`);
  const b64 = (d: string) => new TextDecoder().decode(Uint8Array.from(atob(d.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
  type Part = { mimeType?: string; body?: { data?: string }; parts?: Part[] };
  const html = (p: Part): string => {
    if (p.mimeType === 'text/html' && p.body?.data) return b64(p.body.data);
    for (const c of p.parts ?? []) {
      const h = html(c);
      if (h) return h;
    }
    return '';
  };
  const msgs = await Promise.all(((list.messages ?? []) as { id: string }[]).slice(0, 8).map((m) => get(`messages/${m.id}?format=full`)));
  const out: Digest[] = [];
  for (const m of msgs) {
    const hit = html(m.payload).match(/<!--DIGEST:([A-Za-z0-9+/=]+)-->/);
    if (!hit) continue;
    try {
      out.push({ ...(JSON.parse(b64(hit[1])) as Digest), sentAt: Number(m.internalDate) });
    } catch {
      /* a malformed report: skip it */
    }
  }
  return out.sort((x, y) => (y.sentAt ?? 0) - (x.sentAt ?? 0));
}

export const useDigest = create<DigestState>((set, get) => ({
  status: 'loading',
  data: null,
  history: [],
  source: null,
  published: null,
  open: false,
  setOpen: (v) => set({ open: v }),
  select: (i) => set((s) => (s.history[i] ? { data: s.history[i] } : {})),
  load: async () => {
    const key = read(MATON_LS);
    if (key) {
      try {
        const hist = await fromGmail(key);
        if (hist.length) return set({ status: 'ready', data: hist[0], history: hist, source: 'gmail' });
      } catch (e) {
        if ((e as Error).message === 'badkey') return set({ status: 'badkey', source: null });
      }
    }
    try {
      // ?digest=<url> points at another copy (used by the end-to-end test)
      const src = new URLSearchParams(location.search).get('digest') || URL_;
      const r = await fetch(`${src}?t=${Math.floor(Date.now() / 300000)}`, { cache: 'no-store' });
      if (r.status === 404) return set({ status: 'none' });
      if (!r.ok) throw new Error(String(r.status));
      file = (await r.json()) as Encrypted;
      set({ published: file.published });
      const pass = stored();
      if (pass && (await get().unlock(pass, true))) return;
      set({ status: 'locked' });
    } catch {
      set({ status: 'error' });
    }
  },
  connect: async (key) => {
    const k = key.trim();
    if (!k) return false;
    try {
      const hist = await fromGmail(k);
      write(MATON_LS, k);
      if (hist.length) set({ status: 'ready', data: hist[0], history: hist, source: 'gmail' });
      else set({ status: 'none', source: 'gmail' });
      return true;
    } catch {
      set({ status: 'badkey' });
      return false;
    }
  },
  unlock: async (pass, remember) => {
    if (!file) return false;
    try {
      const data = await decrypt(file, pass);
      if (remember) write(LS, pass);
      set({ data, history: [data], status: 'ready', source: 'file' });
      return true;
    } catch {
      set({ status: 'wrong' });
      return false;
    }
  },
  lock: () => {
    write(LS, null);
    write(MATON_LS, null);
    set({ data: null, history: [], source: null, status: file ? 'locked' : 'none' });
  },
}));
