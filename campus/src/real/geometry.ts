import * as THREE from 'three';

/**
 * Turns the OpenStreetMap data of an area into geometry: walls with façades lined up on real
 * floor heights, hip roofs on houses, flat roofs with rooftop plant on larger buildings,
 * roads with sidewalks and lane markings, parks, water, and the spots for street trees,
 * street lights and parked cars. Pure: no React, no textures.
 */

export type Ring = number[]; // x0, z0, x1, z1, … (metres; x east, z south)
export interface CityBuilding {
  o: Ring;
  i?: Ring[];
  h: number;
  m?: number;
  k: 'house' | 'apt' | 'office';
  n?: string;
}
export interface CityData {
  updated: string;
  place: string;
  buildings: CityBuilding[];
  roads: { p: number[]; w: number }[];
  green: { o: Ring }[];
  water: { o: Ring }[];
}

/** Photo façade tile: 6 bays × 3.3 m wide, 6 floors high. */
const TILE_U = 19.8;
/** House wall texture: 8 m wide, 2 floors of 3 m (see houseWallTexture). */
const HOUSE_U = 8;
const HOUSE_V = 6;

export const signedArea = (r: Ring) => {
  let a = 0;
  for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length;
    a += r[i] * r[j + 1] - r[j] * r[i + 1];
  }
  return a / 2;
};
export const rand = (seed: number) => {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};
export function inside(r: Ring, x: number, z: number) {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  }
  return c;
}
export function centroid(r: Ring): [number, number] {
  let x = 0;
  let z = 0;
  const n = r.length / 2;
  for (let i = 0; i < r.length; i += 2) {
    x += r[i];
    z += r[i + 1];
  }
  return [x / n, z / n];
}

type Buf = { pos: number[]; nor: number[]; col: number[]; uv: number[] };
const buf = (): Buf => ({ pos: [], nor: [], col: [], uv: [] });

function tri(b: Buf, a: number[], c: number[], d: number[], n: number[], col: THREE.Color, ua?: number[], uc?: number[], ud?: number[]) {
  // keep the front face on the side the normal points to
  const ab = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const ad = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const cx = ab[1] * ad[2] - ab[2] * ad[1];
  const cy = ab[2] * ad[0] - ab[0] * ad[2];
  const cz = ab[0] * ad[1] - ab[1] * ad[0];
  const flip = cx * n[0] + cy * n[1] + cz * n[2] < 0;
  const vs = flip ? [a, d, c] : [a, c, d];
  const us = flip ? [ua, ud, uc] : [ua, uc, ud];
  vs.forEach((v, i) => {
    b.pos.push(v[0], v[1], v[2]);
    b.nor.push(n[0], n[1], n[2]);
    b.col.push(col.r, col.g, col.b);
    const u = us[i];
    if (u) b.uv.push(u[0], u[1]);
  });
}

/** Walls of one ring, u in metres / tileU along the wall, v = floors / 6 (one window row per floor). */
function walls(b: Buf, r: Ring, y0: number, y1: number, hole: boolean, tint: THREE.Color, tileU: number, tileV: number) {
  const outward = (signedArea(r) > 0 ? 1 : -1) * (hole ? -1 : 1);
  let u = 0;
  const n = r.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = r[i * 2];
    const az = r[i * 2 + 1];
    const bx = r[j * 2];
    const bz = r[j * 2 + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.05) continue;
    const nrm = [((bz - az) / len) * outward, 0, (-(bx - ax) / len) * outward];
    const u0 = u / tileU;
    const u1 = (u + len) / tileU;
    const v0 = y0 / tileV;
    const v1 = y1 / tileV;
    tri(b, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], nrm, tint, [u0, v0], [u1, v0], [u1, v1]);
    tri(b, [ax, y0, az], [bx, y1, bz], [ax, y1, az], nrm, tint, [u0, v0], [u1, v1], [u0, v1]);
    u += len;
  }
}

function toV2(r: Ring) {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < r.length; i += 2) out.push(new THREE.Vector2(r[i], r[i + 1]));
  return out;
}

/** A flat polygon (with holes) at height y, facing up; uv = world metres × uvScale. */
function flat(b: Buf, r: Ring, holes: Ring[] | undefined, y: number, tint: THREE.Color, uvScale = 0) {
  const contour = toV2(r);
  const hs = (holes || []).map(toV2);
  let tris: number[][];
  try {
    tris = THREE.ShapeUtils.triangulateShape(contour, hs);
  } catch {
    return;
  }
  const all = contour.concat(...hs);
  for (const t of tris) {
    const [a, c, d] = t.map((k) => all[k]);
    if (!a || !c || !d) continue;
    const uv = (p: THREE.Vector2) => (uvScale ? [p.x * uvScale, p.y * uvScale] : undefined);
    tri(b, [a.x, y, a.y], [c.x, y, c.y], [d.x, y, d.y], [0, 1, 0], tint, uv(a), uv(c), uv(d));
  }
}

/**
 * A hip roof on a four-cornered footprint: a ridge along the long side, shortened by half the
 * short side at each end, four sloped faces. Returns false if the footprint is not a quad.
 */
function hipRoof(b: Buf, r: Ring, y: number, tint: THREE.Color) {
  if (r.length !== 8) return false;
  const P = [0, 1, 2, 3].map((i) => new THREE.Vector2(r[i * 2], r[i * 2 + 1]));
  const e0 = P[1].distanceTo(P[0]);
  const e1 = P[2].distanceTo(P[1]);
  // long axis from the midpoint of one short edge to the other
  const [s0a, s0b, s1a, s1b] = e0 >= e1 ? [P[1], P[2], P[3], P[0]] : [P[0], P[1], P[2], P[3]];
  const short = Math.min(e0, e1);
  const long = Math.max(e0, e1);
  if (short < 3 || long / short > 5) return false;
  const m0 = s0a.clone().add(s0b).multiplyScalar(0.5);
  const m1 = s1a.clone().add(s1b).multiplyScalar(0.5);
  const axis = m1.clone().sub(m0).normalize();
  const inset = Math.min(short / 2, long / 2 - 0.3);
  const r0 = m0.clone().addScaledVector(axis, inset);
  const r1 = m1.clone().addScaledVector(axis, -inset);
  const ridgeY = y + Math.min(short * 0.32, 4.2);
  const V = (p: THREE.Vector2, yy: number) => [p.x, yy, p.y];
  const face = (pts: number[][]) => {
    // normal from the face, pointing away from the footprint's centre and up
    const a = new THREE.Vector3(...(pts[0] as [number, number, number]));
    const bb = new THREE.Vector3(...(pts[1] as [number, number, number]));
    const d = new THREE.Vector3(...(pts[2] as [number, number, number]));
    const n = bb.clone().sub(a).cross(d.clone().sub(a)).normalize();
    if (n.y < 0) n.negate();
    const uv = (p: number[]) => [p[0] * 0.25, p[2] * 0.25 + p[1] * 0.35];
    tri(b, pts[0], pts[1], pts[2], [n.x, n.y, n.z], tint, uv(pts[0]), uv(pts[1]), uv(pts[2]));
    if (pts[3]) tri(b, pts[0], pts[2], pts[3], [n.x, n.y, n.z], tint, uv(pts[0]), uv(pts[2]), uv(pts[3]));
  };
  // eaves corners in order around the footprint; each eave edge rises to the nearer ridge end
  const near = (p: THREE.Vector2) => (p.distanceTo(r0) < p.distanceTo(r1) ? r0 : r1);
  for (let i = 0; i < 4; i++) {
    const a = P[i];
    const d = P[(i + 1) % 4];
    const ra = near(a);
    const rd = near(d);
    if (ra === rd) face([V(a, y), V(d, y), V(ra, ridgeY)]);
    else face([V(a, y), V(d, y), V(rd, ridgeY), V(ra, ridgeY)]);
  }
  return true;
}

function ribbon(b: Buf, p: number[], half: number, y: number, tint: THREE.Color, extend = true) {
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i];
    const az = p[i + 1];
    const bx = p[i + 2];
    const bz = p[i + 3];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.05) continue;
    const dx = (bx - ax) / len;
    const dz = (bz - az) / len;
    const ox = -dz * half;
    const oz = dx * half;
    const ext = extend ? Math.min(half, len / 2) : 0;
    const A = [ax - dx * ext + ox, y, az - dz * ext + oz];
    const B = [ax - dx * ext - ox, y, az - dz * ext - oz];
    const C = [bx + dx * ext - ox, y, bz + dz * ext - oz];
    const D = [bx + dx * ext + ox, y, bz + dz * ext + oz];
    tri(b, A, B, C, [0, 1, 0], tint);
    tri(b, A, C, D, [0, 1, 0], tint);
  }
}

/** Dashes (or a solid line) along a polyline, offset sideways by `off`. */
function line(b: Buf, p: number[], off: number, width: number, y: number, tint: THREE.Color, dash: number, gap: number) {
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i];
    const az = p[i + 1];
    const bx = p[i + 2];
    const bz = p[i + 3];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1) continue;
    const dx = (bx - ax) / len;
    const dz = (bz - az) / len;
    const sx = -dz * off;
    const sz = dx * off;
    const step = dash + gap;
    for (let t = gap ? gap / 2 : 0; t < len; t += gap ? step : len) {
      const t1 = Math.min(len, t + (gap ? dash : len));
      ribbon(b, [ax + dx * t + sx, az + dz * t + sz, ax + dx * t1 + sx, az + dz * t1 + sz], width / 2, y, tint, false);
    }
  }
}

function geometry(b: Buf, withUv = true) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  if (withUv && b.uv.length === (b.pos.length / 3) * 2) g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  g.computeBoundingSphere();
  return g;
}

export interface Host {
  at: [number, number];
  h: number;
  area: number;
  ring: Ring;
  holes?: Ring[];
}

/** glass: which buildings get a curtain-wall glass façade (Apple Park's, in the Apple area). */
export function buildCity(d: CityData, glass?: (b: CityBuilding) => boolean) {
  // most homes are mapped as plain "building=yes": a small, low footprint is a house
  for (const b of d.buildings) if (b.k === 'office' && b.h <= 9 && Math.abs(signedArea(b.o)) < 450) b.k = 'house';

  const wall = { house: buf(), apt: buf(), office: buf(), glass: buf() };
  const roofFlat = buf();
  const roofTiles = buf();
  const plant: number[] = []; // rooftop units: x, y, z, sx, sz
  const tint = new THREE.Color();
  const roofTint = new THREE.Color();
  d.buildings.forEach((b, i) => {
    const r = rand(i + 1);
    const y0 = b.m ?? 0;
    const y1 = Math.max(b.h, y0 + 2.5);
    if (b.k === 'house') {
      // stucco in warm whites, beiges and greys (Californian suburbs)
      tint.setHSL(0.08 + r * 0.06, 0.18 + r * 0.25, 0.7 + rand(i + 9) * 0.22);
      walls(wall.house, b.o, y0, y1, false, tint, HOUSE_U, HOUSE_V);
      roofTint.setHSL(0.04 + r * 0.06, 0.18 + rand(i + 5) * 0.12, 0.2 + rand(i + 4) * 0.16);
      if (!b.i?.length && hipRoof(roofTiles, b.o, y1, roofTint)) return;
      flat(roofTiles, b.o, b.i, y1, roofTint, 0.25);
      return;
    }
    const isGlass = !!glass?.(b);
    const floor = b.k === 'apt' ? 3.1 : 3.6;
    tint.setHSL(0.58, 0.03, 0.82 + r * 0.18);
    const w = isGlass ? wall.glass : wall[b.k];
    // glass tile: 4 panels × 3 m wide, 2 floors × 4.3 m high
    const [tu, tv] = isGlass ? [GLASS_U, GLASS_V] : [TILE_U, floor * 6];
    if (isGlass) tint.set('#ffffff');
    walls(w, b.o, y0, y1, false, tint, tu, tv);
    for (const h of b.i || []) walls(w, h, y0, y1, true, tint, tu, tv);
    // glass buildings: a roof of solar panels (Apple Park), others plain grey
    if (isGlass) roofTint.setHSL(0.6, 0.12, 0.22 + r * 0.05);
    else roofTint.setHSL(0.6, 0.02, 0.32 + r * 0.16);
    flat(roofFlat, b.o, b.i, y1, roofTint);
    // air-handling units and vents on larger flat roofs
    const a = Math.abs(signedArea(b.o));
    if (a > 500) {
      const [cx, cz] = centroid(b.o);
      const n = Math.min(10, Math.floor(a / 600));
      for (let k = 0; k < n; k++) {
        const ang = rand(i * 31 + k) * Math.PI * 2;
        const rad = Math.sqrt(rand(i * 17 + k)) * Math.sqrt(a) * 0.3;
        const x = cx + Math.cos(ang) * rad;
        const z = cz + Math.sin(ang) * rad;
        if (inside(b.o, x, z)) plant.push(x, y1, z, 2 + rand(k + i) * 3, 1.5 + rand(k * 3 + i) * 2.5);
      }
    }
  });

  // roads over sidewalks; lane lines on the larger streets
  const road = buf();
  const walk = buf();
  const marks = buf();
  const lights: number[] = []; // x, z, heading
  const cars: number[] = []; // x, z, heading, colour seed
  const trees: number[] = []; // x, z, scale
  const grey = new THREE.Color('#ffffff');
  const white = new THREE.Color('#e9e9e4');
  const yellow = new THREE.Color('#e0b43a');
  d.roads.forEach((rd, ri) => {
    const hw = rd.w / 2;
    const big = rd.w >= 11;
    ribbon(road, rd.p, hw, big ? 0.16 : 0.13, grey);
    if (rd.w >= 6 && rd.w <= 15) ribbon(walk, rd.p, hw + 2.4, 0.1, grey);
    if (big) {
      line(marks, rd.p, 0.18, 0.12, 0.175, yellow, 0, 0);
      line(marks, rd.p, -0.18, 0.12, 0.175, yellow, 0, 0);
      if (rd.w >= 13) for (const s of [-1, 1]) line(marks, rd.p, s * rd.w * 0.25, 0.12, 0.175, white, 3, 9);
    }
    const p = rd.p;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i];
      const dz = p[i + 3] - p[i + 1];
      const len = Math.hypot(dx, dz);
      if (len < 2) continue;
      const ux = dx / len;
      const uz = dz / len;
      const heading = Math.atan2(ux, uz);
      // street lights along the larger streets
      if (rd.w >= 10)
        for (let t = 15; t < len; t += 38)
          for (const s of [-1, 1]) lights.push(p[i] + ux * t - uz * (hw + 0.9) * s, p[i + 1] + uz * t + ux * (hw + 0.9) * s, heading + (s > 0 ? Math.PI : 0));
      // residential streets: front-yard trees and cars parked at the kerb
      if (rd.w >= 6 && rd.w <= 9) {
        for (let t = 6; t < len; t += 13)
          for (const s of [-1, 1]) {
            const k = rand(ri * 131 + i * 7 + t + s);
            if (k < 0.3) continue;
            const off = hw + 3.4 + k * 1.6;
            trees.push(p[i] + ux * t - uz * off * s, p[i + 1] + uz * t + ux * off * s, 0.75 + k * 0.6);
          }
        for (let t = 8; t < len - 4; t += 7.5)
          for (const s of [-1, 1]) {
            const k = rand(ri * 71 + i * 13 + t * 3 + s);
            if (k > 0.2) continue;
            const off = hw - 1.15;
            cars.push(p[i] + ux * t - uz * off * s, p[i + 1] + uz * t + ux * off * s, heading + (s > 0 ? 0 : Math.PI), k * 97);
          }
      }
    }
  });

  const green = buf();
  const g = new THREE.Color();
  d.green.forEach((a, i) => {
    g.setHSL(0.25 + rand(i + 7) * 0.04, 0.3, 0.8 + rand(i + 3) * 0.2);
    flat(green, a.o, undefined, 0.06, g, 1 / 4);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let k = 0; k < a.o.length; k += 2) {
      minX = Math.min(minX, a.o[k]);
      maxX = Math.max(maxX, a.o[k]);
      minZ = Math.min(minZ, a.o[k + 1]);
      maxZ = Math.max(maxZ, a.o[k + 1]);
    }
    const n = Math.min(400, Math.floor(((maxX - minX) * (maxZ - minZ)) / 650));
    for (let j = 0; j < n; j++) {
      const x = minX + rand(i * 977 + j) * (maxX - minX);
      const z = minZ + rand(i * 577 + j * 3 + 1) * (maxZ - minZ);
      if (inside(a.o, x, z)) trees.push(x, z, 0.8 + rand(j + i) * 0.8);
    }
  });
  const water = buf();
  const wc = new THREE.Color('#ffffff');
  for (const a of d.water) flat(water, a.o, undefined, 0.09, wc);

  // site hosts: larger real buildings within 1.3 km of the centre; real names for the biggest named
  const area = (b: CityBuilding) => Math.abs(signedArea(b.o));
  const big = d.buildings.filter((b) => b.k !== 'house').sort((a, b) => area(b) - area(a));
  const candidates: Host[] = big
    .map((b) => ({
      at: centroid(b.o),
      h: Math.max(b.h, (b.m ?? 0) + 2.5),
      area: area(b),
      ring: b.o,
      holes: b.i,
    }))
    .filter((b) => b.area > 350 && Math.hypot(b.at[0], b.at[1]) < 1300);
  const named = big
    .filter((b) => b.n && b.n.length >= 4)
    .slice(0, 14)
    .map((b) => ({ name: b.n!, at: centroid(b.o), h: b.h }));

  // a 50 m grid of the footprints: is a spot free, is the view from it to a building clear
  const grid = new Map<string, number[]>();
  d.buildings.forEach((b, i) => {
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (let k = 0; k < b.o.length; k += 2) {
      x0 = Math.min(x0, b.o[k]);
      x1 = Math.max(x1, b.o[k]);
      z0 = Math.min(z0, b.o[k + 1]);
      z1 = Math.max(z1, b.o[k + 1]);
    }
    for (let gx = Math.floor(x0 / CELL); gx <= Math.floor(x1 / CELL); gx++)
      for (let gz = Math.floor(z0 / CELL); gz <= Math.floor(z1 / CELL); gz++) {
        const key = gx + ',' + gz;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key)!.push(i);
      }
  });
  const rings = d.buildings.map((b) => b.o);
  const holes = d.buildings.map((b) => b.i ?? []);

  // road centre points, for the street view (stand on a street near the building)
  const roadPts: number[] = [];
  for (const rd of d.roads) if (rd.w >= 6) for (let i = 0; i < rd.p.length; i += 2) roadPts.push(rd.p[i], rd.p[i + 1]);

  return {
    walls: {
      house: geometry(wall.house),
      apt: geometry(wall.apt),
      office: geometry(wall.office),
      glass: geometry(wall.glass),
    },
    roofFlat: geometry(roofFlat, false),
    roofTiles: geometry(roofTiles),
    road: geometry(road, false),
    walk: geometry(walk, false),
    marks: geometry(marks, false),
    green: geometry(green),
    water: geometry(water, false),
    plant,
    lights,
    cars,
    trees,
    named,
    candidates,
    roadPts,
    grid,
    rings,
    holes,
  };
}
const CELL = 50;
const GLASS_U = 12;
const GLASS_V = 8.6;
export type City = ReturnType<typeof buildCity>;

function near(city: City, x0: number, z0: number, x1: number, z1: number) {
  const out = new Set<number>();
  for (let gx = Math.floor(Math.min(x0, x1) / CELL); gx <= Math.floor(Math.max(x0, x1) / CELL); gx++)
    for (let gz = Math.floor(Math.min(z0, z1) / CELL); gz <= Math.floor(Math.max(z0, z1) / CELL); gz++) for (const i of city.grid.get(gx + ',' + gz) ?? []) out.add(i);
  return out;
}
const cross = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
function segHits(r: Ring, ax: number, az: number, bx: number, bz: number) {
  for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length;
    const d1 = cross(ax, az, bx, bz, r[i], r[i + 1]);
    const d2 = cross(ax, az, bx, bz, r[j], r[j + 1]);
    const d3 = cross(r[i], r[i + 1], r[j], r[j + 1], ax, az);
    const d4 = cross(r[i], r[i + 1], r[j], r[j + 1], bx, bz);
    if (d1 * d2 < 0 && d3 * d4 < 0) return true;
  }
  return false;
}
/** Where to stand at street level to see a building: on a street (or open ground) near it, outside every building, with no other building in between. */
/** The point of a ring nearest to (x, z), and how far it is. */
function nearestOnRing(r: Ring, x: number, z: number): [number, number, number] {
  let best: [number, number, number] = [r[0], r[1], Infinity];
  for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length;
    const ax = r[i];
    const az = r[i + 1];
    const dx = r[j] - ax;
    const dz = r[j + 1] - az;
    const L = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
    const px = ax + t * dx;
    const pz = az + t * dz;
    const d = Math.hypot(x - px, z - pz);
    if (d < best[2]) best = [px, pz, d];
  }
  return best;
}

/**
 * Where to stand at street level to see a building, and the point of its wall to look at: on a
 * street (or open ground) 12-200 m from its wall, outside every building, with nothing in between.
 */
export function streetSpot(city: City, host: { at: [number, number]; area: number; h: number; ring?: Ring }): { at: [number, number]; look: [number, number] } {
  const [hx, hz] = host.at;
  const r = Math.sqrt(host.area / Math.PI);
  const ring = host.ring;
  const wall = (x: number, z: number): [number, number, number] => (ring ? nearestOnRing(ring, x, z) : [hx, hz, Math.hypot(x - hx, z - hz) - r]);
  const cands: [number, number, number][] = [];
  const p = city.roadPts;
  for (let i = 0; i < p.length; i += 2) {
    if (Math.abs(p[i] - hx) > r + 260 || Math.abs(p[i + 1] - hz) > r + 260) continue;
    const d = wall(p[i], p[i + 1])[2];
    if (d > 12 && d < 200 && !(ring && inside(ring, p[i], p[i + 1]))) cands.push([p[i], p[i + 1], d]);
  }
  for (const k of [18, 32, 55, 85])
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      const x = hx + Math.cos(ang) * (r + k);
      const z = hz + Math.sin(ang) * (r + k);
      if (ring && inside(ring, x, z)) continue;
      cands.push([x, z, wall(x, z)[2] + 15]); // open ground: a little less preferred than a street
    }
  // far enough back to take in the building's height, not so far that the street fills the view
  const ideal = Math.max(22, Math.min(host.h * 1.4, 90));
  cands.sort((a, b) => Math.abs(a[2] - ideal) - Math.abs(b[2] - ideal));
  for (const [x, z] of cands) {
    const [lx, lz] = wall(x, z);
    // aim a metre inside the wall, so the sight line does not graze the host's own edge
    const ax = lx + ((lx - x) / (Math.hypot(lx - x, lz - z) || 1)) * 1;
    const az = lz + ((lz - z) / (Math.hypot(lx - x, lz - z) || 1)) * 1;
    let ok = true;
    for (const i of near(city, x, z, ax, az)) {
      const other = city.rings[i];
      if (other === ring) continue;
      const hs = city.holes[i];
      const within = inside(other, x, z) && !hs.some((h) => inside(h, x, z));
      if (within || segHits(other, x, z, ax, az) || hs.some((h) => segHits(h, x, z, ax, az))) {
        ok = false;
        break;
      }
    }
    if (ok) return { at: [x, z], look: [ax, az] };
  }
  return { at: [hx + r + 40, hz + r + 40], look: [hx, hz] };
}
