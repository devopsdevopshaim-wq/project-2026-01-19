import { create } from 'zustand';
import { buildingById } from '@/lib/layout';
import type { LiveInfo } from '@/lib/live';

export type Weather = 'sunny' | 'cloudy' | 'rain' | 'snow';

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
  /** no GPU (SwiftShader / llvmpipe): skip the far city and other heavy extras */
  software: boolean;
  setSoftware: (v: boolean) => void;
  /** Golden-hour daylight or twilight night. */
  timeOfDay: 'day' | 'night';
  /** Warm sunny weather, overcast, a winter rain storm, or snow. */
  weather: Weather;
  /** Live mode: weather and time follow the real conditions where the viewer is. */
  live: boolean;
  liveInfo: LiveInfo | null;
  liveError: boolean;
  /** Real sun position (degrees). null until known; the scene then uses its golden-hour default. */
  sun: { elev: number; az: number } | null;
  searchOpen: boolean;
  embed: EmbedState | null;
  /** SPIDER tower: floor under the pointer. */
  hoveredFloor: number | null;
  /** A visit in progress: a person walks in and rides up to this floor. */
  visit: { floor: number; id: number; skip: boolean } | null;
  /** Walking into a campus building in first person (lobby, lift, corridor) before its view opens. */
  entry: { building: string; id: number; skip: boolean } | null;
  /** Floor whose panel is open (after a visit, or from the directory). */
  activeFloor: number | null;
  directoryOpen: boolean;
  /** 360° tour: the camera circles the campus slowly until the viewer takes over. */
  tour: boolean;
  /** The 2D "מצב מערכות" board (all sites and their real status). */
  healthOpen: boolean;

  goCampus: () => void;
  goBuilding: (id: string) => void;
  goRoom: (buildingId: string, roomId: string) => void;
  back: () => void;
  resetCamera: () => void;
  setTour: (v: boolean) => void;
  setHoveredBuilding: (id: string | null) => void;
  setHoveredRoom: (id: string | null) => void;
  setFlying: (v: boolean) => void;
  setQuality: (q: 'high' | 'low') => void;
  setDegraded: (v: boolean) => void;
  setTimeOfDay: (t: 'day' | 'night') => void;
  /** Manual choice: leaves live mode. */
  setWeather: (w: Weather) => void;
  setLive: (v: boolean) => void;
  setLiveInfo: (i: LiveInfo) => void;
  setLiveError: (v: boolean) => void;
  setSun: (s: { elev: number; az: number }) => void;
  /** Live updates (ignored once the viewer picks weather or time by hand). */
  applyLive: (p: { weather?: Weather; timeOfDay?: 'day' | 'night' }) => void;
  setSearchOpen: (v: boolean) => void;
  openEmbed: (e: EmbedState | null) => void;
  setHoveredFloor: (i: number | null) => void;
  startVisit: (floor: number) => void;
  skipVisit: () => void;
  startEntry: (building: string) => void;
  endEntry: () => void;
  endVisit: () => void;
  setActiveFloor: (i: number | null) => void;
  setDirectoryOpen: (v: boolean) => void;
  setHealthOpen: (v: boolean) => void;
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
  software: false,
  setSoftware: (v) => set({ software: v }),
  timeOfDay: 'day',
  weather: 'sunny',
  live: true,
  liveInfo: null,
  liveError: false,
  sun: null,
  searchOpen: false,
  embed: null,
  hoveredFloor: null,
  visit: null,
  entry: null,
  activeFloor: null,
  directoryOpen: false,
  tour: false,
  healthOpen: false,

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
    const { roomId, buildingId, embed, visit, entry, activeFloor, directoryOpen, healthOpen } = get();
    if (healthOpen) set({ healthOpen: false });
    else if (visit) set({ visit: { ...visit, skip: true } });
    else if (entry) set({ entry: { ...entry, skip: true } });
    else if (embed) set({ embed: null });
    else if (directoryOpen) set({ directoryOpen: false });
    else if (activeFloor !== null) set({ activeFloor: null });
    else if (roomId) set({ roomId: null });
    else if (buildingId) set({ buildingId: null });
  },
  resetCamera: () => set((s) => ({ resetTick: s.resetTick + 1 })),
  setTour: (v) => set({ tour: v }),
  setHoveredBuilding: (id) => set({ hoveredBuilding: id }),
  setHoveredRoom: (id) => set({ hoveredRoom: id }),
  setFlying: (v) => set({ flying: v }),
  setQuality: (q) => set({ quality: q }),
  setDegraded: (v) => set({ degraded: v }),
  setTimeOfDay: (t) => set({ timeOfDay: t, live: false }),
  setWeather: (w) => set({ weather: w, live: false }),
  setLive: (v) => set({ live: v }),
  setLiveInfo: (i) => set({ liveInfo: i, liveError: false }),
  setLiveError: (v) => set({ liveError: v }),
  setSun: (sun) => set({ sun }),
  applyLive: (p) =>
    set((s) => {
      if (!s.live) return {};
      const out: Partial<CampusState> = {};
      if (p.weather && p.weather !== s.weather) out.weather = p.weather;
      if (p.timeOfDay && p.timeOfDay !== s.timeOfDay) out.timeOfDay = p.timeOfDay;
      return out;
    }),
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
  skipVisit: () => set((s) => (s.visit ? { visit: { ...s.visit, skip: true } } : s.entry ? { entry: { ...s.entry, skip: true } } : {})),
  startEntry: (building) => {
    if (!buildingById.has(building)) return;
    set({ entry: { building, id: ++visitCounter, skip: false }, visit: null, hoveredBuilding: null, directoryOpen: false, activeFloor: null, embed: null });
  },
  endEntry: () => set({ entry: null }),
  endVisit: () => set({ visit: null }),
  setActiveFloor: (i) => set({ activeFloor: i }),
  setDirectoryOpen: (v) => set({ directoryOpen: v }),
  setHealthOpen: (v) => set({ healthOpen: v }),
}));

export function levelOf(s: { buildingId: string | null; roomId: string | null }): Level {
  if (s.roomId) return 'room';
  if (s.buildingId) return 'building';
  return 'campus';
}

/** Camera ground position for the minimap, updated a few times per second only. */
export const useCameraHud = create<{ x: number; z: number; tx: number; tz: number }>(() => ({ x: 0, z: 90, tx: 0, tz: 0 }));
