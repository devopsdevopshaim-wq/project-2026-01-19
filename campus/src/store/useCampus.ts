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
  /**
   * 'high' is the default on desktop and keeps every visual feature.
   * 'low' (phones, or the user's own toggle) swaps glass transmission for cheaper
   * reflective glass and uses smaller shadow maps; lighting and PBR materials stay.
   */
  quality: 'high' | 'low';
  /** Set by the performance monitor: only lowers resolution and drops AO, never materials. */
  degraded: boolean;
  /** Golden-hour daylight or twilight night. */
  timeOfDay: 'day' | 'night';
  /** Warm sunny weather, a winter rain storm, or snow. */
  weather: 'sunny' | 'rain' | 'snow';
  searchOpen: boolean;
  embed: EmbedState | null;
  /** SPIDER tower: floor under the pointer. */
  hoveredFloor: number | null;
  /** A visit in progress: a person walks in and rides up to this floor. */
  visit: { floor: number; id: number; skip: boolean } | null;
  /** Floor whose panel is open (after a visit, or from the directory). */
  activeFloor: number | null;
  directoryOpen: boolean;

  goCampus: () => void;
  goBuilding: (id: string) => void;
  goRoom: (buildingId: string, roomId: string) => void;
  back: () => void;
  resetCamera: () => void;
  setHoveredBuilding: (id: string | null) => void;
  setHoveredRoom: (id: string | null) => void;
  setFlying: (v: boolean) => void;
  setQuality: (q: 'high' | 'low') => void;
  setDegraded: (v: boolean) => void;
  setTimeOfDay: (t: 'day' | 'night') => void;
  setWeather: (w: 'sunny' | 'rain' | 'snow') => void;
  setSearchOpen: (v: boolean) => void;
  openEmbed: (e: EmbedState | null) => void;
  setHoveredFloor: (i: number | null) => void;
  startVisit: (floor: number) => void;
  skipVisit: () => void;
  endVisit: () => void;
  setActiveFloor: (i: number | null) => void;
  setDirectoryOpen: (v: boolean) => void;
}

let visitCounter = 0;

export const useCampus = create<CampusState>((set, get) => ({
  buildingId: null,
  roomId: null,
  hoveredBuilding: null,
  hoveredRoom: null,
  flying: false,
  resetTick: 0,
  quality: 'high',
  degraded: false,
  timeOfDay: 'day',
  weather: 'sunny',
  searchOpen: false,
  embed: null,
  hoveredFloor: null,
  visit: null,
  activeFloor: null,
  directoryOpen: false,

  goCampus: () => set({ buildingId: null, roomId: null, hoveredRoom: null, activeFloor: null }),
  goBuilding: (id) => {
    if (!buildingById.has(id)) return;
    set({ buildingId: id, roomId: null, hoveredBuilding: null, hoveredRoom: null, visit: null, activeFloor: null, hoveredFloor: null });
  },
  goRoom: (buildingId, roomId) => {
    const b = buildingById.get(buildingId);
    if (!b || !b.cells.some((c) => c.room.id === roomId)) return;
    set({ buildingId, roomId, hoveredBuilding: null, hoveredRoom: null });
  },
  back: () => {
    const { roomId, buildingId, embed, visit, activeFloor, directoryOpen } = get();
    if (visit) set({ visit: { ...visit, skip: true } });
    else if (embed) set({ embed: null });
    else if (directoryOpen) set({ directoryOpen: false });
    else if (activeFloor !== null) set({ activeFloor: null });
    else if (roomId) set({ roomId: null });
    else if (buildingId) set({ buildingId: null });
  },
  resetCamera: () => set((s) => ({ resetTick: s.resetTick + 1 })),
  setHoveredBuilding: (id) => set({ hoveredBuilding: id }),
  setHoveredRoom: (id) => set({ hoveredRoom: id }),
  setFlying: (v) => set({ flying: v }),
  setQuality: (q) => set({ quality: q }),
  setDegraded: (v) => set({ degraded: v }),
  setTimeOfDay: (t) => set({ timeOfDay: t }),
  setWeather: (w) => set({ weather: w }),
  setSearchOpen: (v) => set({ searchOpen: v }),
  openEmbed: (e) => set({ embed: e }),
  setHoveredFloor: (i) => set({ hoveredFloor: i }),
  startVisit: (floor) =>
    set(() => ({
      // visits start from the campus view
      buildingId: null,
      roomId: null,
      directoryOpen: false,
      // the floor panel opens right away, so the site can be entered without waiting
      activeFloor: floor,
      embed: null,
      hoveredFloor: null,
      // a fresh id for every visit (never reused, even after the previous one ended)
      visit: { floor, id: ++visitCounter, skip: false },
    })),
  skipVisit: () => set((s) => (s.visit ? { visit: { ...s.visit, skip: true } } : {})),
  endVisit: () => set({ visit: null }),
  setActiveFloor: (i) => set({ activeFloor: i }),
  setDirectoryOpen: (v) => set({ directoryOpen: v }),
}));

export function levelOf(s: { buildingId: string | null; roomId: string | null }): Level {
  if (s.roomId) return 'room';
  if (s.buildingId) return 'building';
  return 'campus';
}

/** Camera ground position for the minimap, updated a few times per second only. */
export const useCameraHud = create<{ x: number; z: number; tx: number; tz: number }>(() => ({ x: 0, z: 90, tx: 0, tz: 0 }));
