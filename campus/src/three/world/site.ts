import { buildingById, campusRadius, districtLayouts, placedBuildings } from '@/lib/layout';

/**
 * The site plan shared by every "world" layer (ground, foliage, people, props), so
 * nothing is planted on a path, inside a building, in the pool or on the road.
 * All distances are metres (1 unit = 1 m).
 */
export const PLAZA_R = 22;
/** Walkers cross the plaza on this circle (outside the tower, behind the pool). */
export const ARC_R = 19.2;
export const ROAD_R = 74;
export const ROAD_W = 6.5;
/** Reflecting pool in front of SPIDER. */
export const POOL = { x: 0, z: 14.4, w: 8.6, d: 5.4 };

export function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface SitePath {
  id: string;
  color: string;
  name: string;
  angle: number;
  /** Path starts at the plaza edge… */
  start: number;
  /** …and ends at the building's apron. */
  end: number;
  len: number;
}

export const sitePaths: SitePath[] = placedBuildings
  .filter((b) => !b.district && Math.hypot(b.position[0], b.position[1]) > 1)
  .map((b) => {
    const dist = Math.hypot(b.position[0], b.position[1]);
    const start = PLAZA_R - 0.6;
    const end = dist - b.depth / 2 - 3.6;
    return { id: b.def.id, color: b.def.color, name: b.def.name, angle: Math.atan2(b.position[0], b.position[1]), start, end, len: Math.max(1, end - start) };
  });

export function polar(r: number, a: number): [number, number] {
  return [Math.sin(a) * r, Math.cos(a) * r];
}

export function onPath(x: number, z: number, margin = 0) {
  return sitePaths.some((p) => {
    const along = x * Math.sin(p.angle) + z * Math.cos(p.angle);
    const across = Math.abs(x * Math.cos(p.angle) - z * Math.sin(p.angle));
    return along > PLAZA_R - 4 && along < p.end + 4 && across < 2.4 + margin;
  });
}

/** Inside a building footprint plus its paved apron (and margin). */
export function inBuilding(x: number, z: number, margin = 0) {
  return placedBuildings.some((b) => {
    const dx = x - b.position[0];
    const dz = z - b.position[1];
    const c = Math.cos(-b.rotationY);
    const s = Math.sin(-b.rotationY);
    const lx = dx * c + dz * s;
    const lz = -dx * s + dz * c;
    return Math.abs(lx) < b.width / 2 + 3.6 + margin && Math.abs(lz) < b.depth / 2 + 3.6 + margin;
  });
}

export function inPool(x: number, z: number, margin = 0) {
  return Math.abs(x - POOL.x) < POOL.w / 2 + 0.6 + margin && Math.abs(z - POOL.z) < POOL.d / 2 + 0.6 + margin;
}

export function onRoad(x: number, z: number, margin = 0) {
  return Math.abs(Math.hypot(x, z) - ROAD_R) < ROAD_W / 2 + margin;
}

/* ── outdoor café next to Smart Office Assistant ── */
const office = buildingById.get('office-assistant') ?? placedBuildings[1];
const [ofx, ofz] = office.front;
const side: [number, number] = [-ofz, ofx];
const cafeOffset = office.width / 2 - 1.5;
export const CAFE = {
  x: office.position[0] + ofx * (office.depth / 2 + 8.5) + side[0] * cafeOffset,
  z: office.position[1] + ofz * (office.depth / 2 + 8.5) + side[1] * cafeOffset,
  rot: office.rotationY,
  r: 6.5,
};
export function inCafe(x: number, z: number, margin = 0) {
  return Math.hypot(x - CAFE.x, z - CAFE.z) < CAFE.r + margin;
}

/** Shuttle stop on the ring road, in front of the campus. */
export const STOP = { angle: 0, r: ROAD_R + ROAD_W / 2 + 2.2 };

/* ── districts ── */

/** Paved part of a district plaza; the rest of the circle is lawn and trees. */
export function districtPavedR(plazaR: number) {
  return Math.min(plazaR, 14);
}

export interface Spoke {
  id: string;
  color: string;
  angle: number;
  start: number;
  end: number;
  len: number;
}

/** A paved path from the shuttle ring road to each district's plaza. */
export const districtSpokes: Spoke[] = districtLayouts.map((d) => {
  const r = Math.hypot(d.center[0], d.center[1]);
  const start = ROAD_R + ROAD_W / 2 + 0.3;
  const end = r - districtPavedR(d.plazaR) + 0.5;
  return { id: d.id, color: d.color, angle: Math.atan2(d.center[0], d.center[1]), start, end, len: end - start };
});

export function onSpoke(x: number, z: number, margin = 0) {
  return districtSpokes.some((p) => {
    const along = x * Math.sin(p.angle) + z * Math.cos(p.angle);
    const across = Math.abs(x * Math.cos(p.angle) - z * Math.sin(p.angle));
    return along > p.start - 1 && along < p.end + 1 && across < 2.4 + margin;
  });
}

export function inDistrictPlaza(x: number, z: number, margin = 0) {
  return districtLayouts.some((d) => Math.hypot(x - d.center[0], z - d.center[1]) < districtPavedR(d.plazaR) + 1 + margin);
}

/** Outer limit for planting. */
export const SITE_R = campusRadius + 30;

/** True if anything is already planned at (x, z). */
export function occupied(x: number, z: number, margin = 0) {
  const r = Math.hypot(x, z);
  return (
    r < PLAZA_R + 1.5 + margin ||
    onSpoke(x, z, margin) ||
    inDistrictPlaza(x, z, margin) ||
    onPath(x, z, margin) ||
    inBuilding(x, z, margin) ||
    onRoad(x, z, margin) ||
    inCafe(x, z, margin) ||
    Math.hypot(x - polar(STOP.r, STOP.angle)[0], z - polar(STOP.r, STOP.angle)[1]) < 6 + margin
  );
}
