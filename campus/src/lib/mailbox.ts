'use client';
import { create } from 'zustand';
import { matonBase, matonKey } from './digest';

/**
 * The owner's mailbox in the campus: Gmail folders (labels) with their counts, the latest
 * mail in a folder, and Google storage. Read straight from Gmail/Drive in the browser
 * through Maton, with the key this device was connected with; nothing is stored or sent
 * anywhere else.
 */

export interface Folder {
  id: string;
  name: string;
  total: number;
  unread: number;
  system: boolean;
}
export interface Mail {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  snippet: string;
  date: number;
  unread: boolean;
}
export interface Storage {
  limit: number;
  usage: number;
  drive: number;
}

/** System folders worth showing, in this order, with Hebrew names. */
const SYSTEM: Record<string, string> = {
  INBOX: 'תיבת הדואר הנכנס',
  STARRED: 'מסומנים בכוכב',
  SENT: 'נשלחו',
  SPAM: 'ספאם',
};

async function call(path: string) {
  const key = matonKey();
  if (!key) throw new Error('nokey');
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(`${matonBase()}/${path}`, { headers: { Authorization: `Bearer ${key}` } });
    if (r.status === 401 || r.status === 403) throw new Error('badkey');
    if (r.ok) return r.json();
    // rate limited: back off and try again
    await new Promise((res) => setTimeout(res, 800 * (attempt + 1)));
  }
  throw new Error('unavailable');
}
const gmail = (p: string) => call(`google-mail/gmail/v1/users/me/${p}`);

type Status = 'idle' | 'loading' | 'ready' | 'nokey' | 'error';

interface MailState {
  open: boolean;
  status: Status;
  folders: Folder[];
  storage: Storage | null;
  current: string | null;
  mails: Mail[];
  listing: boolean;
  setOpen: (v: boolean) => void;
  load: () => Promise<void>;
  select: (id: string) => Promise<void>;
}

export const useMailbox = create<MailState>((set, get) => ({
  open: false,
  status: 'idle',
  folders: [],
  storage: null,
  current: null,
  mails: [],
  listing: false,
  setOpen: (v) => {
    set({ open: v });
    if (v && get().status !== 'ready') get().load();
  },
  load: async () => {
    if (!matonKey()) return set({ status: 'nokey' });
    set({ status: 'loading' });
    try {
      const { labels } = (await gmail('labels')) as { labels: { id: string; name: string; type: string }[] };
      const wanted = labels.filter((l) => l.type === 'user' || l.id in SYSTEM);
      // details (counts) a few at a time, to stay inside the API's rate limit
      const folders: Folder[] = [];
      for (let i = 0; i < wanted.length; i += 4) {
        const batch = await Promise.all(wanted.slice(i, i + 4).map((l) => gmail(`labels/${l.id}`)));
        for (const d of batch) {
          folders.push({
            id: d.id,
            name: SYSTEM[d.id] ?? String(d.name).replace(/‏/g, '').trim(),
            total: d.messagesTotal ?? 0,
            unread: d.messagesUnread ?? 0,
            system: d.id in SYSTEM,
          });
        }
      }
      const order = Object.keys(SYSTEM);
      folders.sort((a, b) => (a.system !== b.system ? (a.system ? -1 : 1) : a.system ? order.indexOf(a.id) - order.indexOf(b.id) : b.total - a.total));
      set({ folders: folders.filter((f) => f.system || f.total > 0), status: 'ready' });
      call('google-drive/drive/v3/about?fields=storageQuota')
        .then((d) => {
          const q = d.storageQuota;
          set({ storage: { limit: Number(q.limit), usage: Number(q.usage), drive: Number(q.usageInDrive) } });
        })
        .catch(() => {});
      if (!get().current) get().select('INBOX');
    } catch (e) {
      set({ status: (e as Error).message === 'nokey' || (e as Error).message === 'badkey' ? 'nokey' : 'error' });
    }
  },
  select: async (id) => {
    set({ current: id, listing: true, mails: [] });
    try {
      const list = await gmail(`messages?labelIds=${encodeURIComponent(id)}&maxResults=25`);
      const ids = ((list.messages ?? []) as { id: string }[]).map((m) => m.id);
      const mails: Mail[] = [];
      for (let i = 0; i < ids.length; i += 5) {
        const batch = await Promise.all(ids.slice(i, i + 5).map((m) => gmail(`messages/${m}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`)));
        for (const d of batch) {
          const h = Object.fromEntries((d.payload?.headers ?? []).map((x: { name: string; value: string }) => [x.name, x.value]));
          mails.push({
            id: d.id,
            threadId: d.threadId,
            from: String(h.From ?? '').replace(/<[^>]+>/, '').replace(/"/g, '').trim() || String(h.From ?? ''),
            subject: h.Subject ?? '(ללא נושא)',
            snippet: d.snippet ?? '',
            date: Number(d.internalDate),
            unread: (d.labelIds ?? []).includes('UNREAD'),
          });
        }
        if (get().current !== id) return; // the viewer moved on to another folder
        set({ mails: [...mails] });
      }
    } catch {
      /* keep what was listed */
    }
    if (get().current === id) set({ listing: false });
  },
}));
