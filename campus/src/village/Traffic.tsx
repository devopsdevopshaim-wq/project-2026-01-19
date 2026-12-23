'use client';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LOT_OFF, RING, rng, ROAD, STREETS, streetZ, VILLAS } from './layout';
import { ALL_LOTS, BLOCKS, CORE_N, CORE_S, GAP } from './city';
import { makeCars, stepTraffic } from './trafficSim';
import { shopBays } from './Surroundings';
import { box } from './Villas';

/**
 * Cars: parked along the kerbs, on driveways and in the shops' car park, and a few dozen
 * driving on closed loops through the neighbourhood and the city around it, on the right-hand
 * lane, slowing for the car ahead and giving way at crossings.
 */

const COLOURS = ['#f4f4f2', '#f4f4f2', '#1d1f23', '#1d1f23', '#9ea3a8', '#9ea3a8', '#5f656c', '#7c1d1d', '#1e3a5f', '#2d4a3a', '#c9b48a', '#a33b2c', '#3b6ea8'];

/* ───────────── the car (forward is +z), built once ───────────── */

const merge = (gs: THREE.BufferGeometry[]) => {
  const m = mergeGeometries(gs)!;
  for (const g of gs) g.dispose();
  m.computeBoundingSphere();
  return m;
};

function carGeometry() {
  // body: a lower shell with a sloped bonnet and boot, the roof over the glass band
  const body = merge([
    box(-0.88, 0.88, 0.3, 0.86, -2.2, 2.2),
    box(-0.84, 0.84, 0.86, 1.0, -1.9, 1.75),
    box(-0.76, 0.76, 1.4, 1.48, -1.0, 0.85),
  ]);
  const glass = merge([box(-0.78, 0.78, 1.0, 1.4, -1.15, 1.05)]);
  const wheels = merge(
    [-0.8, 0.8].flatMap((x) =>
      [-1.35, 1.4].map((z) => {
        const g = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14);
        g.rotateZ(Math.PI / 2);
        g.translate(x, 0.33, z);
        return g;
      }),
    ),
  );
  const front = merge([box(-0.8, -0.45, 0.68, 0.8, 2.19, 2.22), box(0.45, 0.8, 0.68, 0.8, 2.19, 2.22)]);
  const rear = merge([box(-0.82, -0.5, 0.7, 0.82, -2.22, -2.19), box(0.5, 0.82, 0.7, 0.82, -2.22, -2.19)]);
  const under = merge([box(-0.8, 0.8, 0.18, 0.3, -2, 2)]);
  return { body, glass, wheels, front, rear, under };
}

const MAT = {
  body: new THREE.MeshPhysicalMaterial({ roughness: 0.3, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.08 }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#141a22', roughness: 0.04, metalness: 0.5, clearcoat: 1 }),
  tyre: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.9 }),
  front: new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#fff4d6', emissiveIntensity: 0.5 }),
  rear: new THREE.MeshStandardMaterial({ color: '#8a1010', emissive: '#ff2a1a', emissiveIntensity: 0.35 }),
  under: new THREE.MeshStandardMaterial({ color: '#202225', roughness: 0.9 }),
};

/** A set of cars: one instanced mesh per part, all sharing each car's matrix. */
function CarSet({ count, colors, setup, shadow }: { count: number; colors: THREE.Color[]; setup: (meshes: THREE.InstancedMesh[]) => void; shadow: boolean }) {
  const geo = useMemo(carGeometry, []);
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const parts: [THREE.BufferGeometry, THREE.Material][] = [
    [geo.body, MAT.body],
    [geo.glass, MAT.glass],
    [geo.wheels, MAT.tyre],
    [geo.front, MAT.front],
    [geo.rear, MAT.rear],
    [geo.under, MAT.under],
  ];
  useLayoutEffect(() => {
    const ms = refs.current.filter(Boolean) as THREE.InstancedMesh[];
    if (ms.length !== parts.length) return;
    colors.forEach((c, i) => ms[0].setColorAt(i, c));
    if (ms[0].instanceColor) ms[0].instanceColor.needsUpdate = true;
    setup(ms);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set once per car list
  }, [count, colors, setup]);
  if (!count) return null;
  return (
    <>
      {parts.map(([g, m], k) => (
        <instancedMesh key={k} ref={(x) => void (refs.current[k] = x)} args={[g, m, count]} castShadow={shadow && k === 0} receiveShadow={k === 0} frustumCulled={false} raycast={() => null} />
      ))}
    </>
  );
}

const tmp = new THREE.Object3D();
function place(ms: THREE.InstancedMesh[], i: number, x: number, z: number, yaw: number) {
  tmp.position.set(x, 0, z);
  tmp.rotation.set(0, yaw, 0);
  tmp.updateMatrix();
  for (const m of ms) m.setMatrixAt(i, tmp.matrix);
}
function finish(ms: THREE.InstancedMesh[]) {
  for (const m of ms) {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }
}

/* ───────────── parked ───────────── */

type Spot = [number, number, number];

/** Kerb-side parking: the car's centre this far from the road's centre line. */
const KERB = ROAD - 0.88;

function parkedSpots(low: boolean): Spot[] {
  const r = rng(2024);
  const out: Spot[] = [];
  // along every street, in front of each lot, between its driveway and the next lot's
  const frontage = [...VILLAS.map((v) => ({ x: v.x, z: v.z, ry: v.ry })), ...ALL_LOTS];
  for (const l of frontage) {
    if (r() > 0.62) continue;
    const c = Math.cos(l.ry);
    const s = Math.sin(l.ry);
    const fx = 2.4;
    const fz = LOT_OFF - KERB;
    out.push([l.x + fx * c + fz * s, l.z - fx * s + fz * c, l.ry - Math.PI / 2]);
  }
  // on the driveways of the houses, and of half the site villas
  const drive = (l: { x: number; z: number; ry: number }, fz: number): Spot => [l.x - 5.05 * Math.cos(l.ry) + fz * Math.sin(l.ry), l.z + 5.05 * Math.sin(l.ry) + fz * Math.cos(l.ry), l.ry + Math.PI];
  for (const l of ALL_LOTS) if (l.car) out.push(drive(l, 5.4));
  for (const v of VILLAS) if (r() < 0.5) out.push(drive(v, 5.6));
  // the outer side of the ring roads, beside the city
  const streets = Array.from({ length: STREETS }, (_, k) => streetZ(k));
  for (const sx of [-1, 1])
    for (let z = CORE_N + 8; z < CORE_S - 6; z += 6.2) {
      if (streets.some((zs) => Math.abs(z - zs) < 9)) continue;
      if (r() < 0.55) out.push([sx * (RING + KERB), z, sx > 0 ? Math.PI : 0]);
    }
  // the shops' car park
  for (const [x, z, h] of shopBays()) if (r() < 0.72) out.push([x, z, h]);
  // along the apartment blocks' streets, near the neighbourhood (the house blocks park in front of their lots)
  if (!low)
    for (const bl of BLOCKS) {
      if (bl.homes || bl.dist > 330) continue;
      const [x0, x1, z0, z1] = bl.rect;
      for (let x = x0 + 4; x < x1 - 4; x += 6.2) {
        if (r() < 0.45) out.push([x, z0 - GAP / 2 + KERB, Math.PI / 2]);
        if (r() < 0.45) out.push([x, z1 + GAP / 2 - KERB, -Math.PI / 2]);
      }
    }
  return out;
}

function Parked({ low }: { low: boolean }) {
  const spots = useMemo(() => parkedSpots(low), [low]);
  const colors = useMemo(() => {
    const r = rng(9);
    return spots.map(() => new THREE.Color(COLOURS[Math.floor(r() * COLOURS.length)]));
  }, [spots]);
  const setup = useMemo(
    () => (ms: THREE.InstancedMesh[]) => {
      spots.forEach(([x, z, h], i) => place(ms, i, x, z, h));
      finish(ms);
    },
    [spots],
  );
  return <CarSet count={spots.length} colors={colors} setup={setup} shadow={!low} />;
}

/* ───────────── moving ───────────── */

function Moving({ low }: { low: boolean }) {
  const cars = useMemo(() => makeCars(low), [low]);
  const colors = useMemo(() => {
    const r = rng(4);
    return cars.map(() => new THREE.Color(COLOURS[Math.floor(r() * COLOURS.length)]));
  }, [cars]);
  const meshes = useRef<THREE.InstancedMesh[] | null>(null);
  const setup = useMemo(
    () => (ms: THREE.InstancedMesh[]) => {
      meshes.current = ms;
      cars.forEach((c, i) => place(ms, i, c.x, c.z, c.yaw));
      finish(ms);
    },
    [cars],
  );
  useFrame((_, raw) => {
    const ms = meshes.current;
    if (!ms) return;
    stepTraffic(cars, Math.min(raw, 0.1));
    for (let i = 0; i < cars.length; i++) place(ms, i, cars[i].x, cars[i].z, cars[i].yaw);
    for (const m of ms) m.instanceMatrix.needsUpdate = true;
  });
  return <CarSet count={cars.length} colors={colors} setup={setup} shadow={!low} />;
}

export default function Traffic({ low }: { low: boolean }) {
  return (
    <>
      <Parked low={low} />
      <Moving low={low} />
    </>
  );
}
