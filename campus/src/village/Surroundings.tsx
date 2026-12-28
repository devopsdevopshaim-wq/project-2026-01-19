'use client';
import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Instanced, mat4, useTreeParts, type Variant } from '@/three/world/Foliage';
import { facadeGeometry, useFacadeMaterial } from '@/three/district/facade';
import { claddingMaterial } from './housing';
import { dimmed, glowing, litWindows, numberBoxes, shopWindow } from './night';
import { LampPatches } from './NightSky';
import { POOL_AREA } from './poolPlan';
import { BLVD, LOT_D, LOT_W, NORTH_ROAD, RING, rng, ROAD, SOUTH, SOUTH_ROAD, STREETS, streetZ } from './layout';
import { BLOCKS, BUILDINGS, CORE_N, CORE_S, kerbs, ALL_LOTS, medians, PARK, POCKET, roads, SHOPS, SHOW_LOT, sidewalks, type Lot, type Rect } from './city';
import { box } from './Villas';
import { plaque, useCanvasTexture } from './tex';

/**
 * The rest of the neighbourhood around the site villas: houses on every empty lot, the ring,
 * north and south roads with their kerbs, a planted median with palms down the boulevard, a park
 * with a playground, a shopping centre, and apartment blocks with photographed façades to the
 * horizon. Static: everything is instanced or merged, a few dozen draw calls in all.
 */

/* ───────────── materials ───────────── */

const M = {
  asphalt: new THREE.MeshStandardMaterial({ color: '#3a3d42', roughness: 0.92 }),
  paving: new THREE.MeshStandardMaterial({ color: '#c9c4ba', roughness: 0.88 }),
  paint: new THREE.MeshStandardMaterial({ color: '#e9e6dc', roughness: 0.8 }),
  kerb: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }),
  lawn: new THREE.MeshStandardMaterial({ color: '#6f9a4a', roughness: 1 }),
  yard: new THREE.MeshStandardMaterial({ color: '#5e8442', roughness: 1 }),
  parkLawn: new THREE.MeshStandardMaterial({ color: '#7ba653', roughness: 1 }),
  hedge: new THREE.MeshStandardMaterial({ color: '#4d7a3a', roughness: 0.95 }),
  stone: new THREE.MeshStandardMaterial({ color: '#d8cdb6', roughness: 0.9 }),
  wall: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88 }),
  roof: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88 }),
  glass: litWindows(new THREE.MeshStandardMaterial({ color: '#1f2c3b', roughness: 0.08, metalness: 0.85, envMapIntensity: 1.5 }), 0.55, 1.1),
  frame: new THREE.MeshStandardMaterial({ color: '#f3f1ec', roughness: 0.6 }),
  shutter: new THREE.MeshStandardMaterial({ color: '#d9d6cf', roughness: 0.7 }),
  door: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 }),
  metal: new THREE.MeshStandardMaterial({ color: '#5d636b', roughness: 0.45, metalness: 0.6 }),
  flatRoof: new THREE.MeshStandardMaterial({ color: '#8f8b84', roughness: 0.95 }),
  panel: new THREE.MeshStandardMaterial({ color: '#1d2b47', roughness: 0.2, metalness: 0.7 }),
  tank: new THREE.MeshStandardMaterial({ color: '#eceae4', roughness: 0.5, metalness: 0.2 }),
  trunk: new THREE.MeshStandardMaterial({ color: '#8a7556', roughness: 1 }),
  frond: new THREE.MeshStandardMaterial({ color: '#557f34', roughness: 0.85, side: THREE.DoubleSide }),
  rubber: new THREE.MeshStandardMaterial({ color: '#c75b3f', roughness: 1 }),
  sand: new THREE.MeshStandardMaterial({ color: '#e3cf9c', roughness: 1 }),
  wood: new THREE.MeshStandardMaterial({ color: '#9a6a43', roughness: 0.7 }),
  red: new THREE.MeshStandardMaterial({ color: '#d63c2f', roughness: 0.5 }),
  yellow: new THREE.MeshStandardMaterial({ color: '#f2b631', roughness: 0.5 }),
  blue: new THREE.MeshStandardMaterial({ color: '#2f7fc1', roughness: 0.5 }),
  sail: new THREE.MeshStandardMaterial({ color: '#e9f1ee', roughness: 0.9, side: THREE.DoubleSide }),
  binGreen: new THREE.MeshStandardMaterial({ color: '#2f6b3a', roughness: 0.7 }),
  shopGlass: shopWindow(new THREE.MeshStandardMaterial({ color: '#7fa3b8', roughness: 0.05, metalness: 0.6 })),
  busGlass: new THREE.MeshStandardMaterial({ color: '#7fa3b8', roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.4 }),
  lamp: glowing(new THREE.MeshStandardMaterial({ color: '#fff7e6', emissive: '#ffcf8a' }), 0.3, 5),
};

const unit = new THREE.BoxGeometry(1, 1, 1);
unit.translate(0, 0.5, 0);
const merge = (gs: THREE.BufferGeometry[]) => {
  const m = mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  for (const g of gs) g.dispose();
  m.computeBoundingSphere();
  return m;
};

/* ───────────── instancing helpers ───────────── */

function Boxes({ mats, material, colors, shadow = false, geo = unit }: { mats: THREE.Matrix4[]; material: THREE.Material; colors?: THREE.Color[]; shadow?: boolean; geo?: THREE.BufferGeometry }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    mats.forEach((x, i) => m.setMatrixAt(i, x));
    colors?.forEach((c, i) => m.setColorAt(i, c));
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [mats, colors]);
  if (!mats.length) return null;
  return <instancedMesh ref={ref} args={[geo, material, mats.length]} castShadow={shadow} receiveShadow raycast={() => null} />;
}

const slab = ([x0, x1, z0, z1]: Rect, y0: number, y1: number) => mat4((x0 + x1) / 2, y0, (z0 + z1) / 2, [x1 - x0, y1 - y0, z1 - z0]);

/** Lot frame (origin at the lot centre, +z to its street) to the world. */
const p3 = new THREE.Vector3();
function lotPoint(l: { x: number; z: number; ry: number }, x: number, z: number) {
  const c = Math.cos(l.ry);
  const s = Math.sin(l.ry);
  return p3.set(l.x + x * c + z * s, 0, l.z - x * s + z * c);
}
function inLot(l: Lot, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  const p = lotPoint(l, (x0 + x1) / 2, (z0 + z1) / 2);
  return mat4(p.x, y0, p.z, [x1 - x0, y1 - y0, z1 - z0], l.ry);
}
const lotMatrix = (l: Lot) => mat4(l.x, 0, l.z, 1, l.ry);

/* ───────────── roads, sidewalks, kerbs, paint ───────────── */

function Roads({ low }: { low: boolean }) {
  const data = useMemo(() => {
    const asphalt = roads().map((r) => slab(r, 0, 0.04));
    const walks = sidewalks().map((r) => slab(r, 0, 0.14));
    // kerbs: concrete, painted red and white for the last metres before every corner (no parking)
    const kerb: THREE.Matrix4[] = [];
    const kc: THREE.Color[] = [];
    const grey = new THREE.Color('#a19e96');
    const red = new THREE.Color('#b8372e');
    const white = new THREE.Color('#ecebe6');
    for (const [x0, z0, x1, z1] of kerbs()) {
      const along = x1 - x0 > z1 - z0;
      const len = along ? x1 - x0 : z1 - z0;
      if (len < 0.5) continue;
      const piece = (a: number, b: number, c: THREE.Color) => {
        const m = along ? mat4((x0 + a + x0 + b) / 2, 0, z0, [b - a, 0.17, 0.18]) : mat4(x0, 0, (z0 + a + z0 + b) / 2, [0.18, 0.17, b - a]);
        kerb.push(m);
        kc.push(c);
      };
      const stripe = Math.min(5, len / 3);
      const n = Math.floor(stripe / 0.8);
      for (let i = 0; i < n; i++) piece(i * 0.8, i * 0.8 + 0.8, i % 2 ? white : red);
      piece(n * 0.8, len - n * 0.8, grey);
      for (let i = 0; i < n; i++) piece(len - (i + 1) * 0.8, len - i * 0.8, i % 2 ? white : red);
    }
    // centre lines on the ring, north and south roads, and zebras where they meet the boulevard
    const paint: THREE.Matrix4[] = [];
    const dashZ = (x: number, a: number, b: number) => {
      for (let z = a; z < b - 3; z += 7.5) paint.push(mat4(x, 0, z + 1.75, [0.16, 0.05, 3.5]));
    };
    const dashX = (z: number, a: number, b: number) => {
      for (let x = a; x < b - 3; x += 7.5) paint.push(mat4(x + 1.75, 0, z, [3.5, 0.05, 0.16]));
    };
    for (const s of [-1, 1]) {
      dashZ(s * RING, CORE_N - 200, CORE_S + 200);
      if (s > 0) {
        dashX(NORTH_ROAD, -RING + 6, RING - 6);
        dashZ(0, CORE_N - 200, NORTH_ROAD - 6);
        dashZ(0, SOUTH + 2, CORE_S + 200);
      }
      dashX(SOUTH_ROAD, s > 0 ? 14 : -RING + 6, s > 0 ? RING - 6 : -14);
    }
    for (const s of [-1, 1])
      for (let b = 0; b < 5; b++) {
        const x = -3.2 + b * 1.6 + 0.35;
        paint.push(mat4(x, 0, NORTH_ROAD + s * (ROAD - 1.2), [0.7, 0.05, 2]));
      }
    // the streets meet the ring road: a give-way line
    for (let k = 0; k < STREETS; k++) for (const s of [-1, 1]) paint.push(mat4(s * (RING - ROAD - 0.6), 0, streetZ(k) + (s * ROAD) / 2, [0.3, 0.05, ROAD]));
    return { asphalt, walks, kerb, kc, paint };
  }, []);
  return (
    <>
      <Boxes mats={data.asphalt} material={M.asphalt} />
      <Boxes mats={data.walks} material={M.paving} />
      <Boxes mats={data.kerb} colors={data.kc} material={M.kerb} shadow={!low} />
      <Boxes mats={data.paint} material={M.paint} />
    </>
  );
}

/* ───────────── the boulevard's median, and palms ───────────── */

function palmParts() {
  const trunk = new THREE.CylinderGeometry(0.17, 0.3, 7.2, 8, 6);
  trunk.translate(0, 3.6, 0);
  // a gentle lean
  const pos = trunk.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setX(i, pos.getX(i) + (y / 7.2) ** 2 * 0.55);
  }
  trunk.computeVertexNormals();
  // the crown: fronds that rise from the heart and arch over, each a rib with rows of hanging leaflets
  const at: number[] = [];
  const r = rng(6);
  const N = 18;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + r() * 0.25;
    const len = 2.7 + r() * 0.7;
    const lift = i % 3 === 0 ? 1.9 : i % 3 === 1 ? 1.2 : 0.45;
    const rib = (t: number): [number, number] => [len * t * (1 - 0.12 * t), lift * t * 1.5 - (1.5 + lift * 0.75) * t * t];
    const c = Math.cos(a);
    const d = Math.sin(a);
    // out along the frond, up, across it
    const put = (o: number, y: number, w: number) => at.push(0.55 + o * c - w * d, 7.15 + y, o * d + w * c);
    const M_ = 13;
    for (let k = 0; k < M_; k++) {
      const [o0, y0] = rib(k / M_);
      const [o1, y1] = rib((k + 1) / M_);
      put(o0, y0, -0.025);
      put(o1, y1, 0);
      put(o0, y0, 0.025);
      const t = (k + 0.5) / M_;
      const l = 0.62 * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82)) + 0.1;
      for (const side of [-1, 1])
        for (const h of [0, 0.5]) {
          const [oa, ya] = rib((k + h) / M_);
          put(oa, ya, 0);
          put(oa + 0.13, ya - 0.01, side * 0.02);
          put(oa + l * 0.55, ya - l * (0.42 + 0.2 * r()), side * l);
        }
    }
  }
  const crown = new THREE.BufferGeometry();
  crown.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  crown.computeVertexNormals();
  crown.computeBoundingSphere();
  return { trunk, crown };
}

function Medians({ low }: { low: boolean }) {
  const { kerb, grass, palms } = useMemo(() => {
    const kerb: THREE.Matrix4[] = [];
    const grass: THREE.Matrix4[] = [];
    const palms: THREE.Matrix4[] = [];
    const r = rng(12);
    for (const m of medians()) {
      kerb.push(slab(m, 0, 0.2));
      grass.push(slab([m[0] + 0.12, m[1] - 0.12, m[2] + 0.12, m[3] - 0.12], 0, 0.22));
      for (let z = m[2] + 3; z < m[3] - 2; z += 9) palms.push(mat4(0, 0.2, z, 0.9 + r() * 0.25, r() * 6.28));
    }
    // palms along the south road and the boulevard south of the plaza
    for (const s of [-1, 1]) {
      for (let x = 18; x < RING - 8; x += 12) palms.push(mat4(s * x, 0.14, SOUTH_ROAD + ROAD + 1, 0.85 + r() * 0.25, r() * 6.28));
      for (let z = SOUTH + 4; z < CORE_S; z += 9) palms.push(mat4(s * (BLVD + 1.25), 0.14, z, 0.9 + r() * 0.2, r() * 6.28));
    }
    return { kerb, grass, palms };
  }, []);
  const parts = useMemo(palmParts, []);
  return (
    <>
      <Boxes mats={kerb} material={M.stone} />
      <Boxes mats={grass} material={M.parkLawn} />
      <Boxes mats={palms} geo={parts.trunk} material={M.trunk} shadow={!low} />
      <Boxes mats={palms} geo={parts.crown} material={M.frond} shadow={!low} />
    </>
  );
}

/* ───────────── houses on the empty lots ───────────── */

/** Pyramid (hip) roof over x0..x1, z0..z1 from height y, rising h. */
function hipRoof(x0: number, x1: number, z0: number, z1: number, y: number, h: number) {
  const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1, true);
  g.rotateY(Math.PI / 4);
  g.scale(x1 - x0, h, z1 - z0);
  g.translate((x0 + x1) / 2, y + h / 2, (z0 + z1) / 2);
  return g;
}
/** Gable roof, ridge along x. */
function gableRoof(x0: number, x1: number, z0: number, z1: number, y: number, h: number) {
  const zm = (z0 + z1) / 2;
  const v = [
    // two slopes
    x0, y, z1, x1, y, z1, x1, y + h, zm, x0, y, z1, x1, y + h, zm, x0, y + h, zm,
    x1, y, z0, x0, y, z0, x0, y + h, zm, x1, y, z0, x0, y + h, zm, x1, y + h, zm,
    // the two gable ends
    x0, y, z0, x0, y, z1, x0, y + h, zm,
    x1, y, z1, x1, y, z0, x1, y + h, zm,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((v.length / 3) * 2).fill(0), 2));
  return g;
}

/** Windows on a wall that faces +z at z, from x0 to x1: frame, glass, and a rolled-up shutter box. */
function windowRow(parts: { glass: THREE.BufferGeometry[]; frame: THREE.BufferGeometry[] }, xs: number[], w: number, y0: number, h: number, z: number, nz = 1) {
  for (const x of xs) {
    parts.frame.push(boxN(x - w / 2 - 0.09, x + w / 2 + 0.09, y0 - 0.12, y0 + h + 0.22, z, z + nz * 0.06));
    parts.glass.push(boxN(x - w / 2, x + w / 2, y0, y0 + h, z + nz * 0.06, z + nz * 0.075));
  }
}
function sideWindows(parts: { glass: THREE.BufferGeometry[]; frame: THREE.BufferGeometry[] }, zs: number[], w: number, y0: number, h: number, x: number, nx: number) {
  for (const z of zs) {
    parts.frame.push(boxN(x, x + nx * 0.06, y0 - 0.12, y0 + h + 0.22, z - w / 2 - 0.09, z + w / 2 + 0.09));
    parts.glass.push(boxN(x + nx * 0.06, x + nx * 0.075, y0, y0 + h, z - w / 2, z + w / 2));
  }
}
const fix = (a: number, b: number) => (a < b ? [a, b] : [b, a]) as [number, number];
function boxN(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  const [a, b] = fix(x0, x1);
  const [c, d] = fix(z0, z1);
  return box(a, b, y0, y1, c, d);
}

/** The four kinds of house, in the lot frame (front at z ≈ 1.5, the street at +z). */
function houseType(kind: number) {
  const parts = { glass: [] as THREE.BufferGeometry[], frame: [] as THREE.BufferGeometry[] };
  const walls: THREE.BufferGeometry[] = [];
  const roofs: THREE.BufferGeometry[] = [];
  const doors: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const W = (b: [number, number, number, number, number, number]) => walls.push(box(...b));
  const fixedSide = (x0: number, x1: number, z0: number, z1: number, y0: number, h: number) => {
    sideWindows(parts, [z0 + (z1 - z0) * 0.3, z0 + (z1 - z0) * 0.72], 1.1, y0, h, x1, 1);
    sideWindows(parts, [z0 + (z1 - z0) * 0.5], 1.1, y0, h, x0, -1);
  };
  if (kind === 0) {
    // two floors, a tiled hip roof, a balcony over the door
    W([-4.6, 4.6, 0, 6.1, -6, 1.5]);
    roofs.push(hipRoof(-5.1, 5.1, -6.5, 2, 6.1, 2.3));
    windowRow(parts, [-2.8, 0.2], 1.5, 0.9, 1.4, 1.5);
    windowRow(parts, [-2.8, 0.2, 3], 1.3, 3.9, 1.3, 1.5);
    windowRow(parts, [-2.6, 2.6], 1.4, 0.9, 1.3, -6, -1);
    windowRow(parts, [-2.6, 2.6], 1.4, 3.9, 1.3, -6, -1);
    fixedSide(-4.6, 4.6, -6, 1.5, 3.9, 1.3);
    doors.push(box(2.4, 3.5, 0.05, 2.25, 1.5, 1.57));
    trim.push(box(1.8, 4.2, 3.05, 3.2, 1.5, 2.8), box(1.8, 1.86, 3.2, 4.2, 1.5, 2.8), box(4.14, 4.2, 3.2, 4.2, 1.5, 2.8), box(1.8, 4.2, 4.14, 4.2, 2.74, 2.8));
  } else if (kind === 1) {
    // a pair of semi-detached houses under one gable roof
    W([-6.2, 6.2, 0, 5.8, -5.5, 1]);
    roofs.push(gableRoof(-6.7, 6.7, -6.1, 1.6, 5.8, 2.5));
    windowRow(parts, [-4.6, -1.6, 1.6, 4.6], 1.2, 0.9, 1.3, 1);
    windowRow(parts, [-4.6, -1.6, 1.6, 4.6], 1.2, 3.6, 1.3, 1);
    windowRow(parts, [-4, 4], 1.6, 0.9, 1.3, -5.5, -1);
    windowRow(parts, [-4, 4], 1.6, 3.6, 1.3, -5.5, -1);
    doors.push(box(-0.95, -0.15, 0.05, 2.2, 1, 1.07), box(0.15, 0.95, 0.05, 2.2, 1, 1.07));
    trim.push(box(-0.05, 0.05, 0, 5.8, 1, 1.12));
  } else if (kind === 2) {
    // a one-floor cottage with a hip roof and a pergola
    W([-5, 4, 0, 3.4, -5.5, 1.5]);
    roofs.push(hipRoof(-5.5, 4.5, -6, 2, 3.4, 2));
    windowRow(parts, [-3.4, -0.8], 1.6, 0.85, 1.4, 1.5);
    windowRow(parts, [-3, 1.6], 1.4, 0.85, 1.3, -5.5, -1);
    fixedSide(-5, 4, -5.5, 1.5, 0.85, 1.3);
    doors.push(box(1.6, 2.6, 0.05, 2.2, 1.5, 1.57));
    // the pergola beside the house
    for (const x of [4.3, 6.6]) for (const z of [-4, 0.8]) trim.push(box(x - 0.07, x + 0.07, 0, 2.6, z - 0.07, z + 0.07));
    for (let z = -4; z <= 0.9; z += 0.6) trim.push(box(4.1, 6.8, 2.6, 2.72, z - 0.04, z + 0.04));
  } else {
    // modern, flat roofs: a white box with a smaller upper floor set back, a wooden slat front
    W([-5.4, 5.4, 0, 3.2, -6, 1.5]);
    W([-5.4, 0.8, 3.2, 6.2, -6, -0.8]);
    roofs.push(box(-5.6, 5.6, 3.2, 3.45, -6.2, 1.7), box(-5.6, 1, 6.2, 6.45, -6.2, -0.6));
    windowRow(parts, [-3.2], 3.6, 0.3, 2.5, 1.5);
    windowRow(parts, [4.2], 1.2, 0.9, 1.6, 1.5);
    windowRow(parts, [-2.3], 4.2, 3.8, 1.9, -0.8);
    windowRow(parts, [-3, 2.6], 1.8, 0.9, 1.5, -6, -1);
    trim.push(box(-5.4, -4.5, 3.45, 4.3, 1.62, 1.68), box(1, 5.4, 3.45, 4.3, 1.62, 1.68));
    for (let x = 1.2; x < 5.4; x += 0.22) trim.push(box(x, x + 0.08, 3.7, 6, -0.75, -0.7));
    doors.push(box(1.9, 3, 0.05, 2.3, 1.5, 1.57));
  }
  return { walls: merge(walls), roofs: merge(roofs), glass: numberBoxes(merge(parts.glass), 36), frame: merge(parts.frame), doors: merge(doors), trim: merge(trim) };
}

const WALLS = ['#f4efe5', '#ece0c8', '#efe5d3', '#e2ddd3', '#f2e8db', '#e4e7e9', '#efe9e0'];
const TILES = ['#9a4a2f', '#8c4129', '#a4573a', '#86402c', '#9b5440', '#7d3c2a'];
const SLATE = ['#5b5f66', '#4f545b'];
const DOORS = ['#6b4a33', '#3e4a5a', '#7b2d26', '#2f4f3f', '#5a3b2a', '#e7e3da'];

function Houses({ low }: { low: boolean }) {
  const types = useMemo(() => [0, 1, 2, 3].map(houseType), []);
  const by = useMemo(
    () =>
      [0, 1, 2, 3].map((k) => {
        const list = ALL_LOTS.filter((l) => l.kind === k);
        const r = rng(300 + k);
        return {
          mats: list.map(lotMatrix),
          wall: list.map(() => new THREE.Color(WALLS[Math.floor(r() * WALLS.length)])),
          roof: list.map(() => new THREE.Color(k === 3 ? '#cfcac0' : r() < 0.85 ? TILES[Math.floor(r() * TILES.length)] : SLATE[Math.floor(r() * 2)])),
          door: list.map(() => new THREE.Color(DOORS[Math.floor(r() * DOORS.length)])),
        };
      }),
    [],
  );
  return (
    <>
      {types.map((t, k) => (
        <group key={k}>
          <Boxes geo={t.walls} mats={by[k].mats} colors={by[k].wall} material={M.wall} shadow />
          <Boxes geo={t.roofs} mats={by[k].mats} colors={by[k].roof} material={M.roof} shadow />
          <Boxes geo={t.glass} mats={by[k].mats} material={M.glass} />
          <Boxes geo={t.frame} mats={by[k].mats} material={M.frame} />
          <Boxes geo={t.doors} mats={by[k].mats} colors={by[k].door} material={M.door} />
          <Boxes geo={t.trim} mats={by[k].mats} material={k === 3 ? M.wood : M.frame} shadow={!low} />
        </group>
      ))}
      <LotGardens low={low} />
    </>
  );
}

/** The houses' gardens: lawn, hedges, path, driveway, the low wall at the gate, bins, trees. */
function LotGardens({ low }: { low: boolean }) {
  const data = useMemo(() => {
    const lawn: THREE.Matrix4[] = [];
    const paved: THREE.Matrix4[] = [];
    const hedge: THREE.Matrix4[] = [];
    const wall: THREE.Matrix4[] = [];
    const bins: THREE.Matrix4[] = [];
    const binLids: THREE.Matrix4[] = [];
    const trees: { v: Variant; m: THREE.Matrix4 }[] = [];
    const r = rng(77);
    const hw = LOT_W / 2;
    const hd = LOT_D / 2;
    for (const l of ALL_LOTS) {
      lawn.push(inLot(l, -hw, hw, 0, 0.03, -hd, hd));
      paved.push(inLot(l, 2.3, 3.7, 0.03, 0.07, 1.5, hd), inLot(l, -6.6, -3.5, 0.03, 0.06, 1, hd));
      const tall = r() < 0.4;
      const hh = tall ? 1.6 : 0.85;
      hedge.push(inLot(l, -hw + 0.05, -hw + 0.55, 0, hh, -hd, hd - 0.6), inLot(l, hw - 0.55, hw - 0.05, 0, hh, -hd, hd - 0.6), inLot(l, -hw, hw, 0, hh, -hd, -hd + 0.5));
      // the front: a stone wall with hedge above it, broken for the path and the driveway
      wall.push(inLot(l, -hw, -6.8, 0, 0.7, hd - 0.5, hd), inLot(l, -3.3, 2.1, 0, 0.7, hd - 0.5, hd), inLot(l, 3.9, hw, 0, 0.7, hd - 0.5, hd));
      if (r() < 0.6) hedge.push(inLot(l, -3.3, 2.1, 0.7, 1.3, hd - 0.45, hd - 0.05), inLot(l, 3.9, hw, 0.7, 1.3, hd - 0.45, hd - 0.05));
      // two bins by the gate
      for (const bx of [-2.6, -1.85]) {
        const p = lotPoint(l, bx, hd - 1);
        bins.push(mat4(p.x, 0, p.z, [0.62, 1.0, 0.7], l.ry));
        binLids.push(mat4(p.x, 1.0, p.z, [0.66, 0.06, 0.76], l.ry));
      }
      if (!low) {
        const variants: Variant[] = ['oak_a', 'oak_b', 'ash', 'aspen', 'pine'];
        const back = lotPoint(l, -3 + r() * 6, -hd + 2.4);
        trees.push({ v: variants[Math.floor(r() * 5)], m: mat4(back.x, 0, back.z, 6.5 + r() * 3, r() * 6.28) });
        const front = lotPoint(l, 5.6, hd - 3);
        trees.push({ v: r() < 0.5 ? 'bush_a' : 'bush_b', m: mat4(front.x, 0, front.z, 1.4 + r() * 0.6, r() * 6.28) });
        if (r() < 0.5) {
          const f2 = lotPoint(l, -1, hd - 3.5);
          trees.push({ v: r() < 0.5 ? 'oak_a' : 'aspen', m: mat4(f2.x, 0, f2.z, 4.5 + r() * 2, r() * 6.28) });
        }
      }
    }
    if (!low) {
      // the show villa's garden, where its site plan has them
      for (const [v, x, z, h] of [['aspen', -0.1, 5.8, 6.2], ['oak_a', 5.7, 5.4, 6.6], ['bush_a', 5.9, -7.9, 1.5], ['bush_b', -6.6, 8, 1.2], ['bush_a', 6.6, 1.6, 1.3]] as const) {
        const p = lotPoint(SHOW_LOT, x, z);
        trees.push({ v, m: mat4(p.x, 0, p.z, h, x * 7) });
      }
    }
    return { lawn, paved, hedge, wall, bins, binLids, trees };
  }, [low]);
  return (
    <>
      <Boxes mats={data.lawn} material={M.lawn} />
      <Boxes mats={data.paved} material={M.paving} />
      <Boxes mats={data.hedge} material={M.hedge} shadow={!low} />
      <Boxes mats={data.wall} material={M.stone} shadow={!low} />
      <Boxes mats={data.bins} material={M.binGreen} />
      <Boxes mats={data.binLids} material={M.binGreen} />
      <Suspense fallback={null}>
        <TreeSet trees={data.trees} />
      </Suspense>
    </>
  );
}

/** Full trees inside the neighbourhood, where the camera comes close; light ones beyond it. */
const nearSite = (m: THREE.Matrix4) => {
  const x = m.elements[12];
  const z = m.elements[14];
  return Math.abs(x) < RING + 14 && z > CORE_N - 14 && z < CORE_S + 14;
};

function TreeSet({ trees }: { trees: { v: Variant; m: THREE.Matrix4 }[] }) {
  const parts = useTreeParts();
  const { by, far } = useMemo(() => {
    const o = {} as Record<Variant, THREE.Matrix4[]>;
    const f: THREE.Matrix4[] = [];
    for (const t of trees) {
      if (!nearSite(t.m)) {
        if (!t.v.startsWith('bush')) f.push(t.m);
        continue;
      }
      (o[t.v] ||= []).push(t.m);
    }
    return { by: o, far: f };
  }, [trees]);
  return (
    <>
      {(Object.keys(by) as Variant[]).map((v) => (
        <group key={v}>
          <Instanced part={parts[v].branches} matrices={by[v]} />
          <Instanced part={parts[v].leaves} matrices={by[v]} />
        </group>
      ))}
      {far.length > 0 && <LightTrees trees={far} />}
    </>
  );
}

const CANOPY = ['#4f7a35', '#5b8a3c', '#476f30', '#668f42', '#557f3a'];
const lightTrunk = (() => {
  const g = new THREE.CylinderGeometry(0.035, 0.055, 0.5, 6);
  g.translate(0, 0.25, 0);
  return g;
})();
const lightCanopy = (() => {
  // a few overlapping clumps with a rough outline, softly shaded
  const clump = (x: number, y: number, z: number, r: number) => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(r, 2).deleteAttribute('uv').deleteAttribute('normal'));
    const p = g.getAttribute('position');
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 1 + 0.13 * Math.sin(v.x * 47 + x * 90) * Math.sin(v.y * 53 + 1.7) * Math.sin(v.z * 43 + z * 70) + 0.07 * Math.sin((v.x - v.z) * 88 + v.y * 71);
      p.setXYZ(i, v.x * k, v.y * k, v.z * k);
    }
    g.computeVertexNormals();
    return g.translate(x, y, z);
  };
  return mergeGeometries([clump(0, 0.72, 0, 0.24), clump(0.15, 0.57, 0.06, 0.18), clump(-0.13, 0.6, -0.1, 0.19)])!;
})();
const lightLeaf = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 });
const lightBark = new THREE.MeshStandardMaterial({ color: '#5a4632', roughness: 1 });

/** About 100 triangles a tree: a round canopy on a trunk, for the city beyond the neighbourhood. */
function LightTrees({ trees }: { trees: THREE.Matrix4[] }) {
  const canopy = useRef<THREE.InstancedMesh>(null);
  const trunk = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const c = canopy.current;
    const t = trunk.current;
    if (!c || !t) return;
    const r = rng(31);
    const col = new THREE.Color();
    trees.forEach((m, i) => {
      c.setMatrixAt(i, m);
      t.setMatrixAt(i, m);
      c.setColorAt(i, col.set(CANOPY[Math.floor(r() * CANOPY.length)]));
    });
    c.instanceMatrix.needsUpdate = t.instanceMatrix.needsUpdate = true;
    if (c.instanceColor) c.instanceColor.needsUpdate = true;
    c.computeBoundingSphere();
    t.computeBoundingSphere();
  }, [trees]);
  return (
    <>
      <instancedMesh ref={canopy} args={[lightCanopy, lightLeaf, trees.length]} castShadow receiveShadow raycast={() => null} />
      <instancedMesh ref={trunk} args={[lightTrunk, lightBark, trees.length]} raycast={() => null} />
    </>
  );
}

/* ───────────── the city: apartment blocks with photo façades ───────────── */

function CityBlocks({ low }: { low: boolean }) {
  const data = useMemo(() => {
    const blocks = BLOCKS.filter((b) => !low || !b.far);
    const pads = blocks.map((b) => slab(b.rect, 0, 0.12));
    const yards = blocks.map(({ rect: [x0, x1, z0, z1] }) => slab([x0 + 2.5, x1 - 2.5, z0 + 2.5, z1 - 2.5], 0, 0.13));
    const list = BUILDINGS.filter((b) => !low || b.near);
    const walls = [0, 1, 2, 3].map((f) => {
      const gs = list
        .filter((b) => b.face === f)
        .map((b) => {
          const g = facadeGeometry(b.w, b.d, 0.12, b.floors * 3.05, 3.05);
          g.translate(b.x, 0, b.z);
          return g;
        });
      return gs.length ? merge(gs) : null;
    });
    // flat roofs with a parapet and a stair room; solar water heaters on the near ones
    const roof: THREE.BufferGeometry[] = [];
    const panels: THREE.Matrix4[] = [];
    const tanks: THREE.Matrix4[] = [];
    const r = rng(8);
    for (const b of list) {
      const y = 0.12 + b.floors * 3.05;
      const [x0, x1, z0, z1] = [b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2];
      roof.push(box(x0, x1, y - 0.05, y + 0.25, z0, z1));
      roof.push(box(x0, x1, y + 0.25, y + 1.05, z0, z0 + 0.25), box(x0, x1, y + 0.25, y + 1.05, z1 - 0.25, z1), box(x0, x0 + 0.25, y + 0.25, y + 1.05, z0, z1), box(x1 - 0.25, x1, y + 0.25, y + 1.05, z0, z1));
      const sx = b.x + (r() - 0.5) * (b.w - 6);
      const sz = b.z + (r() - 0.5) * (b.d - 6);
      roof.push(box(sx - 1.6, sx + 1.6, y + 0.25, y + 2.8, sz - 1.6, sz + 1.6));
      if (!b.near || low || b.face === 3) continue;
      const n = Math.min(10, Math.floor((b.w * b.d) / 45));
      for (let i = 0; i < n; i++) {
        const px = x0 + 1.5 + r() * (b.w - 3);
        const pz = z0 + 1.5 + r() * (b.d - 3);
        if (Math.abs(px - sx) < 2.6 && Math.abs(pz - sz) < 2.6) continue;
        panels.push(new THREE.Matrix4().compose(new THREE.Vector3(px, y + 0.85, pz + 0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0, 0)), new THREE.Vector3(1.05, 0.06, 2)));
        tanks.push(mat4(px, y + 1.25, pz - 0.75, [1.5, 1, 1]));
      }
    }
    // trees in the yards of the near blocks, clear of the buildings
    const trees: { v: Variant; m: THREE.Matrix4 }[] = [];
    if (!low)
      for (const bl of blocks) {
        const [x0, x1, z0, z1] = bl.rect;
        if (bl.homes) {
          // the back gardens between the two rows of houses
          for (let x = x0 + 5; x < x1 - 3; x += 7 + r() * 5) trees.push({ v: (['oak_a', 'oak_b', 'aspen', 'pine'] as Variant[])[Math.floor(r() * 4)], m: mat4(x, 0.12, (z0 + z1) / 2 + (r() - 0.5) * 6, 7 + r() * 4, r() * 6.28) });
          continue;
        }
        if (bl.dist > 320) continue;
        const inside = BUILDINGS.filter((b) => b.x > x0 && b.x < x1 && b.z > z0 && b.z < z1);
        for (let i = 0; i < 12; i++) {
          const x = x0 + 4 + r() * (x1 - x0 - 8);
          const z = z0 + 4 + r() * (z1 - z0 - 8);
          if (inside.some((b) => Math.abs(x - b.x) < b.w / 2 + 2.5 && Math.abs(z - b.z) < b.d / 2 + 2.5)) continue;
          trees.push({ v: (['oak_a', 'oak_b', 'ash', 'pine', 'aspen'] as Variant[])[Math.floor(r() * 5)], m: mat4(x, 0.12, z, 7 + r() * 4, r() * 6.28) });
        }
      }
    return { pads, yards, walls, roof: merge(roof), panels, tanks, trees };
  }, [low]);
  const tankGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.32, 0.32, 1, 12);
    g.rotateZ(Math.PI / 2);
    return g;
  }, []);
  const panelGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const cladding = useMemo(() => [0, 1, 2].map(claddingMaterial), []);
  return (
    <>
      <Boxes mats={data.pads} material={M.paving} />
      <Boxes mats={data.yards} material={M.yard} />
      {data.walls.map((g, f) =>
        !g ? null : f === 3 ? (
          <Suspense key={f} fallback={null}>
            <TowerMesh geo={g} />
          </Suspense>
        ) : (
          <mesh key={f} geometry={g} material={cladding[f]} castShadow receiveShadow raycast={() => null} />
        ),
      )}
      <mesh geometry={data.roof} material={M.flatRoof} castShadow receiveShadow raycast={() => null} />
      <Boxes mats={data.panels} geo={panelGeo} material={M.panel} />
      <Boxes mats={data.tanks} geo={tankGeo} material={M.tank} />
      <Suspense fallback={null}>{data.trees.length > 0 && <TreeSet trees={data.trees} />}</Suspense>
    </>
  );
}

/** The far glass towers wear the photographed curtain wall. */
function TowerMesh({ geo }: { geo: THREE.BufferGeometry }) {
  const mat = useFacadeMaterial('modern');
  return <mesh geometry={geo} material={mat} castShadow receiveShadow raycast={() => null} />;
}

let lampGeo: { lampPole: THREE.BufferGeometry; lampHead: THREE.BufferGeometry } | null = null;
function lampGeos() {
  if (!lampGeo) {
    const lampPole = new THREE.CylinderGeometry(0.07, 0.1, 4.6, 8);
    lampPole.translate(0, 2.3, 0);
    const lampHead = new THREE.SphereGeometry(0.26, 14, 10);
    lampHead.translate(0, 4.7, 0);
    lampGeo = { lampPole, lampHead };
  }
  return lampGeo;
}

/* ───────────── the park, with a playground ───────────── */

function Park({ low }: { low: boolean }) {
  const [x0, x1, z0, z1] = PARK;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const data = useMemo(() => {
    const trees: { v: Variant; m: THREE.Matrix4 }[] = [];
    const benches: THREE.Matrix4[] = [];
    const r = rng(33);
    for (let i = 0; i < 46; i++) {
      const x = x0 + 2 + r() * (x1 - x0 - 4);
      const z = z0 + 2 + r() * (z1 - z0 - 4);
      // keep the playground, the lawn in the middle and the paths clear
      if (x < POOL_AREA[1] + 2.5 || Math.hypot(x - (cx + 8), z - cz) < 13 || Math.abs(z - cz) < 2.2 || Math.abs(x - cx) < 2.2) continue;
      trees.push({ v: (['oak_a', 'oak_b', 'ash', 'pine'] as Variant[])[Math.floor(r() * 4)], m: mat4(x, 0, z, 7 + r() * 4, r() * 6.28) });
    }
    for (const [x, z, ry] of [
      [cx + 14, cz - 19, 0],
      [cx + 21, cz - 2.6, 0],
      [cx + 21, cz + 2.6, Math.PI],
      [cx + 8, cz - 11.5, 0],
      [cx + 8, cz + 11.5, Math.PI],
    ] as [number, number, number][])
      benches.push(mat4(x, 0, z, 1, ry));
    // lamps along the two paths and round the playground
    const spots: [number, number][] = [[-42, 45.6], [-31, 42.4], [-21, 45.6], [-24, 59], [-44, 67], [-28, 68]];
    return { trees, benches, spots, lamps: spots.map(([x, z]) => mat4(x, 0, z, 1)) };
  }, [x0, x1, z0, z1, cx, cz]);
  const bench = useMemo(() => merge([box(-0.9, 0.9, 0.42, 0.48, -0.22, 0.22), box(-0.9, 0.9, 0.5, 0.9, -0.26, -0.2), box(-0.8, -0.7, 0, 0.42, -0.2, 0.2), box(0.7, 0.8, 0, 0.42, -0.2, 0.2)]), []);
  const px = cx + 8;
  const { lampPole, lampHead } = lampGeos();
  return (
    <group>
      <mesh position={[(POOL_AREA[1] + x1) / 2, 0.02, cz]} receiveShadow material={M.parkLawn} raycast={() => null}>
        <boxGeometry args={[x1 - POOL_AREA[1], 0.04, z1 - z0]} />
      </mesh>
      {/* paths across the park */}
      <mesh position={[(POOL_AREA[1] + x1) / 2, 0.05, cz]} receiveShadow material={M.paving} raycast={() => null}>
        <boxGeometry args={[x1 - POOL_AREA[1], 0.05, 2.4]} />
      </mesh>
      {/* from the plaza to the pool's gate */}
      <mesh position={[(POOL_AREA[1] + x1) / 2, 0.05, 44]} receiveShadow material={M.paving} raycast={() => null}>
        <boxGeometry args={[x1 - POOL_AREA[1], 0.05, 2.4]} />
      </mesh>
      <Boxes mats={data.lamps} geo={lampPole} material={M.metal} />
      <Boxes mats={data.lamps} geo={lampHead} material={M.lamp} />
      <LampPatches spots={data.spots} />
      {/* the playground: a soft red floor, a slide tower, swings, a sandpit, a shade sail */}
      <mesh position={[px, 0.06, cz]} receiveShadow material={M.rubber} raycast={() => null}>
        <cylinderGeometry args={[10, 10, 0.08, 40]} />
      </mesh>
      <group position={[px - 3, 0, cz - 2]}>
        {[
          [-0.9, -0.9],
          [0.9, -0.9],
          [-0.9, 0.9],
          [0.9, 0.9],
        ].map(([x, z]) => (
          <mesh key={`${x}${z}`} position={[x, 1.4, z]} material={M.blue} castShadow>
            <cylinderGeometry args={[0.07, 0.07, 2.8, 8]} />
          </mesh>
        ))}
        <mesh position={[0, 1.5, 0]} material={M.wood} castShadow>
          <boxGeometry args={[2, 0.12, 2]} />
        </mesh>
        <mesh position={[0, 2.9, 0]} rotation={[0, Math.PI / 4, 0]} material={M.red} castShadow>
          <coneGeometry args={[1.6, 1, 4]} />
        </mesh>
        <mesh position={[0, 0.82, 2.4]} rotation={[0.62, 0, 0]} material={M.yellow} castShadow>
          <boxGeometry args={[0.8, 0.06, 3.3]} />
        </mesh>
        <mesh position={[-1.35, 0.8, 0]} rotation={[0, 0, -0.5]} material={M.metal}>
          <boxGeometry args={[0.6, 0.05, 1.8]} />
        </mesh>
      </group>
      <group position={[px + 4, 0, cz - 3]}>
        {[-2, 2].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh position={[0, 1.2, -0.7]} rotation={[0.3, 0, 0]} material={M.metal} castShadow>
              <cylinderGeometry args={[0.06, 0.06, 2.6, 8]} />
            </mesh>
            <mesh position={[0, 1.2, 0.7]} rotation={[-0.3, 0, 0]} material={M.metal} castShadow>
              <cylinderGeometry args={[0.06, 0.06, 2.6, 8]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 2.45, 0]} rotation={[0, 0, Math.PI / 2]} material={M.metal} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 4.2, 8]} />
        </mesh>
        {[-0.9, 0.9].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            {[-0.22, 0.22].map((dx) => (
              <mesh key={dx} position={[dx, 1.5, 0]} material={M.metal}>
                <cylinderGeometry args={[0.012, 0.012, 1.9, 4]} />
              </mesh>
            ))}
            <mesh position={[0, 0.55, 0]} material={M.red} castShadow>
              <boxGeometry args={[0.55, 0.05, 0.25]} />
            </mesh>
          </group>
        ))}
      </group>
      <group position={[px + 2, 0, cz + 4.5]}>
        <mesh position={[0, 0.15, 0]} material={M.wood}>
          <boxGeometry args={[4, 0.3, 3]} />
        </mesh>
        <mesh position={[0, 0.2, 0]} material={M.sand}>
          <boxGeometry args={[3.7, 0.3, 2.7]} />
        </mesh>
      </group>
      <group position={[px, 0, cz]}>
        {[
          [-6, -6],
          [6, -6],
          [-6, 6],
          [6, 6],
        ].map(([x, z]) => (
          <mesh key={`${x}${z}`} position={[x, 2.4, z]} material={M.metal} castShadow>
            <cylinderGeometry args={[0.1, 0.12, 4.8, 8]} />
          </mesh>
        ))}
        <mesh position={[0, 4.5, 0]} rotation={[-Math.PI / 2, 0, 0.12]} material={M.sail} castShadow>
          <planeGeometry args={[12, 12]} />
        </mesh>
      </group>
      <Boxes mats={data.benches} geo={bench} material={M.wood} />
      {!low && (
        <Suspense fallback={null}>
          <TreeSet trees={data.trees} />
        </Suspense>
      )}
    </group>
  );
}

/** The pocket garden where the boulevard meets the north road. */
function Pocket({ low }: { low: boolean }) {
  const [x0, x1, z0, z1] = POCKET;
  const trees = useMemo(
    () =>
      low
        ? []
        : [
            { v: 'oak_a' as Variant, m: mat4((x0 + x1) / 2, 0, (z0 + z1) / 2 - 2, 9) },
            { v: 'bush_a' as Variant, m: mat4(x0 + 1.5, 0, z1 - 1.5, 1.8) },
            { v: 'bush_b' as Variant, m: mat4(x1 - 1.5, 0, z1 - 1.5, 1.8) },
          ],
    [low, x0, x1, z0, z1],
  );
  return (
    <group>
      <mesh position={[(x0 + x1) / 2, 0.03, (z0 + z1) / 2]} receiveShadow material={M.parkLawn} raycast={() => null}>
        <boxGeometry args={[x1 - x0, 0.06, z1 - z0]} />
      </mesh>
      <mesh position={[(x0 + x1) / 2, 0.07, (z0 + z1) / 2 + 1]} receiveShadow material={M.paving} raycast={() => null}>
        <cylinderGeometry args={[4.2, 4.2, 0.06, 32]} />
      </mesh>
      <mesh position={[(x0 + x1) / 2, 0.07, z1 - 1.6]} receiveShadow material={M.paving} raycast={() => null}>
        <boxGeometry args={[1.8, 0.06, 3.2]} />
      </mesh>
      <Suspense fallback={null}>{trees.length > 0 && <TreeSet trees={trees} />}</Suspense>
    </group>
  );
}

/* ───────────── the shopping centre ───────────── */

export const SHOP_NAMES = [
  ['מכולת השכונה', 'פתוח עד 23:00', '#16a34a'],
  ['בית קפה', 'קפה · מאפים · ארוחות בוקר', '#b45309'],
  ['מאפייה', 'לחם טרי כל בוקר', '#c2410c'],
  ['בית מרקחת', 'מרשמים · טיפוח', '#0ea5e9'],
  ['פרחים', 'זרים ועציצים', '#db2777'],
  ['מספרה', 'תספורות · עיצוב', '#7c3aed'],
] as const;

/** The shops' glass front (they face south, over their car park, to the city road). */
const SHOP_FRONT = SHOPS[2] + 14;

/** The parking bays in front of the shops (for parked cars): x, z, heading. */
export function shopBays(): [number, number, number][] {
  const [x0, x1] = SHOPS;
  const out: [number, number, number][] = [];
  for (let x = x0 + 4; x < x1 - 3; x += 2.7) out.push([x, SHOP_FRONT + 10, Math.PI], [x, SHOP_FRONT + 19.5, 0]);
  return out;
}

/** The café's tables on the arcade: x, z. */
export function shopTables(): [number, number][] {
  const sw = (SHOPS[1] - SHOPS[0] - 6) / SHOP_NAMES.length;
  return [0, 1, 2, 3].map((i) => [SHOPS[0] + 3 + sw * 1.5 - 1.4 + (i % 2) * 2.8, SHOP_FRONT + 2.2 + Math.floor(i / 2) * 2.3]);
}

function ShopSign({ i, x, y, z }: { i: number; x: number; y: number; z: number }) {
  const [name, sub, color] = SHOP_NAMES[i];
  const tex = useCanvasTexture(() => plaque(name, sub, color), [name, sub, color]);
  if (!tex) return null;
  return (
    <mesh position={[x, y, z]}>
      <planeGeometry args={[5.6, 1.17]} />
      <meshBasicMaterial ref={dimmed(0.75)} map={tex} toneMapped={false} />
    </mesh>
  );
}

function Shops({ low }: { low: boolean }) {
  const [x0, x1, z0] = SHOPS;
  const bx0 = x0 + 3;
  const bx1 = x1 - 3;
  const front = SHOP_FRONT;
  const title = useCanvasTexture(() => plaque('מרכז מסחרי', 'מכולת · קפה · מאפייה · בית מרקחת', '#f59e0b'), []);
  const n = SHOP_NAMES.length;
  const sw = (bx1 - bx0) / n;
  const { tables, seats } = useMemo(() => {
    const out: THREE.Matrix4[] = [];
    const seats: THREE.Matrix4[] = [];
    for (const [x, z] of shopTables()) {
      out.push(mat4(x, 0.14, z, 1));
      for (const s of [-1, 1]) seats.push(mat4(x + s * 0.72, 0.14, z, 1, s > 0 ? -Math.PI / 2 : Math.PI / 2));
    }
    return { tables: out, seats };
  }, []);
  const seat = useMemo(() => merge([box(-0.22, 0.22, 0.42, 0.46, -0.22, 0.22), box(-0.22, 0.22, 0.6, 0.9, -0.24, -0.2), ...[-0.2, 0.2].flatMap((x) => [box(x - 0.02, x + 0.02, 0, 0.9, -0.23, -0.19), box(x - 0.02, x + 0.02, 0, 0.42, 0.17, 0.21)])]), []);
  const table = useMemo(() => merge([box(-0.4, 0.4, 0.72, 0.76, -0.4, 0.4), box(-0.03, 0.03, 0, 0.72, -0.03, 0.03), box(-0.04, 0.04, 0.76, 2.3, -0.04, 0.04)]), []);
  const umbrella = useMemo(() => {
    const g = new THREE.ConeGeometry(1.25, 0.45, 8);
    g.translate(0, 2.35, 0);
    return g;
  }, []);
  const cx = (x0 + x1) / 2;
  const parkZ0 = front + 6;
  const parkZ1 = CORE_S + 1;
  return (
    <group>
      {/* the car park, open to the road along the city's edge */}
      <mesh position={[cx, 0.03, (parkZ0 + parkZ1) / 2]} receiveShadow material={M.asphalt} raycast={() => null}>
        <boxGeometry args={[x1 - x0, 0.06, parkZ1 - parkZ0]} />
      </mesh>
      {shopBays().map(([x, z], i) => (
        <mesh key={i} position={[x - 1.35, 0.065, z]} material={M.paint} raycast={() => null}>
          <boxGeometry args={[0.1, 0.02, 5]} />
        </mesh>
      ))}
      {/* the arcade in front of the shops */}
      <mesh position={[cx, 0.07, front + 3]} receiveShadow material={M.paving} raycast={() => null}>
        <boxGeometry args={[x1 - x0, 0.14, 6]} />
      </mesh>
      {/* the building: glass shop fronts, offices above, a deep canopy */}
      <mesh position={[cx, 4, (z0 + 1 + front) / 2]} castShadow receiveShadow material={M.wall} raycast={() => null}>
        <boxGeometry args={[bx1 - bx0, 8, front - z0 - 1]} />
      </mesh>
      <mesh position={[cx, 8.15, (z0 + 1 + front) / 2]} castShadow material={M.flatRoof} raycast={() => null}>
        <boxGeometry args={[bx1 - bx0 + 0.3, 0.3, front - z0 - 0.7]} />
      </mesh>
      <mesh position={[cx, 1.85, front + 0.03]} material={M.shopGlass} raycast={() => null}>
        <boxGeometry args={[bx1 - bx0 - 0.4, 3.4, 0.1]} />
      </mesh>
      <mesh position={[cx, 6.1, front + 0.02]} material={M.glass} raycast={() => null}>
        <boxGeometry args={[bx1 - bx0 - 1, 1.6, 0.06]} />
      </mesh>
      <mesh position={[cx, 3.8, front + 1.7]} castShadow material={M.flatRoof} raycast={() => null}>
        <boxGeometry args={[bx1 - bx0 + 0.6, 0.25, 3.4]} />
      </mesh>
      {Array.from({ length: n + 1 }, (_, i) => (
        <mesh key={i} position={[bx0 + i * sw, 1.85, front + 0.05]} material={M.metal} raycast={() => null}>
          <boxGeometry args={[0.16, 3.7, 0.14]} />
        </mesh>
      ))}
      {SHOP_NAMES.map((_, i) => (
        <ShopSign key={i} i={i} x={bx0 + sw * (i + 0.5)} y={4.6} z={front + 0.05} />
      ))}
      {/* the café's tables under umbrellas */}
      <Boxes mats={tables} geo={table} material={M.metal} />
      <Boxes mats={seats} geo={seat} material={M.wood} />
      <Boxes mats={tables} geo={umbrella} material={M.sail} shadow={!low} />
      {/* the sign on a pylon at the car park's entrance */}
      <group position={[x1 - 2, 0, CORE_S - 1.5]}>
        <mesh position={[0, 3, 0]} material={M.metal} castShadow>
          <boxGeometry args={[0.5, 6, 0.5]} />
        </mesh>
        {title && (
          <mesh position={[0, 5.4, 0.28]}>
            <planeGeometry args={[4.8, 1]} />
            <meshBasicMaterial ref={dimmed(0.75)} map={title} toneMapped={false} />
          </mesh>
        )}
      </group>
    </group>
  );
}

/* ───────────── street furniture: stop signs, bollards, a bus stop, lamps ───────────── */

function Furniture({ low }: { low: boolean }) {
  const data = useMemo(() => {
    const poles: THREE.Matrix4[] = [];
    const stops: THREE.Matrix4[] = [];
    const bollards: THREE.Matrix4[] = [];
    const lamps: THREE.Matrix4[] = [];
    for (let k = 0; k < STREETS; k++) {
      const z = streetZ(k);
      // a stop sign where each street meets the boulevard, on the right of the car leaving it
      for (const s of [-1, 1]) {
        const x = s * (BLVD + 2);
        const zz = z - s * (ROAD + 0.6);
        poles.push(mat4(x, 0, zz, 1));
        stops.push(mat4(x, 2.35, zz, 1, s > 0 ? Math.PI / 2 : -Math.PI / 2));
      }
    }
    // bollards closing the south road at the plaza (it is for people on foot)
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) bollards.push(mat4(s * 11.4, 0, SOUTH_ROAD - 3 + i * 1.5, 1));
    // lamps along the ring, north and south roads
    for (const s of [-1, 1]) {
      for (let z = CORE_N + 6; z < CORE_S - 4; z += 16) lamps.push(mat4(s * (RING + ROAD + 0.4), 0, z, 1));
      for (let x = 12; x < RING - 4; x += 16) {
        lamps.push(mat4(s * x, 0, NORTH_ROAD + ROAD + 0.4, 1), mat4(s * x, 0, NORTH_ROAD - ROAD - 0.4, 1));
        if (x > 14) lamps.push(mat4(s * x, 0, SOUTH_ROAD - ROAD - 0.4, 1));
      }
      for (let z = SOUTH + 2; z < CORE_S; z += 12) lamps.push(mat4(s * (BLVD + 2.2), 0, z, 1));
    }
    return { poles, stops, bollards, lamps, spots: lamps.map((m) => [m.elements[12], m.elements[14]] as [number, number]) };
  }, []);
  const geos = useMemo(() => {
    const pole = new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6);
    pole.translate(0, 1.3, 0);
    // an octagon facing +z: red face with a white rim
    const face = new THREE.CylinderGeometry(0.36, 0.36, 0.03, 8);
    face.rotateX(Math.PI / 2);
    face.rotateZ(Math.PI / 8);
    const bollard = new THREE.CylinderGeometry(0.1, 0.12, 0.9, 10);
    bollard.translate(0, 0.45, 0);
    return { pole, face, bollard, ...lampGeos() };
  }, []);
  return (
    <>
      <Boxes mats={data.poles} geo={geos.pole} material={M.metal} />
      <Boxes mats={data.stops} geo={geos.face} material={M.red} />
      <Boxes mats={data.bollards} geo={geos.bollard} material={M.metal} shadow={!low} />
      <Boxes mats={data.lamps} geo={geos.lampPole} material={M.metal} shadow={!low} />
      <Boxes mats={data.lamps} geo={geos.lampHead} material={M.lamp} />
      <LampPatches spots={data.spots} />
      <BusStop />
    </>
  );
}

function BusStop() {
  const sign = useCanvasTexture(() => plaque('תחנת אוטובוס', 'קווים 5 · 12 · 40 לשכונת האתרים', '#16a34a'), []);
  const x = BLVD + 1.4;
  const z = SOUTH + 8;
  return (
    <group position={[x, 0.14, z]}>
      <mesh position={[0.5, 2.5, 0]} castShadow material={M.metal}>
        <boxGeometry args={[1.5, 0.1, 4]} />
      </mesh>
      <mesh position={[1.2, 1.25, 0]} material={M.busGlass}>
        <boxGeometry args={[0.05, 2.4, 3.8]} />
      </mesh>
      {[-1.9, 1.9].map((zz) => (
        <mesh key={zz} position={[1.2, 1.25, zz]} material={M.metal}>
          <boxGeometry args={[0.1, 2.5, 0.1]} />
        </mesh>
      ))}
      <mesh position={[0.9, 0.45, 0]} material={M.wood}>
        <boxGeometry args={[0.45, 0.06, 2.6]} />
      </mesh>
      {sign && (
        <mesh position={[1.17, 2.05, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[3, 0.62]} />
          <meshBasicMaterial ref={dimmed(0.7)} map={sign} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

export default function Surroundings({ low }: { low: boolean }) {
  return (
    <group>
      <Roads low={low} />
      <Medians low={low} />
      <Houses low={low} />
      <Pocket low={low} />
      <Park low={low} />
      <Shops low={low} />
      <Furniture low={low} />
      <Suspense fallback={null}>
        <CityBlocks low={low} />
      </Suspense>
    </group>
  );
}

