'use client';
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, ExternalLink, FileText, FolderOpen, HardDrive, Inbox, LoaderCircle, Mail, RefreshCw, UserRound, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMailbox, type View } from '@/lib/mailbox';
import { useDigest } from '@/lib/digest';
import { cn } from '@/lib/utils';

const size = (b: number) =>
  b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(b < 10 * 1024 ** 3 ? 1 : 0)} GB` : b >= 1024 ** 2 ? `${Math.round(b / 1024 ** 2)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
const num = (n: number) => n.toLocaleString('he-IL');
const day = (t: number) => new Date(t).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' });
const hour = (t: number) => new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });

const TABS: { id: View; label: string; icon: typeof Mail }[] = [
  { id: 'mail', label: 'דואר', icon: Mail },
  { id: 'drive', label: 'Drive', icon: HardDrive },
  { id: 'calendar', label: 'יומן', icon: CalendarDays },
];

/** Google in the campus: every connected account's mail folders, Drive and calendars. */
export default function MailPanel() {
  const open = useMailbox((s) => s.open);
  const status = useMailbox((s) => s.status);
  const view = useMailbox((s) => s.view);
  const accounts = useMailbox((s) => s.accounts);
  const account = useMailbox((s) => s.account);
  const storage = useMailbox((s) => s.storage);
  const close = () => useMailbox.getState().setOpen(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="pointer-events-auto absolute inset-0 z-40 grid place-items-center bg-slate-950/55 p-3 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.section
            role="dialog"
            aria-label="תיבת הדואר"
            initial={{ y: 24, scale: 0.98, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="glass flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl"
          >
            <header className="flex items-center gap-3 bg-gradient-to-l from-sky-500/20 via-indigo-500/10 to-transparent px-5 py-3.5">
              <span className="grid size-10 place-items-center rounded-2xl bg-sky-400/20 text-sky-300">
                <Mail className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-extrabold leading-snug">תיבת הדואר</h2>
                <p className="text-xs text-slate-400">דואר, Drive ויומן מחשבונות Google שלך, ישר מהחשבון, בדפדפן הזה בלבד</p>
              </div>
              {storage && (
                <div className="hidden w-56 sm:block">
                  <div className="mb-1 flex items-center gap-1.5 text-xs text-slate-300">
                    <HardDrive className="size-3.5" />
                    אחסון: {size(storage.usage)} מתוך {size(storage.limit)}
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-l from-sky-400 to-emerald-400" style={{ width: `${Math.min(100, (storage.usage / storage.limit) * 100)}%` }} />
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-500">
                    Drive {size(storage.drive)} · Gmail ותמונות {size(Math.max(0, storage.usage - storage.drive))}
                  </div>
                </div>
              )}
              <Button variant="ghost" size="iconSm" onClick={() => useMailbox.getState().load()} aria-label="רענן">
                <RefreshCw />
              </Button>
              <Button variant="ghost" size="iconSm" onClick={close} aria-label="סגור">
                <X />
              </Button>
            </header>

            {status !== 'nokey' && (
              <div className="flex flex-wrap items-center gap-2 border-b border-white/8 px-4 py-2">
                <div role="tablist" aria-label="תצוגה" className="flex rounded-xl bg-white/5 p-0.5">
                  {TABS.map((t) => (
                    <button
                      key={t.id}
                      role="tab"
                      aria-selected={view === t.id}
                      onClick={() => useMailbox.getState().setView(t.id)}
                      className={cn('flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm', view === t.id ? 'bg-sky-400/20 font-bold text-white' : 'text-slate-300 hover:bg-white/6')}
                    >
                      <t.icon className="size-4" />
                      {t.label}
                    </button>
                  ))}
                </div>
                {accounts.length > 1 && (
                  <div role="group" aria-label="חשבונות" className="ms-auto flex flex-wrap gap-1.5">
                    {accounts.map((a) => (
                      <button
                        key={a.email}
                        onClick={() => useMailbox.getState().setAccount(a.email)}
                        aria-pressed={a.email === account}
                        className={cn(
                          'flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs',
                          a.email === account ? 'border-sky-400/60 bg-sky-400/15 font-bold text-white' : 'border-white/10 text-slate-300 hover:bg-white/6',
                        )}
                      >
                        <UserRound className="size-3.5" />
                        <span dir="ltr">{a.email}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {status === 'nokey' ? (
              <div className="grid flex-1 place-items-center p-6 text-center">
                <div className="max-w-sm">
                  <Inbox className="mx-auto mb-3 size-10 text-slate-500" />
                  <p className="font-bold">צריך לחבר את Gmail פעם אחת במכשיר הזה</p>
                  <p className="mt-1 text-sm text-slate-400">זה אותו חיבור של הדו״ח היומי. אחרי החיבור, תיבת הדואר נפתחת כאן מיד.</p>
                  <Button
                    className="mt-4"
                    onClick={() => {
                      close();
                      useDigest.getState().setOpen(true);
                    }}
                  >
                    חבר את Gmail
                  </Button>
                </div>
              </div>
            ) : status === 'loading' ? (
              <div className="grid flex-1 place-items-center">
                <LoaderCircle className="size-8 animate-spin text-sky-400" />
              </div>
            ) : status === 'error' ? (
              <p className="grid flex-1 place-items-center text-sm text-slate-400">לא הצלחתי לטעון. נסה לרענן בעוד רגע.</p>
            ) : view === 'mail' ? (
              <MailView />
            ) : view === 'drive' ? (
              <DriveView />
            ) : (
              <CalendarView />
            )}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const Spinner = () => (
  <div className="grid flex-1 place-items-center">
    <LoaderCircle className="size-7 animate-spin text-sky-400" />
  </div>
);
const Note = ({ children }: { children: React.ReactNode }) => <p className="grid flex-1 place-items-center p-6 text-center text-sm text-slate-400">{children}</p>;
const NotConnected = ({ what }: { what: string }) => <Note>{what} של החשבון הזה עוד לא מחובר ב-Maton. אחרי החיבור הוא יופיע כאן.</Note>;

function MailView() {
  const folders = useMailbox((s) => s.folders);
  const current = useMailbox((s) => s.current);
  const mails = useMailbox((s) => s.mails);
  const listing = useMailbox((s) => s.listing);
  const account = useMailbox((s) => s.account);
  const acc = useMailbox((s) => s.accounts.find((a) => a.email === s.account));
  const failed = useMailbox((s) => s.mailError);
  if (acc && !acc.mail) return <NotConnected what="הדואר" />;
  if (failed && !folders.length) return <Note>לא הצלחתי לקרוא את הדואר של החשבון הזה. נסה לרענן בעוד רגע.</Note>;
  if (!folders.length) return <Spinner />;
  const cur = folders.find((f) => f.id === current);
  const gmail = `https://mail.google.com/mail/u/${account ? encodeURIComponent(account) : 0}/`;
  return (
    <div className="flex min-h-0 flex-1 max-sm:flex-col">
      <nav aria-label="תיקיות" className="shrink-0 overflow-y-auto border-white/8 p-2 scrollbar-thin sm:w-64 sm:border-e max-sm:max-h-40">
        {folders.map((f) => (
          <button
            key={f.id}
            onClick={() => useMailbox.getState().select(f.id)}
            className={cn('flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-start text-sm', f.id === current ? 'bg-sky-400/15 font-bold text-white' : 'text-slate-300 hover:bg-white/6')}
          >
            {f.system ? <Inbox className="size-4 shrink-0 text-sky-300" /> : <FolderOpen className="size-4 shrink-0 text-amber-300" />}
            <span className="min-w-0 flex-1 truncate">{f.name}</span>
            {f.unread > 0 && <span className="rounded-full bg-sky-500/20 px-1.5 text-[10px] font-bold text-sky-200 tabular-nums">{num(f.unread)}</span>}
            <span className="w-12 text-end text-[11px] text-slate-500 tabular-nums">{num(f.total)}</span>
          </button>
        ))}
      </nav>
      <div className="min-h-0 flex-1 overflow-y-auto p-3 scrollbar-thin">
        {cur && (
          <div className="mb-2 flex items-baseline gap-2 px-1">
            <h3 className="text-base font-extrabold">{cur.name}</h3>
            <span className="text-xs text-slate-400">
              {num(cur.total)} הודעות · {num(cur.unread)} לא נקראו · 25 האחרונות
            </span>
            <a href={`${gmail}#${cur.id === 'INBOX' ? 'inbox' : `label/${encodeURIComponent(cur.name)}`}`} target="_blank" rel="noopener noreferrer" className="ms-auto inline-flex items-center gap-1 text-xs text-sky-300 hover:underline">
              פתח ב-Gmail <ExternalLink className="size-3" />
            </a>
          </div>
        )}
        {!mails.length && listing && <LoaderCircle className="mx-auto mt-10 size-6 animate-spin text-sky-400" />}
        {!mails.length && !listing && <p className="mt-10 text-center text-sm text-slate-400">אין הודעות בתיקייה הזו.</p>}
        <ul className="divide-y divide-white/6">
          {mails.map((m) => (
            <li key={m.id}>
              <a href={`${gmail}#all/${m.threadId}`} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-white/5">
                <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', m.unread ? 'bg-sky-400' : 'bg-transparent')} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className={cn('min-w-0 flex-1 truncate text-sm', m.unread ? 'font-bold text-white' : 'text-slate-200')}>{m.from}</span>
                    <span className="shrink-0 text-[11px] text-slate-500 tabular-nums">
                      {new Date(m.date).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className={cn('truncate text-sm', m.unread ? 'text-slate-100' : 'text-slate-300')}>{m.subject}</p>
                  <p className="truncate text-xs text-slate-500">{m.snippet}</p>
                </div>
              </a>
            </li>
          ))}
        </ul>
        {listing && mails.length > 0 && <LoaderCircle className="mx-auto my-3 size-5 animate-spin text-sky-400" />}
      </div>
    </div>
  );
}

function Bars({ rows }: { rows: { label: string; size: number; sub: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.size));
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{r.label}</span>
            <span className="text-[11px] text-slate-500">{r.sub}</span>
            <span className="w-16 text-end font-bold tabular-nums">{size(r.size)}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/8">
            <div className="h-full rounded-full bg-gradient-to-l from-sky-400 to-indigo-400" style={{ width: `${(r.size / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white/[0.04] p-4">
      <h3 className="mb-3 text-sm font-extrabold text-slate-200">{title}</h3>
      {children}
    </section>
  );
}

function FileList({ files, date }: { files: { id: string; name: string; size: number; type: string; modified: number; link: string }[]; date?: boolean }) {
  return (
    <ul className="divide-y divide-white/6">
      {files.map((f) => (
        <li key={f.id}>
          <a href={f.link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-lg px-1 py-1.5 text-sm hover:bg-white/5">
            <FileText className="size-4 shrink-0 text-slate-400" />
            <span className="min-w-0 flex-1 truncate">{f.name}</span>
            <span className="text-[11px] text-slate-500">{date ? new Date(f.modified).toLocaleDateString('he-IL') : f.type}</span>
            <span className="w-16 text-end tabular-nums text-slate-300">{size(f.size)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function DriveView() {
  const drive = useMailbox((s) => s.drive);
  const storage = useMailbox((s) => s.storage);
  if (drive.status === 'none') return <NotConnected what="ה-Drive" />;
  if (drive.status === 'error') return <Note>לא הצלחתי לקרוא את ה-Drive. נסה לרענן בעוד רגע.</Note>;
  if (drive.status !== 'ready' || !drive.data) return <Spinner />;
  const d = drive.data;
  const total = d.byType.reduce((s, t) => s + t.size, 0);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 scrollbar-thin">
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['תפוס ב-Drive', size(storage?.drive ?? total)],
          ['קבצים', num(d.files)],
          ['תיקיות', num(d.folders)],
          ['בסל האשפה', size(storage?.trash ?? 0)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white/[0.04] px-3 py-2.5">
            <div className="text-[11px] text-slate-400">{k}</div>
            <div className="text-lg font-extrabold tabular-nums">{v}</div>
          </div>
        ))}
      </div>
      {storage && (
        <p className="mb-4 text-xs text-slate-400">
          כל חשבון Google: {size(storage.usage)} מתוך {size(storage.limit)} ({Math.round((storage.usage / storage.limit) * 100)}%). Drive {size(storage.drive)}, Gmail ותמונות {size(Math.max(0, storage.usage - storage.drive))}.
          {d.partial && ' נספרו 10,000 הקבצים הראשונים בלבד.'}
        </p>
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="מה תופס מקום, לפי סוג">
          <Bars rows={d.byType.map((t) => ({ label: t.type, size: t.size, sub: `${num(t.count)} קבצים` }))} />
        </Card>
        <Card title="התיקיות הכבדות">
          <Bars rows={d.topFolders.map((f) => ({ label: f.name, size: f.size, sub: `${num(f.count)} קבצים` }))} />
        </Card>
        <Card title="15 הקבצים הגדולים">
          <FileList files={d.largest} />
        </Card>
        <Card title="עודכנו לאחרונה">
          <FileList files={d.recent} date />
        </Card>
      </div>
      <p className="mt-3 text-[11px] text-slate-500">קבצי Google Docs, Sheets ו-Slides לא נספרים במכסה, ולכן מופיעים כמעט בלי משקל. גודל תיקייה הוא של הקבצים שישירות בתוכה.</p>
    </div>
  );
}

function CalendarView() {
  const cal = useMailbox((s) => s.calendar);
  if (cal.status === 'none') return <NotConnected what="היומן" />;
  if (cal.status === 'error') return <Note>לא הצלחתי לקרוא את היומן. נסה לרענן בעוד רגע.</Note>;
  if (cal.status !== 'ready' || !cal.data) return <Spinner />;
  if (!cal.data.length) return <Note>אין אירועים בשבועיים הקרובים.</Note>;
  const days = new Map<string, typeof cal.data>();
  for (const e of cal.data) {
    const k = new Date(e.start).toDateString();
    days.set(k, [...(days.get(k) ?? []), e]);
  }
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 scrollbar-thin">
      <p className="mb-3 text-xs text-slate-400">השבועיים הקרובים, מכל היומנים של החשבון · {num(cal.data.length)} אירועים</p>
      <div className="space-y-4">
        {[...days.values()].map((list) => (
          <section key={list[0].start}>
            <h3 className="mb-1.5 text-sm font-extrabold text-slate-200">{day(list[0].start)}</h3>
            <ul className="space-y-1">
              {list.map((e) => (
                <li key={e.id}>
                  <a href={e.link || undefined} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2 hover:bg-white/8">
                    <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: e.color }} />
                    <span className="w-24 shrink-0 text-xs text-slate-300 tabular-nums">{e.allDay ? 'כל היום' : `${hour(e.start)}–${hour(e.end)}`}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{e.title}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {e.calendar}
                        {e.where && ` · ${e.where}`}
                      </p>
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
