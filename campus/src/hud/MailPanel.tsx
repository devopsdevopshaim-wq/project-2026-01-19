'use client';
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, FolderOpen, HardDrive, Inbox, LoaderCircle, Mail, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMailbox } from '@/lib/mailbox';
import { useDigest } from '@/lib/digest';
import { cn } from '@/lib/utils';

const gb = (b: number) => `${(b / 1024 ** 3).toFixed(b < 10 * 1024 ** 3 ? 1 : 0)} GB`;

/** The mailbox: folders with counts, the latest mail in the chosen folder, Google storage. */
export default function MailPanel() {
  const open = useMailbox((s) => s.open);
  const status = useMailbox((s) => s.status);
  const folders = useMailbox((s) => s.folders);
  const storage = useMailbox((s) => s.storage);
  const current = useMailbox((s) => s.current);
  const mails = useMailbox((s) => s.mails);
  const listing = useMailbox((s) => s.listing);
  const close = () => useMailbox.getState().setOpen(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const cur = folders.find((f) => f.id === current);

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
                <p className="text-xs text-slate-400">התיקיות שלך ב-Gmail, ישר מהחשבון, בדפדפן הזה בלבד</p>
              </div>
              {storage && (
                <div className="hidden w-56 sm:block" title={`Drive: ${gb(storage.drive)} · Gmail ותמונות: ${gb(storage.usage - storage.drive)}`}>
                  <div className="mb-1 flex items-center gap-1.5 text-xs text-slate-300">
                    <HardDrive className="size-3.5" />
                    אחסון: {gb(storage.usage)} מתוך {gb(storage.limit)}
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-l from-sky-400 to-emerald-400" style={{ width: `${Math.min(100, (storage.usage / storage.limit) * 100)}%` }} />
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-500">Drive {gb(storage.drive)} · Gmail ותמונות {gb(storage.usage - storage.drive)}</div>
                </div>
              )}
              <Button variant="ghost" size="iconSm" onClick={() => useMailbox.getState().load()} aria-label="רענן">
                <RefreshCw />
              </Button>
              <Button variant="ghost" size="iconSm" onClick={close} aria-label="סגור">
                <X />
              </Button>
            </header>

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
            ) : status === 'loading' && !folders.length ? (
              <div className="grid flex-1 place-items-center">
                <LoaderCircle className="size-8 animate-spin text-sky-400" />
              </div>
            ) : status === 'error' && !folders.length ? (
              <p className="grid flex-1 place-items-center text-sm text-slate-400">לא הצלחתי לטעון את תיבת הדואר. נסה לרענן בעוד רגע.</p>
            ) : (
              <div className="flex min-h-0 flex-1 max-sm:flex-col">
                {/* folders */}
                <nav aria-label="תיקיות" className="shrink-0 overflow-y-auto border-white/8 p-2 scrollbar-thin sm:w-64 sm:border-e max-sm:max-h-40">
                  {folders.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => useMailbox.getState().select(f.id)}
                      className={cn('flex w-full items-center gap-2 rounded-xl px-3 py-2 text-start text-sm cursor-pointer', f.id === current ? 'bg-sky-400/15 font-bold text-white' : 'text-slate-300 hover:bg-white/6')}
                    >
                      {f.system ? <Inbox className="size-4 shrink-0 text-sky-300" /> : <FolderOpen className="size-4 shrink-0 text-amber-300" />}
                      <span className="min-w-0 flex-1 truncate">{f.name}</span>
                      {f.unread > 0 && <span className="rounded-full bg-sky-500/20 px-1.5 text-[10px] font-bold text-sky-200 tabular-nums">{f.unread.toLocaleString('he-IL')}</span>}
                      <span className="w-12 text-end text-[11px] text-slate-500 tabular-nums">{f.total.toLocaleString('he-IL')}</span>
                    </button>
                  ))}
                </nav>
                {/* mail list */}
                <div className="min-h-0 flex-1 overflow-y-auto p-3 scrollbar-thin">
                  {cur && (
                    <div className="mb-2 flex items-baseline gap-2 px-1">
                      <h3 className="text-base font-extrabold">{cur.name}</h3>
                      <span className="text-xs text-slate-400">
                        {cur.total.toLocaleString('he-IL')} הודעות · {cur.unread.toLocaleString('he-IL')} לא נקראו · 25 האחרונות
                      </span>
                      <a
                        href={`https://mail.google.com/mail/u/0/#${cur.id === 'INBOX' ? 'inbox' : `label/${encodeURIComponent(cur.name)}`}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ms-auto inline-flex items-center gap-1 text-xs text-sky-300 hover:underline"
                      >
                        פתח ב-Gmail <ExternalLink className="size-3" />
                      </a>
                    </div>
                  )}
                  {!mails.length && listing && <LoaderCircle className="mx-auto mt-10 size-6 animate-spin text-sky-400" />}
                  {!mails.length && !listing && <p className="mt-10 text-center text-sm text-slate-400">אין הודעות בתיקייה הזו.</p>}
                  <ul className="divide-y divide-white/6">
                    {mails.map((m) => (
                      <li key={m.id}>
                        <a
                          href={`https://mail.google.com/mail/u/0/#all/${m.threadId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-white/5"
                        >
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
            )}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
