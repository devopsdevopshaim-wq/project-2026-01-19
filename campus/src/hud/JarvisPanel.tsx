'use client';
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioLines, Mic, MicOff, Send, Settings, Volume2, VolumeX, X } from 'lucide-react';
import { useJarvis } from '@/store/useJarvis';
import { useMailbox } from '@/lib/mailbox';
import { geminiKey, keySource, setGeminiKey } from '@/lib/jarvis/gemini';
import { hasMail } from '@/lib/jarvis/mail';
import { canListen } from '@/lib/jarvis/speech';
import { cn } from '@/lib/utils';

const JarvisScene = dynamic(() => import('./JarvisScene'), { ssr: false });

const MOOD_TEXT = { idle: 'מוכן', listening: 'מקשיב…', thinking: 'חושב…', speaking: 'מדבר' } as const;
const EXAMPLES = ['מה המצב בבורסה?', 'מי עלו היום?', 'מה עם טבע?', 'איזו קרן פנסיה הכי טובה?', 'קרנות השתלמות מסלול מניות', 'מה חדש במייל?', 'חפש מיילים מהבנק', 'מצב מערכות'];

function SettingsBox({ onClose }: { onClose: () => void }) {
  const [key, setKey] = useState('');
  const src = keySource();
  return (
    <div className="space-y-3 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-sm">
      <div>
        <p className="mb-1 font-bold">הבנה חופשית (Gemini)</p>
        <p className="mb-2 text-xs text-slate-400">
          בלי מפתח ג׳רוויס מבין את הפקודות המובנות (בורסה, מניות, מייל, בניינים). עם מפתח Gemini אישי הוא מבין כל ניסוח ועונה גם על שאלות אחרות. המפתח נשמר רק בדפדפן הזה ונשלח רק ל־Google.
        </p>
        {!src && (
          <p className="mb-2 text-xs text-sky-200">
            מפתח חינמי:{' '}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="underline">
              aistudio.google.com/apikey
            </a>{' '}
            → Create API key → העתק והדבק כאן.
          </p>
        )}
        {src && <p className="mb-2 text-xs text-emerald-300">{src === 'studio' ? 'משתמש במפתח של סטודיו העיצוב.' : 'מפתח אישי מחובר.'}</p>}
        <div className="flex gap-2">
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="AIza…"
            className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-left outline-none focus:border-sky-400"
            dir="ltr"
            aria-label="מפתח Gemini"
          />
          <button
            className="rounded-lg bg-sky-500/80 px-3 font-bold hover:bg-sky-500 disabled:opacity-40 cursor-pointer"
            disabled={!key.trim()}
            onClick={() => {
              setGeminiKey(key);
              setKey('');
              onClose();
            }}
          >
            שמור
          </button>
          {src === 'own' && (
            <button className="rounded-lg border border-white/15 px-2 hover:bg-white/10 cursor-pointer" onClick={() => (setGeminiKey(null), onClose())}>
              הסר
            </button>
          )}
        </div>
      </div>
      <div className="text-xs text-slate-400">
        <p>
          דואר:{' '}
          {hasMail() ? (
            <span className="text-emerald-300">מחובר במכשיר הזה</span>
          ) : (
            <button className="text-sky-300 underline cursor-pointer" onClick={() => useMailbox.getState().setOpen(true)}>
              לא מחובר: לחיבור פתח את הדואר
            </button>
          )}
        </p>
        <p>בורסה: נתוני Yahoo Finance לבורסת תל אביב, מתעדכנים כל רבע שעה בשעות המסחר. מידע בלבד, לא ייעוץ השקעות.</p>
        <p>קרנות פנסיה, גמל והשתלמות: פנסיה־נט וגמל־נט של רשות שוק ההון (data.gov.il), מתעדכנים פעם בחודש. מידע בלבד, לא ייעוץ פנסיוני.</p>
      </div>
    </div>
  );
}

/** examples: the suggestion chips (the map page offers questions about the sites). */
export default function JarvisPanel({ examples = EXAMPLES, atTop = false, inDock = false }: { examples?: string[]; /** the page has its own Jarvis button in the dock: phones need no second one over the cards */ inDock?: boolean; /** on a phone: under the header, where cards along the bottom don't meet it */ atTop?: boolean }) {
  const { open, mood, partial, log, muted } = useJarvis();
  const [text, setText] = useState('');
  const [settings, setSettings] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' });
  }, [log, partial]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName));
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'j' || e.key === 'J' || e.key === 'ח') {
        e.preventDefault();
        const s = useJarvis.getState();
        s.setOpen(!s.open);
      }
      if (e.key === 'Escape' && useJarvis.getState().open) {
        e.preventDefault();
        useJarvis.getState().setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // a direct link opens Jarvis at once: …/3d/?jarvis
  useEffect(() => {
    if (new URLSearchParams(location.search).has('jarvis')) useJarvis.getState().setOpen(true);
  }, []);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    useJarvis.getState().ask(t);
  };

  return (
    <>
    {!open && (
      <motion.button
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => useJarvis.getState().setOpen(true)}
        aria-label="פתח את ג׳רוויס"
        className={`pointer-events-auto fixed ${atTop ? 'top-48' : 'bottom-[84px]'} left-3 z-30 flex items-center gap-2 rounded-full border border-sky-300/60 bg-slate-950/85 py-2 pe-4 ps-2 text-sm font-extrabold text-sky-100 shadow-[0_0_28px_-4px_#38bdf8] backdrop-blur cursor-pointer md:bottom-auto md:left-4 md:top-20 ${inDock ? 'max-md:hidden' : ''}`}
      >
        <span className="relative grid size-9 place-items-center rounded-full bg-sky-400/25">
          <span className="absolute inset-0 animate-ping rounded-full bg-sky-400/30" aria-hidden />
          <AudioLines className="relative size-5 text-sky-300" />
        </span>
        ג׳רוויס
      </motion.button>
    )}
    <AnimatePresence>
      {open && (
        <motion.section
          key="jarvis"
          aria-label="ג׳רוויס, העוזר הקולי"
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.97 }}
          transition={{ duration: 0.25 }}
          className="pointer-events-auto fixed inset-x-2 bottom-2 z-40 flex max-h-[calc(100vh-1rem)] flex-col overflow-hidden rounded-2xl border border-sky-400/25 bg-slate-950/92 text-white shadow-[0_0_60px_-12px_rgb(56_189_248/0.55)] backdrop-blur-md md:inset-x-auto md:bottom-24 md:left-4 md:max-h-[calc(100vh-7.5rem)] md:w-[460px]"
        >
          <header className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
            <span className={cn('size-2.5 rounded-full', mood === 'listening' ? 'animate-pulse bg-pink-400' : mood === 'thinking' ? 'animate-pulse bg-amber-300' : 'bg-sky-400')} aria-hidden />
            <h2 className="font-extrabold tracking-wide">ג׳רוויס</h2>
            <span className="text-xs text-slate-400" aria-live="polite">
              {MOOD_TEXT[mood]}
            </span>
            <span className="flex-1" />
            <button aria-label={muted ? 'הפעל קול' : 'השתק'} onClick={() => useJarvis.getState().setMuted(!muted)} className="grid size-8 place-items-center rounded-lg hover:bg-white/10 cursor-pointer">
              {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
            <button aria-label="הגדרות" aria-pressed={settings} onClick={() => setSettings((v) => !v)} className="grid size-8 place-items-center rounded-lg hover:bg-white/10 cursor-pointer">
              <Settings className="size-4" />
            </button>
            <button aria-label="סגור" onClick={() => useJarvis.getState().setOpen(false)} className="grid size-8 place-items-center rounded-lg hover:bg-white/10 cursor-pointer">
              <X className="size-4" />
            </button>
          </header>

          <div className="relative h-[240px] shrink-0 bg-[radial-gradient(ellipse_at_center,rgb(14_165_233/0.18),transparent_70%)] sm:h-[280px]" data-jarvis-scene dir="ltr">
            <JarvisScene />
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
            {settings && <SettingsBox onClose={() => setSettings(false)} />}
            <div ref={logRef} className="min-h-[60px] flex-1 space-y-2 overflow-y-auto text-sm scrollbar-thin" aria-live="polite">
              {!log.length && (
                <div className="text-slate-300">
                  <p className="mb-2">שלום. לחץ על המיקרופון ודבר, או הקלד. אפשר לנסות:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {examples.map((e) => (
                      <button key={e} onClick={() => useJarvis.getState().ask(e)} className="rounded-full border border-sky-400/30 bg-sky-400/10 px-2.5 py-1 text-xs hover:bg-sky-400/20 cursor-pointer">
                        {e}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {log.map((l, i) => (
                <div key={i} className={cn('rounded-xl px-3 py-2', l.who === 'אתה' ? 'ms-8 bg-white/8' : 'me-4 border border-sky-400/20 bg-sky-400/8')}>
                  <span className={cn('me-1 text-xs font-bold', l.who === 'אתה' ? 'text-slate-400' : 'text-sky-300')}>{l.who}:</span>
                  {l.text}
                  {l.note && <p className="mt-1 text-[11px] text-slate-400">{l.note}</p>}
                  {l.action === 'gemini' && (
                    <button onClick={() => setSettings(true)} className="mt-2 rounded-lg bg-sky-500/80 px-3 py-1.5 text-xs font-bold hover:bg-sky-500 cursor-pointer">
                      חבר Gemini
                    </button>
                  )}
                </div>
              ))}
              {partial && <p className="ms-8 italic text-slate-400">{partial}…</p>}
            </div>
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <button
                type="button"
                onClick={() => useJarvis.getState().mic()}
                aria-label={mood === 'listening' ? 'הפסק להקשיב' : 'דבר עם ג׳רוויס'}
                title={canListen() ? '' : 'הדפדפן לא תומך בזיהוי דיבור'}
                className={cn(
                  'grid size-11 shrink-0 place-items-center rounded-full border transition-colors cursor-pointer',
                  mood === 'listening' ? 'animate-pulse border-pink-300 bg-pink-500/40' : 'border-sky-300/50 bg-sky-500/25 hover:bg-sky-500/40',
                )}
              >
                {mood === 'listening' ? <MicOff className="size-5" /> : <Mic className="size-5" />}
              </button>
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={geminiKey() ? 'שאל כל דבר…' : 'למשל: מה המצב בבורסה?'}
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 outline-none focus:border-sky-400"
                aria-label="בקשה לג׳רוויס"
              />
              <button type="submit" aria-label="שלח" disabled={!text.trim()} className="grid size-11 shrink-0 place-items-center rounded-xl bg-sky-500/80 hover:bg-sky-500 disabled:opacity-40 cursor-pointer">
                <Send className="size-4 -scale-x-100" />
              </button>
            </form>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
    </>
  );
}
