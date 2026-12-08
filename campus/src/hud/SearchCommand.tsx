'use client';
import { Command } from 'cmdk';
import { Activity, DoorOpen, Search } from 'lucide-react';
import { placedBuildings } from '@/lib/layout';
import { floors } from '@/data/floors';
import { districtById } from '@/data/districts';
import { useCampus } from '@/store/useCampus';
import { ICONS } from './icons';
import { KIND_LABEL } from './labels';

const itemCls =
  'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-200 data-[selected=true]:bg-white/10 data-[selected=true]:text-white';

/** Every typed word must appear somewhere in the item (name, site, description, actions). */
function wordFilter(value: string, search: string, keywords?: string[]) {
  const hay = `${value} ${(keywords ?? []).join(' ')}`.toLowerCase();
  const words = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 1;
  if (!words.every((w) => hay.includes(w))) return 0;
  // Matches in the name rank above matches in descriptions.
  return words.every((w) => value.toLowerCase().includes(w)) ? 1 : 0.5;
}

export default function SearchCommand() {
  const open = useCampus((s) => s.searchOpen);
  const setOpen = useCampus((s) => s.setSearchOpen);

  const go = (b: string, r?: string) => {
    setOpen(false);
    const s = useCampus.getState();
    if (r) s.goRoom(b, r);
    else s.goBuilding(b);
  };

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="חיפוש בקמפוס"
      filter={wordFilter}
      overlayClassName="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
      contentClassName="glass fixed left-1/2 top-[12vh] z-50 w-[min(600px,calc(100vw-24px))] -translate-x-1/2 overflow-hidden rounded-2xl"
      dir="rtl"
    >
      <div className="flex items-center gap-3 border-b border-white/10 px-4">
        <Search className="size-4 shrink-0 text-slate-400" />
        <Command.Input
          autoFocus
          placeholder="חפש אתר, חדר או פעולה…"
          className="h-14 w-full bg-transparent text-base text-white outline-none placeholder:text-slate-500"
        />
        <kbd className="rounded-md border border-white/15 px-1.5 text-[10px] text-slate-400">Esc</kbd>
      </div>
      <Command.List className="max-h-[min(60vh,440px)] overflow-y-auto p-2 scrollbar-thin">
        <Command.Empty className="p-6 text-center text-sm text-slate-400">לא נמצא דבר. נסה מילה אחרת.</Command.Empty>
        <Command.Group heading="כלים" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-slate-400">
          <Command.Item
            value="tool health מצב מערכות"
            keywords={['סטטוס', 'זמינות', 'תקלות', 'בדיקה', 'status', 'health']}
            onSelect={() => {
              setOpen(false);
              useCampus.getState().setHealthOpen(true);
            }}
            className={itemCls}
          >
            <Activity className="size-4.5 shrink-0 text-sky-300" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">מצב מערכות</span>
              <span className="block truncate text-xs text-slate-400">כל האתרים במקום אחד: מה עובד, מה בתקלה ומה לא מחובר</span>
            </span>
          </Command.Item>
        </Command.Group>
        <Command.Group heading="אתרים" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-slate-400">
          {placedBuildings.map((p) => {
            const Icon = ICONS[p.def.icon];
            return (
              <Command.Item key={p.def.id} value={`site ${p.def.id} ${p.def.name}`} keywords={[p.def.tagline]} onSelect={() => go(p.def.id)} className={itemCls}>
                <Icon className="size-4.5 shrink-0" style={{ color: p.def.color }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.def.name}</span>
                  <span className="block truncate text-xs text-slate-400">{p.def.tagline}</span>
                </span>
              </Command.Item>
            );
          })}
        </Command.Group>
        <Command.Group heading="קומות בבנייני שכונת SPIDER" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-slate-400">
          {floors.map((f) => (
            <Command.Item
              key={`floor-${f.id}`}
              value={`floor ${f.number} ${f.title}`}
              keywords={[f.desc, f.categoryName, ...f.features]}
              onSelect={() => {
                setOpen(false);
                useCampus.getState().startVisit(f.index);
              }}
              className={itemCls}
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-md text-[11px] font-bold tabular-nums" style={{ background: `${f.color}26`, color: f.color }}>
                {f.number}
              </span>
              <span className="min-w-0 flex-1 truncate">
                <span className="font-semibold">{f.title}</span>
                <span className="text-slate-400"> · {districtById.get(f.district)?.name ?? f.categoryName}, קומה {f.number}</span>
              </span>
              {!f.url && <span className="shrink-0 text-[10px] text-amber-300">בבנייה</span>}
            </Command.Item>
          ))}
        </Command.Group>
        <Command.Group heading="חדרים" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-slate-400">
          {placedBuildings.flatMap((p) =>
            p.cells.map(({ room }) => (
              <Command.Item
                key={`${p.def.id}/${room.id}`}
                value={`room ${p.def.id} ${room.id} ${room.name} ${p.def.name}`}
                keywords={[room.description, KIND_LABEL[room.kind], ...room.actions.map((a) => a.label)]}
                onSelect={() => go(p.def.id, room.id)}
                className={itemCls}
              >
                <DoorOpen className="size-4 shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-semibold">{room.name}</span>
                  <span className="text-slate-400"> · {p.def.name}</span>
                </span>
                <span className="size-2 shrink-0 rounded-full" style={{ background: p.def.color }} />
              </Command.Item>
            )),
          )}
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
