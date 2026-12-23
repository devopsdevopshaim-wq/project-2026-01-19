import { create } from 'zustand';
import { SITES, type RealSite } from '@/real/sites';

/**
 * The sites hall: one screen per site address (a campus building and its tower floor often share
 * one), in a ring facing the middle, grouped by tower. People walk an inner lane between them.
 */
export const SCREENS: RealSite[] = [...new Map(SITES.filter((s) => s.url).map((s) => [s.url, s])).values()];
const byUrl = new Map(SCREENS.map((s, i) => [s.url, i]));
/** Any site key (b:… or f:…) to its screen. */
export const screenOf = (key: string) => {
  const s = SITES.find((x) => x.key === key);
  return s ? (byUrl.get(s.url) ?? -1) : -1;
};

export const N = SCREENS.length;
/** Two rows of screens on the round wall: site i sits in column ⌊i/2⌋, the lower row first. */
export const COLS = Math.ceil(N / 2);
/** Column pitch along the wall (m) sets the radius. */
export const R = Math.max(18, (COLS * 4.8) / (2 * Math.PI));
export const SCREEN_W = 3.6;
export const SCREEN_H = 2.25;
/** Centre height of the lower and upper row; each screen's label hangs under it. */
export const ROW_Y = [2.45, 5.5];
export const screenY = (i: number) => ROW_Y[i % 2];
/** The walking lane, and where a visitor stands to look at a screen. */
export const LANE = R - 6.5;
export const LOOK = R - 3.3;

export const angleOf = (i: number) => ((Math.floor(i / 2) + 0.5) / COLS) * Math.PI * 2;
export const polar = (r: number, a: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];

export const rng = (seed: number) => {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};

/** A walk to screen `to` from (x, z): out to the lane, along it, then in to the screen. */
export function routeTo(x: number, z: number, to: number, r: () => number, standR = LOOK, side = 0) {
  const from = Math.atan2(x, z);
  const target = angleOf(to) + side / R;
  let d = target - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  const lane = LANE + (r() - 0.5) * 2.2;
  const pts: [number, number][] = [polar(lane, from)];
  const steps = Math.max(1, Math.ceil(Math.abs(d) / 0.22));
  for (let k = 1; k <= steps; k++) pts.push(polar(lane, from + (d * k) / steps));
  pts.push(polar(standR + (r() - 0.5) * 0.8, target + ((r() - 0.5) * 1.4) / R));
  return pts;
}

interface HallState {
  selected: number | null;
  hovered: number | null;
  /** close-up of the selected screen (Jarvis "מבט מקרוב") */
  close: boolean;
}
export const useHall = create<HallState>(() => ({ selected: null, hovered: null, close: false }));
export const selectScreen = (i: number | null) => useHall.setState({ selected: i, close: false });
export const stepScreen = (dir: 1 | -1) => {
  const s = useHall.getState().selected;
  selectScreen(s === null ? 0 : (s + dir + N) % N);
};
