'use client';
import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Billboard, Text } from '@react-three/drei';
import type { PlacedBuilding } from '@/lib/layout';
import { STATUS_COLOR, STATUS_LABEL, type SiteStatus } from '@/lib/status';
import { FONT_BOLD, FONT_MEDIUM, PLANE } from './shared';

const panelMat = new THREE.MeshBasicMaterial({ color: '#070d1a', transparent: true, opacity: 0.78, depthWrite: false });
const noRay = () => null;

function statusText(s: SiteStatus) {
  if (s.state === 'online') return `${STATUS_LABEL.online} · ${s.ms}ms`;
  return STATUS_LABEL[s.state];
}

/** Floating holographic sign above a building: name, live status, and (on hover) the tagline. */
export default function HoloSign({
  p,
  status,
  visible,
  expanded,
}: {
  p: PlacedBuilding;
  status: SiteStatus;
  visible: boolean;
  expanded: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const dot = useRef<THREE.Mesh>(null);
  const top = p.height + (p.def.archetype === 'spire' ? 5 : 4.5);
  // SPIDER's sign floats in front of the podium, below the tower floors
  const zOff = p.def.archetype === 'spire' ? p.depth / 2 + 2.5 : 0;

  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const target = visible ? (expanded ? 1.12 : 1) : 0.001;
    const s = g.scale.x + (target - g.scale.x) * (1 - Math.exp(-dt * 8));
    g.scale.setScalar(s);
    g.visible = s > 0.01;
    g.position.y = top + Math.sin(clock.elapsedTime * 1.2 + p.index) * 0.25;
    if (dot.current) dot.current.scale.setScalar(0.42 + Math.sin(clock.elapsedTime * 3) * 0.06);
  });

  const color = STATUS_COLOR[status.state];
  const width = 15;
  const height = expanded ? 5.3 : 3.6;

  return (
    <group ref={group} position={[0, top, zOff]}>
      <Billboard>
        <mesh geometry={PLANE} material={panelMat} position={[0, -height / 2 + 1.4, -0.02]} scale={[width, height, 1]} raycast={noRay} />
        <mesh position={[0, 1.4, -0.01]} raycast={noRay}>
          <planeGeometry args={[width, 0.12]} />
          <meshBasicMaterial color={new THREE.Color(p.def.color).multiplyScalar(2.5)} toneMapped={false} />
        </mesh>
        <Text font={FONT_BOLD} fontSize={1.45} direction="rtl" anchorX="center" anchorY="middle" position={[0, 0.3, 0]} color="#f8fafc" maxWidth={width - 1} raycast={noRay}>
          {p.def.name}
        </Text>
        <group position={[0, -1.15, 0]}>
          <mesh ref={dot} position={[3.9, 0, 0]} raycast={noRay}>
            <circleGeometry args={[0.5, 24]} />
            <meshBasicMaterial color={new THREE.Color(color).multiplyScalar(2)} toneMapped={false} />
          </mesh>
          <Text font={FONT_MEDIUM} fontSize={0.8} direction="rtl" anchorX="right" anchorY="middle" position={[3.1, 0, 0]} color={color} raycast={noRay}>
            {statusText(status)}
          </Text>
        </group>
        {expanded && (
          <Text
            font={FONT_MEDIUM}
            fontSize={0.72}
            direction="rtl"
            textAlign="center"
            anchorX="center"
            anchorY="top"
            position={[0, -2.1, 0]}
            color="#cbd5e1"
            maxWidth={width - 1.6}
            raycast={noRay}
          >
            {p.def.tagline}
          </Text>
        )}
      </Billboard>
    </group>
  );
}
