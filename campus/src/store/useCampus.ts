import { create } from 'zustand';
import { buildingById } from '@/lib/layout';

export type Level = 'campus' | 'building' | 'room';

export interface EmbedState {
  url: string;
  title: string;
}

interface CampusState {
  buildingId: string | null;
  roomId: string | null;
  hoveredBuilding: string | null;
  hoveredRoom: string | null;
  /** True while the camera is flying; used to block clicks and controls. */
  flying: boolean;
  /** Increments on "reset camera" so the rig re-runs even if the level did not change. */
  resetTick: number;
  quality: 'high' | 'low';
  searchOpen: boolean;
  embed: EmbedState | null;

  goCampus: () => void;
  goBuilding: (id: string) => void;
  goRoom: (buildingId: string, roomId: string) => void;
  back: () => void;
  resetCamera: () => void;
  setHoveredBuilding: (id: string | null) => void;
  setHoveredRoom: (id: string | null) => void;
  setFlying: (v: boolean) => void;
  setQuality: (q: 'high' | 'low') => void;
  setSearchOpen: (v: boolean) => void;
  openEmbed: (e: EmbedState | null) => void;
}

export const useCampus = create<CampusState>((set, get) => ({
  buildingId: null,
  roomId: null,
  hoveredBuilding: null,
  hoveredRoom: null,
  flying: false,
  resetTick: 0,
  quality: 'high',
  searchOpen: false,
  embed: null,

  goCampus: () => set({ buildingId: null, roomId: null, hoveredRoom: null }),
  goBuilding: (id) => {
    if (!buildingById.has(id)) return;
    set({ buildingId: id, roomId: null, hoveredBuilding: null, hoveredRoom: null });
  },
  goRoom: (buildingId, roomId) => {
    const b = buildingById.get(buildingId);
    if (!b || !b.cells.some((c) => c.room.id === roomId)) return;
    set({ buildingId, roomId, hoveredBuilding: null, hoveredRoom: null });
  },
  back: () => {
    const { roomId, buildingId, embed } = get();
    if (embed) set({ embed: null });
    else if (roomId) set({ roomId: null });
    else if (buildingId) set({ buildingId: null });
  },
  resetCamera: () => set((s) => ({ resetTick: s.resetTick + 1 })),
  setHoveredBuilding: (id) => set({ hoveredBuilding: id }),
  setHoveredRoom: (id) => set({ hoveredRoom: id }),
  setFlying: (v) => set({ flying: v }),
  setQuality: (q) => set({ quality: q }),
  setSearchOpen: (v) => set({ searchOpen: v }),
  openEmbed: (e) => set({ embed: e }),
}));

export function levelOf(s: { buildingId: string | null; roomId: string | null }): Level {
  if (s.roomId) return 'room';
  if (s.buildingId) return 'building';
  return 'campus';
}

/** Camera ground position for the minimap, updated a few times per second only. */
export const useCameraHud = create<{ x: number; z: number; tx: number; tz: number }>(() => ({ x: 0, z: 90, tx: 0, tz: 0 }));
