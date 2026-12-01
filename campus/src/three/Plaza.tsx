'use client';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, Instance, Instances } from '@react-three/drei';
import { placedBuildings } from '@/lib/layout';
import { useCampus } from '@/store/useCampus';
import { PLANE, glow, pathMaterial } from './shared';
import { groundTextures, plazaTextures } from './materials';

export const PLAZA_R = 22;
const noRay = () => null;

/** Deterministic pseudo random, so the layout is identical on every load. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface PathInfo {
  id: string;
  color: string;
  angle: number;
  start: number;
  end: number;
  len: number;
}

function usePaths(): PathInfo[] {
  return useMemo(
    () =>
      placedBuildings
        .filter((b) => Math.hypot(b.position[0], b.position[1]) > 1)
        .map((b) => {
          const dist = Math.hypot(b.position[0], b.position[1]);
          const start = PLAZA_R - 0.6;
          const end = dist - Math.max(b.width, b.depth) / 2 - 2.2;
          return { id: b.def.id, color: b.def.color, angle: Math.atan2(b.position[0], b.position[1]), start, end, len: Math.max(1, end - start) };
        }),
    [],
  );
}

const M = {
  stone: new THREE.MeshPhysicalMaterial({ color: '#3a4458', roughness: 0.42, metalness: 0.05, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  concrete: new THREE.MeshStandardMaterial({ color: '#5b6478', roughness: 0.75 }),
  darkMetal: new THREE.MeshPhysicalMaterial({ color: '#1b2130', roughness: 0.35, metalness: 0.85 }),
  wood: new THREE.MeshStandardMaterial({ color: '#8a6446', roughness: 0.6 }),
  trunk: new THREE.MeshStandardMaterial({ color: '#4a3a30', roughness: 0.9 }),
  leaf: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, flatShading: true }),
};
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  canopy: new THREE.IcosahedronGeometry(1, 1),
  canopySmall: new THREE.IcosahedronGeometry(1, 0),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
  capsule: new THREE.CapsuleGeometry(0.5, 1, 4, 8),
};

/* ───────────────────────────────── ground ───────────────────────────────── */

function Ground() {
  const g = groundTextures();
  const p = plazaTextures();
  const groundMat = useMemo(() => {
    const map = g.map.clone();
    const rough = g.rough.clone();
    for (const t of [map, rough]) {
      t.repeat.set(70, 70);
      t.needsUpdate = true;
    }
    return new THREE.MeshStandardMaterial({ map, roughnessMap: rough, roughness: 0.9, metalness: 0.05, envMapIntensity: 0.5 });
  }, [g]);
  const plazaMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ map: p.map, roughnessMap: p.rough, roughness: 0.55, metalness: 0.1, clearcoat: 0.5, clearcoatRoughness: 0.25, envMapIntensity: 1 }),
    [p],
  );
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={groundMat} raycast={noRay}>
        <circleGeometry args={[700, 96]} />
      </mesh>
      {/* plaza: polished stone on a slightly raised disc with a lit rim */}
      <mesh position={[0, 0.06, 0]} material={M.concrete} receiveShadow raycast={noRay}>
        <cylinderGeometry args={[PLAZA_R + 0.4, PLAZA_R + 0.6, 0.12, 128]} />
      </mesh>
      <mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]} material={plazaMat} receiveShadow raycast={noRay}>
        <circleGeometry args={[PLAZA_R, 128]} />
      </mesh>
      <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]} material={glow('#38bdf8', 2.2)} raycast={noRay}>
        <ringGeometry args={[PLAZA_R - 0.14, PLAZA_R, 160]} />
      </mesh>
      <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]} material={glow('#818cf8', 1.2)} raycast={noRay}>
        <ringGeometry args={[PLAZA_R - 2.6, PLAZA_R - 2.52, 160]} />
      </mesh>
    </group>
  );
}

/* ───────────────────────────── pathways + pulses ───────────────────────────── */

function Paths({ paths }: { paths: PathInfo[] }) {
  return (
    <group>
      {paths.map((p) => (
        <group key={p.id} rotation={[0, p.angle, 0]}>
          {/* stone path bed with kerbs */}
          <mesh geometry={G.box} material={M.stone} position={[0, 0.07, p.start + p.len / 2]} scale={[4.2, 0.14, p.len]} receiveShadow raycast={noRay} />
          <mesh geometry={G.box} material={M.concrete} position={[2.2, 0.1, p.start + p.len / 2]} scale={[0.25, 0.2, p.len]} receiveShadow raycast={noRay} />
          <mesh geometry={G.box} material={M.concrete} position={[-2.2, 0.1, p.start + p.len / 2]} scale={[0.25, 0.2, p.len]} receiveShadow raycast={noRay} />
          <mesh
            geometry={PLANE}
            material={pathMaterial(p.color, p.len)}
            position={[0, 0.15, p.start + p.len / 2]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[2.8, p.len, 1]}
            raycast={noRay}
          />
        </group>
      ))}
    </group>
  );
}

/** Light packets travelling from the SPIDER tower out to every building. One draw call. */
function Pulses({ paths }: { paths: PathInfo[] }) {
  const per = 4;
  const count = paths.length * per;
  const ref = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.95 }), []);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const c = new THREE.Color();
    paths.forEach((p, i) => {
      for (let k = 0; k < per; k++) m.setColorAt(i * per + k, c.set(p.color).multiplyScalar(3.2));
    });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [paths]);

  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    paths.forEach((p, i) => {
      const start = 8; // leaves from the foot of the tower
      const total = p.end - start;
      for (let k = 0; k < per; k++) {
        const u = (t * (7 / total) + k / per + i * 0.137) % 1;
        const r = start + u * total;
        const fade = Math.min(1, u * 8, (1 - u) * 8);
        tmp.position.set(Math.sin(p.angle) * r, 0.34, Math.cos(p.angle) * r);
        tmp.rotation.set(Math.PI / 2, p.angle, 0, 'YXZ');
        tmp.scale.set(0.16 * fade + 0.001, 1.6 * fade + 0.001, 0.16 * fade + 0.001);
        tmp.updateMatrix();
        m.setMatrixAt(i * per + k, tmp.matrix);
      }
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[G.capsule, mat, count]} frustumCulled={false} raycast={noRay} />;
}

/* ─────────────────────────────── street furniture ─────────────────────────────── */

function Furniture({ paths }: { paths: PathInfo[] }) {
  const data = useMemo(() => {
    const r = rng(7);
    const lights: { x: number; z: number; a: number }[] = [];
    const bollards: [number, number][] = [];
    const benches: { x: number; z: number; a: number }[] = [];
    const planters: { x: number; z: number; s: number }[] = [];
    const trees: { x: number; z: number; s: number; c: THREE.Color; big: boolean }[] = [];

    const onPath = (x: number, z: number, margin: number) =>
      paths.some((p) => {
        const along = x * Math.sin(p.angle) + z * Math.cos(p.angle);
        const across = Math.abs(x * Math.cos(p.angle) - z * Math.sin(p.angle));
        return along > PLAZA_R - 3 && along < p.end + 2 && across < margin;
      });
    const nearBuilding = (x: number, z: number, margin: number) =>
      placedBuildings.some((b) => {
        const dx = x - b.position[0];
        const dz = z - b.position[1];
        const c = Math.cos(-b.rotationY);
        const s = Math.sin(-b.rotationY);
        const lx = dx * c + dz * s;
        const lz = -dx * s + dz * c;
        return Math.abs(lx) < b.width / 2 + margin && Math.abs(lz) < b.depth / 2 + margin;
      });

    // street lights and bollards along both kerbs of each path
    for (const p of paths) {
      const sx = Math.sin(p.angle);
      const sz = Math.cos(p.angle);
      const px = Math.cos(p.angle);
      const pz = -Math.sin(p.angle);
      for (let d = p.start + 2; d < p.end - 1; d += 6) {
        const side = Math.round(d / 6) % 2 ? 1 : -1;
        lights.push({ x: sx * d + px * 3.1 * side, z: sz * d + pz * 3.1 * side, a: p.angle + (side > 0 ? Math.PI / 2 : -Math.PI / 2) });
      }
      for (let d = p.start + 0.8; d < p.end; d += 2.2) {
        bollards.push([sx * d + px * 2.55, sz * d + pz * 2.55], [sx * d - px * 2.55, sz * d - pz * 2.55]);
      }
    }
    // ring of lights, benches and planters around the plaza, between the paths
    const nRing = 28;
    for (let i = 0; i < nRing; i++) {
      const a = (i / nRing) * Math.PI * 2 + 0.05;
      const x = Math.sin(a) * (PLAZA_R + 1.6);
      const z = Math.cos(a) * (PLAZA_R + 1.6);
      if (onPath(x, z, 3.4)) continue;
      if (i % 2) lights.push({ x, z, a: a + Math.PI });
      else planters.push({ x: Math.sin(a) * (PLAZA_R + 2.4), z: Math.cos(a) * (PLAZA_R + 2.4), s: 1 + r() * 0.3 });
    }
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + 0.16;
      const x = Math.sin(a) * (PLAZA_R - 1.4);
      const z = Math.cos(a) * (PLAZA_R - 1.4);
      if (onPath(x, z, 4) || nearBuilding(x, z, 2)) continue;
      benches.push({ x, z, a });
    }
    // landscaped trees between buildings and in an outer belt
    let guard = 0;
    while (trees.length < 170 && guard++ < 6000) {
      const a = r() * Math.PI * 2;
      const rad = PLAZA_R + 5 + Math.pow(r(), 0.7) * 85;
      const x = Math.sin(a) * rad;
      const z = Math.cos(a) * rad;
      if (onPath(x, z, 4.5) || nearBuilding(x, z, 3.5)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3.2)) continue;
      const hue = 0.27 + r() * 0.09;
      trees.push({ x, z, s: 0.8 + r() * 0.8, c: new THREE.Color().setHSL(hue, 0.38, 0.17 + r() * 0.08), big: r() > 0.4 });
    }
    return { lights, bollards, benches, planters, trees };
  }, [paths]);

  const big = data.trees.filter((t) => t.big);
  const small = data.trees.filter((t) => !t.big);

  return (
    <group>
      {/* street lights: pole + arm + light bar */}
      <Instances frames={1} geometry={G.cyl} material={M.darkMetal} limit={data.lights.length} castShadow>
        {data.lights.map((l, i) => (
          <Instance key={i} position={[l.x, 2.5, l.z]} scale={[0.14, 5, 0.14]} />
        ))}
      </Instances>
      <Instances frames={1} geometry={G.box} material={M.darkMetal} limit={data.lights.length}>
        {data.lights.map((l, i) => (
          <Instance key={i} position={[l.x + Math.sin(l.a) * 0.7, 5, l.z + Math.cos(l.a) * 0.7]} rotation={[0, l.a, 0]} scale={[0.16, 0.12, 1.5]} />
        ))}
      </Instances>
      <Instances frames={1} geometry={G.box} material={glow('#dbeafe', 3.2)} limit={data.lights.length}>
        {data.lights.map((l, i) => (
          <Instance key={i} position={[l.x + Math.sin(l.a) * 0.85, 4.92, l.z + Math.cos(l.a) * 0.85]} rotation={[0, l.a, 0]} scale={[0.12, 0.04, 1.1]} />
        ))}
      </Instances>
      {/* bollards */}
      <Instances frames={1} geometry={G.cyl} material={M.darkMetal} limit={data.bollards.length}>
        {data.bollards.map(([x, z], i) => (
          <Instance key={i} position={[x, 0.45, z]} scale={[0.22, 0.9, 0.22]} />
        ))}
      </Instances>
      <Instances frames={1} geometry={G.cyl} material={glow('#bae6fd', 2.4)} limit={data.bollards.length}>
        {data.bollards.map(([x, z], i) => (
          <Instance key={i} position={[x, 0.8, z]} scale={[0.235, 0.12, 0.235]} />
        ))}
      </Instances>
      {/* benches: concrete base + timber seat */}
      <Instances frames={1} geometry={G.box} material={M.concrete} limit={data.benches.length * 2 + 1} castShadow>
        {data.benches.flatMap((b, i) => [
          <Instance key={`l${i}`} position={[b.x + Math.cos(b.a) * 0.8, 0.32, b.z - Math.sin(b.a) * 0.8]} rotation={[0, b.a, 0]} scale={[0.3, 0.4, 0.6]} />,
          <Instance key={`r${i}`} position={[b.x - Math.cos(b.a) * 0.8, 0.32, b.z + Math.sin(b.a) * 0.8]} rotation={[0, b.a, 0]} scale={[0.3, 0.4, 0.6]} />,
        ])}
      </Instances>
      <Instances frames={1} geometry={G.box} material={M.wood} limit={data.benches.length + 1} castShadow>
        {data.benches.map((b, i) => (
          <Instance key={i} position={[b.x, 0.56, b.z]} rotation={[0, b.a, 0]} scale={[2.1, 0.1, 0.7]} />
        ))}
      </Instances>
      {/* planters with small trees */}
      <Instances frames={1} geometry={G.cyl} material={M.concrete} limit={data.planters.length + 1} castShadow receiveShadow>
        {data.planters.map((p, i) => (
          <Instance key={i} position={[p.x, 0.45, p.z]} scale={[2 * p.s, 0.9, 2 * p.s]} />
        ))}
      </Instances>
      <Instances frames={1} geometry={G.canopySmall} material={M.leaf} limit={data.planters.length + 1} castShadow>
        {data.planters.map((p, i) => (
          <Instance key={i} position={[p.x, 1.9, p.z]} scale={[0.9 * p.s, 1.2 * p.s, 0.9 * p.s]} color="#2c6a3c" />
        ))}
      </Instances>
      {/* trees */}
      <Instances frames={1} geometry={G.cyl} material={M.trunk} limit={data.trees.length + 1} castShadow>
        {data.trees.map((t, i) => (
          <Instance key={i} position={[t.x, 1.1 * t.s, t.z]} scale={[0.28 * t.s, 2.2 * t.s, 0.28 * t.s]} />
        ))}
      </Instances>
      <Instances frames={1} geometry={G.canopy} material={M.leaf} limit={big.length + 1} castShadow>
        {big.map((t, i) => (
          <Instance key={i} position={[t.x, 3.2 * t.s, t.z]} scale={[1.5 * t.s, 1.9 * t.s, 1.5 * t.s]} rotation={[0, t.x, 0]} color={t.c} />
        ))}
      </Instances>
      <Instances frames={1} geometry={G.canopySmall} material={M.leaf} limit={small.length + 1} castShadow>
        {small.map((t, i) => (
          <Instance key={i} position={[t.x, 3 * t.s, t.z]} scale={[1.2 * t.s, 2.4 * t.s, 1.2 * t.s]} rotation={[0, t.z, 0]} color={t.c} />
        ))}
      </Instances>
    </group>
  );
}

export default function Plaza() {
  const paths = usePaths();
  const quality = useCampus((s) => s.quality);
  return (
    <group>
      <Ground />
      <Paths paths={paths} />
      <Pulses paths={paths} />
      <Furniture paths={paths} />
      {/*
        Soft contact shadows under every building, tree and bench. The site is static,
        so it is rendered a few times at start-up instead of every frame.
      */}
      <ContactShadows
        position={[0, 0.135, 0]}
        scale={200}
        resolution={quality === 'high' ? 2048 : 1024}
        far={14}
        blur={2.4}
        opacity={0.75}
        frames={6}
        color="#000208"
      />
    </group>
  );
}
