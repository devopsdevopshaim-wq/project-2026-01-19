'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import { Accessibility, ArrowDown, ArrowRight, ArrowUp, ChevronLeft, ChevronRight, DoorOpen, ExternalLink, Footprints, Home, LogOut, RotateCcw, RotateCw, LayoutGrid, List, Maximize2, Search, X, ZoomIn, Moon, Sun, Waves, House } from 'lucide-react';
import JarvisPanel from '@/hud/JarvisPanel';
import LiveAvatarPanel from '@/hud/LiveAvatarPanel';
import { setSiteNavigator } from '@/lib/jarvis/brain';
import { getStatus, requestCheck, statusText, STATUS_COLOR, useStatusStore } from '@/lib/status';
import { shotSet, useShots } from '@/lib/shots';
import { asset } from '@/lib/utils';
import VillageScene from './VillageScene';
import { ShowCard, ShowWalkHud } from './ShowCard';
import { PAD } from './walkState';
import { useNight } from './night';
import { enterRoom, NV, ROOMS, selectVilla, setWalk, stepVilla, streetName, useVillage, visitPool, visitShow, villaOf, VILLAS, type RoomId } from './layout';

type Shots = ReturnType<typeof useShots>;
const EXAMPLES = ['קח אותי לטוטו', 'איזה אתר לחשבונות הבית?', 'הבא', 'מה המצב בבורסה?'];

/* ───────────── accessibility preferences (kept in this browser) ───────────── */

interface Prefs {
  scale: number;
  contrast: boolean;
  /** calm: no camera flights (also when the system asks for reduced motion) */
  calm: boolean;
  night: boolean;
}
const KEY = 'village-prefs';
const usePrefs = create<Prefs>(() => {
  const base = { scale: 1, contrast: false, calm: false, night: true };
  if (typeof window === 'undefined') return base;
  try {
    return { ...base, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return base;
  }
});
const setPrefs = (p: Partial<Prefs>) => {
  usePrefs.setState(p);
  try {
    localStorage.setItem(KEY, JSON.stringify(usePrefs.getState()));
  } catch {}
};

function PrefsMenu({ onClose }: { onClose: () => void }) {
  const { scale, contrast, calm } = usePrefs();
  return (
    <div role="dialog" aria-label="הגדרות נגישות" className="panel absolute end-0 top-12 z-40 w-72 rounded-xl border border-white/15 bg-slate-950/95 p-3 text-sm shadow-2xl">
      <div className="mb-2 flex items-center">
        <h2 className="flex-1 font-extrabold">נגישות</h2>
        <button onClick={onClose} aria-label="סגור את הגדרות הנגישות" className="rounded-lg p-1 hover:bg-white/10">
          <X className="size-5" />
        </button>
      </div>
      <p className="mb-1 text-slate-300">גודל הטקסט</p>
      <div className="mb-3 flex gap-1.5" role="group" aria-label="גודל הטקסט">
        {[1, 1.15, 1.3].map((s, k) => (
          <button key={s} aria-pressed={scale === s} onClick={() => setPrefs({ scale: s })} className={`flex-1 rounded-lg border px-2 py-2 font-bold ${scale === s ? 'border-sky-300 bg-sky-400 text-slate-950' : 'border-white/20 hover:bg-white/10'}`} style={{ fontSize: `${0.85 + k * 0.2}rem` }}>
            א
          </button>
        ))}
      </div>
      <label className="mb-2 flex cursor-pointer items-center gap-2">
        <input type="checkbox" checked={contrast} onChange={(e) => setPrefs({ contrast: e.target.checked })} className="size-5 accent-sky-400" />
        ניגודיות גבוהה
      </label>
      <label className="mb-2 flex cursor-pointer items-center gap-2">
        <input type="checkbox" checked={calm} onChange={(e) => setPrefs({ calm: e.target.checked })} className="size-5 accent-sky-400" />
        בלי תנועת מצלמה (מעבר מיידי)
      </label>
      <p className="mt-2 border-t border-white/10 pt-2 text-xs leading-relaxed text-slate-300">
        מקלדת: חיצים — וילה הבאה/הקודמת · 1–4 — חדרים · Enter על כפתור — פתיחה · Esc — חזרה · / — חיפוש
      </p>
    </div>
  );
}

/* ───────────── the list of streets and villas ───────────── */

function SiteList({ onPick, searchRef }: { onPick: () => void; searchRef: React.RefObject<HTMLInputElement | null> }) {
  const [q, setQ] = useState('');
  const selected = useVillage((s) => s.selected);
  const results = useStatusStore((x) => x.results);
  const shown = useMemo(() => {
    const w = q.trim().toLowerCase();
    return VILLAS.filter((v) => !w || `${v.site.name} ${v.site.group} ${v.site.desc} ${v.site.words} ${v.site.url}`.toLowerCase().includes(w));
  }, [q]);
  return (
    <nav aria-label="הרחובות והווילות" className="flex h-full flex-col">
      <label className="m-2 flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-2 py-2">
        <Search className="size-4 text-slate-300" aria-hidden />
        <span className="sr-only">חיפוש אתר</span>
        <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="חפש אתר…" className="w-full bg-transparent outline-none placeholder:text-slate-400" />
      </label>
      <ul className="flex-1 overflow-y-auto px-1 pb-2">
        {shown.map((v, k) => (
          <li key={v.i}>
            {(k === 0 || streetName(shown[k - 1]) !== streetName(v)) && <h3 className="px-2 pb-1 pt-3 text-xs font-bold text-slate-300">{streetName(v)}</h3>}
            <button
              onClick={() => {
                selectVilla(v.i);
                onPick();
              }}
              aria-current={selected === v.i ? 'true' : undefined}
              className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start hover:bg-white/10 ${selected === v.i ? 'bg-white/15' : ''}`}
            >
              <span className="w-6 shrink-0 text-center text-xs font-bold text-slate-300">{v.no}</span>
              <span className="h-5 w-1 shrink-0 rounded-full" style={{ background: v.site.color }} aria-hidden />
              <span className="min-w-0 flex-1 truncate">{v.site.name}</span>
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: STATUS_COLOR[getStatus(results, v.site.url).state] }} aria-hidden />
            </button>
          </li>
        ))}
        {!shown.length && <li className="p-3 text-slate-300">לא נמצא אתר כזה.</li>}
      </ul>
    </nav>
  );
}

/* ───────────── the open villa: what it is, its rooms, the way in ───────────── */

function roomPics(shots: Shots, key: string): Record<RoomId, string | undefined> {
  const s = shotSet(shots, key);
  return { lobby: s.hero, salon: s.s1 ?? s.hero, study: s.s2 ?? s.s1 ?? s.hero, phone: s.m ?? s.hero };
}

function VillaCard({ shots }: { shots: Shots }) {
  const i = useVillage((s) => s.selected);
  const room = useVillage((s) => s.room);
  const walk = useVillage((s) => s.walk);
  const v = i === null ? null : VILLAS[i];
  const st = useStatusStore((x) => (v ? getStatus(x.results, v.site.url) : null));
  if (!v || !st || walk) return null;
  const pics = roomPics(shots, v.site.key);
  return (
    <section aria-label={`וילה: ${v.site.name}`} className="panel absolute inset-x-2 bottom-2 z-30 mx-auto max-w-2xl rounded-2xl border bg-slate-950/92 p-3 text-slate-100 shadow-2xl backdrop-blur" style={{ borderColor: v.site.color + 'aa' }}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-extrabold leading-tight">{v.site.name}</h2>
          <p className="text-sm text-slate-300">
            {streetName(v)} {v.no}
          </p>
          {v.site.desc && !room && <p className="mt-1 line-clamp-2 text-sm text-slate-200">{v.site.desc}</p>}
          <p className={`mt-1 flex items-center gap-1.5 text-sm text-slate-200 ${room ? 'sr-only' : ''}`}>
            <span className="size-2.5 rounded-full" style={{ background: STATUS_COLOR[st.state] }} aria-hidden />
            {statusText(st)}
          </p>
        </div>
        <button onClick={() => selectVilla(null)} aria-label="חזרה לשכונה" className="rounded-lg p-2 hover:bg-white/10">
          <X className="size-5" />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5" role="group" aria-label="החדרים בווילה">
        {ROOMS.map((r, k) => (
          <button
            key={r.id}
            onClick={() => enterRoom(room === r.id ? null : r.id)}
            aria-pressed={room === r.id}
            className={`overflow-hidden rounded-lg border text-start ${room === r.id ? 'border-amber-300 ring-2 ring-amber-300' : 'border-white/15 hover:border-white/40'}`}
          >
            {room ? null : pics[r.id] ? (
              // eslint-disable-next-line @next/next/no-img-element -- static export: a picture from the data branch
              <img src={pics[r.id]} alt="" className={`aspect-[16/10] w-full object-cover ${r.id === 'phone' ? 'object-center' : 'object-top'}`} />
            ) : (
              <span className="block aspect-[16/10] w-full" style={{ background: v.site.color + '55' }} />
            )}
            <span className={`block px-1.5 font-bold leading-tight ${room ? 'py-2 text-center text-sm' : 'py-1 text-xs'}`}>
              {k + 1}. {r.name}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <a href={v.site.url} target="_blank" rel="noreferrer" className="flex min-h-10 items-center gap-1.5 rounded-lg px-4 py-2 text-base font-extrabold text-slate-950" style={{ background: v.site.color }}>
          <DoorOpen className="size-5" aria-hidden /> כניסה לאתר
          <span className="sr-only">(נפתח בלשונית חדשה)</span>
        </a>
        <button onClick={() => setWalk(true)} className="flex min-h-10 items-center gap-1.5 rounded-lg border border-emerald-300/60 px-3 py-2 font-bold text-emerald-100 hover:bg-white/10">
          <Footprints className="size-4" aria-hidden /> הליכה בגוף ראשון
        </button>
        {room && room !== 'lobby' && (
          <button onClick={() => useVillage.setState({ zoom: room })} className="flex min-h-10 items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10">
            <ZoomIn className="size-4" aria-hidden /> הגדל את התמונה
          </button>
        )}
        {room && (
          <button onClick={() => enterRoom(null)} className="flex min-h-10 items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10">
            <Home className="size-4" aria-hidden /> כל הבית
          </button>
        )}
        <span className="flex-1" />
        <button onClick={() => stepVilla(-1)} aria-label="הווילה הקודמת" className="rounded-lg border border-white/20 p-2 hover:bg-white/10">
          <ChevronRight className="size-5" />
        </button>
        <span className="text-xs text-slate-300">
          {i! + 1}/{NV}
        </span>
        <button onClick={() => stepVilla(1)} aria-label="הווילה הבאה" className="rounded-lg border border-white/20 p-2 hover:bg-white/10">
          <ChevronLeft className="size-5" />
        </button>
      </div>
    </section>
  );
}

/** The walking pad for touch screens (and anyone without the keys). */
function Pad() {
  return (
    <div className="absolute bottom-32 end-3 z-30 grid grid-cols-3 gap-1.5" role="group" aria-label="כפתורי הליכה">
      <span />
      <PadButton k="fwd" label="קדימה">
        <ArrowUp className="size-6" />
      </PadButton>
      <span />
      <PadButton k="right" label="סיבוב ימינה">
        <RotateCw className="size-6" />
      </PadButton>
      <PadButton k="back" label="אחורה">
        <ArrowDown className="size-6" />
      </PadButton>
      <PadButton k="left" label="סיבוב שמאלה">
        <RotateCcw className="size-6" />
      </PadButton>
    </div>
  );
}

/** A held on-screen button: walks while pressed (mouse, touch or keyboard). */
function PadButton({ k, label, children }: { k: keyof typeof PAD; label: string; children: React.ReactNode }) {
  const on = () => void (PAD[k] = true);
  const off = () => void (PAD[k] = false);
  useEffect(() => () => void (PAD[k] = false), [k]);
  return (
    <button
      aria-label={label}
      title={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        on();
      }}
      onPointerUp={off}
      onPointerCancel={off}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && on()}
      onKeyUp={off}
      onBlur={off}
      className="flex size-14 touch-none select-none items-center justify-center rounded-xl border border-white/25 bg-slate-950/85 text-white hover:bg-white/10 active:bg-sky-400 active:text-slate-950"
    >
      {children}
    </button>
  );
}

/** While walking: where you are, what you look at, the keys, a crosshair and a walking pad. */
function WalkHud() {
  const walk = useVillage((s) => s.walk);
  const i = useVillage((s) => s.selected);
  const here = useVillage((s) => s.here);
  const facing = useVillage((s) => s.facing);
  if (!walk || i === null) return null;
  const v = VILLAS[i];
  const hereRoom = ROOMS.find((r) => r.id === here);
  const face = ROOMS.find((r) => r.id === facing);
  return (
    <>
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-black/40" aria-hidden />
      <section aria-label="הליכה בגוף ראשון" className="panel absolute inset-x-2 bottom-2 z-30 mx-auto flex max-w-2xl flex-wrap items-center gap-2 rounded-2xl border bg-slate-950/92 p-3 text-slate-100 shadow-2xl backdrop-blur" style={{ borderColor: v.site.color + 'aa' }}>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-extrabold leading-tight">
            {v.site.name} · {hereRoom ? hereRoom.name : 'בגינה'}
          </h2>
          <p className="text-xs leading-relaxed text-slate-300">W / ↑ קדימה · S / ↓ אחורה · A / D צעד לצד · ← / → סיבוב · גרירה — הסתכלות · Shift — מהר · Esc — יציאה</p>
        </div>
        {face ? (
          <button
            onClick={() => (face.id === 'lobby' ? window.open(v.site.url, '_blank', 'noopener') : useVillage.setState({ zoom: face.id }))}
            className="flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-2 font-extrabold text-slate-950"
            style={{ background: v.site.color }}
          >
            {face.id === 'lobby' ? <DoorOpen className="size-4" aria-hidden /> : <ZoomIn className="size-4" aria-hidden />}
            {face.id === 'lobby' ? 'כניסה לאתר' : `הגדל: ${face.name}`} <kbd className="rounded bg-black/20 px-1 text-xs">Enter</kbd>
          </button>
        ) : (
          <a href={v.site.url} target="_blank" rel="noreferrer" className="flex min-h-10 items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10">
            <ExternalLink className="size-4" aria-hidden /> כניסה לאתר
          </a>
        )}
        <button onClick={() => setWalk(false)} className="flex min-h-10 items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10">
          <LogOut className="size-4" aria-hidden /> יציאה מההליכה
        </button>
      </section>
      <Pad />
    </>
  );
}

/** A room's picture, large. */
function Lightbox({ shots }: { shots: Shots }) {
  const zoom = useVillage((s) => s.zoom);
  const i = useVillage((s) => s.selected);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (zoom) close.current?.focus();
  }, [zoom]);
  if (!zoom || i === null) return null;
  const v = VILLAS[i];
  const r = ROOMS.find((x) => x.id === zoom)!;
  const src = roomPics(shots, v.site.key)[zoom];
  return (
    <div role="dialog" aria-modal="true" aria-label={`${r.name} — ${v.site.name}`} className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => useVillage.setState({ zoom: null })}>
      <figure className="panel max-h-full max-w-5xl overflow-hidden rounded-2xl border border-white/20 bg-slate-950" onClick={(e) => e.stopPropagation()}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- static export
          <img src={src} alt={`${v.site.name}: ${r.shows}`} className={`max-h-[75dvh] w-auto ${zoom === 'phone' ? 'mx-auto' : 'w-full'} object-contain`} />
        ) : (
          <p className="p-10 text-center">התמונה תצולם בסבב הצילומים הבא.</p>
        )}
        <figcaption className="flex items-center gap-2 p-3">
          <span className="flex-1 font-bold">
            {v.site.name} · {r.name} · {r.shows}
          </span>
          <a href={v.site.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-lg px-3 py-2 font-bold text-slate-950" style={{ background: v.site.color }}>
            <ExternalLink className="size-4" aria-hidden /> כניסה לאתר
          </a>
          <button ref={close} onClick={() => useVillage.setState({ zoom: null })} className="rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10">
            סגור
          </button>
        </figcaption>
      </figure>
    </div>
  );
}

/** Everything without 3D: every villa as a card with its pictures, for screen readers and small screens. */
function PlainView({ shots, onClose }: { shots: Shots; onClose: () => void }) {
  const results = useStatusStore((x) => x.results);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus(), []);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="plain-title" className="panel absolute inset-0 z-50 overflow-y-auto bg-slate-950 p-4 text-slate-100">
      <div className="mx-auto max-w-5xl">
        <div className="mb-3 flex items-center gap-2">
          <h2 id="plain-title" ref={head} tabIndex={-1} className="flex-1 text-2xl font-extrabold outline-none">
            כל הווילות — תצוגה פשוטה
          </h2>
          <button onClick={onClose} className="rounded-lg border border-white/20 px-4 py-2 font-bold hover:bg-white/10">
            חזרה לתלת ממד
          </button>
        </div>
        <section aria-label="וילה לדוגמה" className="mb-5 rounded-xl border border-amber-300/40 bg-white/5 p-3">
          <h3 className="text-lg font-bold">וילה לדוגמה</h3>
          <p className="text-sm text-slate-200">שתי קומות, 204 מ&quot;ר: סלון ופינת אוכל, מטבח, שלושה חדרי שינה, שני חדרי רחצה ושירותי אורחים.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <a href={asset('/models/villa/drawings.pdf')} target="_blank" rel="noreferrer" className="rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10">
              השרטוטים (PDF, לשונית חדשה)
            </a>
            <button
              onClick={() => {
                visitShow();
                onClose();
              }}
              className="rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10"
            >
              לווילה בתלת ממד
            </button>
          </div>
        </section>
        {[...new Set(VILLAS.map(streetName))].map((street) => (
          <section key={street} aria-label={street} className="mb-5">
            <h3 className="mb-2 text-lg font-bold">{street}</h3>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {VILLAS.filter((v) => streetName(v) === street).map((v) => {
                const pics = roomPics(shots, v.site.key);
                const st = getStatus(results, v.site.url);
                return (
                  <li key={v.i} className="overflow-hidden rounded-xl border border-white/15 bg-white/5">
                    {pics.lobby && (
                      // eslint-disable-next-line @next/next/no-img-element -- static export
                      <img src={pics.lobby} alt={`צילום של ${v.site.name}`} loading="lazy" className="aspect-[16/10] w-full object-cover object-top" />
                    )}
                    <div className="p-3">
                      <h4 className="text-lg font-extrabold">
                        {v.site.name} <span className="text-sm font-normal text-slate-300">· מספר {v.no}</span>
                      </h4>
                      {v.site.desc && <p className="text-sm text-slate-200">{v.site.desc}</p>}
                      <p className="mt-1 text-sm text-slate-300">{statusText(st)}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <a href={v.site.url} target="_blank" rel="noreferrer" className="rounded-lg px-3 py-2 font-bold text-slate-950" style={{ background: v.site.color }}>
                          כניסה לאתר <span className="sr-only">{v.site.name} (לשונית חדשה)</span>
                        </a>
                        <button
                          onClick={() => {
                            selectVilla(v.i);
                            onClose();
                          }}
                          className="rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10"
                        >
                          לווילה בתלת ממד <span className="sr-only">{v.site.name}</span>
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Says what changed, for screen readers. */
function Announcer() {
  const sel = useVillage((s) => s.selected);
  const room = useVillage((s) => s.room);
  const walk = useVillage((s) => s.walk);
  const here = useVillage((s) => s.here);
  const facing = useVillage((s) => s.facing);
  const place = useVillage((s) => s.place);
  const floor = useVillage((s) => s.floor);
  const showRoom = useVillage((s) => s.showRoom);
  let text = 'מבט על כל השכונה';
  if (place === 'show') text = walk ? `הליכה בווילה לדוגמה. ${showRoom ? `אתה ב${showRoom}` : 'אתה בגינה'}.` : `וילה לדוגמה: ${floor === 'out' ? 'מבט מבחוץ' : floor === 'ground' ? 'קומת הקרקע' : 'הקומה הראשונה'}.`;
  else if (place === 'pool') text = 'בריכת השכונה';
  if (sel !== null && walk) {
    const h = ROOMS.find((x) => x.id === here);
    const f = ROOMS.find((x) => x.id === facing);
    text = `הליכה בגוף ראשון. ${h ? `אתה ב${h.name}` : 'אתה בגינה'}.${f ? ` מולך: ${f.shows}. Enter ${f.id === 'lobby' ? 'לכניסה לאתר' : 'להגדלה'}.` : ''}`;
  } else if (sel !== null) {
    const v = VILLAS[sel];
    const r = ROOMS.find((x) => x.id === room);
    text = r ? `${r.name} בווילה של ${v.site.name}: ${r.shows}` : `הווילה של ${v.site.name}, ${streetName(v)} ${v.no}. ארבעה חדרים, מקשים 1 עד 4.`;
  }
  return (
    <p aria-live="polite" className="sr-only">
      {text}
    </p>
  );
}

export default function Village() {
  const shots = useShots();
  const [low, setLow] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [plain, setPlain] = useState(false);
  const { scale, contrast, calm, night } = usePrefs();
  useEffect(() => useNight.setState({ night }), [night]);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    document.documentElement.style.fontSize = `${scale * 100}%`;
    return () => void (document.documentElement.style.fontSize = '');
  }, [scale]);
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 768px) and (pointer: coarse)').matches;
    setLow(mobile);
    setListOpen(!mobile);
    for (const v of VILLAS) requestCheck(v.site.url);
    const site = new URLSearchParams(location.search).get('site');
    if (site && villaOf(site) >= 0) selectVilla(villaOf(site));
    else if (new URLSearchParams(location.search).get('place') === 'show') visitShow();
    setSiteNavigator({
      select: (key) => selectVilla(key === null ? null : villaOf(key) >= 0 ? villaOf(key) : null),
      step: stepVilla,
      street: () => useVillage.getState().selected !== null && enterRoom('salon'),
    });
    const keys = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el.isContentEditable) return;
      const s = useVillage.getState();
      if (s.walk) {
        // walking: the walk has the arrows; Esc closes the picture, then ends the walk
        if (e.key === 'Escape') {
          if (s.zoom) useVillage.setState({ zoom: null });
          else setWalk(false);
        }
        return;
      }
      if (e.key === 'Escape') {
        if (s.zoom) useVillage.setState({ zoom: null });
        else if (s.room) enterRoom(null);
        else if (s.place === 'show' && s.floor !== 'out') visitShow();
        else selectVilla(null);
      } else if (e.key === 'ArrowLeft') stepVilla(1);
      else if (e.key === 'ArrowRight') stepVilla(-1);
      else if (/^[1-4]$/.test(e.key) && s.selected !== null) enterRoom(ROOMS[+e.key - 1].id);
      else if (e.key === '/') {
        e.preventDefault();
        setListOpen(true);
        setTimeout(() => search.current?.focus(), 0);
      } else return;
    };
    addEventListener('keydown', keys);
    return () => {
      setSiteNavigator(null);
      removeEventListener('keydown', keys);
    };
  }, []);
  return (
    <main className="village relative h-dvh w-full overflow-hidden bg-[#0b1220] text-slate-100" data-contrast={contrast ? 'high' : undefined}>
      <a href="#village-list" onClick={() => setListOpen(true)} className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-amber-300 focus:px-3 focus:py-2 focus:font-bold focus:text-slate-950">
        דלג לרשימת האתרים
      </a>
      <div dir="ltr" className="absolute inset-0" aria-hidden>
        <VillageScene shots={shots} low={low} reduced={calm} />
      </div>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-start gap-2 p-3">
        <div className="panel pointer-events-auto rounded-xl border border-white/10 bg-slate-950/85 px-3 py-2 backdrop-blur">
          <h1 className="text-lg font-extrabold">שכונת האתרים</h1>
          <p className="text-sm text-slate-300 md:max-xl:hidden">{NV} וילות, וילה לכל אתר · לחץ על בית, או בחר מהרשימה</p>
        </div>
        <span className="flex-1" />
        <div className="pointer-events-auto relative flex flex-wrap justify-end gap-2 text-sm">
          <button onClick={() => setListOpen((o) => !o)} aria-expanded={listOpen} aria-controls="village-list" className="panel flex min-h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/85 px-3 py-2 hover:bg-white/10">
            <List className="size-4" aria-hidden /> <span className="hidden xl:inline">רשימה</span>
            <span className="sr-only xl:hidden">רשימת האתרים</span>
          </button>
          <button onClick={() => visitShow()} className="panel flex min-h-10 items-center gap-1.5 rounded-lg border border-amber-300/50 bg-slate-950/85 px-3 py-2 hover:bg-white/10">
            <House className="size-4 text-amber-300" aria-hidden /> <span className="hidden xl:inline">וילה לדוגמה</span>
            <span className="sr-only xl:hidden">לווילה לדוגמה</span>
          </button>
          <button onClick={visitPool} className="panel flex min-h-10 items-center gap-1.5 rounded-lg border border-cyan-300/50 bg-slate-950/85 px-3 py-2 hover:bg-white/10">
            <Waves className="size-4 text-cyan-300" aria-hidden /> <span className="hidden xl:inline">בריכה</span>
            <span className="sr-only xl:hidden">לבריכת השכונה</span>
          </button>
          <button onClick={() => setPrefs({ night: !night })} className="panel flex min-h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/85 px-3 py-2 hover:bg-white/10">
            {night ? <Sun className="size-4 text-amber-300" aria-hidden /> : <Moon className="size-4 text-indigo-300" aria-hidden />} <span className="hidden xl:inline">{night ? 'יום' : 'לילה'}</span>
            <span className="sr-only xl:hidden">{night ? 'מעבר ליום' : 'מעבר ללילה'}</span>
          </button>
          <button onClick={() => setPlain(true)} className="panel flex min-h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/85 px-3 py-2 hover:bg-white/10">
            <LayoutGrid className="size-4" aria-hidden /> <span className="hidden xl:inline">תצוגה פשוטה</span>
            <span className="sr-only xl:hidden">תצוגה פשוטה ללא תלת ממד</span>
          </button>
          <button onClick={() => setMenu((m) => !m)} aria-expanded={menu} className="panel flex min-h-10 items-center gap-1.5 rounded-lg border border-sky-300/50 bg-slate-950/85 px-3 py-2 hover:bg-white/10">
            <Accessibility className="size-4 text-sky-300" aria-hidden /> נגישות
          </button>
          <a href={asset('/hall/')} className="panel hidden min-h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/85 px-3 py-2 hover:bg-white/10 md:flex">
            <Maximize2 className="size-4" aria-hidden /> אולם
          </a>
          <a href={asset('/')} target="_top" className="panel flex min-h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/85 px-3 py-2 hover:bg-white/10">
            <ArrowRight className="size-4" aria-hidden /> <span className="hidden xl:inline">לקמפוס</span>
            <span className="sr-only xl:hidden">חזרה לקמפוס</span>
          </a>
          {menu && <PrefsMenu onClose={() => setMenu(false)} />}
        </div>
      </header>
      {listOpen && (
        <aside id="village-list" className="panel absolute bottom-3 start-3 top-24 z-20 w-72 overflow-hidden rounded-xl border border-white/10 bg-slate-950/88 backdrop-blur max-md:bottom-56">
          <SiteList searchRef={search} onPick={() => window.innerWidth < 768 && setListOpen(false)} />
        </aside>
      )}
      <VillaCard shots={shots} />
      <WalkHud />
      <ShowCard />
      <ShowWalkHud pad={<Pad />} />
      <Lightbox shots={shots} />
      <Announcer />
      <JarvisPanel examples={EXAMPLES} atTop />
      <LiveAvatarPanel />
      {plain && <PlainView shots={shots} onClose={() => setPlain(false)} />}
    </main>
  );
}
