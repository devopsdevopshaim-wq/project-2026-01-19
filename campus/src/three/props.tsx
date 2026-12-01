'use client';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Instance, Instances } from '@react-three/drei';
import type { RoomKind } from '@/data/types';
import { BOX, CYL, MAT, PLANE, glow, portalMaterial, screenMaterial } from './shared';

/**
 * Room furniture by function. Everything is in room-local space:
 * origin = room centre on the floor, back wall at -z, entrance at +z.
 * Repeated items (chairs, racks, LEDs, bars) are instanced.
 */
const noRay = () => null;
const FLOOR = 0.42;

function Desk({ x = 0, z = 0, w = 2.6, rot = 0 }: { x?: number; z?: number; w?: number; rot?: number }) {
  return (
    <group position={[x, FLOOR, z]} rotation={[0, rot, 0]}>
      <mesh geometry={BOX} material={MAT.desk} position={[0, 0.74, 0]} scale={[w, 0.07, 0.95]} castShadow raycast={noRay} />
      <mesh geometry={BOX} material={MAT.dark} position={[w / 2 - 0.08, 0.37, 0]} scale={[0.06, 0.74, 0.85]} raycast={noRay} />
      <mesh geometry={BOX} material={MAT.dark} position={[-w / 2 + 0.08, 0.37, 0]} scale={[0.06, 0.74, 0.85]} raycast={noRay} />
    </group>
  );
}

function Monitor({ x, z, color, rot = 0 }: { x: number; z: number; color: string; rot?: number }) {
  return (
    <group position={[x, FLOOR + 0.78, z]} rotation={[0, rot, 0]}>
      <mesh geometry={BOX} material={MAT.dark} position={[0, 0.06, 0]} scale={[0.3, 0.04, 0.2]} raycast={noRay} />
      <mesh geometry={BOX} material={MAT.dark} position={[0, 0.25, 0]} scale={[0.05, 0.38, 0.05]} raycast={noRay} />
      <mesh geometry={BOX} material={MAT.dark} position={[0, 0.55, 0]} scale={[0.95, 0.56, 0.04]} raycast={noRay} />
      <mesh geometry={PLANE} material={screenMaterial(color)} position={[0, 0.55, 0.025]} scale={[0.88, 0.49, 1]} raycast={noRay} />
    </group>
  );
}

function Chairs({ spots }: { spots: [number, number, number][] }) {
  return (
    <Instances frames={1} geometry={BOX} material={MAT.chair} limit={24} castShadow>
      {spots.flatMap(([x, z, r], i) => [
        <Instance key={`s${i}`} position={[x, FLOOR + 0.46, z]} rotation={[0, r, 0]} scale={[0.55, 0.08, 0.55]} />,
        <Instance
          key={`b${i}`}
          position={[x + Math.sin(r) * 0.26, FLOOR + 0.8, z + Math.cos(r) * 0.26]}
          rotation={[0, r, 0]}
          scale={[0.55, 0.62, 0.07]}
        />,
        <Instance key={`l${i}`} position={[x, FLOOR + 0.22, z]} scale={[0.08, 0.44, 0.08]} />,
      ])}
    </Instances>
  );
}

function WallScreen({ color, w = 4.6, h = 2.2, y = 1.9 }: { color: string; w?: number; h?: number; y?: number }) {
  return (
    <group position={[0, FLOOR + y, -3.18]}>
      <mesh geometry={BOX} material={MAT.dark} scale={[w + 0.2, h + 0.2, 0.08]} raycast={noRay} />
      <mesh geometry={PLANE} material={screenMaterial(color)} position={[0, 0, 0.05]} scale={[w, h, 1]} raycast={noRay} />
    </group>
  );
}

function Racks({ xs, z, color }: { xs: number[]; z: number; color: string }) {
  const leds = useMemo(() => xs.flatMap((x) => Array.from({ length: 7 }, (_, j) => [x, 0.45 + j * 0.27] as const)), [xs]);
  const ref = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => new THREE.Color(), []);
  const base = useMemo(() => new THREE.Color(color), [color]);
  const off = useMemo(() => new THREE.Color('#0f172a'), []);
  const acc = useRef(0);
  useFrame((_, dt) => {
    // Blink a few LEDs ~6 times a second, not every frame.
    acc.current += dt;
    if (acc.current < 0.16 || !ref.current) return;
    acc.current = 0;
    for (let i = 0; i < leds.length; i++) {
      const on = Math.random() > 0.35;
      ref.current.setColorAt(i, on ? tmp.copy(base).multiplyScalar(2.5) : off);
    }
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  });
  return (
    <group position={[0, FLOOR, z]}>
      <Instances frames={1} geometry={BOX} material={MAT.rack} limit={8} castShadow>
        {xs.map((x, i) => (
          <Instance key={i} position={[x, 1.1, 0]} scale={[0.85, 2.2, 0.95]} />
        ))}
      </Instances>
      <Instances frames={1} ref={ref} geometry={BOX} limit={64}>
        <meshBasicMaterial toneMapped={false} />
        {leds.map(([x, y], i) => (
          <Instance key={i} position={[x + 0.28, y, 0.49]} scale={[0.09, 0.05, 0.02]} color={color} />
        ))}
      </Instances>
    </group>
  );
}

function ChartWall({ color }: { color: string }) {
  const n = 10;
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.children.forEach((c, i) => {
      const h = 0.4 + (0.5 + 0.5 * Math.sin(clock.elapsedTime * 0.9 + i * 0.8)) * 1.8;
      c.scale.y = h;
      c.position.y = h / 2;
    });
  });
  return (
    <group position={[0, FLOOR + 0.6, -3.1]}>
      <mesh geometry={BOX} material={MAT.dark} position={[0, 1.2, -0.05]} scale={[5.4, 2.8, 0.06]} raycast={noRay} />
      <group ref={ref} position={[-2.25, -0.1, 0.05]}>
        {Array.from({ length: n }, (_, i) => (
          <mesh key={i} geometry={BOX} material={glow(color, i % 3 === 0 ? 2.6 : 1.4)} position={[i * 0.5, 0.5, 0]} scale={[0.32, 1, 0.08]} raycast={noRay} />
        ))}
      </group>
    </group>
  );
}

function HoloTable({ color, shape = 'rings' }: { color: string; shape?: 'rings' | 'gem' }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.6;
  });
  const holo = useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.8), toneMapped: false, transparent: true, opacity: 0.55, wireframe: shape === 'gem' }),
    [color, shape],
  );
  return (
    <group position={[0, FLOOR, 0.3]}>
      <mesh geometry={CYL} material={MAT.dark} position={[0, 0.45, 0]} scale={[1.9, 0.9, 1.9]} castShadow raycast={noRay} />
      <mesh geometry={CYL} material={glow(color, 2)} position={[0, 0.91, 0]} scale={[1.7, 0.02, 1.7]} raycast={noRay} />
      <group ref={ref} position={[0, 1.7, 0]}>
        {shape === 'gem' ? (
          <mesh material={holo} raycast={noRay}>
            <icosahedronGeometry args={[0.55, 1]} />
          </mesh>
        ) : (
          [0.7, 0.5, 0.3].map((r, i) => (
            <mesh key={r} material={holo} rotation={[Math.PI / 2 + i * 0.5, i * 0.7, 0]} raycast={noRay}>
              <torusGeometry args={[r, 0.025, 8, 48]} />
            </mesh>
          ))
        )}
      </group>
    </group>
  );
}

function Portal({ color }: { color: string }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ring.current) ring.current.rotation.z += dt * 0.4;
  });
  return (
    <group position={[0, FLOOR, -0.6]}>
      <mesh geometry={CYL} material={MAT.dark} position={[0, 0.12, 0]} scale={[3.6, 0.24, 1.4]} castShadow raycast={noRay} />
      <group position={[0, 1.95, 0]}>
        <mesh ref={ring} material={glow(color, 2.6)} raycast={noRay}>
          <torusGeometry args={[1.6, 0.1, 12, 96]} />
        </mesh>
        <mesh geometry={PLANE} material={portalMaterial(color)} scale={[3.2, 3.2, 1]} raycast={noRay} />
      </group>
    </group>
  );
}

function Bench({ z, color }: { z: number; color: string }) {
  return (
    <group position={[0, FLOOR, z]}>
      <mesh geometry={BOX} material={MAT.desk} position={[0, 0.9, 0]} scale={[4.4, 0.08, 0.9]} castShadow raycast={noRay} />
      <mesh geometry={BOX} material={MAT.dark} position={[0, 0.45, 0]} scale={[4.2, 0.9, 0.8]} raycast={noRay} />
      {[-1.6, -0.7, 0.4, 1.5].map((x, i) => (
        <mesh key={x} geometry={CYL} material={glow(color, 1.2 + (i % 2))} position={[x, 1.1 + (i % 2) * 0.08, 0]} scale={[0.22, 0.32 + (i % 2) * 0.16, 0.22]} raycast={noRay} />
      ))}
    </group>
  );
}

export default function RoomProps({ kind, color }: { kind: RoomKind; color: string }) {
  switch (kind) {
    case 'dashboard':
      return (
        <group>
          <WallScreen color={color} />
          <Desk z={0.2} w={3.2} />
          <Monitor x={0.75} z={0.05} color={color} />
          <Monitor x={-0.75} z={0.05} color={color} />
          <Chairs spots={[[0.75, 1.05, 0], [-0.75, 1.05, 0]]} />
        </group>
      );
    case 'analytics':
      return (
        <group>
          <ChartWall color={color} />
          <HoloTable color={color} />
        </group>
      );
    case 'clients': {
      const seats: [number, number, number][] = Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return [Math.sin(a) * 1.75, 0.2 + Math.cos(a) * 1.75, a];
      });
      return (
        <group>
          <WallScreen color={color} w={3.4} h={1.7} y={1.8} />
          <group position={[0, FLOOR, 0.2]}>
            <mesh geometry={CYL} material={MAT.desk} position={[0, 0.74, 0]} scale={[2.4, 0.07, 2.4]} castShadow raycast={noRay} />
            <mesh geometry={CYL} material={MAT.dark} position={[0, 0.37, 0]} scale={[0.3, 0.74, 0.3]} raycast={noRay} />
          </group>
          <Chairs spots={seats} />
        </group>
      );
    }
    case 'admin':
      return (
        <group>
          <Racks xs={[-2.2, -1.2, -0.2, 0.8, 1.8]} z={-2.6} color={color} />
          <Desk z={1.2} w={2.4} />
          <Monitor x={0} z={1.05} color={color} />
          <Chairs spots={[[0, 2.05, 0]]} />
        </group>
      );
    case 'data':
      return (
        <group>
          <Racks xs={[-2.2, -1.2]} z={-2.6} color={color} />
          <WallScreen color={color} w={2.4} h={1.6} y={1.9} />
          {[-1.6, 0, 1.6].map((x) => (
            <group key={x}>
              <Desk x={x} z={1} w={1.3} />
              <Monitor x={x} z={0.85} color={color} />
            </group>
          ))}
          <Chairs spots={[[-1.6, 1.85, 0], [0, 1.85, 0], [1.6, 1.85, 0]]} />
        </group>
      );
    case 'preview':
      return <Portal color={color} />;
    case 'lab':
      return (
        <group>
          <Bench z={-2.4} color={color} />
          <HoloTable color={color} shape="gem" />
        </group>
      );
  }
}
