'use client';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { asset } from '@/lib/utils';
import { useCampus } from '@/store/useCampus';
import { glow } from '../shared';
import { LAKE, PIER, SHORE, SHORE_T, shorePoint } from './plan';
import { rng } from './site';
import { WX, addSnow } from './weather';

/**
 * The lake in front of the campus: physically based water with two moving ripple layers,
 * a turquoise shallow band and a foam line at the shore, a sandy beach, a timber promenade
 * with lamps and benches, a marina pier with moored boats, sailboats out on the water,
 * beach umbrellas and a lifeguard tower.
 */

const noRay = () => null;
const tmp = new THREE.Object3D();
const WATER_Y = 0.05;
const T = SHORE_T;

/* ── geometry helpers ── */

/** A strip that follows the lake ellipse between two offsets (land side), with uv in metres. */
function shoreStrip(inner: number, outer: number, t0: number, t1: number, seg = 220) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let along = 0;
  let prev: [number, number] | null = null;
  for (let i = 0; i <= seg; i++) {
    const t = t0 + ((t1 - t0) * i) / seg;
    const a = shorePoint(t, inner);
    const b = shorePoint(t, outer);
    if (prev) along += Math.hypot(a[0] - prev[0], a[1] - prev[1]);
    prev = a;
    pos.push(a[0], 0, a[1], b[0], 0, b[1]);
    uv.push(along, 0, along, outer - inner);
    if (i < seg) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // wound for a normal pointing up
  if (g.attributes.normal.getY(0) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

/** An elliptical ring (inside the waterline) whose vertex alpha fades from `a0` inside to `a1` at the shore. */
function fadeRing(inset: number, a0: number, a1: number, color: string) {
  const seg = 256;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color(color);
  for (let i = 0; i <= seg; i++) {
    const t = (i / seg) * Math.PI * 2;
    const inner = shorePoint(t, -inset);
    const outer = shorePoint(t, 0);
    pos.push(inner[0], 0, inner[1], outer[0], 0, outer[1]);
    col.push(c.r, c.g, c.b, a0, c.r, c.g, c.b, a1);
    if (i < seg) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}

/** Planks for the promenade deck (canvas texture, tiled in metres). */
function plankTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  const r = rng(77);
  for (let i = 0; i < 8; i++) {
    const tone = 120 + r() * 40;
    g.fillStyle = `rgb(${tone + 40},${tone + 6},${tone - 38})`;
    g.fillRect(0, i * 32, 256, 31);
    for (let k = 0; k < 40; k++) {
      g.fillStyle = `rgba(60,35,15,${0.05 + r() * 0.08})`;
      g.fillRect(r() * 256, i * 32 + r() * 30, 20 + r() * 80, 1);
    }
    g.fillStyle = 'rgba(30,18,8,0.8)';
    g.fillRect(0, i * 32 + 31, 256, 1);
    g.fillRect((r() * 256) | 0, i * 32, 1, 31);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Pointed hull: a box whose front half narrows to a bow and whose bottom is a V. */
function hullGeometry(len: number, beam: number, h: number) {
  const g = new THREE.BoxGeometry(beam, h, len, 4, 2, 8);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const fwd = z / (len / 2); // −1 stern … 1 bow
    if (fwd > 0) x *= 1 - Math.pow(fwd, 1.6) * 0.96;
    if (y < 0) x *= 0.55; // V bottom
    p.setX(i, x);
    p.setY(i, y + (fwd > 0 && y > 0 ? fwd * fwd * h * 0.35 : 0)); // sheer rises to the bow
  }
  g.computeVertexNormals();
  return g;
}

/* ── water ── */

function Lake() {
  const normals = useTexture(asset('/textures/waternormals.jpg'));
  const quality = useCampus((s) => s.quality);
  const mat = useMemo(() => {
    const n1 = normals.clone();
    const n2 = normals.clone();
    for (const n of [n1, n2]) {
      n.wrapS = n.wrapT = THREE.RepeatWrapping;
      n.needsUpdate = true;
    }
    n1.repeat.set(70, 40);
    n2.repeat.set(140, 80);
    return new THREE.MeshPhysicalMaterial({
      color: '#1d5f70',
      roughness: 0.14,
      metalness: 0,
      normalMap: n1,
      normalScale: new THREE.Vector2(0.55, 0.55),
      // the low sun sits right over the lake: keep its glitter from blowing out to white
      clearcoat: 0.12,
      clearcoatRoughness: 0.3,
      clearcoatNormalMap: n2,
      clearcoatNormalScale: new THREE.Vector2(0.3, 0.3),
      envMapIntensity: quality === 'high' ? 0.34 : 0.3,
      specularIntensity: 0.22,
    });
  }, [normals, quality]);
  useEffect(() => () => mat.dispose(), [mat]);

  const scene = useThree((st) => st.scene);
  useFrame((_, dt) => {
    // three ignores material.envMapIntensity for scene.environment: bind the map explicitly
    // so the lake's own (lower) reflection strength applies
    if (mat.envMap !== scene.environment) {
      mat.envMap = scene.environment;
      mat.needsUpdate = true;
    }
    const wx = WX;
    const speed = 1 + wx.rain * 1.4;
    mat.normalMap!.offset.x += dt * 0.006 * speed;
    mat.normalMap!.offset.y += dt * 0.004 * speed;
    mat.clearcoatNormalMap!.offset.x -= dt * 0.005 * speed;
    mat.clearcoatNormalMap!.offset.y += dt * 0.007 * speed;
    // rain roughens the surface and greys the lake; snow light makes it colder
    mat.roughness = 0.24 + wx.grey * 0.32;
    // under clouds there is no sun to glitter on the water
    mat.envMapIntensity = (quality === 'high' ? 0.34 : 0.3) * (1 - wx.grey * 0.8);
    mat.specularIntensity = 0.12 * (1 - wx.grey * 0.8);
    // the clear-coat's sharp sun highlight is what blows out: a gentle sparkle in the sun only
    mat.clearcoat = 0.05 * (1 - wx.grey);
    mat.normalScale.setScalar(0.55 + wx.rain * 0.5);
    mat.color.setRGB(0.114 - wx.grey * 0.03, 0.373 - wx.grey * 0.1, 0.44 - wx.grey * 0.1, THREE.SRGBColorSpace);
  });

  const shallow = useMemo(() => fadeRing(26, 0, 0.55, '#5fd0cf'), []);
  const foam = useMemo(() => fadeRing(2.2, 0, 0.9, '#f4fbff'), []);
  const foamMat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), []);
  useFrame(({ clock }) => {
    foamMat.opacity = 0.55 + Math.sin(clock.elapsedTime * 0.9) * 0.25;
  });

  return (
    <group>
      <mesh material={mat} position={[LAKE.x, WATER_Y, LAKE.z]} rotation={[-Math.PI / 2, 0, 0]} scale={[LAKE.rx, LAKE.rz, 1]} receiveShadow raycast={noRay}>
        <circleGeometry args={[1, 256]} />
      </mesh>
      <mesh geometry={shallow} position={[0, WATER_Y + 0.01, 0]} raycast={noRay}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} />
      </mesh>
      <mesh geometry={foam} material={foamMat} position={[0, WATER_Y + 0.02, 0]} raycast={noRay} />
    </group>
  );
}

/* ── beach & promenade ── */

function Shore() {
  const [soil] = useTexture([asset('/textures/dirt_normal.jpg')]);
  const mats = useMemo(() => {
    const n = soil.clone();
    n.wrapS = n.wrapT = THREE.RepeatWrapping;
    n.repeat.set(0.25, 0.25);
    n.needsUpdate = true;
    const sand = addSnow(new THREE.MeshStandardMaterial({ color: '#e6d3a8', roughness: 1, normalMap: n, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.5 }), 0.95);
    const wet = new THREE.MeshStandardMaterial({ color: '#b8a27a', roughness: 0.35, normalMap: n, normalScale: new THREE.Vector2(0.3, 0.3), envMapIntensity: 0.9 });
    const planks = plankTexture();
    planks.repeat.set(1 / 8, 1 / 2.4);
    const deck = addSnow(new THREE.MeshStandardMaterial({ map: planks, roughness: 0.8, envMapIntensity: 0.6 }), 0.75);
    const kerb = new THREE.MeshStandardMaterial({ color: '#d8d2c6', roughness: 0.9 });
    return { sand, wet, deck, kerb };
  }, [soil]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  const geo = useMemo(
    () => ({
      wet: shoreStrip(-0.2, 3.2, -Math.PI, Math.PI, 360),
      sand: shoreStrip(3, SHORE.promIn + 0.3, -Math.PI, Math.PI, 360),
      deck: shoreStrip(SHORE.promIn, SHORE.promOut, -T, T),
      edge: shoreStrip(SHORE.promOut, SHORE.promOut + 0.45, -T, T),
    }),
    [],
  );
  return (
    <group>
      <mesh geometry={geo.wet} material={mats.wet} position={[0, 0.035, 0]} receiveShadow raycast={noRay} />
      <mesh geometry={geo.sand} material={mats.sand} position={[0, 0.03, 0]} receiveShadow raycast={noRay} />
      <mesh geometry={geo.deck} material={mats.deck} position={[0, 0.1, 0]} receiveShadow raycast={noRay} />
      <mesh geometry={geo.edge} material={mats.kerb} position={[0, 0.13, 0]} receiveShadow raycast={noRay} />
    </group>
  );
}

function useBatch(ref: React.RefObject<THREE.InstancedMesh | null>, items: { p: [number, number, number]; s: [number, number, number]; r?: number; c?: THREE.Color }[]) {
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    items.forEach((it, i) => {
      tmp.position.set(...it.p);
      tmp.rotation.set(0, it.r ?? 0, 0);
      tmp.scale.set(...it.s);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
      if (it.c) m.setColorAt(i, it.c);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [ref, items]);
}

type It = { p: [number, number, number]; s: [number, number, number]; r?: number; c?: THREE.Color };
function Batch({ geometry, material, items, cast = true }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: It[]; cast?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useBatch(ref, items);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={cast} receiveShadow raycast={noRay} />;
}

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  canopy: new THREE.ConeGeometry(0.5, 1, 12, 1, true),
};
const M = {
  metal: new THREE.MeshStandardMaterial({ color: '#2a303b', roughness: 0.4, metalness: 0.8 }),
  wood: new THREE.MeshStandardMaterial({ color: '#8a5a33', roughness: 0.75 }),
  white: new THREE.MeshStandardMaterial({ color: '#f4f4f2', roughness: 0.5 }),
  canvas: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide }),
  red: new THREE.MeshStandardMaterial({ color: '#d63b2f', roughness: 0.6 }),
};

/** Promenade lamps, benches facing the water, beach umbrellas, loungers, a lifeguard tower. */
function Furniture() {
  const night = useCampus((s) => s.timeOfDay === 'night');
  const data = useMemo(() => {
    const r = rng(515);
    const lamps: It[] = [];
    const arms: It[] = [];
    const heads: It[] = [];
    const benches: It[] = [];
    const legs: It[] = [];
    const poles: It[] = [];
    const tops: It[] = [];
    const loungers: It[] = [];
    const umbrella = ['#f97316', '#0ea5e9', '#facc15', '#ef4444', '#14b8a6', '#f8fafc'].map((c) => new THREE.Color(c));
    // walk the promenade in ~14 m steps
    let acc = 0;
    let prev = shorePoint(-T, SHORE.promOut);
    for (let i = 1; i <= 900; i++) {
      const t = -T + (2 * T * i) / 900;
      const p = shorePoint(t, SHORE.promOut + 0.9);
      acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      prev = p;
      if (acc < 14) continue;
      acc = 0;
      const q = shorePoint(t, 0);
      const toWater = Math.atan2(q[0] - p[0], q[1] - p[1]);
      lamps.push({ p: [p[0], 2.6, p[1]], s: [0.13, 5.2, 0.13] });
      arms.push({ p: [p[0] + Math.sin(toWater) * 0.6, 5.15, p[1] + Math.cos(toWater) * 0.6], s: [0.14, 0.1, 1.3], r: toWater });
      heads.push({ p: [p[0] + Math.sin(toWater) * 0.85, 5.07, p[1] + Math.cos(toWater) * 0.85], s: [0.1, 0.04, 0.9], r: toWater });
      if (Math.abs(p[1] - PIER.z) < 6) continue;
      // a bench between every second lamp, facing the lake
      if ((i / 25) % 2 < 1) {
        const b = shorePoint(t, SHORE.promIn + 1);
        benches.push({ p: [b[0], 0.55, b[1]], s: [1.9, 0.08, 0.5], r: toWater }, { p: [b[0] - Math.sin(toWater) * 0.25, 0.85, b[1] - Math.cos(toWater) * 0.25], s: [1.9, 0.45, 0.07], r: toWater });
        legs.push({ p: [b[0], 0.3, b[1]], s: [1.7, 0.5, 0.42], r: toWater });
      }
    }
    // umbrellas and loungers on the sand, in front of the campus
    for (let i = 0; i < 46; i++) {
      const t = (r() - 0.5) * 0.62;
      const off = 3.5 + r() * (SHORE.promIn - 6);
      const [x, z] = shorePoint(t, off);
      if (Math.abs(z - PIER.z) < 7) continue;
      const tilt = r() * Math.PI;
      poles.push({ p: [x, 1.25, z], s: [0.05, 2.5, 0.05] });
      tops.push({ p: [x, 2.35, z], s: [2.6, 0.5, 2.6], r: tilt, c: umbrella[i % umbrella.length] });
      const q = shorePoint(t, 0);
      const toWater = Math.atan2(q[0] - x, q[1] - z);
      for (const side of [-0.7, 0.7]) {
        const lx = x + Math.cos(toWater) * side;
        const lz = z - Math.sin(toWater) * side;
        loungers.push({ p: [lx, 0.28, lz], s: [0.6, 0.12, 1.9], r: toWater });
      }
    }
    return { lamps, arms, heads, benches, legs, poles, tops, loungers };
  }, []);
  const lampMat = useMemo(() => glow('#ffd9a0', night ? 3.4 : 1.1), [night]);

  // lifeguard tower near the middle of the beach
  const [gx, gz] = shorePoint(-0.05, 6);
  const [wx, wz] = shorePoint(-0.05, 0);
  const face = Math.atan2(wx - gx, wz - gz);
  return (
    <group>
      <Batch geometry={G.cyl} material={M.metal} items={data.lamps} />
      <Batch geometry={G.box} material={M.metal} items={data.arms} />
      <Batch geometry={G.box} material={lampMat} items={data.heads} cast={false} />
      <Batch geometry={G.box} material={M.wood} items={data.benches} />
      <Batch geometry={G.box} material={M.metal} items={data.legs} />
      <Batch geometry={G.cyl} material={M.white} items={data.poles} />
      <Batch geometry={G.canopy} material={M.canvas} items={data.tops} />
      <Batch geometry={G.box} material={M.white} items={data.loungers} />
      <group position={[gx, 0, gz]} rotation={[0, face, 0]}>
        {[
          [-1.1, -1.1],
          [1.1, -1.1],
          [-1.1, 1.1],
          [1.1, 1.1],
        ].map(([x, z], i) => (
          <mesh key={i} geometry={G.box} material={M.wood} position={[x, 1.6, z]} scale={[0.18, 3.2, 0.18]} castShadow raycast={noRay} />
        ))}
        <mesh geometry={G.box} material={M.white} position={[0, 4.2, 0]} scale={[2.8, 2, 2.8]} castShadow raycast={noRay} />
        <mesh geometry={G.box} material={M.red} position={[0, 4.25, 1.42]} scale={[2.2, 0.5, 0.05]} raycast={noRay} />
        <mesh geometry={G.box} material={M.wood} position={[0, 5.4, 0]} scale={[3.4, 0.2, 3.4]} castShadow raycast={noRay} />
        <mesh geometry={G.box} material={M.wood} position={[0, 1.6, 2.4]} rotation={[0.6, 0, 0]} scale={[1, 0.1, 3.6]} raycast={noRay} />
        <mesh geometry={G.cyl} material={M.metal} position={[1.2, 6.8, -1.2]} scale={[0.06, 2.8, 0.06]} raycast={noRay} />
        <Flag />
      </group>
    </group>
  );
}

function Flag() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = Math.sin(clock.elapsedTime * 2.3) * 0.25;
  });
  return (
    <mesh ref={ref} geometry={G.box} material={M.red} position={[1.75, 7.8, -1.2]} scale={[1.1, 0.7, 0.03]} raycast={noRay} />
  );
}

/* ── marina ── */

const boatMat = {
  hull: new THREE.MeshPhysicalMaterial({ color: '#f6f7f8', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }),
  stripe: new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.4 }),
  deck: new THREE.MeshStandardMaterial({ color: '#b98a5a', roughness: 0.7 }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#1e293b', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.7 }),
  sail: new THREE.MeshStandardMaterial({ color: '#fbfaf5', roughness: 0.85, side: THREE.DoubleSide }),
};

function Boat({ len = 7, color, sail = false }: { len?: number; color?: string; sail?: boolean }) {
  const hull = useMemo(() => hullGeometry(len, len * 0.36, 1.1), [len]);
  const stripe = useMemo(() => (color ? new THREE.MeshStandardMaterial({ color, roughness: 0.4 }) : boatMat.stripe), [color]);
  const sailGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0, len * 1.25);
    s.lineTo(-len * 0.55, 0.2);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  }, [len]);
  return (
    <group>
      <mesh geometry={hull} material={boatMat.hull} position={[0, 0.35, 0]} castShadow raycast={noRay} />
      <mesh geometry={G.box} material={stripe} position={[0, 0.62, -0.1]} scale={[len * 0.355, 0.12, len * 0.62]} raycast={noRay} />
      <mesh geometry={G.box} material={boatMat.deck} position={[0, 0.9, -len * 0.08]} scale={[len * 0.27, 0.05, len * 0.55]} raycast={noRay} />
      {!sail && (
        <>
          <mesh geometry={G.box} material={boatMat.hull} position={[0, 1.35, -len * 0.05]} scale={[len * 0.24, 0.8, len * 0.28]} castShadow raycast={noRay} />
          <mesh geometry={G.box} material={boatMat.glass} position={[0, 1.4, len * 0.1]} rotation={[-0.5, 0, 0]} scale={[len * 0.23, 0.6, 0.05]} raycast={noRay} />
        </>
      )}
      {sail && (
        <>
          <mesh geometry={G.cyl} material={M.white} position={[0, 0.9 + len * 0.65, len * 0.08]} scale={[0.09, len * 1.3, 0.09]} castShadow raycast={noRay} />
          <mesh geometry={sailGeo} material={boatMat.sail} position={[0, 1.1, len * 0.06]} rotation={[0, Math.PI / 2, 0]} castShadow raycast={noRay} />
        </>
      )}
    </group>
  );
}

function Marina() {
  // the pier starts on the promenade and runs straight out into the lake (west = local +z)
  const t = Math.asin((PIER.z - LAKE.z) / (LAKE.rz + SHORE.promIn));
  const [sx, sz] = shorePoint(t, SHORE.promIn);
  const len = SHORE.promIn + PIER.len;
  const piles = useMemo<It[]>(() => {
    const out: It[] = [];
    for (let z = 4; z <= len; z += 4) for (const x of [-PIER.w / 2, PIER.w / 2]) out.push({ p: [x, -0.4, z], s: [0.3, 1.6, 0.3] });
    return out;
  }, [len]);
  const moored = useMemo(() => {
    const r = rng(31);
    const out: { x: number; z: number; len: number; color: string; phase: number }[] = [];
    const colors = ['#1e3a8a', '#0f766e', '#9f1239', '#334155', '#a16207', '#1d4ed8'];
    let k = 0;
    for (let z = SHORE.promIn + 6; z < len - 3; z += 8.5) {
      for (const side of [-1, 1]) {
        const l = 6 + r() * 3;
        out.push({ x: side * (PIER.w / 2 + 0.7 + l * 0.18), z, len: l, color: colors[k++ % colors.length], phase: r() * 6 });
      }
    }
    return out;
  }, [len]);
  const boats = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    moored.forEach((b, i) => {
      const g = boats.current[i];
      if (!g) return;
      g.position.y = WATER_Y - 0.25 + Math.sin(time * 1.1 + b.phase) * 0.06;
      g.rotation.z = Math.sin(time * 0.9 + b.phase) * 0.025;
      g.rotation.x = Math.sin(time * 0.7 + b.phase * 2) * 0.015;
    });
  });
  return (
    <group position={[sx, 0, sz]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh geometry={G.box} material={M.wood} position={[0, 0.45, len / 2]} scale={[PIER.w, 0.22, len]} castShadow receiveShadow raycast={noRay} />
      <Batch geometry={G.cyl} material={M.wood} items={piles} />
      <mesh geometry={G.box} material={M.white} position={[0, 1.4, len - 0.6]} scale={[0.2, 2, 0.2]} raycast={noRay} />
      <mesh geometry={G.box} material={glow('#4ade80', 2)} position={[0, 2.5, len - 0.6]} scale={[0.3, 0.3, 0.3]} raycast={noRay} />
      {moored.map((b, i) => (
        <group key={i} ref={(g) => void (boats.current[i] = g)} position={[b.x, WATER_Y, b.z]} rotation={[0, i % 2 ? Math.PI : 0, 0]}>
          <Boat len={b.len} color={b.color} sail={i % 5 === 3} />
        </group>
      ))}
    </group>
  );
}

/** Sailboats cruising on wide loops out on the lake. */
function Sailing() {
  const boats = useMemo(
    () => [
      { cx: -250, cz: 10, rx: 55, rz: 130, speed: 0.022, phase: 0, len: 8 },
      { cx: -320, cz: 160, rx: 70, rz: 160, speed: -0.017, phase: 2, len: 10 },
      { cx: -205, cz: 60, rx: 32, rz: 90, speed: 0.03, phase: 4, len: 6.5 },
      { cx: -340, cz: -170, rx: 60, rz: 120, speed: 0.02, phase: 1, len: 9 },
    ],
    [],
  );
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    boats.forEach((b, i) => {
      const g = refs.current[i];
      if (!g) return;
      const a = b.phase + t * b.speed;
      g.position.set(b.cx + Math.sin(a) * b.rx, WATER_Y - 0.2 + Math.sin(t * 1.3 + i) * 0.08, b.cz + Math.cos(a) * b.rz);
      // heading = tangent of the loop
      const dx = Math.cos(a) * b.rx * Math.sign(b.speed);
      const dz = -Math.sin(a) * b.rz * Math.sign(b.speed);
      g.rotation.set(Math.sin(t * 0.8 + i) * 0.03, Math.atan2(dx, dz), 0.12 * Math.sign(b.speed) + Math.sin(t + i) * 0.03);
    });
  });
  return (
    <group>
      {boats.map((b, i) => (
        <group key={i} ref={(g) => void (refs.current[i] = g)}>
          <Boat len={b.len} sail />
        </group>
      ))}
    </group>
  );
}

export default function Waterfront() {
  return (
    <group>
      <Lake />
      <Shore />
      <Furniture />
      <Marina />
      <Sailing />
    </group>
  );
}
