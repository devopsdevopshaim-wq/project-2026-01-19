'use client';
import { useEffect, useRef, useState } from 'react';
import { Activity, Bell, Mail, Building2, Check, ChevronLeft, Cloud, Ellipsis, LayoutGrid, CloudRain, Gauge, House, MapPin, Moon, Radio, Search, Snowflake, Sun, SunMedium } from 'lucide-react';
import { floors } from '@/data/floors';
import { districts } from '@/data/districts';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Tip } from '@/components/ui/tooltip';
import { buildingById, findRoom } from '@/lib/layout';
import { useCampus, useCameraHud } from '@/store/useCampus';
import { asset, cn } from '@/lib/utils';
import { useDigest } from '@/lib/digest';
import { useMailbox } from '@/lib/mailbox';
import { useProblemCount } from './HealthBoard';

function Crumb({ label, active, onClick, color, className }: { label: string; active: boolean; onClick: () => void; color?: string; className?: string }) {
  return (
    <button
      onClick={onClick}
      disabled={active}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1 text-sm transition-colors max-w-[42vw] truncate',
        className,
        active ? 'font-bold text-white cursor-default' : 'text-slate-300 hover:bg-white/8 hover:text-white cursor-pointer',
      )}
    >
      {color && <span className="size-2 shrink-0 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />}
      <span className="truncate">{label}</span>
    </button>
  );
}

export default function TopBar() {
  const buildingId = useCampus((s) => s.buildingId);
  const roomId = useCampus((s) => s.roomId);
  const quality = useCampus((s) => s.quality);
  // on large screens the side rail sits at the start edge: the crumbs move past it
  const folded = useCampus((s) => !!s.buildingId || s.directoryOpen || !!s.activeFloor);
  const { goCampus, goBuilding, setSearchOpen, setQuality } = useCampus.getState();

  const b = buildingId ? buildingById.get(buildingId) : undefined;
  const cell = findRoom(buildingId, roomId);

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className={cn('pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-3 sm:p-4', folded ? 'lg:ps-[6.5rem]' : 'lg:ps-[18rem]')}
    >
      <nav aria-label="מיקום בקמפוס" className="glass pointer-events-auto flex min-w-0 items-center gap-1 rounded-2xl p-1.5 pe-2">
        <Tip label="חזרה למתחם הראשי" side="bottom">
          <button
            onClick={goCampus}
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 text-slate-950 shadow-[0_0_20px_-4px_rgb(56_189_248/0.9)] cursor-pointer"
            aria-label="המתחם הראשי"
          >
            <House className="size-4.5" />
          </button>
        </Tip>
        <Crumb label="המתחם הראשי" active={!b} onClick={goCampus} className="max-sm:hidden" />
        {b && (
          <>
            <ChevronLeft className="size-4 shrink-0 text-slate-500 max-sm:hidden" aria-hidden />
            <Crumb label={b.def.name} active={!cell} onClick={() => goBuilding(b.def.id)} color={b.def.color} />
          </>
        )}
        {b && cell && (
          <>
            <ChevronLeft className="size-4 shrink-0 text-slate-500 max-sm:hidden" aria-hidden />
            {/* phones: the panel below names the room, the bar keeps the way back to the building */}
            <Crumb label={cell.room.name} active onClick={() => {}} className="max-sm:hidden" />
          </>
        )}
      </nav>

      <div className="pointer-events-auto flex shrink-0 items-center gap-2">
        <Button variant="outline" className="glass hidden sm:inline-flex lg:hidden" onClick={() => setSearchOpen(true)}>
          <Search />
          <span>חיפוש אתר או חדר</span>
          <kbd className="rounded-md border border-white/15 px-1.5 text-[10px] text-slate-400">Ctrl K</kbd>
        </Button>
        <Button variant="outline" size="icon" className="glass sm:hidden" onClick={() => setSearchOpen(true)} aria-label="חיפוש">
          <Search />
        </Button>
        <Tip label={`שכונת SPIDER: ${districts.length} בניינים חכמים, ${floors.length} קומות, קומה לכל אתר`} side="bottom">
          <Button
            variant="outline"
            className="glass gap-1.5 px-3 lg:hidden"
            onClick={() => {
              const st = useCampus.getState();
              if (st.buildingId) st.goCampus();
              st.setDirectoryOpen(!st.directoryOpen);
            }}
            aria-label="בנייני השכונה"
          >
            <Building2 className="text-sky-300" />
            <span className="max-sm:hidden">בניינים</span>
          </Button>
        </Tip>
        <HealthButton />
        <Tip label="תיבת הדואר: כל התיקיות, ההודעות והאחסון" side="bottom">
          <Button variant="outline" size="icon" className="glass max-sm:hidden lg:hidden" onClick={() => useMailbox.getState().setOpen(true)} aria-label="תיבת הדואר">
            <Mail className="text-sky-300" />
          </Button>
        </Tip>
        <DigestBell />
        <Compass />
        <Tip label="שכונת הווילות: וילה לכל אתר, עם חדרים ותמונות מהאתר ואנשים שנכנסים ויוצאים" side="bottom">
          <a href={asset('/villas/')} className="glass inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-emerald-300/40 max-sm:hidden px-2.5 text-xs font-bold text-white" aria-label="שכונת הווילות">
            <House className="size-4 text-emerald-300" />
            <span className="max-xl:hidden">שכונת הווילות</span>
          </a>
        </Tip>
        <Tip label="בניינים אמיתיים: עמק הסיליקון בתלת-ממד מ-OpenStreetMap, חינם, עם האתרים שלך" side="bottom">
          <a href={asset('/real/')} className="glass inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-white/10 max-sm:hidden px-2.5 text-xs font-bold text-white" aria-label="בניינים אמיתיים">
            <Building2 className="size-4 text-sky-300" />
            <span className="max-xl:hidden">בניינים אמיתיים</span>
          </a>
        </Tip>
        <Conditions />
        <Tip label={quality === 'high' ? 'איכות גבוהה (צללים רכים + AO). לחץ למצב חסכוני' : 'מצב חסכוני. לחץ לאיכות גבוהה'} side="bottom">
          <Button
            variant="outline"
            size="icon"
            className={cn('glass max-sm:hidden', quality === 'high' && 'text-sky-300')}
            onClick={() => setQuality(quality === 'high' ? 'low' : 'high')}
            aria-label="איכות גרפיקה"
          >
            <Gauge />
          </Button>
        </Tip>
        <MoreMenu />
      </div>
    </motion.header>
  );
}

/** Phones: everything that does not fit in the bar, by name, in one menu. */
function MoreMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const quality = useCampus((s) => s.quality);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    // capture + stop: Esc closes the menu only, it does not also step the campus one level up
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      box.current?.querySelector('button')?.focus();
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', esc, true);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', esc, true);
    };
  }, [open]);
  const row = 'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-start text-sm hover:bg-white/8 [&_svg]:size-4.5 [&_svg]:shrink-0';
  const run = (fn: () => void) => () => {
    fn();
    setOpen(false);
  };
  return (
    <div ref={box} className="relative sm:hidden">
      <Button variant="outline" size="icon" className="glass" onClick={() => setOpen((v) => !v)} aria-label="עוד" aria-expanded={open}>
        <Ellipsis />
      </Button>
      {open && (
        <div className="absolute end-0 top-12 z-40 w-60 rounded-2xl border border-white/15 bg-slate-950/95 p-2 shadow-2xl">
          <a href={asset('/gallery/')} className={row}>
            <LayoutGrid className="text-violet-300" /> גלריית האתרים
          </a>
          <a href={asset('/villas/')} className={row}>
            <House className="text-emerald-300" /> שכונת הווילות
          </a>
          <a href={asset('/real/')} className={row}>
            <Building2 className="text-sky-300" /> בניינים אמיתיים
          </a>
          <button className={row} onClick={run(() => useMailbox.getState().setOpen(true))}>
            <Mail className="text-sky-300" /> תיבת הדואר
          </button>
          <button className={row} onClick={run(() => useDigest.getState().setOpen(true))}>
            <Bell className="text-emerald-300" /> הדו״ח היומי
          </button>
          <button className={row} onClick={run(() => useCampus.getState().setQuality(quality === 'high' ? 'low' : 'high'))}>
            <Gauge className={quality === 'high' ? 'text-sky-300' : undefined} /> {quality === 'high' ? 'מעבר למצב חסכוני' : 'מעבר לאיכות גבוהה'}
          </button>
        </div>
      )}
    </div>
  );
}

/** Which way the camera looks: the needle points north (−z), like the compass of a site plan. */
function Compass() {
  const heading = useCameraHud((h) => Math.round((Math.atan2(h.tx - h.x, h.tz - h.z) * 180) / Math.PI / 5) * 5);
  const tour = useCampus((s) => s.tour);
  // camera looking along −z (north) → needle straight up
  const rot = 180 - heading;
  return (
    <Tip label={tour ? 'סיור 360° פעיל. לחץ לעצירה' : 'מצפן. לחץ לסיור 360° סביב המתחם'} side="bottom">
      <Button
        variant="outline"
        className="glass hidden gap-2 px-2.5 sm:inline-flex"
        onClick={() => {
          const st = useCampus.getState();
          if (st.buildingId) st.goCampus();
          st.setTour(!st.tour);
        }}
        aria-label="סיור 360°"
        aria-pressed={tour}
      >
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden style={{ transform: `rotate(${rot}deg)`, transition: 'transform 0.3s' }}>
          <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeOpacity="0.35" />
          <path d="M12 3.5 L14.6 12 H9.4 Z" fill="#f87171" />
          <path d="M12 20.5 L9.4 12 H14.6 Z" fill="#e2e8f0" />
        </svg>
        <span className={cn('text-xs font-bold tabular-nums', tour && 'text-sky-300')}>360°</span>
      </Button>
    </Tip>
  );
}

const WEATHER = {
  sunny: { icon: SunMedium, label: 'חמים ובהיר', cls: 'text-amber-300' },
  cloudy: { icon: Cloud, label: 'מעונן', cls: 'text-slate-200' },
  rain: { icon: CloudRain, label: 'גשם חורפי', cls: 'text-sky-300' },
  snow: { icon: Snowflake, label: 'שלג', cls: 'text-white' },
} as const;

/** Weather & time: live (the viewer's real conditions) or a manual choice. */
function Conditions() {
  // phones: inside a building the bar gives this place to the building's name
  const inBuilding = useCampus((st) => !!st.buildingId);
  const live = useCampus((s) => s.live);
  const info = useCampus((s) => s.liveInfo);
  const err = useCampus((s) => s.liveError);
  const weather = useCampus((s) => s.weather);
  const time = useCampus((s) => s.timeOfDay);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);
  const W = WEATHER[weather];
  const Icon = time === 'night' && weather === 'sunny' ? Moon : W.icon;
  const st = useCampus.getState();
  const item = (active: boolean, onClick: () => void, children: React.ReactNode) => (
    <button
      onClick={() => {
        onClick();
        setOpen(false);
      }}
      className={cn('flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-sm cursor-pointer hover:bg-white/8', active && 'bg-white/8 font-bold')}
    >
      {children}
      {active && <Check className="ms-auto size-4 text-sky-300" />}
    </button>
  );
  return (
    <div ref={box} className={cn('relative', inBuilding && 'max-sm:hidden')}>
      <Tip label={live ? 'מזג האוויר והשעה כמו אצלך עכשיו. לחץ לבחירה ידנית' : 'מצב ידני. לחץ כדי לחזור למזג האוויר האמיתי'} side="bottom">
        <Button variant="outline" className="glass gap-1.5 px-3" onClick={() => setOpen((v) => !v)} aria-label="מזג אוויר ושעה" aria-expanded={open}>
          <Icon className={time === 'night' ? 'text-indigo-300' : W.cls} />
          {info && live ? (
            <span className="tabular-nums">{info.temp}°</span>
          ) : (
            <span className="max-sm:hidden">{W.label}</span>
          )}
          {live && <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" aria-hidden />}
        </Button>
      </Tip>
      {open && (
        <div className="glass absolute top-12 end-0 z-40 w-72 rounded-2xl p-2 shadow-2xl" role="menu">
          <div className="mb-1 rounded-xl bg-white/5 p-3">
            {info ? (
              <>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <MapPin className="size-3.5" />
                  {info.place || 'המיקום שלך'} · {info.clock}
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold tabular-nums">{info.temp}°</span>
                  <span className="text-sm">{info.desc}</span>
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  מרגיש כמו {info.feels}° · לחות {info.humidity}% · רוח {info.wind} קמ״ש
                  {info.sunrise && info.sunset ? ` · זריחה ${info.sunrise} · שקיעה ${info.sunset}` : ''}
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-400">{err ? 'אין כרגע נתוני מזג אוויר (אין חיבור). השעה והשמש עדיין אמיתיות.' : 'טוען מזג אוויר…'}</div>
            )}
          </div>
          {item(live, () => st.setLive(true), (
            <>
              <Radio className="size-4 text-emerald-400" /> אמיתי: לפי המיקום והשעה שלך
            </>
          ))}
          <div className="px-2.5 pt-2 pb-1 text-[11px] text-slate-500">מזג אוויר ידני</div>
          {(Object.keys(WEATHER) as (keyof typeof WEATHER)[]).map((k) => {
            const I = WEATHER[k].icon;
            return item(!live && weather === k, () => st.setWeather(k), (
              <>
                <I className={cn('size-4', WEATHER[k].cls)} /> {WEATHER[k].label}
              </>
            ));
          })}
          <div className="px-2.5 pt-2 pb-1 text-[11px] text-slate-500">שעה ידנית</div>
          {item(!live && time === 'day', () => st.setTimeOfDay('day'), (
            <>
              <Sun className="size-4 text-amber-300" /> יום
            </>
          ))}
          {item(!live && time === 'night', () => st.setTimeOfDay('night'), (
            <>
              <Moon className="size-4 text-indigo-300" /> לילה
            </>
          ))}
        </div>
      )}
    </div>
  );
}

/** The morning digest: a bell with the number of urgent items (once unlocked). */
function DigestBell() {
  const status = useDigest((s) => s.status);
  const urgent = useDigest((s) => s.data?.stats.urgent ?? 0);
  const waiting = status === 'locked' || status === 'wrong' || status === 'badkey' || status === 'none';
  return (
    <Tip label={status === 'ready' ? (urgent ? `${urgent} התראות דחופות בדו״ח היומי` : 'הדו״ח היומי: הכל רגוע') : 'הדו״ח היומי (הודעת מערכת בגינה)'} side="bottom">
      <Button variant="outline" size="icon" className="glass relative max-sm:hidden lg:hidden" onClick={() => useDigest.getState().setOpen(true)} aria-label="הדו״ח היומי">
        <Bell className={status === 'ready' && urgent ? 'text-rose-300' : 'text-emerald-300'} />
        {status === 'ready' && urgent > 0 && (
          <span className="absolute -top-1 -end-1 grid min-w-4.5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{urgent}</span>
        )}
        {waiting && <span className="absolute -top-0.5 -end-0.5 size-2 animate-pulse rounded-full bg-sky-400" />}
      </Button>
    </Tip>
  );
}

/** Opens the "מצב מערכות" board; the badge counts sites with a real problem (fault or no answer). */
function HealthButton() {
  const problems = useProblemCount();
  const label = problems ? `מצב מערכות: ${problems} אתרים בתקלה או לא זמינים` : 'מצב מערכות: כל האתרים והסטטוס האמיתי שלהם';
  return (
    <Tip label={label} side="bottom">
      <Button variant="outline" className="glass relative gap-1.5 px-3 lg:hidden" onClick={() => useCampus.getState().setHealthOpen(true)} aria-label={label}>
        <Activity className="text-sky-300" />
        <span className="max-lg:hidden">מצב מערכות</span>
        {problems > 0 && (
          <span className="absolute -top-1.5 -left-1.5 grid min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white tabular-nums" aria-hidden>
            {problems}
          </span>
        )}
      </Button>
    </Tip>
  );
}
