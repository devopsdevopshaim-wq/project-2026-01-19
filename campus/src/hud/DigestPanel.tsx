'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlarmClock, CalendarDays, ExternalLink, FolderInput, Inbox, KeyRound, Link2, Lock, Mail, Pin, ShieldCheck, Siren, Star, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { personalLink, useDigest, type Digest, type DigestItem } from '@/lib/digest';
import { useMailbox } from '@/lib/mailbox';
import { cn } from '@/lib/utils';

/** The morning digest as a system message (opened from the garden board or the bell). */
export default function DigestPanel() {
  const open = useDigest((s) => s.open);
  const status = useDigest((s) => s.status);
  const data = useDigest((s) => s.data);
  const load = useDigest((s) => s.load);
  useEffect(() => {
    load();
    // a new digest is published each morning: look again every 20 minutes
    const t = setInterval(load, 20 * 60 * 1000);
    return () => clearInterval(t);
  }, [load]);
  const close = () => useDigest.getState().setOpen(false);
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
            aria-label="הודעת מערכת: הדו״ח היומי"
            initial={{ y: 24, scale: 0.98, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="glass flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
          >
            <header className="relative bg-gradient-to-l from-emerald-500/25 via-sky-500/15 to-indigo-500/25 px-5 pt-4 pb-5">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-400/20 text-emerald-300">
                  <Inbox className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium tracking-wide text-emerald-300">הודעת מערכת · הגינה</p>
                  <h2 className="text-xl font-extrabold leading-snug">{data ? `בוקר טוב · ${data.date_title}` : 'הדו״ח היומי'}</h2>
                </div>
                <Button variant="ghost" size="iconSm" onClick={close} aria-label="סגור">
                  <X />
                </Button>
              </div>
            </header>
            <div className="flex-1 overflow-y-auto p-4 scrollbar-thin sm:p-5">
              {status === 'ready' && data ? <Report d={data} /> : <Gate status={status} />}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Gate({ status }: { status: string }) {
  const [key, setKey] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPass, setShowPass] = useState(false);
  if (status === 'loading') return <p className="py-10 text-center text-slate-400">טוען את הדו״ח…</p>;
  const connect = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await useDigest.getState().connect(key);
    setBusy(false);
  };
  const unlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await useDigest.getState().unlock(pass, true);
    setBusy(false);
  };
  const hasFile = status === 'locked' || status === 'wrong';
  return (
    <div className="mx-auto max-w-md py-4 text-center">
      <span className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-emerald-400/10">
        <Link2 className="size-6 text-emerald-300" />
      </span>
      <p className="text-lg font-extrabold">חיבור חד-פעמי ל-Gmail</p>
      <p className="mt-1 text-sm text-slate-400">
        הדו״חות נקראים ישר מה-Gmail שלך, בדפדפן הזה בלבד, דרך Maton. בלי סיסמה ובלי לפרסם כלום. מתחברים פעם אחת בכל מכשיר.
      </p>
      <form onSubmit={connect} className="mt-4 space-y-2 text-start">
        <ol className="space-y-1 text-sm text-slate-300">
          <li>
            1. פתח את{' '}
            <a href="https://maton.ai/settings" target="_blank" rel="noopener noreferrer" className="font-bold text-sky-300 underline">
              ההגדרות ב-Maton
            </a>{' '}
            והעתק את ה-API Key.
          </li>
          <li>2. הדבק אותו כאן ולחץ „חבר״.</li>
        </ol>
        <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3">
          <KeyRound className="size-4 text-slate-400" />
          <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="הדבק כאן את מפתח Maton" aria-label="מפתח Maton" dir="ltr" className="h-11 w-full bg-transparent text-sm outline-none" autoComplete="off" spellCheck={false} />
        </label>
        {status === 'badkey' && <p className="text-sm text-rose-300">המפתח לא עבד. בדוק שהעתקת את כולו.</p>}
        <Button type="submit" className="w-full" disabled={!key.trim() || busy}>
          {busy ? 'מתחבר…' : 'חבר'}
        </Button>
      </form>
      {hasFile && (
        <div className="mt-5 border-t border-white/8 pt-4">
          {!showPass ? (
            <button className="cursor-pointer text-xs text-slate-400 underline-offset-2 hover:underline" onClick={() => setShowPass(true)}>
              יש לי סיסמה לעותק המוצפן
            </button>
          ) : (
            <form onSubmit={unlock} className="space-y-2">
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3">
                <Lock className="size-4 text-slate-400" />
                <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="סיסמת הדו״ח" aria-label="סיסמת הדו״ח" className="h-10 w-full bg-transparent text-sm outline-none" />
              </label>
              {status === 'wrong' && <p className="text-sm text-rose-300">הסיסמה לא נכונה.</p>}
              <Button type="submit" variant="outline" className="w-full" disabled={!pass || busy}>
                פתח את הדו״ח
              </Button>
            </form>
          )}
        </div>
      )}
      {(status === 'none' || status === 'error') && <Mail className="mx-auto mt-4 size-6 text-slate-600" />}
    </div>
  );
}

const Open = ({ url }: { url?: string }) =>
  url ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-bold text-sky-300 hover:bg-sky-500/25">
      פתח
      <ExternalLink className="size-3" />
    </a>
  ) : null;

function Card({ icon: Icon, title, tone, count, children }: { icon: React.ElementType; title: string; tone: string; count?: number; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/8 bg-white/[0.035] p-4">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-extrabold">
        <span className={cn('grid size-7 place-items-center rounded-lg', tone)}>
          <Icon className="size-4" />
        </span>
        {title}
        {count !== undefined && <span className={cn('rounded-full px-2 py-0.5 text-[11px]', tone)}>{count}</span>}
      </h3>
      {children}
    </section>
  );
}

function Items({ rows, dot, empty }: { rows?: DigestItem[]; dot: string; empty: string }) {
  if (!rows?.length) return <p className="text-sm text-slate-400">{empty}</p>;
  return (
    <ul className="divide-y divide-white/6">
      {rows.map((r, i) => (
        <li key={i} className="flex items-start gap-3 py-2.5">
          <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', dot)} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">{r.title}</p>
            {r.detail && <p className="text-xs text-slate-400">{r.detail}</p>}
            {r.action && <p className="mt-0.5 text-xs text-sky-300">← {r.action}</p>}
          </div>
          <Open url={r.url} />
        </li>
      ))}
    </ul>
  );
}

function Days() {
  const hist = useDigest((s) => s.history);
  const cur = useDigest((s) => s.data);
  if (hist.length < 2) return null;
  return (
    <div className="-mt-1 mb-1 flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin" role="tablist" aria-label="ימים">
      {hist.map((h, i) => {
        const day = h.sentAt ? new Date(h.sentAt).toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric', month: 'numeric' }) : h.date_title;
        return (
          <button
            key={i}
            role="tab"
            aria-selected={h === cur}
            onClick={() => useDigest.getState().select(i)}
            className={cn('shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs', h === cur ? 'bg-emerald-400/20 font-bold text-emerald-200' : 'bg-white/5 text-slate-300 hover:bg-white/10')}
          >
            {i === 0 ? `האחרון · ${day}` : day}
          </button>
        );
      })}
    </div>
  );
}

function Report({ d }: { d: Digest }) {
  const s = d.stats;
  const source = useDigest((st) => st.source);
  const tiles = [
    { label: 'מיילים אתמול', v: s.received, c: 'text-slate-100' },
    { label: 'לא נקראו', v: s.unread, c: 'text-sky-300' },
    { label: 'דחוף', v: s.urgent, c: 'text-rose-300' },
    { label: 'חשודים', v: s.suspicious, c: 'text-amber-300' },
    { label: 'אירועים היום', v: s.events_today, c: 'text-emerald-300' },
  ];
  const cal = d.calendar;
  return (
    <div className="space-y-3">
      <Days />
      {d.today_alert && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3">
          <AlarmClock className="size-5 shrink-0 text-amber-300" />
          <div className="min-w-0 flex-1 text-sm">
            <b>היום ב-{d.today_alert.time}</b> · {d.today_alert.title}
            {d.today_alert.note && <p className="text-xs text-amber-100/70">{d.today_alert.note}</p>}
          </div>
          <Open url={d.today_alert.url} />
        </div>
      )}
      <div className="grid grid-cols-5 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl bg-white/5 px-1 py-3 text-center">
            <div className={cn('text-2xl font-extrabold tabular-nums', t.c)}>{t.v}</div>
            <div className="text-[11px] text-slate-400">{t.label}</div>
          </div>
        ))}
      </div>
      <Card icon={Siren} title="דחוף · לטפל היום" tone="bg-rose-500/15 text-rose-300" count={d.urgent.length}>
        <Items rows={d.urgent} dot="bg-rose-400" empty="אין דברים דחופים." />
      </Card>
      <Card icon={CalendarDays} title="יומן" tone="bg-emerald-500/15 text-emerald-300">
        <div className="grid gap-3 sm:grid-cols-2">
          {(['today', 'tomorrow'] as const).map((k) => (
            <div key={k}>
              <p className="mb-1 text-xs font-bold text-slate-300">{k === 'today' ? 'היום' : 'מחר'}</p>
              {cal[k].length ? (
                <ul className="space-y-1">
                  {cal[k].map((e, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <b className="tabular-nums">{e.time}</b> {e.title} {e.where && <span className="text-xs text-slate-400">· {e.where}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400">אין אירועים.</p>
              )}
            </div>
          ))}
        </div>
        {!!cal.pending_invites?.length && (
          <div className="mt-3 rounded-xl bg-amber-400/8 p-2.5">
            <p className="mb-1 text-xs font-bold text-amber-300">הזמנות שעוד לא אישרת (בלי תזכורת)</p>
            {cal.pending_invites.map((p, i) => (
              <div key={i} className="flex items-center gap-2 text-sm">
                <b>{p.when}</b> {p.title} <span className="text-xs text-slate-400">· {p.from}</span>
                <span className="ms-auto">
                  <Open url={p.url} />
                </span>
              </div>
            ))}
          </div>
        )}
        {!!cal.week.length && (
          <div className="mt-3">
            <p className="mb-1 text-xs font-bold text-slate-300">השבוע הקרוב</p>
            {cal.week.map((e, i) => (
              <p key={i} className="text-sm">
                <span className="text-slate-400">{e.date} {e.time}</span> · {e.title}
              </p>
            ))}
          </div>
        )}
      </Card>
      <Card icon={Star} title="חשוב" tone="bg-amber-500/15 text-amber-300" count={d.important.length}>
        <Items rows={d.important} dot="bg-amber-400" empty="אין." />
      </Card>
      <div className="grid gap-3 sm:grid-cols-2">
        <Card icon={Users} title="המיילים של אתמול" tone="bg-sky-500/15 text-sky-300">
          <p className="mb-2 text-sm">
            <b>{s.received}</b> התקבלו · <b>{s.unread}</b> לא נקראו · <b>{s.spam}</b> בספאם
          </p>
          <p className="mb-1 text-xs font-bold text-slate-300">מאנשים אמיתיים</p>
          {d.people.length ? (
            d.people.map((p, i) => (
              <div key={i} className="flex items-center gap-2 py-1 text-sm">
                <div className="min-w-0 flex-1">
                  <b>{p.name}</b> <span className="text-xs text-slate-400">{p.subject}</span>
                </div>
                <Open url={p.url} />
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-400">אין.</p>
          )}
          {!!d.senders.length && (
            <>
              <p className="mt-2 mb-1 text-xs font-bold text-slate-300">השולחים המובילים</p>
              {d.senders.slice(0, 6).map((x, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <span className="flex-1 truncate">{x.name}</span>
                  <span className="text-slate-500">{x.domain}</span>
                  <b className="w-7 text-end tabular-nums">{x.count}</b>
                </div>
              ))}
            </>
          )}
        </Card>
        <Card icon={FolderInput} title="לאן הועברו" tone="bg-violet-500/15 text-violet-300">
          {d.routing.map((r, i) => (
            <div key={i} className="flex items-center gap-2 py-1 text-sm">
              <span className="flex-1">{r.label}</span>
              {r.status && <span className="truncate text-xs text-slate-400">{r.status}</span>}
              <b className="w-8 text-end tabular-nums">{r.count}</b>
            </div>
          ))}
          {d.routing_note && <p className="mt-1 text-xs text-slate-400">{d.routing_note}</p>}
        </Card>
      </div>
      <Card icon={ShieldCheck} title="בדיקת אבטחה" tone="bg-indigo-500/15 text-indigo-300">
        <div className="mb-2 flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-full bg-rose-500/20 px-3 py-1 text-rose-200">זדוני {d.security.red.length}</span>
          <span className="rounded-full bg-amber-500/20 px-3 py-1 text-amber-200">חשוד {d.security.orange.length}</span>
          <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-emerald-200">תקין {d.security.green}</span>
        </div>
        {[...d.security.red.map((x) => ({ ...x, c: 'bg-rose-400' })), ...d.security.orange.map((x) => ({ ...x, c: 'bg-amber-400' }))].map((x, i) => (
          <div key={i} className="flex items-start gap-2 py-1.5 text-sm">
            <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', x.c)} />
            <div className="min-w-0 flex-1">
              <b>{x.from}</b> · {x.subject}
              <p className="text-xs text-slate-400">{x.reason}</p>
            </div>
            <Open url={x.url} />
          </div>
        ))}
        {d.security.note && <p className="text-xs text-slate-400">{d.security.note}</p>}
        <p className="mt-1 text-[11px] text-slate-500">הערכה אוטומטית (SPF/DKIM/DMARC, התחזות, קישורים וקבצים), לא אנטי-וירוס.</p>
      </Card>
      {!!d.fyi?.length && (
        <Card icon={Pin} title="לידיעה" tone="bg-slate-500/20 text-slate-300">
          <Items rows={d.fyi} dot="bg-slate-400" empty="" />
        </Card>
      )}
      {source === 'gmail' && (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => {
            useDigest.getState().setOpen(false);
            useMailbox.getState().setOpen(true);
          }}
        >
          <Mail />
          פתח את תיבת הדואר: כל התיקיות וההודעות
        </Button>
      )}
      {source === 'gmail' && <PhoneLink />}
      <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
        <span>{d.sentAt ? `נשלח ${new Date(d.sentAt).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}` : ''}</span>
        <button className="cursor-pointer underline-offset-2 hover:underline" onClick={() => useDigest.getState().lock()}>
          {source === 'gmail' ? 'נתק את Gmail במכשיר הזה' : 'נעל ושכח את הסיסמה במכשיר הזה'}
        </button>
      </div>
    </div>
  );
}

/** Copies the personal link that opens the reports on another device without typing anything. */
function PhoneLink() {
  const [done, setDone] = useState(false);
  const copy = async () => {
    const link = personalLink();
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      window.prompt('העתק את הקישור:', link);
    }
    setDone(true);
    setTimeout(() => setDone(false), 4000);
  };
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/8 bg-white/[0.03] p-3 text-xs text-slate-400">
      <Link2 className="size-4 text-emerald-300" />
      <span className="min-w-0 flex-1">רוצה את הדו״חות גם בטלפון בלי להקליד כלום? העתק את הקישור האישי, שלח אותו לעצמך ופתח אותו שם פעם אחת. אל תשתף אותו: מי שיש לו את הקישור רואה את הדו״חות.</span>
      <Button size="sm" variant="outline" onClick={copy}>
        {done ? 'הועתק ✓' : 'העתק קישור אישי'}
      </Button>
    </div>
  );
}
