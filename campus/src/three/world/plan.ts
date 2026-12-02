import { DB, districts } from '@/data/districts';

/**
 * The neighbourhood around the campus: the lake in front (south, +z), the SPIDER district
 * behind, an outer street with residential blocks, a sports field and a playground.
 * Pure data (no three.js), shared by the renderers and the planting plan.
 */

/** Campus ring road (same values as site.ts, kept here to avoid an import cycle). */
const RING_R = 74;
const RING_W = 6.5;

/** The lake: a long ellipse west of the campus, under the low sun (its near shore faces the campus). */
export const LAKE = { x: -352, z: 40, rx: 240, rz: 440 };
/** Land-side bands measured from the waterline: wet sand, beach, promenade deck. */
export const SHORE = { beach: 10, promIn: 12, promOut: 18 };

export function lakeK(x: number, z: number, grow = 0) {
  return ((x - LAKE.x) / (LAKE.rx + grow)) ** 2 + ((z - LAKE.z) / (LAKE.rz + grow)) ** 2;
}
export const inLake = (x: number, z: number, grow = 0) => lakeK(x, z, grow) < 1;
/** Point on the lake ellipse grown by `grow`, at parametric angle t (t = 0 → nearest shore, east). */
export function shorePoint(t: number, grow = 0): [number, number] {
  return [LAKE.x + Math.cos(t) * (LAKE.rx + grow), LAKE.z + Math.sin(t) * (LAKE.rz + grow)];
}
/** Parametric range of the shore that is built up (beyond it the lake fades into the haze). */
export const SHORE_T = 0.8;

/** Outer neighbourhood street (stops at the lakeside). */
export const OUTER = { r: 136, w: 6 };
export function onOuterRoad(x: number, z: number, m = 0) {
  return Math.abs(Math.hypot(x, z) - OUTER.r) < OUTER.w / 2 + m && !inLake(x, z, SHORE.promOut + 6);
}

/**
 * Radial side streets linking the ring road and the outer street: one at each end of the
 * SPIDER district (its plazas open onto the ring road) and one in front, beside the pitch.
 */
export const CONNECTORS: number[] = (() => {
  const angles = districts.map((d) => Math.atan2(d.position[0], d.position[1])).map((a) => (a < 0 ? a + Math.PI * 2 : a));
  return [Math.min(...angles) - DB.step * 1.05, Math.max(...angles) + DB.step * 1.05, 0.16];
})();
export const CONNECTOR_W = 5;
/** Where a side street ends: at the outer street, or before the lakeside promenade. */
export function connectorEnd(a: number) {
  for (let r = RING_R + 4; r <= OUTER.r; r += 1) {
    if (inLake(Math.sin(a) * r, Math.cos(a) * r, SHORE.promOut + 4)) return r - 1;
  }
  return OUTER.r - OUTER.w / 2 + 0.2;
}
export function onConnector(x: number, z: number, m = 0) {
  const r = Math.hypot(x, z);
  if (r < RING_R + RING_W / 2 - 1) return false;
  return CONNECTORS.some((a) => {
    const along = x * Math.sin(a) + z * Math.cos(a);
    const across = Math.abs(x * Math.cos(a) - z * Math.sin(a));
    return along > 0 && along < connectorEnd(a) + 1 && across < CONNECTOR_W / 2 + m;
  });
}

/* ── residential blocks ── */

export interface Block {
  x: number;
  z: number;
  /** Rotation so the long side faces the street. */
  rot: number;
  w: number;
  d: number;
  floors: number;
  /** 0 = plaster, 1 = stone (Jerusalem-stone look), 2 = render with dark frames. */
  skin: number;
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export const BLOCKS: Block[] = (() => {
  const r = seeded(9091);
  const out: Block[] = [];
  for (const [rad, step, minF, maxF] of [
    [OUTER.r + 17, 0.17, 4, 8],
    [OUTER.r + 42, 0.145, 6, 12],
  ] as const) {
    for (let a = 0; a < Math.PI * 2; a += step) {
      const aa = a + (r() - 0.5) * 0.03;
      const x = Math.sin(aa) * rad;
      const z = Math.cos(aa) * rad;
      if (inLake(x, z, SHORE.promOut + 14)) continue;
      if (CONNECTORS.some((c) => Math.abs(Math.atan2(Math.sin(aa - c), Math.cos(aa - c))) * rad < CONNECTOR_W / 2 + 9)) continue;
      out.push({
        x,
        z,
        rot: Math.atan2(-x, -z),
        w: 17 + r() * 7,
        d: 11 + r() * 3,
        floors: Math.round(minF + r() * (maxF - minF)),
        skin: Math.floor(r() * 3),
      });
    }
  }
  return out;
})();

export function inBlock(x: number, z: number, m = 0) {
  return BLOCKS.some((b) => {
    const dx = x - b.x;
    const dz = z - b.z;
    const c = Math.cos(-b.rot);
    const s = Math.sin(-b.rot);
    const lx = dx * c + dz * s;
    const lz = -dx * s + dz * c;
    return Math.abs(lx) < b.w / 2 + 3 + m && Math.abs(lz) < b.d / 2 + 3 + m;
  });
}

/* ── amenities ── */

/** Football pitch (front right) and playground (front left, near the beach), between the ring road and the outer street. */
const PITCH_A = 0.7;
export const PITCH = { x: Math.sin(PITCH_A) * 108, z: Math.cos(PITCH_A) * 108, rot: PITCH_A + Math.PI / 2, w: 34, l: 52 };
export const PLAYGROUND = { x: -66, z: 91, r: 11 };
/** Marina pier, straight out into the lake (west) from the promenade, at this z. */
export const PIER = { z: 70, len: 34, w: 3.2 };

export function inAmenity(x: number, z: number, m = 0) {
  const dx = x - PITCH.x;
  const dz = z - PITCH.z;
  const c = Math.cos(-PITCH.rot);
  const s = Math.sin(-PITCH.rot);
  const lx = dx * c + dz * s;
  const lz = -dx * s + dz * c;
  return (
    (Math.abs(lx) < PITCH.w / 2 + 4 + m && Math.abs(lz) < PITCH.l / 2 + 4 + m) ||
    Math.hypot(x - PLAYGROUND.x, z - PLAYGROUND.z) < PLAYGROUND.r + 3 + m
  );
}
