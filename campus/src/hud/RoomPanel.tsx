'use client';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { buildingById, findRoom } from '@/lib/layout';
import { useCampus } from '@/store/useCampus';
import { ActionView } from './actions/Actions';
import { KIND_LABEL } from './labels';

export default function RoomPanel() {
  const buildingId = useCampus((s) => s.buildingId);
  const roomId = useCampus((s) => s.roomId);
  const b = buildingId ? buildingById.get(buildingId) : undefined;
  const cell = findRoom(buildingId, roomId);

  return (
    <AnimatePresence>
      {b && cell && (
        <motion.aside
          key={`${b.def.id}/${cell.room.id}`}
          initial={{ x: 60, opacity: 0, filter: 'blur(6px)' }}
          animate={{ x: 0, opacity: 1, filter: 'blur(0px)' }}
          exit={{ x: 60, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 240, damping: 28, delay: 0.35 }}
          className="glass pointer-events-auto absolute z-20 flex flex-col overflow-hidden rounded-2xl max-sm:inset-x-3 max-sm:bottom-[84px] max-sm:max-h-[50vh] sm:top-20 sm:right-4 lg:right-[5.5rem] sm:w-[380px] sm:max-h-[calc(100vh-190px)]"
          aria-label={`חדר ${cell.room.name}`}
        >
          <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, transparent, ${b.def.color})` }} />
          <header className="flex items-start gap-2 p-4 pb-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium" style={{ color: b.def.color }}>
                {b.def.name} · {KIND_LABEL[cell.room.kind]}
              </p>
              <h2 className="mt-0.5 text-xl font-extrabold leading-tight">{cell.room.name}</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">{cell.room.description}</p>
            </div>
            <Button variant="ghost" size="iconSm" onClick={() => useCampus.getState().back()} aria-label="סגור חדר">
              <X />
            </Button>
          </header>
          <div className="flex-1 space-y-2 overflow-y-auto px-4 pb-4 scrollbar-thin">
            {cell.room.actions.length === 0 && <p className="text-sm text-slate-400">אין פעולות מוגדרות לחדר הזה.</p>}
            {cell.room.actions.map((a, i) => (
              <ActionView key={i} a={a} title={`${b.def.name} · ${cell.room.name}`} />
            ))}
          </div>
          <footer className="flex gap-1 overflow-x-auto border-t border-white/10 p-2 scrollbar-thin">
            {b.cells.map(({ room }) => (
              <button
                key={room.id}
                onClick={() => useCampus.getState().goRoom(b.def.id, room.id)}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${room.id === cell.room.id ? 'bg-white/12 font-bold text-white' : 'text-slate-400 hover:bg-white/8 hover:text-white'}`}
              >
                {room.name}
              </button>
            ))}
            <button
              onClick={() => useCampus.getState().goBuilding(b.def.id)}
              className="ms-auto flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/8 hover:text-white cursor-pointer"
            >
              <ArrowRight className="size-3.5" />
              לכל הבניין
            </button>
          </footer>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
