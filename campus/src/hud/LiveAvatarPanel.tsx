'use client';
import { useEffect, useRef, useState } from 'react';
import { Loader2, PhoneOff, Send, Video } from 'lucide-react';
import { SIGN_IN, useLiveAvatar } from '@/lib/liveAvatar';
import { useJarvis } from '@/store/useJarvis';

/**
 * The live guide's window: a real person on video (LiveAvatar), who speaks Jarvis's answers in
 * Hebrew. Ask by typing here, or through Jarvis (voice too): while the call is on, every answer
 * is spoken by the guide instead of the browser's voice. The call costs credits, so it starts only
 * on a click and ends by itself after five quiet minutes.
 */
export default function LiveAvatarPanel({ className = 'left-3 top-36' }: { className?: string }) {
  const { state, error, video, speaking, note, start, stop } = useLiveAvatar();
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    const el = box.current;
    if (!el || !video) return;
    video.className = 'h-full w-full object-cover';
    el.appendChild(video);
    video.play().catch(() => {});
    return () => void video.remove();
    // the video track can arrive while the call is still connecting, before this box exists:
    // run again once the live card is on screen
  }, [video, state]);
  const ask = () => {
    const t = q.trim();
    if (!t) return;
    setQ('');
    useJarvis.getState().ask(t);
  };
  if (state === 'off' || state === 'connecting')
    return (
      <button
        onClick={start}
        disabled={state === 'connecting'}
        className={`absolute z-30 flex items-center gap-2 rounded-full border border-rose-300/40 bg-slate-950/85 px-4 py-2 text-sm font-bold text-rose-100 shadow-lg backdrop-blur hover:bg-slate-900 disabled:opacity-70 ${className}`}
      >
        {state === 'connecting' ? <Loader2 className="size-4 animate-spin" /> : <Video className="size-4" />}
        {state === 'connecting' ? 'מתחבר למדריכה…' : 'מדריכה חיה (וידאו)'}
      </button>
    );
  if (state === 'error')
    return (
      <div role="alert" className={`absolute z-30 w-72 rounded-xl border border-rose-400/40 bg-slate-950/95 p-3 text-sm text-rose-50 shadow-xl ${className}`}>
        <p>{error}</p>
        <div className="mt-2 flex gap-2">
          <button onClick={() => useLiveAvatar.setState({ state: 'off', error: '' })} className="rounded-lg border border-white/20 px-3 py-1 hover:bg-white/10">
            סגור
          </button>
          {/SPIDER/.test(error) && (
            <a href={SIGN_IN} target="_blank" rel="noreferrer" className="rounded-lg bg-rose-300 px-3 py-1 font-bold text-slate-950">
              להתחברות ב־SPIDER
            </a>
          )}
        </div>
      </div>
    );
  return (
    <section className={`absolute z-30 w-64 overflow-hidden rounded-2xl border border-rose-300/40 bg-slate-950/90 shadow-2xl backdrop-blur ${className}`}>
      <div ref={box} className="relative aspect-[3/4] w-full bg-black">
        {!video && <Loader2 className="absolute inset-0 m-auto size-6 animate-spin text-slate-400" />}
        <span className={`absolute start-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-bold ${speaking ? 'bg-rose-400 text-slate-950' : 'bg-black/60 text-slate-200'}`}>{speaking ? 'מדברת…' : 'בשידור חי'}</span>
      </div>
      {note && <p role="status" className="px-2 pt-2 text-xs leading-snug text-amber-200">{note}</p>}
      <div className="flex items-center gap-1.5 p-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && ask()}
          placeholder="שאל את המדריכה…"
          className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-sm text-slate-100 outline-none placeholder:text-slate-500"
        />
        <button onClick={ask} aria-label="שלח" className="rounded-lg bg-rose-300 p-1.5 text-slate-950">
          <Send className="size-4" />
        </button>
        <button onClick={stop} aria-label="סיום שיחה" title="סיום שיחה" className="rounded-lg bg-white/10 p-1.5 text-rose-200 hover:bg-white/20">
          <PhoneOff className="size-4" />
        </button>
      </div>
    </section>
  );
}
