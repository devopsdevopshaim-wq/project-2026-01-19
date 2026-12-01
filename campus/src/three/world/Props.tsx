'use client';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Text } from '@react-three/drei';
import { FONT_BOLD } from '../shared';
import { CAFE, PLAZA_R, inPool, polar, sitePaths } from './site';
import { PLANTER_R } from './Foliage';
import { paverSet } from './textures';

const noRay = () => null;
const M = {
  wood: new THREE.MeshStandardMaterial({ color: '#a06f47', roughness: 0.55 }),
  steel: new THREE.MeshStandardMaterial({ color: '#2f3540', roughness: 0.35, metalness: 0.85 }),
  white: new THREE.MeshStandardMaterial({ color: '#eef0f2', roughness: 0.3, metalness: 0.2 }),
  sign: new THREE.MeshPhysicalMaterial({ color: '#1d2430', roughness: 0.3, metalness: 0.6, clearcoat: 0.6 }),
  fabric: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#d7e6f3', roughness: 0.05, metalness: 0.2, transmission: 0.85, thickness: 0.05 }),
};

const tmp = new THREE.Object3D();
function m4(x: number, y: number, z: number, s: [number, number, number], ry = 0, rx = 0) {
  tmp.position.set(x, y, z);
  tmp.rotation.set(rx, ry, 0, 'YXZ');
  tmp.scale.set(...s);
  tmp.updateMatrix();
  return tmp.matrix.clone();
}

function Batch({ geometry, material, matrices, colors, cast = true }: { geometry: THREE.BufferGeometry; material: THREE.Material; matrices: THREE.Matrix4[]; colors?: THREE.Color[]; cast?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    matrices.forEach((x, i) => m.setMatrixAt(i, x));
    colors?.forEach((c, i) => m.setColorAt(i, c));
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [matrices, colors, geometry, material]);
  if (!matrices.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, matrices.length]} castShadow={cast} receiveShadow raycast={noRay} />;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
const CANOPY = new THREE.ConeGeometry(1, 0.55, 8, 1, true);

/** Benches: timber slats on two steel frames. Placed on the plaza ring between planters. */
function Benches() {
  const { slats, frames } = useMemo(() => {
    const slats: THREE.Matrix4[] = [];
    const frames: THREE.Matrix4[] = [];
    const spots: { x: number; z: number; a: number }[] = [];
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2 + Math.PI / n;
      const [x, z] = polar(PLANTER_R, a);
      if (inPool(x, z, 1.5)) continue;
      if (sitePaths.some((p) => Math.abs(((a - p.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.2)) continue;
      spots.push({ x, z, a: a + Math.PI / 2 });
    }
    for (const b of spots) {
      const c = Math.cos(b.a);
      const s = Math.sin(b.a);
      // seat slats
      for (let k = 0; k < 4; k++) {
        const off = -0.24 + k * 0.16;
        slats.push(m4(b.x + s * off, 0.5, b.z + c * off, [1.9, 0.05, 0.12], b.a));
      }
      // backrest slats (leaning back, facing the plaza centre)
      for (let k = 0; k < 2; k++) {
        const off = 0.36;
        slats.push(m4(b.x + s * off, 0.72 + k * 0.17, b.z + c * off, [1.9, 0.12, 0.04], b.a, -0.18));
      }
      for (const side of [-0.8, 0.8]) {
        frames.push(m4(b.x + c * side, 0.26, b.z - s * side, [0.06, 0.5, 0.6], b.a));
        frames.push(m4(b.x + c * side + s * 0.36, 0.64, b.z - s * side + c * 0.36, [0.06, 0.5, 0.05], b.a));
      }
    }
    return { slats, frames };
  }, []);
  return (
    <group>
      <Batch geometry={BOX} material={M.wood} matrices={slats} />
      <Batch geometry={BOX} material={M.steel} matrices={frames} />
    </group>
  );
}

/** Outdoor café beside Smart Office Assistant: paved terrace, kiosk, tables, chairs, umbrellas. */
function Cafe() {
  const pavers = paverSet();
  const deck = useMemo(() => {
    const map = pavers.map.clone();
    const normalMap = pavers.normalMap.clone();
    const roughnessMap = pavers.roughnessMap.clone();
    for (const t of [map, normalMap, roughnessMap]) {
      t.repeat.set(CAFE.r, CAFE.r);
      t.needsUpdate = true;
    }
    return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, color: '#efe6da' });
  }, [pavers]);
  const data = useMemo(() => {
    const tables: [number, number][] = [[0, 0]];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      tables.push([Math.sin(a) * 3.6, Math.cos(a) * 3.6]);
    }
    const tops: THREE.Matrix4[] = [];
    const legs: THREE.Matrix4[] = [];
    const seats: THREE.Matrix4[] = [];
    const backs: THREE.Matrix4[] = [];
    const poles: THREE.Matrix4[] = [];
    const canopies: THREE.Matrix4[] = [];
    const canopyColors: THREE.Color[] = [];
    const palette = ['#f3ead8', '#c8553d', '#f3ead8', '#2a6f6b'];
    tables.forEach(([x, z], i) => {
      tops.push(m4(x, 0.74, z, [0.9, 0.04, 0.9]));
      legs.push(m4(x, 0.37, z, [0.08, 0.74, 0.08]));
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + i;
        const cx = x + Math.sin(a) * 0.85;
        const cz = z + Math.cos(a) * 0.85;
        seats.push(m4(cx, 0.45, cz, [0.44, 0.05, 0.44], a));
        backs.push(m4(cx + Math.sin(a) * 0.2, 0.68, cz + Math.cos(a) * 0.2, [0.44, 0.42, 0.04], a));
        legs.push(m4(cx, 0.22, cz, [0.05, 0.44, 0.05]));
      }
      if (i > 0) {
        poles.push(m4(x, 1.25, z, [0.05, 2.5, 0.05]));
        canopies.push(m4(x, 2.45, z, [1.45, 1, 1.45]));
        canopyColors.push(new THREE.Color(palette[i % palette.length]));
      }
    });
    return { tops, legs, seats, backs, poles, canopies, canopyColors };
  }, []);
  return (
    <group position={[CAFE.x, 0.02, CAFE.z]} rotation={[0, CAFE.rot, 0]}>
      <mesh material={deck} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={noRay}>
        <circleGeometry args={[CAFE.r, 48]} />
      </mesh>
      <Batch geometry={CYL} material={M.white} matrices={data.tops} />
      <Batch geometry={CYL} material={M.steel} matrices={data.legs} />
      <Batch geometry={BOX} material={M.wood} matrices={data.seats} />
      <Batch geometry={BOX} material={M.wood} matrices={data.backs} />
      <Batch geometry={CYL} material={M.steel} matrices={data.poles} />
      <Batch geometry={CANOPY} material={M.fabric} matrices={data.canopies} colors={data.canopyColors} />
      {/* kiosk */}
      <group position={[0, 0, -CAFE.r + 1.2]}>
        <mesh material={M.glass} position={[0, 1.2, 0]} raycast={noRay}>
          <boxGeometry args={[3.2, 2.4, 1.8]} />
        </mesh>
        <mesh material={M.wood} position={[0, 0.55, 0.95]} castShadow raycast={noRay}>
          <boxGeometry args={[3.2, 1.1, 0.25]} />
        </mesh>
        <mesh material={M.white} position={[0, 2.5, 0.35]} castShadow raycast={noRay}>
          <boxGeometry args={[3.8, 0.18, 2.8]} />
        </mesh>
        <Text font={FONT_BOLD} fontSize={0.32} direction="rtl" position={[0, 2.5, 1.77]} color="#3b2f25" anchorX="center" anchorY="middle" raycast={noRay}>
          קפה קמפוס
        </Text>
      </group>
    </group>
  );
}

/** Wayfinding totems at each path mouth: colour band, building name and an arrow. */
function Signage() {
  return (
    <group>
      {sitePaths.map((p) => {
        const a = p.angle + 0.15;
        const [x, z] = polar(PLAZA_R - 1.1, a);
        return (
          <group key={p.id} position={[x, 0.12, z]} rotation={[0, a + Math.PI, 0]}>
            <mesh material={M.sign} position={[0, 1.25, 0]} castShadow raycast={noRay}>
              <boxGeometry args={[0.9, 2.5, 0.18]} />
            </mesh>
            <mesh position={[0, 2.38, 0.095]} raycast={noRay}>
              <boxGeometry args={[0.9, 0.14, 0.01]} />
              <meshBasicMaterial color={new THREE.Color(p.color).multiplyScalar(1.6)} toneMapped={false} />
            </mesh>
            <Text font={FONT_BOLD} fontSize={0.15} maxWidth={0.78} textAlign="center" direction="rtl" position={[0, 1.95, 0.1]} color="#f8fafc" anchorX="center" anchorY="middle" raycast={noRay}>
              {p.name}
            </Text>
            {/* arrow (geometry, not a glyph: keeps text rendering free of font fallbacks) */}
            <mesh position={[0, 1.5, 0.1]} raycast={noRay}>
              <circleGeometry args={[0.18, 3, Math.PI / 2]} />
              <meshBasicMaterial color={p.color} toneMapped={false} />
            </mesh>
            <mesh position={[0, 1.27, 0.1]} raycast={noRay}>
              <planeGeometry args={[0.08, 0.26]} />
              <meshBasicMaterial color={p.color} toneMapped={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export default function Props() {
  return (
    <group>
      <Benches />
      <Cafe />
      <Signage />
    </group>
  );
}
