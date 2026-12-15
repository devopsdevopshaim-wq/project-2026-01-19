'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Select } from '@react-three/postprocessing';
import type { PlacedBuilding } from '@/lib/layout';
import { useCampus } from '@/store/useCampus';
import { useSiteStatus } from '@/lib/status';
import { BOX, MAT } from './shared';
import { createKit, disposeKit, setKitOpacity } from './materials';
import Architecture from './architecture';
import { useFacadeMaterial } from './district/facade';
import HoloSign from './HoloSign';
import BuildingInterior from './BuildingInterior';
import CampusEntry from './CampusEntry';

const noRay = () => null;

export default function Building({ p }: { p: PlacedBuilding }) {
  const id = p.def.id;
  const selected = useCampus((s) => s.buildingId === id);
  const anySelected = useCampus((s) => s.buildingId !== null);
  const hovered = useCampus((s) => s.hoveredBuilding === id);
  const quality = useCampus((s) => s.quality);
  const setHovered = useCampus((s) => s.setHoveredBuilding);
  const startEntry = useCampus((s) => s.startEntry);
  // walking in (first person): the lobby set takes over from the shell once past the door
  const entering = useCampus((s) => s.entry?.building === id);
  const [inside, setInside] = useState(false);
  const insideRef = useRef(false);
  insideRef.current = inside && entering;
  const { status } = useSiteStatus(p.def.url);
  const offline = status.state === 'unconfigured' || status.state === 'offline' || status.state === 'fault';

  const kit = useMemo(() => createKit(p.def.color, quality === 'high'), [p.def.color, quality]);
  // photographed curtain-wall façade for the office volumes (shared textures, loaded with the scene)
  const photo = useFacadeMaterial('modern');
  kit.photo = photo;
  const glassBase = useMemo(() => ({ glass: kit.glass.opacity }), [kit]);
  useEffect(() => () => disposeKit(kit), [kit]);

  // Sites without a URL (or unreachable) get grey trims instead of a fake "online" glow.
  useEffect(() => {
    const c = new THREE.Color(offline ? '#7c8aa0' : p.def.color).multiplyScalar(offline ? 1.1 : 2.6);
    kit.accent.color.copy(c);
  }, [offline, kit, p.def.color]);

  const shell = useRef<THREE.Group>(null);
  const opacity = useRef(1);
  const applied = useRef(-1);
  useFrame((_, dt) => {
    const target = selected ? 0 : anySelected ? 0.16 : 1;
    const k = 1 - Math.exp(-dt * 5);
    opacity.current += (target - opacity.current) * k;
    if (Math.abs(target - opacity.current) < 0.002) opacity.current = target;
    const o = opacity.current;
    if (o !== applied.current) {
      setKitOpacity(kit, glassBase, o);
      applied.current = o;
    }
    if (shell.current) {
      shell.current.visible = o > 0.01 && !insideRef.current;
      const lift = hovered && !anySelected ? 1.025 : 1;
      const s = shell.current.scale.y + (lift - shell.current.scale.y) * k;
      shell.current.scale.set(1, s, 1);
    }
  });
  // A new kit starts fully opaque: force the next frame to re-apply the current fade.
  useEffect(() => {
    applied.current = -1;
  }, [kit]);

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
    const st = useCampus.getState();
    if (st.flying || st.entry || st.visit) return;
    document.body.style.cursor = '';
    startEntry(id);
  };

  const pw = p.width + 3;
  const pd = p.depth + 3;

  return (
    <group position={[p.position[0], 0, p.position[1]]} rotation={[0, p.rotationY, 0]}>
      {/* stepped stone plinth with a lit front edge */}
      <mesh geometry={BOX} material={MAT.plinth} position={[0, 0.09, 0]} scale={[pw + 1.2, 0.18, pd + 1.2]} receiveShadow raycast={noRay} />
      <mesh geometry={BOX} material={MAT.plinth} position={[0, 0.2, 0]} scale={[pw, 0.2, pd]} receiveShadow castShadow raycast={noRay} />
      <mesh geometry={BOX} material={kit.accent} position={[0, 0.31, pd / 2]} scale={[pw, 0.03, 0.06]} raycast={noRay} />

      <Select enabled={hovered && !anySelected}>
        <group ref={shell}>
          <Architecture p={p} kit={kit} />
        </group>
      </Select>

      {/* One cheap hit volume per building instead of raycasting every part. */}
      {!selected && !entering && (
        <mesh geometry={BOX} position={[0, p.height / 2, 0]} scale={[pw, p.height + 1, pd]} visible={false} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick} />
      )}

      {selected && <BuildingInterior p={p} />}

      <HoloSign p={p} status={status} visible={!anySelected && !entering} expanded={hovered} />

      {entering && (
        <Suspense fallback={null}>
          <CampusEntry p={p} onInside={setInside} />
        </Suspense>
      )}
    </group>
  );
}
