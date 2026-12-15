'use client';
import { motion } from 'framer-motion';
import { AudioLines, RotateCcw, Undo2 } from 'lucide-react';
import { useJarvis } from '@/store/useJarvis';
import { Tip } from '@/components/ui/tooltip';
import { placedBuildings } from '@/lib/layout';
import { useSiteStatus, STATUS_COLOR, statusText } from '@/lib/status';
import type { PlacedBuilding } from '@/lib/layout';
import { useCampus } from '@/store/useCampus';
import { cn } from '@/lib/utils';
import { ICONS } from './icons';

function DockItem({ p }: { p: PlacedBuilding }) {
  const active = useCampus((s) => s.buildingId === p.def.id);
  const hovered = useCampus((s) => s.hoveredBuilding === p.def.id);
  const { status } = useSiteStatus(p.def.url);
  const Icon = ICONS[p.def.icon];
  return (
    <Tip label={<span>{p.def.name} · <span style={{ color: STATUS_COLOR[status.state] }}>{statusText(status)}</span></span>}>
      <motion.button
        whileHover={{ y: -4, scale: 1.08 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => useCampus.getState().goBuilding(p.def.id)}
        onMouseEnter={() => !useCampus.getState().buildingId && useCampus.getState().setHoveredBuilding(p.def.id)}
        onMouseLeave={() => useCampus.getState().setHoveredBuilding(null)}
        aria-label={p.def.name}
        aria-pressed={active}
        className={cn(
          'relative grid size-9 sm:size-11 shrink-0 place-items-center rounded-xl border transition-colors cursor-pointer',
          active || hovered ? 'border-white/30 bg-white/12' : 'border-transparent hover:bg-white/8',
        )}
        style={active ? { boxShadow: `0 0 22px -4px ${p.def.color}`, borderColor: p.def.color } : undefined}
      >
        <Icon className="size-5" style={{ color: p.def.color }} />
        <span
          className="absolute bottom-1 left-1 size-1.5 rounded-full"
          style={{ background: STATUS_COLOR[status.state] }}
          aria-hidden
        />
      </motion.button>
    </Tip>
  );
}

function JarvisButton() {
  const open = useJarvis((s) => s.open);
  const mood = useJarvis((s) => s.mood);
  return (
    <Tip label="ג׳רוויס: עוזר קולי לבורסה, למייל ולקמפוס (J)">
      <motion.button
        whileHover={{ y: -4, scale: 1.08 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => useJarvis.getState().setOpen(!open)}
        aria-label="ג׳רוויס"
        aria-pressed={open}
        className={cn(
          'relative grid size-9 sm:size-11 shrink-0 place-items-center rounded-xl border cursor-pointer',
          open ? 'border-sky-300/70 bg-sky-400/20' : 'border-sky-400/30 bg-sky-400/10 hover:bg-sky-400/20',
        )}
        style={{ boxShadow: '0 0 22px -6px #38bdf8' }}
      >
        <AudioLines className={cn('size-5 text-sky-300', mood !== 'idle' && 'animate-pulse')} />
      </motion.button>
    </Tip>
  );
}

export default function Dock() {
  const buildingId = useCampus((s) => s.buildingId);
  const { back, resetCamera } = useCampus.getState();
  return (
    <motion.div
      initial={{ y: 30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.1, ease: 'easeOut' }}
      className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-3 sm:p-4"
    >
      <nav aria-label="מעבר מהיר בין בניינים" className="glass pointer-events-auto flex max-w-full items-center gap-0.5 sm:gap-1 overflow-x-auto rounded-2xl p-1.5 scrollbar-thin">
        <JarvisButton />
        <span className="mx-1 h-7 w-px shrink-0 bg-white/15" aria-hidden />
        {placedBuildings.map((p) => (
          <DockItem key={p.def.id} p={p} />
        ))}
        <span className="mx-1 h-7 w-px shrink-0 bg-white/15" aria-hidden />
        {buildingId && (
          <Tip label="רמה אחת למעלה (Esc)">
            <button onClick={back} aria-label="חזרה" className="grid size-9 sm:size-11 shrink-0 place-items-center rounded-xl text-slate-200 hover:bg-white/8 cursor-pointer">
              <Undo2 className="size-5" />
            </button>
          </Tip>
        )}
        <Tip label="איפוס מצלמה">
          <button onClick={resetCamera} aria-label="איפוס מצלמה" className="grid size-9 sm:size-11 shrink-0 place-items-center rounded-xl text-slate-200 hover:bg-white/8 cursor-pointer">
            <RotateCcw className="size-5" />
          </button>
        </Tip>
      </nav>
    </motion.div>
  );
}
