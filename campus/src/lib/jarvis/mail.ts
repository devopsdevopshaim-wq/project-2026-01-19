import { matonBase, matonKey } from '../digest';

/**
 * Jarvis's view of Gmail: a short summary of what is new and a search. Read in this browser through
 * Maton with the key this device was connected with (the same one the mail panel uses); nothing is
 * stored or sent anywhere else.
 */
export interface JMail {
  id: string;
  from: string;
  subject: string;
  snippet: string;
  date: number;
  unread: boolean;
  link: string;
}

export class MailError extends Error {}

async function gmail(path: string) {
  const key = matonKey();
  if (!key) throw new MailError('nokey');
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(`${matonBase()}/google-mail/gmail/v1/users/me/${path}`, { headers: { Authorization: `Bearer ${key}` } });
    if (r.status === 401 || r.status === 403) throw new MailError('badkey');
    if (r.ok) return r.json();
    if (r.status === 400 || r.status === 404) throw new MailError('unavailable');
    await new Promise((res) => setTimeout(res, 700 * (attempt + 1)));
  }
  throw new MailError('unavailable');
}

const cleanFrom = (f: string) => f.replace(/<[^>]+>/, '').replace(/"/g, '').trim() || f;

async function fetchList(q: string, max: number): Promise<{ mails: JMail[]; estimate: number }> {
  const list = await gmail(`messages?q=${encodeURIComponent(q)}&maxResults=${max}`);
  const ids = ((list.messages ?? []) as { id: string }[]).map((m) => m.id);
  const mails: JMail[] = [];
  for (let i = 0; i < ids.length; i += 5) {
    const batch = await Promise.all(
      ids.slice(i, i + 5).map((id) => gmail(`messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`)),
    );
    for (const d of batch) {
      const h = Object.fromEntries((d.payload?.headers ?? []).map((x: { name: string; value: string }) => [x.name, x.value]));
      mails.push({
        id: d.id,
        from: cleanFrom(String(h.From ?? '')),
        subject: h.Subject || '(ללא נושא)',
        snippet: d.snippet ?? '',
        date: Number(d.internalDate),
        unread: (d.labelIds ?? []).includes('UNREAD'),
        link: `https://mail.google.com/mail/u/0/#all/${d.threadId ?? d.id}`,
      });
    }
  }
  return { mails, estimate: Number(list.resultSizeEstimate ?? mails.length) };
}

/** Unread mail in the inbox: the count and the latest few. */
export async function unreadSummary() {
  const [box, recent] = await Promise.all([gmail('labels/INBOX'), fetchList('in:inbox is:unread', 8)]);
  const bySender = new Map<string, number>();
  for (const m of recent.mails) bySender.set(m.from, (bySender.get(m.from) ?? 0) + 1);
  return {
    unread: Number(box.messagesUnread ?? recent.estimate),
    total: Number(box.messagesTotal ?? 0),
    mails: recent.mails,
    topSenders: [...bySender.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3),
  };
}

/** Gmail search. `query` may be plain words or Gmail operators (from:, subject:, newer_than:). */
export async function searchMail(query: string) {
  return fetchList(query, 10);
}

export const hasMail = () => !!matonKey();
