/**
 * The SPIDER neighbourhood: one smart building per SPIDER category, one floor per project.
 * The buildings stand on an arc beyond the ring road, behind the campus (the lake is to the
 * west), tallest in the middle of the arc so the skyline peaks behind SPIDER HQ.
 */
import portfolio from './portfolio.json';
import { CATEGORY_COLOR, floors, type Floor } from './floors';

export type FacadeStyle = 'fins' | 'bands' | 'balconies';

export interface District {
  id: string;
  name: string;
  color: string;
  floors: Floor[];
  style: FacadeStyle;
  /** Building centre on the ground (world x, z). */
  position: [number, number];
  /** Rotation around Y so the front (local +z) faces the campus. */
  rotationY: number;
  width: number;
  depth: number;
}

/** Shared section: plinth, double-height lobby, typical floor. */
export const DB = {
  base: 0.3,
  lobbyH: 5.4,
  floorH: 3.6,
  /** Arc the buildings stand on, and its angular step. */
  arcR: 114,
  step: 0.27,
  /** Middle of the arc: behind the campus, turned a little east (the lake is to the west). */
  center: Math.PI - 0.45,
};

/** Local y of a floor's slab (level is 1-based inside the building). */
export function levelY(level: number) {
  return DB.base + DB.lobbyH + (level - 1) * DB.floorH;
}
export function topY(d: District) {
  return levelY(d.floors.length + 1);
}

const names = portfolio.categories as Record<string, string>;
const STYLES: FacadeStyle[] = ['fins', 'bands', 'balconies'];

function build(): District[] {
  const groups = new Map<string, Floor[]>();
  for (const f of floors) {
    if (!groups.has(f.district)) groups.set(f.district, []);
    groups.get(f.district)!.push(f);
  }
  // tallest in the middle of the arc, then alternating outwards (right, left, right…)
  const bySize = [...groups.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const slots = bySize.map((_, i) => (i === 0 ? 0 : i % 2 ? Math.ceil(i / 2) : -i / 2));
  return bySize.map(([id, fl], i) => {
    const a = DB.center + slots[i] * DB.step;
    const x = Math.sin(a) * DB.arcR;
    const z = Math.cos(a) * DB.arcR;
    const low = fl.length <= 4;
    return {
      id,
      name: names[id] ?? id,
      color: CATEGORY_COLOR[id] ?? CATEGORY_COLOR.other,
      floors: fl,
      style: STYLES[i % STYLES.length],
      position: [x, z],
      rotationY: Math.atan2(-Math.sin(a), -Math.cos(a)),
      // low-rise buildings are wider (a pavilion), towers slimmer
      width: low ? 20 : 16,
      depth: low ? 14 : 12.5,
    };
  });
}

export const districts: District[] = build();
export const districtById = new Map(districts.map((d) => [d.id, d]));

/** Building-local → world (ground plane), for cameras and the site plan. */
export function districtToWorld(d: District, x: number, y: number, z: number): [number, number, number] {
  const c = Math.cos(d.rotationY);
  const s = Math.sin(d.rotationY);
  return [d.position[0] + x * c + z * s, y, d.position[1] - x * s + z * c];
}

/** Local z of the forecourt's outer edge: it reaches the ring road's sidewalk. */
export function forecourtLen() {
  return DB.arcR - 77.5;
}

/** Angular position of a district on the arc (radians, 0 = +z, clockwise towards +x). */
export function angleOf(d: District) {
  return Math.atan2(d.position[0], d.position[1]);
}

/**
 * The SPIDER boulevard: one paved plaza (an annular sector) that joins the ring road to the
 * fronts of all the district buildings, so neighbouring forecourts never overlap.
 */
export const BOULEVARD = (() => {
  const angles = districts.map((d) => (angleOf(d) + Math.PI * 2) % (Math.PI * 2));
  const half = DB.step * 0.5;
  return { r0: 77.6, r1: DB.arcR - 4, a0: Math.min(...angles) - half, a1: Math.max(...angles) + half };
})();

export function onBoulevard(x: number, z: number, margin = 0) {
  const r = Math.hypot(x, z);
  if (r < BOULEVARD.r0 - margin || r > BOULEVARD.r1 + margin) return false;
  const a = (Math.atan2(x, z) + Math.PI * 2) % (Math.PI * 2);
  const m = margin / r;
  return a > BOULEVARD.a0 - m && a < BOULEVARD.a1 + m;
}

/**
 * Planter spots (building-local x, z) on both sides of a district's entrance walk. They
 * follow the radial lines of the boulevard, so the rows converge towards the ring road
 * and never run into the neighbouring building's planting.
 */
export function planterSpots(d: District) {
  const front = DB.arcR - d.depth / 2;
  const half = Math.min(d.width / 2 + 2.6, front * DB.step * 0.42);
  const delta = half / front;
  const out: [number, number][] = [];
  for (let lz = d.depth / 2 + 6; lz < forecourtLen() - 2; lz += 6) {
    const rho = DB.arcR - lz;
    for (const side of [-1, 1]) out.push([side * rho * Math.sin(delta), DB.arcR - rho * Math.cos(delta)]);
  }
  return out;
}

/** True if (x, z) is on a district's lot or on the boulevard in front of the district. */
export function inDistrict(x: number, z: number, margin = 0) {
  if (onBoulevard(x, z, margin)) return true;
  return districts.some((d) => {
    const dx = x - d.position[0];
    const dz = z - d.position[1];
    const c = Math.cos(-d.rotationY);
    const s = Math.sin(-d.rotationY);
    const lx = dx * c + dz * s;
    const lz = -dx * s + dz * c;
    return Math.abs(lx) < d.width / 2 + 4 + margin && Math.abs(lz) < d.depth / 2 + 5 + margin;
  });
}
