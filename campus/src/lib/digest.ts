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

type Status = 'loading' | 'none' | 'locked' | 'wrong' | 'ready' | 'error';

interface DigestState {
  status: Status;
  data: Digest | null;
  published: number | null;
  open: boolean;
  setOpen: (v: boolean) => void;
  unlock: (pass: string, remember: boolean) => Promise<boolean>;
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
const stored = () => {
  try {
    return localStorage.getItem(LS);
  } catch {
    return null;
  }
};

export const useDigest = create<DigestState>((set, get) => ({
  status: 'loading',
  data: null,
  published: null,
  open: false,
  setOpen: (v) => set({ open: v }),
  load: async () => {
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
  unlock: async (pass, remember) => {
    if (!file) return false;
    try {
      const data = await decrypt(file, pass);
      try {
        if (remember) localStorage.setItem(LS, pass);
      } catch {
        /* private mode: unlocked for this visit only */
      }
      set({ data, status: 'ready' });
      return true;
    } catch {
      set({ status: 'wrong' });
      return false;
    }
  },
  lock: () => {
    try {
      localStorage.removeItem(LS);
    } catch {
      /* nothing stored */
    }
    set({ data: null, status: file ? 'locked' : 'none' });
  },
}));
