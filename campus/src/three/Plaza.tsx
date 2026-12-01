'use client';
import { useMemo } from 'react';
import * as THREE from 'three';
import { Instance, Instances } from '@react-three/drei';
import { placedBuildings } from '@/lib/layout';
import { CYL_LOW, MAT, PLANE, glow, pathMaterial } from './shared';

const PLAZA_R = 17;

/** Deterministic pseudo random, so the trees stay in place between reloads. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function Paths() {
  const paths = useMemo(
    () =>
      placedBuildings
        .filter((b) => Math.hypot(b.position[0], b.position[1]) > 1)
        .map((b) => {
          const dist = Math.hypot(b.position[0], b.position[1]);
          const start = PLAZA_R - 0.5;
          const end = dist - Math.max(b.width, b.depth) / 2 - 1.6;
          const len = Math.max(1, end - start);
          const mid = start + len / 2;
          const angle = Math.atan2(b.position[0], b.position[1]);
          return { id: b.def.id, color: b.def.color, len, mid, angle };
        }),
    [],
  );
  return (
    <group>
      {paths.map((p) => (
        <group key={p.id} rotation={[0, p.angle, 0]}>
          <mesh
            geometry={PLANE}
            material={pathMaterial(p.color, p.len)}
            position={[0, 0.03, p.mid]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[2.6, p.len, 1]}
            raycast={() => null}
          />
        </group>
      ))}
    </group>
  );
}

function PlazaRings() {
  const rings = useMemo(
    () => [
      { r: PLAZA_R, w: 0.18, color: '#38bdf8', s: 2.4 },
      { r: PLAZA_R - 2.2, w: 0.06, color: '#38bdf8', s: 1.2 },
      { r: 11.5, w: 0.1, color: '#818cf8', s: 1.6 },
    ],
    [],
  );
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      {rings.map((r) => (
        <mesh key={r.r} position={[0, 0, 0.04]} material={glow(r.color, r.s)} raycast={() => null}>
          <ringGeometry args={[r.r - r.w, r.r, 128]} />
        </mesh>
      ))}
    </group>
  );
}

/** Lamp posts around the plaza and a ring of trees: instanced, one draw call per kind. */
function Decor() {
  const lamps = useMemo(() => {
    const n = 24;
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [Math.sin(a) * (PLAZA_R + 1.4), Math.cos(a) * (PLAZA_R + 1.4)] as const;
    }).filter(([x, z]) =>
      // keep pathway mouths clear
      placedBuildings.every((b) => {
        const d = Math.hypot(b.position[0], b.position[1]);
        if (d < 1) return true;
        const bx = b.position[0] / d;
        const bz = b.position[1] / d;
        const along = x * bx + z * bz;
        const across = Math.abs(-x * bz + z * bx);
        return !(along > 0 && across < 2.6);
      }),
    );
  }, []);

  const trees = useMemo(() => {
    const rand = rng(7);
    const out: { x: number; z: number; s: number }[] = [];
    let guard = 0;
    while (out.length < 90 && guard++ < 2000) {
      const a = rand() * Math.PI * 2;
      const r = 58 + rand() * 40;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      const clear = placedBuildings.every(
        (b) => Math.hypot(b.position[0] - x, b.position[1] - z) > Math.max(b.width, b.depth) * 0.75 + 4,
      );
      if (clear) out.push({ x, z, s: 0.8 + rand() * 0.9 });
    }
    return out;
  }, []);

  const coneGeo = useMemo(() => new THREE.ConeGeometry(1.6, 4.2, 6), []);

  return (
    <group>
      <Instances frames={1} geometry={CYL_LOW} material={MAT.lampPost} limit={64} castShadow>
        {lamps.map(([x, z], i) => (
          <Instance key={i} position={[x, 1.6, z]} scale={[0.16, 3.2, 0.16]} />
        ))}
      </Instances>
      <Instances frames={1} geometry={CYL_LOW} material={glow('#bae6fd', 3)} limit={64}>
        {lamps.map(([x, z], i) => (
          <Instance key={i} position={[x, 3.3, z]} scale={[0.36, 0.25, 0.36]} />
        ))}
      </Instances>
      <Instances frames={1} geometry={CYL_LOW} material={MAT.trunk} limit={128}>
        {trees.map((t, i) => (
          <Instance key={i} position={[t.x, 0.7 * t.s, t.z]} scale={[0.35 * t.s, 1.4 * t.s, 0.35 * t.s]} />
        ))}
      </Instances>
      <Instances frames={1} geometry={coneGeo} material={MAT.leaf} limit={128} castShadow>
        {trees.map((t, i) => (
          <Instance key={i} position={[t.x, 3.3 * t.s, t.z]} scale={t.s} rotation={[0, t.x, 0]} />
        ))}
      </Instances>
    </group>
  );
}

export default function Plaza() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={MAT.ground} raycast={() => null}>
        <circleGeometry args={[240, 64]} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={MAT.plaza} raycast={() => null}>
        <circleGeometry args={[PLAZA_R, 96]} />
      </mesh>
      <gridHelper args={[480, 120, '#16223a', '#101a2d']} position={[0, 0.01, 0]} raycast={() => null} />
      <PlazaRings />
      <Paths />
      <Decor />
    </group>
  );
}
