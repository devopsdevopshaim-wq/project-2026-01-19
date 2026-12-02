'use client';
import { Building2, ChevronLeft, CloudRain, Gauge, House, Moon, Search, Snowflake, Sun, SunMedium } from 'lucide-react';
import { floors } from '@/data/floors';
import { districts } from '@/data/districts';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Tip } from '@/components/ui/tooltip';
import { buildingById, findRoom } from '@/lib/layout';
import { useCampus } from '@/store/useCampus';
import { cn } from '@/lib/utils';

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
  const time = useCampus((s) => s.timeOfDay);
  const weather = useCampus((s) => s.weather);
  const { goCampus, goBuilding, setSearchOpen, setQuality, setTimeOfDay, setWeather } = useCampus.getState();
  const nextWeather = weather === 'sunny' ? 'rain' : weather === 'rain' ? 'snow' : 'sunny';
  const W = {
    sunny: { icon: <SunMedium className="text-amber-300" />, label: 'חמים', tip: 'מזג אוויר חמים ושמשי. לחץ לגשם חורפי' },
    rain: { icon: <CloudRain className="text-sky-300" />, label: 'גשם', tip: 'סערת גשם חורפית. לחץ לשלג' },
    snow: { icon: <Snowflake className="text-slate-100" />, label: 'שלג', tip: 'שלג. לחץ לחזרה למזג אוויר חמים' },
  }[weather];
  const b = buildingId ? buildingById.get(buildingId) : undefined;
  const cell = findRoom(buildingId, roomId);

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-3 sm:p-4"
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
        <Crumb label="המתחם הראשי" active={!b} onClick={goCampus} className={b ? 'max-sm:hidden' : undefined} />
        {b && (
          <>
            <ChevronLeft className="size-4 shrink-0 text-slate-500 max-sm:hidden" aria-hidden />
            <Crumb label={b.def.name} active={!cell} onClick={() => goBuilding(b.def.id)} color={b.def.color} />
          </>
        )}
        {b && cell && (
          <>
            <ChevronLeft className="size-4 shrink-0 text-slate-500" aria-hidden />
            <Crumb label={cell.room.name} active onClick={() => {}} />
          </>
        )}
      </nav>

      <div className="pointer-events-auto flex shrink-0 items-center gap-2">
        <Button variant="outline" className="glass hidden sm:inline-flex" onClick={() => setSearchOpen(true)}>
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
            className="glass gap-1.5 px-3"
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
        <Tip label={W.tip} side="bottom">
          <Button variant="outline" className="glass gap-1.5 px-3" onClick={() => setWeather(nextWeather)} aria-label={`מזג אוויר: ${W.label}`}>
            {W.icon}
            <span className="max-sm:hidden">{W.label}</span>
          </Button>
        </Tip>
        <Tip label={time === 'day' ? 'עבור למצב לילה' : 'עבור לשעת זהב (יום)'} side="bottom">
          <Button variant="outline" className="glass gap-1.5 px-3" onClick={() => setTimeOfDay(time === 'day' ? 'night' : 'day')} aria-label="יום / לילה" aria-pressed={time === 'night'}>
            {time === 'day' ? <Sun className="text-amber-300" /> : <Moon className="text-indigo-300" />}
            <span className="max-sm:hidden">{time === 'day' ? 'יום' : 'לילה'}</span>
          </Button>
        </Tip>
        <Tip label={quality === 'high' ? 'איכות גבוהה (צללים רכים + AO). לחץ למצב חסכוני' : 'מצב חסכוני. לחץ לאיכות גבוהה'} side="bottom">
          <Button
            variant="outline"
            size="icon"
            className={cn('glass', quality === 'high' && 'text-sky-300')}
            onClick={() => setQuality(quality === 'high' ? 'low' : 'high')}
            aria-label="איכות גרפיקה"
          >
            <Gauge />
          </Button>
        </Tip>
      </div>
    </motion.header>
  );
}
