'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import type { PlacedBuilding } from '@/lib/layout';
import { useCampus } from '@/store/useCampus';
import { useSiteStatus } from '@/lib/status';
import { BOX, CYL, MAT, SPHERE } from './shared';
import HoloSign from './HoloSign';
import BuildingInterior from './BuildingInterior';

interface ShellMats {
  facade: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  accent: THREE.MeshBasicMaterial;
}

const noRay = () => null;

/** Exterior architecture, generated from the archetype and the footprint. */
function Shell({ p, mats, hovered }: { p: PlacedBuilding; mats: ShellMats; hovered: boolean }) {
  const W = p.width;
  const D = p.depth;
  const H = p.height;
  const base = 0.3;
  const edge = hovered ? <Edges threshold={20} color={p.def.color} lineWidth={2} /> : null;

  switch (p.def.archetype) {
    case 'tower': {
      const bands = Math.floor(H / 3);
      return (
        <group>
          <mesh geometry={BOX} material={mats.facade} position={[0, base + H / 2, 0]} scale={[W, H, D]} castShadow receiveShadow raycast={noRay}>
            {edge}
          </mesh>
          {Array.from({ length: bands }, (_, i) => (
            <mesh key={i} geometry={BOX} material={mats.glass} position={[0, base + 2 + i * 3, 0]} scale={[W + 0.08, 1.3, D + 0.08]} raycast={noRay} />
          ))}
          {Array.from({ length: bands }, (_, i) => (
            <mesh key={`a${i}`} geometry={BOX} material={mats.accent} position={[0, base + 2.75 + i * 3, 0]} scale={[W + 0.12, 0.08, D + 0.12]} raycast={noRay} />
          ))}
          <mesh geometry={BOX} material={mats.facade} position={[0, base + H + 1.5, 0]} scale={[W * 0.6, 3, D * 0.6]} castShadow raycast={noRay} />
          <mesh geometry={BOX} material={mats.accent} position={[0, base + H + 3.05, 0]} scale={[W * 0.62, 0.12, D * 0.62]} raycast={noRay} />
          <mesh geometry={CYL} material={mats.facade} position={[0, base + H + 6.5, 0]} scale={[0.35, 7, 0.35]} raycast={noRay} />
          <mesh geometry={SPHERE} material={mats.accent} position={[0, base + H + 10.2, 0]} scale={0.9} raycast={noRay} />
        </group>
      );
    }
    case 'hall': {
      const cols = Math.max(3, Math.floor(W / 3));
      return (
        <group>
          <mesh geometry={BOX} material={mats.facade} position={[0, base + H / 2, -0.6]} scale={[W, H, D - 1.2]} castShadow receiveShadow raycast={noRay}>
            {edge}
          </mesh>
          <mesh geometry={BOX} material={mats.glass} position={[0, base + H / 2 - 0.4, D / 2 - 1.15]} scale={[W - 1.2, H - 1.8, 0.1]} raycast={noRay} />
          <mesh geometry={BOX} material={mats.facade} position={[0, base + H + 0.25, 0.3]} scale={[W + 2, 0.5, D + 1.4]} castShadow raycast={noRay} />
          <mesh geometry={BOX} material={mats.accent} position={[0, base + H - 0.05, D / 2 + 1]} scale={[W + 2, 0.12, 0.06]} raycast={noRay} />
          {Array.from({ length: cols }, (_, i) => (
            <mesh
              key={i}
              geometry={CYL}
              material={mats.facade}
              position={[-W / 2 + 0.6 + (i * (W - 1.2)) / (cols - 1), base + H / 2, D / 2 + 0.6]}
              scale={[0.5, H, 0.5]}
              castShadow
              raycast={noRay}
            />
          ))}
        </group>
      );
    }
    case 'dome': {
      const r = Math.min(W, D) * 0.56;
      return (
        <group>
          <mesh geometry={BOX} material={mats.facade} position={[0, base + 1.6, 0]} scale={[W, 3.2, D]} castShadow receiveShadow raycast={noRay}>
            {edge}
          </mesh>
          <mesh material={mats.glass} position={[0, base + 3.2, 0]} scale={[W / Math.min(W, D), 0.75, D / Math.min(W, D)]} castShadow raycast={noRay}>
            <sphereGeometry args={[r, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <mesh material={mats.accent} position={[0, base + 3.25, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[W / Math.min(W, D), D / Math.min(W, D), 1]} raycast={noRay}>
            <torusGeometry args={[r, 0.12, 8, 96]} />
          </mesh>
          <mesh geometry={CYL} material={mats.accent} position={[0, base + 3.2 + r * 0.75 + 0.6, 0]} scale={[0.5, 1.2, 0.5]} raycast={noRay} />
        </group>
      );
    }
    case 'terraces': {
      const lv = H / 3;
      return (
        <group>
          {[1, 0.78, 0.56].map((k, i) => (
            <group key={i}>
              <mesh
                geometry={BOX}
                material={i === 1 ? mats.glass : mats.facade}
                position={[0, base + lv * i + lv / 2, -(1 - k) * D * 0.5]}
                scale={[W * k, lv, D * k]}
                castShadow
                receiveShadow
                raycast={noRay}
              >
                {i === 0 ? edge : null}
              </mesh>
              <mesh geometry={BOX} material={mats.accent} position={[0, base + lv * (i + 1), -(1 - k) * D * 0.5 + (D * k) / 2]} scale={[W * k + 0.1, 0.1, 0.1]} raycast={noRay} />
            </group>
          ))}
        </group>
      );
    }
    case 'lab':
    default: {
      const corners: [number, number][] = [
        [W / 2, D / 2],
        [-W / 2, D / 2],
        [W / 2, -D / 2],
        [-W / 2, -D / 2],
      ];
      return (
        <group>
          <mesh geometry={BOX} material={mats.facade} position={[0, base + H / 2, 0]} scale={[W, H, D]} castShadow receiveShadow raycast={noRay}>
            {edge}
          </mesh>
          <mesh geometry={BOX} material={mats.glass} position={[0, base + H / 2, D / 2 + 0.02]} scale={[W - 3, H - 2.5, 0.06]} raycast={noRay} />
          {corners.map(([x, z], i) => (
            <group key={i}>
              <mesh geometry={CYL} material={mats.facade} position={[x, base + (H + 2) / 2, z]} scale={[2.4, H + 2, 2.4]} castShadow raycast={noRay} />
              <mesh geometry={CYL} material={mats.accent} position={[x, base + H + 2.06, z]} scale={[2.5, 0.12, 2.5]} raycast={noRay} />
            </group>
          ))}
          {[-1, 0, 1].map((k) => (
            <mesh key={k} geometry={BOX} material={mats.accent} position={[k * (W / 4), base + H + 0.08, 0]} scale={[W / 6, 0.12, D * 0.7]} raycast={noRay} />
          ))}
        </group>
      );
    }
  }
}

export default function Building({ p }: { p: PlacedBuilding }) {
  const id = p.def.id;
  const selected = useCampus((s) => s.buildingId === id);
  const anySelected = useCampus((s) => s.buildingId !== null);
  const hovered = useCampus((s) => s.hoveredBuilding === id);
  const setHovered = useCampus((s) => s.setHoveredBuilding);
  const goBuilding = useCampus((s) => s.goBuilding);
  const { status } = useSiteStatus(p.def.url);
  const offline = status.state === 'unconfigured' || status.state === 'offline';

  const mats = useMemo<ShellMats>(
    () => ({
      facade: new THREE.MeshStandardMaterial({ color: '#dfe5ee', roughness: 0.62, metalness: 0.08, transparent: true }),
      glass: new THREE.MeshStandardMaterial({
        color: '#0b1324',
        roughness: 0.12,
        metalness: 0.85,
        emissive: new THREE.Color(p.def.color),
        emissiveIntensity: 0.12,
        transparent: true,
      }),
      accent: new THREE.MeshBasicMaterial({ color: new THREE.Color(p.def.color).multiplyScalar(2.4), toneMapped: false, transparent: true }),
    }),
    [p.def.color],
  );
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  // Grey out the glow of sites that are not connected, instead of faking "online".
  useEffect(() => {
    const c = new THREE.Color(offline ? '#64748b' : p.def.color).multiplyScalar(offline ? 1.2 : 2.4);
    mats.accent.color.copy(c);
  }, [offline, mats, p.def.color]);

  const shell = useRef<THREE.Group>(null);
  const opacity = useRef(1);
  useFrame((_, dt) => {
    const target = selected ? 0 : anySelected ? 0.14 : 1;
    const k = 1 - Math.exp(-dt * 5);
    opacity.current += (target - opacity.current) * k;
    const o = opacity.current;
    const solid = o > 0.98;
    for (const m of [mats.facade, mats.glass, mats.accent]) {
      m.opacity = o;
      m.depthWrite = solid;
    }
    if (shell.current) shell.current.visible = o > 0.01;
    const lift = hovered && !anySelected ? 1.04 : 1;
    if (shell.current) {
      const s = shell.current.scale.y + (lift - shell.current.scale.y) * k;
      shell.current.scale.set(1, s, 1);
    }
  });

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (useCampus.getState().flying) return;
    setHovered(id);
    document.body.style.cursor = 'pointer';
  };
  const onOut = () => {
    if (useCampus.getState().hoveredBuilding === id) setHovered(null);
    document.body.style.cursor = '';
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (useCampus.getState().flying) return;
    document.body.style.cursor = '';
    goBuilding(id);
  };

  return (
    <group position={[p.position[0], 0, p.position[1]]} rotation={[0, p.rotationY, 0]}>
      <mesh geometry={BOX} material={MAT.plinth} position={[0, 0.15, 0]} scale={[p.width + 2.4, 0.3, p.depth + 2.4]} receiveShadow raycast={noRay} />
      <mesh geometry={BOX} material={mats.accent} position={[0, 0.31, (p.depth + 2.4) / 2]} scale={[p.width + 2.4, 0.04, 0.08]} raycast={noRay} />

      <group ref={shell}>
        <Shell p={p} mats={mats} hovered={hovered && !anySelected} />
      </group>

      {/* Invisible hit volume: one cheap box per building instead of raycasting every part. */}
      {!selected && (
        <mesh geometry={BOX} position={[0, p.height / 2, 0]} scale={[p.width + 1, p.height + 1, p.depth + 1]} visible={false} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick} />
      )}

      {selected && <BuildingInterior p={p} />}

      <HoloSign p={p} status={status} visible={!anySelected} expanded={hovered} />
    </group>
  );
}
