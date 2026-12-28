import PLAN from './showVilla.json';

/*
 * The show villa as a walker meets it, in its lot's frame (x east, z to the street, y up):
 * what blocks the way, how high the floor is, and which room is where. showVilla.json comes from
 * the villa's design (scripts/villa-pack.mjs).
 */

const FIRST = 3.2; // the upper floor's height
export const SHOW_START: [number, number] = [2.9, 6.4];

type Box = [number, number, number, number];
const CAR: Box = [-5, -3, 3.2, 8];
const solids = PLAN.solid as [number, number, number, number, number, number][];
const cache = new Map<number, Box[]>();
/** What you bump into with your feet at height y: whatever is taller than a step and below your head. */
export function showBlockers(y: number): Box[] {
  const k = Math.round(y * 5);
  let b = cache.get(k);
  if (!b) {
    b = solids.filter(([, , y0, y1]) => y1 > k / 5 + 0.35 && y0 < k / 5 + 1.6).map(([x0, x1, , , z0, z1]) => [x0, x1, z0, z1]);
    if (k === 0) b.push(CAR);
    cache.set(k, b);
  }
  return b;
}

const [SX0, SX1, SZ0, SZ1] = PLAN.stair;
const MIDDLE = (SX0 + SX1) / 2;
const LANDING = SZ0 + (SX1 - SX0 - 0.1) / 2;
/** The floor under (x, z) for someone whose feet are at y: the ground, the stair, or the upper floor. */
export function groundAt(x: number, z: number, y: number) {
  if (x > SX0 && x < SX1 && z > SZ0 && z < SZ1) {
    if (z < LANDING) return FIRST / 2;
    const k = ((SZ1 - z) / (SZ1 - LANDING)) * (FIRST / 2);
    return x < MIDDLE ? k : FIRST - k;
  }
  return y > FIRST / 2 ? FIRST : 0;
}

export const SHOW_ROOMS = PLAN.rooms;
/** The ceiling lamps: x, floor, z. */
export const SHOW_LAMPS = PLAN.lamps;
const inside = (r: number[], x: number, z: number) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
export function roomIn(x: number, z: number, y: number): string | null {
  if (inside(PLAN.stair, x, z)) return 'מדרגות';
  const f = y > FIRST / 2 ? 1 : 0;
  return SHOW_ROOMS.find((r) => r.floor === f && inside(r.rect, x, z) && !r.cut.some((c) => inside(c, x, z)))?.name ?? null;
}
