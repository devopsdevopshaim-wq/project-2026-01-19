import { buildingById, placedBuildings } from '@/lib/layout';
import { inDistrict } from '@/data/districts';
import { SHORE, inAmenity, inBlock, inLake, onConnector, onOuterRoad } from './plan';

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
  .filter((b) => Math.hypot(b.position[0], b.position[1]) > 1)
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

/** The garden of messages (the morning digest board), on the lawn front-left of the plaza. */
export const GARDEN = { x: -28.6, z: 18.4, r: 5.6, face: 0.3 };
export function inGarden(x: number, z: number, margin = 0) {
  if (Math.hypot(x - GARDEN.x, z - GARDEN.z) < GARDEN.r + 1.2 + margin) return true;
  // keep an open lawn in front of the board so nothing hides it from the plaza
  const fx = Math.sin(GARDEN.face);
  const fz = Math.cos(GARDEN.face);
  const along = (x - GARDEN.x) * fx + (z - GARDEN.z) * fz;
  const across = Math.abs((x - GARDEN.x) * fz - (z - GARDEN.z) * fx);
  return along > 0 && along < 16 && across < 4.5 + margin;
}

/** True if anything is already planned at (x, z). */
export function occupied(x: number, z: number, margin = 0) {
  const r = Math.hypot(x, z);
  return (
    r < PLAZA_R + 1.5 + margin ||
    onPath(x, z, margin) ||
    inBuilding(x, z, margin) ||
    onRoad(x, z, margin) ||
    inCafe(x, z, margin) ||
    inGarden(x, z, margin) ||
    inDistrict(x, z, margin) ||
    inLake(x, z, SHORE.promOut + 1.5 + margin) ||
    onOuterRoad(x, z, margin) ||
    onConnector(x, z, margin) ||
    inBlock(x, z, margin) ||
    inAmenity(x, z, margin) ||
    Math.hypot(x - polar(STOP.r, STOP.angle)[0], z - polar(STOP.r, STOP.angle)[1]) < 6 + margin
  );
}

/** Radius of the planter/bench ring: between the walkers' arc and the plaza edge. */
export const PLANTER_R = 21.2;

/** Bench positions on the plaza ring (between planters, clear of paths and the pool). `a` = bench orientation. */
export function benchSpots() {
  const spots: { x: number; z: number; a: number }[] = [];
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2 + Math.PI / n;
    const [x, z] = polar(PLANTER_R, a);
    if (inPool(x, z, 1.5)) continue;
    if (sitePaths.some((p) => Math.abs(((a - p.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.2)) continue;
    spots.push({ x, z, a: a + Math.PI / 2 });
  }
  return spots;
}
