'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Billboard, ContactShadows, Text } from '@react-three/drei';
import type { PlacedBuilding, RoomCell } from '@/lib/layout';
import { useCampus } from '@/store/useCampus';
import { BOX, FONT_BOLD, MAT, glow } from './shared';
import { groundTextures } from './materials';
import RoomProps from './props';
import { RoomWorker, WORKER_KINDS } from './world/People';

const noRay = () => null;
const WALL_H = 2.7;
const WALL_T = 0.14;

function Room({ cell, color, buildingId, index, worker }: { cell: RoomCell; color: string; buildingId: string; index: number; worker: boolean }) {
  const { room, local, size } = cell;
  const hovered = useCampus((s) => s.hoveredRoom === room.id);
  const selected = useCampus((s) => s.roomId === room.id);
  const anyRoomSelected = useCampus((s) => s.roomId !== null);
  const setHoveredRoom = useCampus((s) => s.setHoveredRoom);
  const goRoom = useCampus((s) => s.goRoom);

  // Polished stone floor (same slab texture as the site, finer scale) with a clear coat
  // that picks up the screens and neon trims as reflections.
  const floorMat = useMemo(() => {
    const { map, rough } = groundTextures();
    const m = map.clone();
    const r = rough.clone();
    for (const t of [m, r]) {
      t.repeat.set(1.4, 1.4);
      t.needsUpdate = true;
    }
    return new THREE.MeshPhysicalMaterial({
      color: '#8fa0bf',
      map: m,
      roughnessMap: r,
      roughness: 0.35,
      metalness: 0.1,
      clearcoat: 0.45,
      clearcoatRoughness: 0.4,
      envMapIntensity: 0.9,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0,
    });
  }, [color]);
  useEffect(
    () => () => {
      floorMat.map?.dispose();
      floorMat.roughnessMap?.dispose();
      floorMat.dispose();
    },
    [floorMat],
  );
  const group = useRef<THREE.Group>(null);
  const appear = useRef(0);

  useFrame((_, dt) => {
    const target = selected ? 0.22 : hovered ? 0.16 : 0.03;
    floorMat.emissiveIntensity += (target - floorMat.emissiveIntensity) * (1 - Math.exp(-dt * 8));
    // Staggered rise-in when the building opens.
    if (group.current && appear.current < 1) {
      appear.current = Math.min(1, appear.current + dt * 1.6);
      const t = Math.max(0, Math.min(1, appear.current * 1.6 - index * 0.12));
      const e = 1 - Math.pow(1 - t, 3);
      group.current.scale.set(1, Math.max(0.001, e), 1);
    }
  });

  const half = size / 2;
  const border = glow(color, selected || hovered ? 2.8 : 1.3);

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (useCampus.getState().flying) return;
    setHoveredRoom(room.id);
    document.body.style.cursor = 'pointer';
  };
  const onOut = () => {
    if (useCampus.getState().hoveredRoom === room.id) setHoveredRoom(null);
    document.body.style.cursor = '';
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (useCampus.getState().flying) return;
    document.body.style.cursor = '';
    goRoom(buildingId, room.id);
  };

  return (
    <group position={[local[0], 0, local[1]]}>
      <group ref={group} scale={[1, 0.001, 1]}>
        <mesh geometry={BOX} material={floorMat} position={[0, 0.36, 0]} scale={[size, 0.12, size]} receiveShadow raycast={noRay} />
        {/* glowing floor frame */}
        {[
          [0, half - 0.04, size, 0.08],
          [0, -half + 0.04, size, 0.08],
        ].map(([x, z, w, d], i) => (
          <mesh key={`fz${i}`} geometry={BOX} material={border} position={[x, 0.43, z]} scale={[w, 0.02, d]} raycast={noRay} />
        ))}
        {[half - 0.04, -half + 0.04].map((x, i) => (
          <mesh key={`fx${i}`} geometry={BOX} material={border} position={[x, 0.43, 0]} scale={[0.08, 0.02, size]} raycast={noRay} />
        ))}
        {/* dollhouse walls: back and sides, front left open */}
        <mesh geometry={BOX} material={MAT.wall} position={[0, 0.42 + WALL_H / 2, -half + WALL_T / 2]} scale={[size, WALL_H, WALL_T]} castShadow receiveShadow raycast={noRay} />
        <mesh geometry={BOX} material={MAT.wall} position={[half - WALL_T / 2, 0.42 + WALL_H / 2, -half * 0.3]} scale={[WALL_T, WALL_H, size * 0.7]} castShadow receiveShadow raycast={noRay} />
        <mesh geometry={BOX} material={MAT.wall} position={[-half + WALL_T / 2, 0.42 + WALL_H / 2, -half * 0.3]} scale={[WALL_T, WALL_H, size * 0.7]} castShadow receiveShadow raycast={noRay} />
        <mesh geometry={BOX} material={border} position={[0, 0.42 + WALL_H + 0.02, -half + WALL_T / 2]} scale={[size, 0.05, WALL_T + 0.02]} raycast={noRay} />
        <RoomProps kind={room.kind} color={color} />
        {worker && (
          <Suspense fallback={null}>
            <RoomWorker kind={room.kind} seed={index * 13 + buildingId.length * 7} />
          </Suspense>
        )}
      </group>

      {/* room label */}
      <Billboard position={[0, 4.3, 0]} visible={!anyRoomSelected}>
        <Text
          font={FONT_BOLD}
          fontSize={0.72}
          direction="rtl"
          anchorX="center"
          anchorY="middle"
          color={hovered || selected ? '#ffffff' : '#cbd5e1'}
          outlineWidth={0.04}
          outlineColor="#020617"
          raycast={noRay}
        >
          {room.name}
        </Text>
      </Billboard>

      {/* hit volume for the whole room */}
      {!selected && (
        <mesh geometry={BOX} position={[0, 1.6, 0]} scale={[size, 3.2, size]} visible={false} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick} />
      )}
    </group>
  );
}

export default function BuildingInterior({ p }: { p: PlacedBuilding }) {
  // Contact shadows under the furniture, baked once the rooms have finished rising in.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 1500);
    return () => clearTimeout(t);
  }, []);
  const size = Math.max(p.width, p.depth) + 1;
  // up to three people at work, in rooms that have a desk, rack or bench to stand at
  const workerRooms = useMemo(() => new Set(p.cells.filter((c) => WORKER_KINDS.includes(c.room.kind)).slice(0, 3).map((c) => c.room.id)), [p]);
  return (
    <group>
      {settled && <ContactShadows position={[0, 0.43, 0]} scale={size} resolution={1024} far={3} blur={1.6} opacity={0.7} frames={1} color="#000308" />}
      {p.cells.map((cell, i) => (
        <Room key={cell.room.id} cell={cell} color={p.def.color} buildingId={p.def.id} index={i} worker={workerRooms.has(cell.room.id)} />
      ))}
      <hemisphereLight args={['#dbeafe', '#1e293b', 0.35]} />
    </group>
  );
}
