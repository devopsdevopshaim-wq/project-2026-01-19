import { BLVD, EAST, LOT_OFF, LOT_W, NORTH, NORTH_ROAD, PLAZA_Z, RING, rng, ROAD, SOUTH, SOUTH_ROAD, STREETS, streetZ, VILLAS } from './layout';

/**
 * Everything around the site villas that makes the neighbourhood a real one: houses on every
 * empty lot, a ring road, a row of houses along the north road, a park and a shopping centre
 * south of the streets, and a city of apartment blocks to the horizon. Pure layout, no three.js.
 *
 * Lots use the villas' frame: origin at the lot centre, +z toward its street, 15 × 18 m.
 */

/** A rectangle on the ground: x0, x1, z0, z1. */
export type Rect = [number, number, number, number];

export interface Lot {
  x: number;
  z: number;
  ry: number;
  /** house type, see HOUSE_TYPES in Surroundings */
  kind: number;
  seed: number;
  /** a car on the driveway */
  car: boolean;
}

const slotX = (half: number, slot: number) => half * (15 + slot * LOT_W);

/* ───────────── the core: lots ───────────── */

/** The show villa's lot (ShowVilla.tsx): the east end of the first street, facing south. */
export const SHOW_LOT = { x: slotX(1, 3), z: streetZ(0) - LOT_OFF, ry: 0 };

function lots() {
  const taken = new Set(VILLAS.map((v) => `${Math.round(v.x)}:${Math.round(v.z)}`));
  const out: Lot[] = [];
  const r = rng(91);
  const add = (x: number, z: number, ry: number) => {
    if (taken.has(`${Math.round(x)}:${Math.round(z)}`)) return;
    const lot = { x, z, ry, kind: Math.floor(r() * 4), seed: Math.floor(r() * 1e6), car: r() < 0.65 };
    if (x !== SHOW_LOT.x || z !== SHOW_LOT.z) out.push(lot);
  };
  for (let k = 0; k < STREETS; k++)
    for (const half of [-1, 1])
      for (const side of [1, -1]) for (let slot = 0; slot < 4; slot++) add(slotX(half, slot), streetZ(k) - side * LOT_OFF, side === 1 ? 0 : Math.PI);
  // the row north of the north road, facing it; the middle lot is a small public garden
  for (const half of [-1, 1]) for (let slot = 0; slot < 4; slot++) add(slotX(half, slot), NORTH_ROAD - LOT_OFF, 0);
  return out;
}
export const LOTS = lots();
/** The pocket garden at the north end of the boulevard. */
export const POCKET: Rect = [-7.5, 7.5, NORTH_ROAD - LOT_OFF - 9, NORTH_ROAD - 6];

/** The core's edges: beyond them the city grid begins. */
export const CORE_N = NORTH_ROAD - LOT_OFF - 9 - 2;
export const CORE_S = 80;

/** South of the south road: the park (west) and the shopping centre (east). */
export const PARK: Rect = [-RING + 6, -19, SOUTH_ROAD + 6, CORE_S - 2];
export const SHOPS: Rect = [19, RING - 6, SOUTH_ROAD + 6, CORE_S - 2];

/* ───────────── the city grid ───────────── */

export const BLOCK = 60;
export const GAP = 10; // a road between two blocks, with its kerbs
const STEP = BLOCK + GAP;
/** How far the city reaches from the neighbourhood's centre. */
export const CITY_R = 560;
export const MID_Z = (CORE_N + CORE_S) / 2;

export interface Building {
  x: number;
  z: number;
  w: number;
  d: number;
  floors: number;
  /** 0–2 residential claddings (stone, plaster, warm stone), 3 a glass tower */
  face: number;
  near: boolean;
}

export interface Block {
  rect: Rect;
  far: boolean;
  /** a block of houses with gardens (the near ones), or apartment buildings */
  homes: boolean;
  dist: number;
}

function grid() {
  const blocks: Block[] = [];
  const buildings: Building[] = [];
  const hRoads: Rect[] = [];
  const vRoads: Rect[] = [];
  const r = rng(404);
  // columns: the middle two (between the boulevard line and the ring roads), then outward
  const cols: [number, number][] = [
    [-RING + 4 + 2, -4 - 2],
    [4 + 2, RING - 4 - 2],
  ];
  for (let x = RING + 4 + 2; x < CITY_R; x += STEP) {
    cols.push([x, x + BLOCK], [-x - BLOCK, -x]);
    vRoads.push([x + BLOCK + 1, x + STEP - 1, -1e4, 1e4], [-x - STEP + 1, -x - BLOCK - 1, -1e4, 1e4]);
  }
  // rows: north of the core and south of it, plus rows beside the core for the outer columns
  const rows: [number, number][] = [];
  for (let z = CORE_N - GAP; z > MID_Z - CITY_R; z -= STEP) rows.push([z - BLOCK, z]);
  for (let z = CORE_S + GAP; z < MID_Z + CITY_R; z += STEP) rows.push([z, z + BLOCK]);
  for (let z = CORE_N; z < CORE_S - 20; z += STEP) rows.push([z, Math.min(z + BLOCK, CORE_S)]);
  for (let z = CORE_N - GAP; z > MID_Z - CITY_R; z -= STEP) hRoads.push([-CITY_R, CITY_R, z + 1, z + GAP - 1]);
  for (let z = CORE_S; z < MID_Z + CITY_R; z += STEP) hRoads.push([-CITY_R, CITY_R, z + 1, z + GAP - 1]);
  for (let z = CORE_N + BLOCK; z < CORE_S; z += STEP) hRoads.push([RING + 4, CITY_R, z + 1, z + GAP - 1], [-CITY_R, -RING - 4, z + 1, z + GAP - 1]);
  const inCore = (x0: number, x1: number, z0: number, z1: number) => x1 > -RING - 4 && x0 < RING + 4 && z1 > CORE_N && z0 < CORE_S;
  for (const [x0, x1] of cols)
    for (const [z0, z1] of rows) {
      if (inCore(x0, x1, z0, z1)) continue;
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      const dist = Math.hypot(cx, cz - MID_Z);
      if (dist > CITY_R) continue;
      const far = dist > 260;
      // the first ring round the neighbourhood is more neighbourhood: houses with gardens
      const homes = dist < 215 && z1 - z0 > 50 && r() < 0.8;
      blocks.push({ rect: [x0, x1, z0, z1], far, homes, dist });
      if (homes) homeLots(x0, x1, z0, z1, r);
      else fill(buildings, x0, x1, z0, z1, dist, r);
    }
  return { blocks, buildings, hRoads, vRoads };
}

/** Apartment buildings in one block: slabs along two edges, four point towers, or a courtyard. */
function fill(out: Building[], x0: number, x1: number, z0: number, z1: number, dist: number, r: () => number) {
  const w = x1 - x0;
  const d = z1 - z0;
  const pick = r();
  const near = dist < 300;
  const push = (cx: number, cz: number, bw: number, bd: number) => {
    // Israeli housing: four to eight floors near, a little taller farther out, glass towers far away
    const tower = dist > 380 && bw < 22 && r() < 0.12;
    const floors = tower ? 15 + Math.floor(r() * 9) : dist < 300 ? 4 + Math.floor(r() * 5) : 5 + Math.floor(r() * 6);
    out.push({ x: cx, z: cz, w: bw, d: bd, floors, face: tower ? 3 : Math.floor(r() * 3), near });
  };
  if (d < 40) {
    // a short block: one long building
    push(x0 + w / 2, (z0 + z1) / 2, w - 10, Math.min(14, d - 8));
  } else if (pick < 0.4) {
    // two slabs facing the roads north and south, a garden between
    const bd = 12 + r() * 3;
    const bw = w - 10 - r() * 6;
    push(x0 + w / 2, z0 + 3 + bd / 2, bw, bd);
    push(x0 + w / 2, z1 - 3 - bd / 2, bw, bd);
  } else if (pick < 0.8) {
    // four point buildings
    const s = 15 + r() * 4;
    for (const ax of [0, 1]) for (const az of [0, 1]) push(x0 + 4 + s / 2 + ax * (w - 8 - s), z0 + 4 + s / 2 + az * (d - 8 - s), s, s);
  } else {
    // three slabs round a courtyard open to the south
    const bd = 12;
    push(x0 + w / 2, z0 + 3 + bd / 2, w - 8, bd);
    push(x0 + 3 + bd / 2, z0 + d / 2 + 6, bd, d - 26);
    push(x1 - 3 - bd / 2, z0 + d / 2 + 6, bd, d - 26);
  }
}

/** Houses in a block of the city: four lots on each of its two streets, back to back. */
const blockLots: Lot[] = [];
function homeLots(x0: number, x1: number, z0: number, z1: number, r: () => number) {
  const cx = (x0 + x1) / 2;
  for (let i = 0; i < 4; i++) {
    const x = cx + (i - 1.5) * LOT_W;
    for (const [z, ry] of [
      [z0 + 10, Math.PI],
      [z1 - 10, 0],
    ] as [number, number][])
      blockLots.push({ x, z, ry, kind: Math.floor(r() * 4), seed: Math.floor(r() * 1e6), car: r() < 0.6 });
  }
}

const g = grid();
/** Every house that is not a site villa: the empty lots of the streets, and the city's house blocks. */
export const ALL_LOTS = [...LOTS, ...blockLots];
export const BLOCKS = g.blocks;
export const BUILDINGS = g.buildings;
export const GRID_N = MID_Z - CITY_R;
export const GRID_S = MID_Z + CITY_R;

/* ───────────── roads, sidewalks, kerbs ───────────── */

/** Asphalt added around the streets the scene already draws. */
export function roads(): Rect[] {
  const out: Rect[] = [];
  for (let k = 0; k < STREETS; k++) {
    const z = streetZ(k);
    out.push([EAST, RING, z - ROAD, z + ROAD], [-RING, -EAST, z - ROAD, z + ROAD]);
  }
  out.push([RING - ROAD, RING + ROAD, GRID_N, GRID_S], [-RING - ROAD, -RING + ROAD, GRID_N, GRID_S]);
  out.push([-RING, RING, NORTH_ROAD - ROAD, NORTH_ROAD + ROAD]);
  out.push([-BLVD, BLVD, NORTH_ROAD, NORTH]);
  out.push([-ROAD, ROAD, GRID_N, NORTH_ROAD]);
  out.push([11, RING, SOUTH_ROAD - ROAD, SOUTH_ROAD + ROAD], [-RING, -11, SOUTH_ROAD - ROAD, SOUTH_ROAD + ROAD]);
  out.push([-BLVD, BLVD, SOUTH - 1, CORE_S + 1]);
  out.push([-ROAD, ROAD, CORE_S, GRID_S]);
  for (const h of g.hRoads) out.push(h);
  for (const v of g.vRoads) out.push([v[0], v[1], GRID_N, GRID_S]);
  return out;
}

/** Sidewalks along the new roads (2 m, raised). */
export function sidewalks(): Rect[] {
  const out: Rect[] = [];
  const zs = Array.from({ length: STREETS }, (_, k) => streetZ(k));
  // the ring roads' inner sidewalks, broken where a street, the north or the south road meets them
  const stops = [NORTH_ROAD, ...zs.slice().reverse(), SOUTH_ROAD].sort((a, b) => a - b);
  for (const s of [-1, 1]) {
    for (let i = 0; i + 1 < stops.length; i++) {
      const a = stops[i] + ROAD;
      const b = stops[i + 1] - ROAD;
      out.push(s > 0 ? [EAST, EAST + 2, a, b] : [-EAST - 2, -EAST, a, b]);
    }
    // the outer sidewalks, beside the city blocks
    out.push(s > 0 ? [RING + ROAD, RING + ROAD + 2, CORE_N, CORE_S] : [-RING - ROAD - 2, -RING - ROAD, CORE_N, CORE_S]);
    // the north road: its south side broken at the boulevard, its north side at the road going on north
    out.push(s > 0 ? [BLVD, EAST, NORTH_ROAD + ROAD, NORTH_ROAD + ROAD + 2] : [-EAST, -BLVD, NORTH_ROAD + ROAD, NORTH_ROAD + ROAD + 2]);
    out.push(s > 0 ? [ROAD, RING - ROAD, NORTH_ROAD - ROAD - 2, NORTH_ROAD - ROAD] : [-RING + ROAD, -ROAD, NORTH_ROAD - ROAD - 2, NORTH_ROAD - ROAD]);
    // the boulevard's tail up to the north road
    out.push(s > 0 ? [BLVD, BLVD + 2.5, NORTH_ROAD + ROAD, NORTH] : [-BLVD - 2.5, -BLVD, NORTH_ROAD + ROAD, NORTH]);
    // the south road
    out.push(s > 0 ? [11, EAST, SOUTH_ROAD - ROAD - 2, SOUTH_ROAD - ROAD] : [-EAST, -11, SOUTH_ROAD - ROAD - 2, SOUTH_ROAD - ROAD]);
    out.push(s > 0 ? [13, RING - ROAD, SOUTH_ROAD + ROAD, SOUTH_ROAD + ROAD + 2] : [-RING + ROAD, -13, SOUTH_ROAD + ROAD, SOUTH_ROAD + ROAD + 2]);
    // the boulevard south of the plaza, out to the city
    out.push(s > 0 ? [BLVD, BLVD + 2.5, SOUTH, CORE_S] : [-BLVD - 2.5, -BLVD, SOUTH, CORE_S]);
  }
  return out;
}

/** Kerb lines: [x0, z0, x1, z1] along a road edge (axis-aligned). */
export function kerbs(): Rect[] {
  const out: Rect[] = [];
  const zs = Array.from({ length: STREETS }, (_, k) => streetZ(k));
  for (const z of zs)
    for (const s of [-1, 1]) {
      const a = s * (BLVD + 2.5);
      const b = s * RING;
      for (const e of [-ROAD, ROAD]) out.push([Math.min(a, s * EAST), z + e, Math.max(a, s * EAST), z + e]);
      void b;
    }
  // the boulevard, between the streets (and the north road, and the plaza)
  const stops = [NORTH_ROAD, ...zs.slice().reverse()].sort((p, q) => p - q);
  for (const s of [-1, 1]) {
    for (let i = 0; i + 1 < stops.length; i++) out.push([s * BLVD, stops[i] + ROAD, s * BLVD, stops[i + 1] - ROAD]);
    out.push([s * BLVD, ROAD, s * BLVD, PLAZA_Z - 17]);
  }
  // the new roads' sidewalks
  for (const [x0, x1, z0, z1] of sidewalks()) {
    if (x1 - x0 > z1 - z0) {
      // runs along x: the kerb on the side that faces a road
      for (const z of [z0, z1]) out.push([x0, z, x1, z]);
    } else for (const x of [x0, x1]) out.push([x, z0, x, z1]);
  }
  return out;
}

/** The boulevard's planted median, between the crossings. */
export function medians(): Rect[] {
  const zs = [NORTH_ROAD, ...Array.from({ length: STREETS }, (_, k) => streetZ(k)).reverse(), PLAZA_Z - 17];
  zs.sort((a, b) => a - b);
  const out: Rect[] = [];
  for (let i = 0; i + 1 < zs.length; i++) {
    const a = zs[i] + ROAD + 4;
    const b = zs[i + 1] - (i + 2 === zs.length ? 6 : ROAD + 4);
    if (b - a > 6) out.push([-0.7, 0.7, a, b]);
  }
  return out;
}

/* ───────────── traffic: closed loops on the right-hand lanes ───────────── */

export interface Loop {
  /** the loop's points on its lane, corners rounded */
  pts: [number, number][];
  cars: number;
}

/** Lane offset from a road's centre line: the boulevard has a median, the rest are 8 m streets. */
const LANE = 1.3;
const BLVD_LANE = 2.6;

/** A closed loop through axis-aligned corners (road centre lines), offset to the right lane. */
function loop(cs: [number, number][], os: number[], radius = 5.5): [number, number][] {
  const n = cs.length;
  // drive it clockwise (x east, z south): every turn a right turn, so no loop crosses the
  // oncoming lanes or the boulevard's median
  let area = 0;
  for (let i = 0; i < n; i++) area += cs[i][0] * cs[(i + 1) % n][1] - cs[(i + 1) % n][0] * cs[i][1];
  const corners = area > 0 ? cs : [...cs].reverse();
  // leg i runs from corner i to i+1; reversed, leg j is the old leg n-2-j
  const offsets = area > 0 ? os : cs.map((_, j) => os[(2 * n - 2 - j) % n]);
  const dir = (i: number) => {
    const a = corners[i];
    const b = corners[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as [number, number];
  };
  // right of a direction (x, z) is (-z, x)
  const shifted = corners.map((c, i) => {
    const din = dir((i - 1 + n) % n);
    const dout = dir(i);
    const oi = offsets[(i - 1 + n) % n];
    const oo = offsets[i];
    return { p: [c[0] - din[1] * oi - dout[1] * oo, c[1] + din[0] * oi + dout[0] * oo] as [number, number], din, dout };
  });
  const pts: [number, number][] = [];
  for (const { p, din, dout } of shifted) {
    const a: [number, number] = [p[0] - din[0] * radius, p[1] - din[1] * radius];
    const b: [number, number] = [p[0] + dout[0] * radius, p[1] + dout[1] * radius];
    for (let s = 0; s <= 8; s++) {
      const t = s / 8;
      const u = 1 - t;
      pts.push([u * u * a[0] + 2 * u * t * p[0] + t * t * b[0], u * u * a[1] + 2 * u * t * p[1] + t * t * b[1]]);
    }
  }
  return pts;
}

export function loops(): Loop[] {
  const out: Loop[] = [];
  const zs = [...Array.from({ length: STREETS }, (_, k) => streetZ(k)), NORTH_ROAD];
  for (let k = 0; k + 1 < zs.length; k++) {
    const a = zs[k];
    const b = zs[k + 1];
    // east of the boulevard: out along street k, up the ring road, back along k+1, down the boulevard
    out.push({ pts: loop([[0, a], [RING, a], [RING, b], [0, b]], [LANE, LANE, LANE, BLVD_LANE]), cars: 1 });
    // west: up the boulevard, out along k+1, down the ring road, back along street k
    out.push({ pts: loop([[0, a], [0, b], [-RING, b], [-RING, a]], [BLVD_LANE, LANE, LANE, LANE]), cars: 1 });
  }
  // round the whole neighbourhood, on the city's roads
  const n = CORE_N - GAP / 2;
  const s = CORE_S + GAP / 2;
  out.push({ pts: loop([[-RING, s], [-RING, n], [RING, n], [RING, s]], [LANE, LANE, LANE, LANE], 7), cars: 6 });
  const X = RING + 4 + 2 + BLOCK + GAP / 2;
  out.push({ pts: loop([[X, n - STEP], [-X, n - STEP], [-X, s + STEP], [X, s + STEP]], [LANE, LANE, LANE, LANE], 7), cars: 6 });
  return out;
}

/** The arch, the plaza and the south road end: no parking, no furniture there. */
export const PLAZA_R = 17;
export const plazaHit = (x: number, z: number, pad = 0) => Math.hypot(x, z - PLAZA_Z) < PLAZA_R + pad;
