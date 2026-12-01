'use client';
import { AnimatePresence, motion } from 'framer-motion';
import { DoorOpen, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { buildingById } from '@/lib/layout';
import { useCampus } from '@/store/useCampus';
import { cn } from '@/lib/utils';
import { ICONS } from './icons';
import StatusPill from './StatusPill';
import { KIND_LABEL } from './labels';

export default function BuildingPanel() {
  const buildingId = useCampus((s) => s.buildingId);
  const roomId = useCampus((s) => s.roomId);
  const hoveredRoom = useCampus((s) => s.hoveredRoom);
  const b = buildingId && !roomId ? buildingById.get(buildingId) : undefined;

  return (
    <AnimatePresence>
      {b && (
        <motion.aside
          key={b.def.id}
          initial={{ x: 40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 40, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          className="glass pointer-events-auto absolute z-20 flex flex-col overflow-hidden rounded-2xl max-sm:inset-x-3 max-sm:bottom-[84px] max-sm:max-h-[42vh] sm:top-20 sm:right-4 sm:w-[340px] sm:max-h-[calc(100vh-190px)]"
          aria-label={`בניין ${b.def.name}`}
        >
          <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, transparent, ${b.def.color})` }} />
          <div className="flex items-start gap-3 p-4 pb-3">
            {(() => {
              const Icon = ICONS[b.def.icon];
              return (
                <span className="grid size-11 shrink-0 place-items-center rounded-xl" style={{ background: `${b.def.color}22`, color: b.def.color }}>
                  <Icon className="size-5.5" />
                </span>
              );
            })()}
            <div className="min-w-0">
              <h2 className="truncate text-lg font-extrabold leading-tight">{b.def.name}</h2>
              <p className="mt-0.5 text-sm text-slate-300">{b.def.tagline}</p>
              <div className="mt-2">
                {b.def.status === 'construction' ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-xs text-amber-300">בבנייה</span>
                ) : (
                  <StatusPill url={b.def.url} />
                )}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 pb-2 scrollbar-thin">
            <p className="px-2 pb-1.5 text-xs font-medium text-slate-400">חדרים ({b.cells.length})</p>
            <ul className="space-y-1">
              {b.cells.map(({ room }) => (
                <li key={room.id}>
                  <button
                    onClick={() => useCampus.getState().goRoom(b.def.id, room.id)}
                    onMouseEnter={() => useCampus.getState().setHoveredRoom(room.id)}
                    onMouseLeave={() => useCampus.getState().setHoveredRoom(null)}
                    className={cn(
                      'group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition-colors cursor-pointer',
                      hoveredRoom === room.id ? 'bg-white/10' : 'hover:bg-white/8',
                    )}
                  >
                    <DoorOpen className="size-4 shrink-0 text-slate-400 group-hover:text-white" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{room.name}</span>
                      <span className="block truncate text-xs text-slate-400">{KIND_LABEL[room.kind]} · {room.actions.length} פעולות</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-white/10 p-3">
            {b.def.url ? (
              <Button className="w-full" onClick={() => window.open(b.def.url, '_blank', 'noopener')}>
                <ExternalLink />
                פתח את האתר
              </Button>
            ) : (
              <p className="text-center text-xs text-slate-400">
                {b.def.status === 'construction' ? 'בבנייה: לפרויקט עוד אין כתובת באוויר. כשתתווסף ב-SPIDER הוא ייבנה כאן לבד.' : 'האתר עדיין לא מחובר. הוסף כתובת ב-campusData.ts'}
              </p>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
