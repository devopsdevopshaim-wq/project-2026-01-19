"use client";
import { create } from "zustand";
import { matonBase, matonKey } from "./digest";

/**
 * The owner's Google accounts in the campus: Gmail folders and their latest mail, Drive
 * (storage and what takes it), and the coming two weeks of every calendar. Read straight
 * from Google in the browser through Maton, with the key this device was connected with;
 * nothing is stored or sent anywhere else. Every Google account connected in Maton shows
 * up as its own account here.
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
  trash: number;
}
export interface DriveFile {
  id: string;
  name: string;
  size: number;
  type: string;
  modified: number;
  link: string;
}
export interface DriveInfo {
  files: number;
  folders: number;
  partial: boolean;
  byType: { type: string; size: number; count: number }[];
  largest: DriveFile[];
  topFolders: { id: string; name: string; size: number; count: number }[];
  recent: DriveFile[];
}
export interface CalEvent {
  id: string;
  title: string;
  start: number;
  end: number;
  allDay: boolean;
  calendar: string;
  color: string;
  link: string;
  where: string;
}
export interface Account {
  email: string;
  mail?: string;
  drive?: string;
  calendar?: string;
}
export type View = "mail" | "drive" | "calendar";

/** System folders worth showing, in this order, with Hebrew names. */
const SYSTEM: Record<string, string> = {
  INBOX: "תיבת הדואר הנכנס",
  STARRED: "מסומנים בכוכב",
  SENT: "נשלחו",
  SPAM: "ספאם",
};

async function call(path: string, connection?: string) {
  const key = matonKey();
  if (!key) throw new Error("nokey");
  const headers: Record<string, string> = { Authorization: `Bearer ${key}` };
  if (connection) headers["Maton-Connection"] = connection;
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(`${matonBase()}/${path}`, { headers });
    if (r.status === 401 || r.status === 403) throw new Error("badkey");
    if (r.ok) return r.json();
    if (r.status === 400 || r.status === 404) throw new Error("unavailable");
    // rate limited: back off and try again
    await new Promise((res) => setTimeout(res, 800 * (attempt + 1)));
  }
  throw new Error("unavailable");
}

/** Maton's own API (the list of connected accounts) lives beside the gateway. */
const controlBase = () =>
  /gateway\.maton\.ai/.test(matonBase()) ? "https://api.maton.ai" : matonBase();

async function listAccounts(): Promise<Account[]> {
  const key = matonKey();
  const r = await fetch(`${controlBase()}/connections?status=ACTIVE`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!r.ok) throw new Error("unavailable");
  const { connections } = (await r.json()) as {
    connections: {
      connection_id: string;
      app: string;
      status: string;
      creation_time: string;
      last_updated_time: string;
      metadata?: { email?: string };
    }[];
  };
  const slot = {
    "google-mail": "mail",
    "google-drive": "drive",
    "google-calendar": "calendar",
  } as const;
  const byEmail = new Map<string, Account>();
  // newest first, so the most recently refreshed connection of an app wins
  for (const c of [...connections].sort((a, b) =>
    b.last_updated_time.localeCompare(a.last_updated_time),
  )) {
    const s = slot[c.app as keyof typeof slot];
    const email = c.metadata?.email;
    if (!s || !email || c.status !== "ACTIVE") continue;
    const acc = byEmail.get(email) ?? { email };
    acc[s] ??= c.connection_id;
    byEmail.set(email, acc);
  }
  // the account connected first (the owner's) leads; later ones follow in the order they joined
  const since = (email: string) =>
    connections
      .filter((c) => c.metadata?.email === email)
      .reduce((m, c) => (c.creation_time < m ? c.creation_time : m), "9");
  return [...byEmail.values()]
    .filter((a) => a.mail || a.drive || a.calendar)
    .sort((a, b) => since(a.email).localeCompare(since(b.email)));
}

const TYPE: [RegExp, string][] = [
  [/^video\//, "סרטונים"],
  [/^image\//, "תמונות"],
  [/^audio\//, "אודיו"],
  [/pdf$/, "PDF"],
  [/zip|rar|7z|tar|gzip|compressed/, "ארכיונים"],
  [/word|document|text\//, "מסמכים"],
  [/sheet|excel|csv/, "גיליונות"],
  [/presentation|powerpoint/, "מצגות"],
];
const typeOf = (mime: string) =>
  TYPE.find(([re]) => re.test(mime))?.[1] ?? "אחר";

type Status = "idle" | "loading" | "ready" | "nokey" | "error";
type Part<T> = {
  status: "idle" | "loading" | "ready" | "none" | "error";
  data: T | null;
};

interface MailState {
  open: boolean;
  view: View;
  status: Status;
  accounts: Account[];
  account: string | null;
  folders: Folder[];
  storage: Storage | null;
  current: string | null;
  mails: Mail[];
  listing: boolean;
  mailError: boolean;
  drive: Part<DriveInfo>;
  calendar: Part<CalEvent[]>;
  setOpen: (v: boolean) => void;
  setView: (v: View) => void;
  setAccount: (email: string) => void;
  load: () => Promise<void>;
  select: (id: string) => Promise<void>;
  loadDrive: () => Promise<void>;
  loadCalendar: () => Promise<void>;
}

export const useMailbox = create<MailState>((set, get) => {
  const acc = () => get().accounts.find((a) => a.email === get().account);
  /**
   * With accounts listed, every request names its connection; without, Maton picks the default.
   * Callers take the connection once, when they start, so switching account half way never sends
   * the rest of a load to the other account.
   */
  const conn = (s: "mail" | "drive" | "calendar") =>
    get().accounts.length ? acc()?.[s] : undefined;
  const has = (s: "mail" | "drive" | "calendar") =>
    !get().accounts.length || !!acc()?.[s];
  const mailer = (c: string | undefined) => (p: string) =>
    call(`google-mail/gmail/v1/users/me/${p}`, c);
  const stale = (email: string | null) => get().account !== email;

  const loadMail = async () => {
    const email = get().account;
    const gmail = mailer(conn("mail"));
    set({
      folders: [],
      mails: [],
      current: null,
      storage: null,
      mailError: false,
    });
    if (has("drive")) {
      call("google-drive/drive/v3/about?fields=storageQuota", conn("drive")) // taken now, before any await
        .then((d) => {
          if (stale(email)) return;
          const q = d.storageQuota;
          set({
            storage: {
              limit: Number(q.limit),
              usage: Number(q.usage),
              drive: Number(q.usageInDrive),
              trash: Number(q.usageInDriveTrash ?? 0),
            },
          });
        })
        .catch(() => {});
    }
    if (!has("mail")) return;
    try {
      const { labels } = (await gmail("labels")) as {
        labels: { id: string; name: string; type: string }[];
      };
      const wanted = labels.filter((l) => l.type === "user" || l.id in SYSTEM);
      // details (counts) a few at a time, to stay inside the API's rate limit
      const folders: Folder[] = [];
      for (let i = 0; i < wanted.length; i += 4) {
        const batch = await Promise.all(
          wanted.slice(i, i + 4).map((l) => gmail(`labels/${l.id}`)),
        );
        for (const d of batch) {
          folders.push({
            id: d.id,
            name: SYSTEM[d.id] ?? String(d.name).replace(/‏/g, "").trim(),
            total: d.messagesTotal ?? 0,
            unread: d.messagesUnread ?? 0,
            system: d.id in SYSTEM,
          });
        }
      }
      if (stale(email)) return;
      const order = Object.keys(SYSTEM);
      folders.sort((a, b) =>
        a.system !== b.system
          ? a.system
            ? -1
            : 1
          : a.system
            ? order.indexOf(a.id) - order.indexOf(b.id)
            : b.total - a.total,
      );
      set({ folders: folders.filter((f) => f.system || f.total > 0) });
      get().select("INBOX");
    } catch (e) {
      if ((e as Error).message === "badkey") throw e;
      if (!stale(email)) set({ mailError: true });
    }
  };

  return {
    open: false,
    view: "mail",
    status: "idle",
    accounts: [],
    account: null,
    folders: [],
    storage: null,
    current: null,
    mails: [],
    listing: false,
    mailError: false,
    drive: { status: "idle", data: null },
    calendar: { status: "idle", data: null },
    setOpen: (v) => {
      set({ open: v });
      if (v && get().status !== "ready") get().load();
    },
    setView: (v) => {
      set({ view: v });
      if (v === "drive" && get().drive.status === "idle") get().loadDrive();
      if (v === "calendar" && get().calendar.status === "idle")
        get().loadCalendar();
    },
    setAccount: (email) => {
      if (email === get().account) return;
      set({
        account: email,
        drive: { status: "idle", data: null },
        calendar: { status: "idle", data: null },
      });
      loadMail().catch(() => {});
      get().setView(get().view);
    },
    load: async () => {
      if (!matonKey()) return set({ status: "nokey" });
      set({
        status: "loading",
        drive: { status: "idle", data: null },
        calendar: { status: "idle", data: null },
      });
      try {
        const accounts = await listAccounts().catch(() => [] as Account[]);
        const keep = accounts.find((a) => a.email === get().account);
        set({
          accounts,
          account:
            keep?.email ??
            accounts.find((a) => a.mail)?.email ??
            accounts[0]?.email ??
            null,
        });
        await loadMail();
        set({ status: "ready" });
        get().setView(get().view);
      } catch (e) {
        set({
          status:
            (e as Error).message === "nokey" ||
            (e as Error).message === "badkey"
              ? "nokey"
              : "error",
        });
      }
    },
    select: async (id) => {
      const gmail = mailer(conn("mail"));
      const email = get().account;
      set({ current: id, listing: true, mails: [] });
      try {
        const list = await gmail(
          `messages?labelIds=${encodeURIComponent(id)}&maxResults=25`,
        );
        const ids = ((list.messages ?? []) as { id: string }[]).map(
          (m) => m.id,
        );
        const mails: Mail[] = [];
        for (let i = 0; i < ids.length; i += 5) {
          const batch = await Promise.all(
            ids
              .slice(i, i + 5)
              .map((m) =>
                gmail(
                  `messages/${m}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
                ),
              ),
          );
          for (const d of batch) {
            const h = Object.fromEntries(
              (d.payload?.headers ?? []).map(
                (x: { name: string; value: string }) => [x.name, x.value],
              ),
            );
            mails.push({
              id: d.id,
              threadId: d.threadId,
              from:
                String(h.From ?? "")
                  .replace(/<[^>]+>/, "")
                  .replace(/"/g, "")
                  .trim() || String(h.From ?? ""),
              subject: h.Subject ?? "(ללא נושא)",
              snippet: d.snippet ?? "",
              date: Number(d.internalDate),
              unread: (d.labelIds ?? []).includes("UNREAD"),
            });
          }
          if (get().current !== id || stale(email)) return; // the viewer moved on
          set({ mails: [...mails] });
        }
      } catch {
        /* keep what was listed */
      }
      if (get().current === id && !stale(email)) set({ listing: false });
    },
    loadDrive: async () => {
      if (!has("drive")) return set({ drive: { status: "none", data: null } });
      const email = get().account;
      const c = conn("drive");
      set({ drive: { status: "loading", data: null } });
      try {
        type F = {
          id: string;
          name: string;
          mimeType: string;
          quotaBytesUsed?: string;
          size?: string;
          modifiedTime: string;
          webViewLink?: string;
          parents?: string[];
        };
        const all: F[] = [];
        let token = "";
        let pages = 0;
        do {
          const d = await call(
            `google-drive/drive/v3/files?pageSize=1000&q=${encodeURIComponent("trashed=false and 'me' in owners")}&fields=${encodeURIComponent("nextPageToken,files(id,name,mimeType,quotaBytesUsed,size,modifiedTime,webViewLink,parents)")}${token ? `&pageToken=${token}` : ""}`,
            c,
          );
          all.push(...(d.files ?? []));
          token = d.nextPageToken ?? "";
        } while (token && ++pages < 10 && !stale(email));
        if (stale(email)) return;
        const FOLDER = "application/vnd.google-apps.folder";
        const folders = new Map(
          all.filter((f) => f.mimeType === FOLDER).map((f) => [f.id, f.name]),
        );
        const files: (DriveFile & { parent?: string })[] = all
          .filter((f) => f.mimeType !== FOLDER)
          .map((f) => ({
            id: f.id,
            name: f.name,
            size: Number(f.quotaBytesUsed ?? f.size ?? 0),
            type: typeOf(f.mimeType),
            modified: Date.parse(f.modifiedTime),
            link:
              f.webViewLink ?? `https://drive.google.com/file/d/${f.id}/view`,
            parent: f.parents?.[0],
          }));
        const byType = new Map<string, { size: number; count: number }>();
        const byFolder = new Map<string, { size: number; count: number }>();
        for (const f of files) {
          const t = byType.get(f.type) ?? { size: 0, count: 0 };
          t.size += f.size;
          t.count++;
          byType.set(f.type, t);
          const key = f.parent && folders.has(f.parent) ? f.parent : "root";
          const g = byFolder.get(key) ?? { size: 0, count: 0 };
          g.size += f.size;
          g.count++;
          byFolder.set(key, g);
        }
        const strip = (f: DriveFile & { parent?: string }): DriveFile => ({
          id: f.id,
          name: f.name,
          size: f.size,
          type: f.type,
          modified: f.modified,
          link: f.link,
        });
        set({
          drive: {
            status: "ready",
            data: {
              files: files.length,
              folders: folders.size,
              partial: !!token,
              byType: [...byType]
                .map(([type, v]) => ({ type, ...v }))
                .sort((a, b) => b.size - a.size),
              largest: [...files]
                .sort((a, b) => b.size - a.size)
                .slice(0, 15)
                .map(strip),
              topFolders: [...byFolder]
                .map(([id, v]) => ({
                  id,
                  name: id === "root" ? "הדרייב שלי (ראשי)" : folders.get(id)!,
                  ...v,
                }))
                .sort((a, b) => b.size - a.size)
                .slice(0, 10),
              recent: [...files]
                .sort((a, b) => b.modified - a.modified)
                .slice(0, 10)
                .map(strip),
            },
          },
        });
      } catch {
        if (!stale(email)) set({ drive: { status: "error", data: null } });
      }
    },
    loadCalendar: async () => {
      if (!has("calendar"))
        return set({ calendar: { status: "none", data: null } });
      const email = get().account;
      const c = conn("calendar");
      set({ calendar: { status: "loading", data: null } });
      try {
        const cal = (p: string) => call(`google-calendar/calendar/v3/${p}`, c);
        const { items } = (await cal(
          "users/me/calendarList?fields=items(id,summary,summaryOverride,backgroundColor,selected,primary)",
        )) as {
          items: {
            id: string;
            summary: string;
            summaryOverride?: string;
            backgroundColor: string;
            selected?: boolean;
            primary?: boolean;
          }[];
        };
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const until = new Date(now.getTime() + 14 * 864e5);
        const events: CalEvent[] = [];
        const shown = items.filter((c) => c.selected !== false || c.primary);
        for (let i = 0; i < shown.length; i += 3) {
          const batch = await Promise.all(
            shown.slice(i, i + 3).map((c) =>
              cal(
                `calendars/${encodeURIComponent(c.id)}/events?singleEvents=true&orderBy=startTime&maxResults=100&timeMin=${now.toISOString()}&timeMax=${until.toISOString()}`,
              )
                .then((d) => ({ c, d }))
                .catch(() => null),
            ),
          );
          for (const b of batch) {
            if (!b) continue;
            for (const e of b.d.items ?? []) {
              if (e.status === "cancelled") continue;
              const allDay = !e.start?.dateTime;
              events.push({
                id: `${b.c.id}/${e.id}`,
                title: e.summary ?? "(ללא כותרת)",
                start: Date.parse(
                  e.start?.dateTime ?? `${e.start?.date}T00:00:00`,
                ),
                end: Date.parse(e.end?.dateTime ?? `${e.end?.date}T00:00:00`),
                allDay,
                calendar: b.c.summaryOverride ?? b.c.summary,
                color: b.c.backgroundColor,
                link: e.htmlLink ?? "",
                where: e.location ?? "",
              });
            }
          }
        }
        if (stale(email)) return;
        set({
          calendar: {
            status: "ready",
            data: events.sort((a, b) => a.start - b.start),
          },
        });
      } catch {
        if (!stale(email)) set({ calendar: { status: "error", data: null } });
      }
    },
  };
});
