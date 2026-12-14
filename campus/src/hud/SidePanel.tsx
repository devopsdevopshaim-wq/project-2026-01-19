'use client';
import { motion } from 'framer-motion';
import { Activity, Bell, Building2, ChevronLeft, Mail, Map, Orbit, Search } from 'lucide-react';
import { Tip } from '@/components/ui/tooltip';
import { placedBuildings } from '@/lib/layout';
import { monitoredUrls } from '@/lib/monitored';
import { floors } from '@/data/floors';
import { useDigest } from '@/lib/digest';
import { useMailbox } from '@/lib/mailbox';
import { useCampus } from '@/store/useCampus';
import { cn } from '@/lib/utils';
import { useProblemCount } from './HealthBoard';

/**
 * Presentation-style navigation (large screens): a navy rail on the start side with the
 * brand, the main sections and a live summary. While a building, floor or directory panel is
 * open it folds to icons so the panel has room beside it. Smaller screens keep the top bar.
 */
function Item({
  icon: Icon,
  label,
  aria,
  onClick,
  active,
  badge,
  folded,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  aria?: string;
  onClick: () => void;
  active?: boolean;
  badge?: number;
  folded: boolean;
  hint?: string;
}) {
  const btn = (
    <button
      onClick={onClick}
      aria-label={aria ?? label}
      aria-pressed={active === undefined ? undefined : active}
      className={cn(
        'group relative flex w-full items-center gap-3 rounded-xl text-start text-[15px] transition-colors cursor-pointer',
        folded ? 'justify-center p-2.5' : 'px-3 py-2.5',
        active ? 'bg-white/14 font-semibold text-white' : 'text-slate-200 hover:bg-white/8 hover:text-white',
      )}
    >
      {active && <span className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-sky-300" aria-hidden />}
      <Icon className={cn('size-[18px] shrink-0', active ? 'text-sky-300' : 'text-slate-300 group-hover:text-sky-200')} />
      {!folded && <span className="min-w-0 flex-1 truncate">{label}</span>}
      {!folded && hint && <kbd className="rounded-md border border-white/15 px-1.5 text-[10px] text-slate-400">{hint}</kbd>}
      {!folded && !hint && <ChevronLeft className="size-4 shrink-0 text-slate-500 transition-transform group-hover:-translate-x-0.5" aria-hidden />}
      {!!badge && (
        <span
          className={cn('grid min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white tabular-nums', folded ? 'absolute -top-1 -end-1' : '')}
          aria-hidden
        >
          {badge}
        </span>
      )}
    </button>
  );
  return folded ? (
    <Tip label={label} side="left">
      {btn}
    </Tip>
  ) : (
    btn
  );
}

export default function SidePanel() {
  const buildingId = useCampus((s) => s.buildingId);
  const directoryOpen = useCampus((s) => s.directoryOpen);
  const activeFloor = useCampus((s) => s.activeFloor);
  const tour = useCampus((s) => s.tour);
  const problems = useProblemCount();
  const digest = useDigest((s) => (s.status === 'ready' ? (s.data?.stats.urgent ?? 0) : 0));
  const folded = !!buildingId || directoryOpen || !!activeFloor;
  const st = useCampus.getState();
  const healthLabel = problems ? `מצב מערכות: ${problems} אתרים בתקלה או לא זמינים` : 'מצב מערכות: כל האתרים והסטטוס האמיתי שלהם';

  return (
    <motion.aside
      initial={{ x: 30, opacity: 0 }}
      animate={{ x: 0, opacity: 1, width: folded ? 64 : 248 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      aria-label="ניווט ראשי"
      className="pointer-events-auto absolute inset-y-4 start-4 z-20 hidden flex-col overflow-hidden rounded-[22px] border border-white/10 text-white shadow-[0_24px_60px_-20px_rgb(2_8_23/0.75)] lg:flex"
      style={{ background: 'linear-gradient(180deg, rgb(22 42 84 / 0.9) 0%, rgb(12 26 56 / 0.92) 55%, rgb(9 19 42 / 0.94) 100%)', backdropFilter: 'blur(16px) saturate(1.3)' }}
    >
      {/* brand */}
      <button
        onClick={() => {
          st.goCampus();
          st.resetCamera();
        }}
        className={cn('flex items-center gap-3 border-b border-white/10 text-start cursor-pointer', folded ? 'justify-center px-2 py-4' : 'px-4 py-5')}
        aria-label="SPIDER Campus: חזרה למבט-על"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-300 via-sky-500 to-indigo-600 text-lg font-black text-white shadow-[0_8px_24px_-6px_rgb(56_189_248/0.8)]">
          S
        </span>
        {!folded && (
          <span className="min-w-0">
            <span className="block text-[17px] font-extrabold leading-tight tracking-wide" dir="ltr">
              SPIDER <span className="font-light text-sky-200">Campus</span>
            </span>
            <span className="block text-xs text-slate-300/90">המתחם העסקי · תצוגה חיה</span>
          </span>
        )}
      </button>

      <nav className={cn('flex flex-1 flex-col gap-1 overflow-y-auto scrollbar-thin', folded ? 'p-2' : 'p-3')}>
        <Item
          folded={folded}
          icon={Map}
          label="מבט-על"
          active={!buildingId && !directoryOpen && !tour}
          onClick={() => {
            st.setTour(false);
            st.goCampus();
            st.resetCamera();
          }}
        />
        <Item
          folded={folded}
          icon={Orbit}
          label="סיור 360°"
          active={tour}
          onClick={() => {
            if (useCampus.getState().buildingId) st.goCampus();
            st.setTour(!useCampus.getState().tour);
          }}
        />
        <Item
          folded={folded}
          icon={Building2}
          label="בנייני השכונה"
          active={directoryOpen}
          onClick={() => {
            const s = useCampus.getState();
            if (s.buildingId) s.goCampus();
            s.setDirectoryOpen(!s.directoryOpen);
          }}
        />
        <Item folded={folded} icon={Activity} label="מצב מערכות" aria={healthLabel} badge={problems} onClick={() => st.setHealthOpen(true)} />
        <Item folded={folded} icon={Mail} label="דואר, Drive ויומן" onClick={() => useMailbox.getState().setOpen(true)} />
        <Item folded={folded} icon={Bell} label="הדו״ח היומי" badge={digest} onClick={() => useDigest.getState().setOpen(true)} />
        <Item folded={folded} icon={Search} label="חיפוש אתר או חדר" onClick={() => st.setSearchOpen(true)} />
      </nav>

      {!folded && (
        <div className="m-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat value={placedBuildings.length} label="בניינים" />
            <Stat value={floors.length} label="קומות" />
            <Stat value={monitoredUrls.length} label="אתרים" />
          </div>
          <button
            onClick={() => st.setHealthOpen(true)}
            className="mt-3 flex w-full items-center gap-2 rounded-lg bg-white/5 px-2.5 py-2 text-xs text-slate-200 hover:bg-white/10 cursor-pointer"
            tabIndex={-1}
            aria-hidden
          >
            <span className={cn('size-2 rounded-full', problems ? 'bg-amber-400' : 'bg-emerald-400')} />
            {problems ? `${problems} אתרים דורשים תשומת לב` : 'כל המערכות עובדות'}
          </button>
        </div>
      )}
    </motion.aside>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div className="text-xl font-extrabold tabular-nums">{value}</div>
      <div className="text-[11px] text-slate-300/80">{label}</div>
    </div>
  );
}
