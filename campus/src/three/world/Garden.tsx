'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { useDigest } from '@/lib/digest';
import { FONT_BOLD, FONT_MEDIUM, glow } from '../shared';
import { GARDEN } from './site';
import { addSnow } from './weather';

/**
 * The garden of messages: a round garden on the campus lawn (hedge ring, flower beds,
 * benches, a pergola) around a lit board that shows the morning digest as a system message.
 * Before the digest is unlocked it shows only that a message is waiting: the site is
 * public and nothing personal is ever drawn until the owner opens it with the passphrase.
 */

const noRay = () => null;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
const BLOOM = new THREE.IcosahedronGeometry(0.5, 0);
const tmp = new THREE.Object3D();

const M = {
  stone: addSnow(new THREE.MeshStandardMaterial({ color: '#d9d2c4', roughness: 0.85 }), 0.9),
  gravel: addSnow(new THREE.MeshStandardMaterial({ color: '#cbbfa8', roughness: 1 }), 1),
  hedge: addSnow(new THREE.MeshStandardMaterial({ color: '#2f5d34', roughness: 0.9 }), 0.7),
  steel: new THREE.MeshStandardMaterial({ color: '#2a303b', roughness: 0.35, metalness: 0.85 }),
  wood: addSnow(new THREE.MeshStandardMaterial({ color: '#8a5a33', roughness: 0.75 }), 0.8),
  screen: new THREE.MeshPhysicalMaterial({ color: '#06101c', roughness: 0.12, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 }),
  vine: addSnow(new THREE.MeshStandardMaterial({ color: '#3d7a3a', roughness: 0.85, flatShading: true }), 0.6),
};

function Batch({ geometry, material, items, colors }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: [number, number, number, number, number, number, number?][]; colors?: THREE.Color[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    items.forEach(([x, y, z, sx, sy, sz, ry], i) => {
      tmp.position.set(x, y, z);
      tmp.rotation.set(0, ry ?? (i * 1.7) % 6.28, 0);
      tmp.scale.set(sx, sy, sz);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
      if (colors) m.setColorAt(i, colors[i % colors.length]);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items, colors]);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow receiveShadow raycast={noRay} />;
}

function useGardenParts() {
  return useMemo(() => {
    const r = GARDEN.r;
    const hedges: [number, number, number, number, number, number, number?][] = [];
    const blooms: [number, number, number, number, number, number][] = [];
    // hedge ring with an opening in front (+z, towards the board's viewers)
    // short tangential segments, slightly overlapping, read as one clipped hedge
    for (let a = 0; a < Math.PI * 2; a += 0.09) {
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.42) continue;
      hedges.push([Math.sin(a) * r, 0.5, Math.cos(a) * r, r * 0.11, 1.0, 0.9, a]);
    }
    // two crescent flower beds inside the hedge
    let k = 0;
    for (let a = 0.6; a < Math.PI * 2 - 0.6; a += 0.07) {
      for (const rr of [r - 1.1, r - 1.6]) {
        const j = ((k++ * 2654435761) % 1000) / 1000;
        blooms.push([Math.sin(a) * (rr + j * 0.3), 0.22 + j * 0.12, Math.cos(a) * (rr + j * 0.3), 0.26, 0.22, 0.26]);
      }
    }
    return { hedges, blooms };
  }, []);
}

const BLOOM_COLORS = ['#f472b6', '#facc15', '#f8fafc', '#a78bfa', '#fb923c', '#60a5fa'].map((c) => new THREE.Color(c));

function Board() {
  const status = useDigest((s) => s.status);
  const data = useDigest((s) => s.data);
  const [hover, setHover] = useState(false);
  const urgent = data?.stats.urgent ?? 0;
  const tone = status === 'ready' ? (urgent > 0 ? '#fb7185' : '#34d399') : '#38bdf8';
  const frame = useMemo(() => glow(tone, hover ? 3.4 : 2.4), [tone, hover]);
  const beacon = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const b = beacon.current;
    if (!b) return;
    const pulse = status === 'ready' && urgent > 0 ? 0.75 + Math.sin(clock.elapsedTime * 4) * 0.25 : status === 'locked' ? 0.85 + Math.sin(clock.elapsedTime * 1.5) * 0.15 : 0.6;
    b.scale.setScalar(0.32 * pulse);
  });
  useEffect(() => () => {
    document.body.style.cursor = '';
  }, []);

  const lines: { text: string; size: number; color: string; font: string }[] = [];
  if (status === 'ready' && data) {
    lines.push({ text: `בוקר טוב · ${data.date_title}`, size: 0.17, color: '#f8fafc', font: FONT_BOLD });
    lines.push({ text: `${urgent} דחופים  ·  ${data.stats.received} מיילים  ·  ${data.stats.suspicious} חשודים`, size: 0.13, color: tone, font: FONT_BOLD });
    if (data.today_alert) lines.push({ text: `היום ב-${data.today_alert.time}: ${data.today_alert.title}`, size: 0.115, color: '#fcd34d', font: FONT_MEDIUM });
    data.urgent.slice(0, data.today_alert ? 2 : 3).forEach((u) => lines.push({ text: `• ${u.title}`, size: 0.105, color: '#e2e8f0', font: FONT_MEDIUM }));
    lines.push({ text: 'לחץ לדו״ח המלא', size: 0.095, color: '#94a3b8', font: FONT_MEDIUM });
  } else {
    lines.push({ text: 'הודעת מערכת', size: 0.2, color: '#f8fafc', font: FONT_BOLD });
    lines.push({ text: status === 'none' ? 'הדו״ח היומי יופיע כאן כל בוקר' : 'הדו״ח היומי מחכה לך', size: 0.13, color: tone, font: FONT_MEDIUM });
    lines.push({ text: status === 'none' ? '' : 'מוצפן · לחץ לפתיחה', size: 0.11, color: '#94a3b8', font: FONT_MEDIUM });
  }

  const W = 3.4;
  const H = 2.0;
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = '';
    useDigest.getState().setOpen(true);
  };
  return (
    <group position={[0, 0, -1.4]}>
      {/* stone base and two steel posts */}
      <mesh geometry={BOX} material={M.stone} position={[0, 0.3, 0]} scale={[W + 0.6, 0.6, 0.7]} castShadow receiveShadow raycast={noRay} />
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={BOX} material={M.steel} position={[s * (W / 2 + 0.12), 1.75, 0]} scale={[0.14, 2.6, 0.14]} castShadow raycast={noRay} />
      ))}
      {/* the screen: dark glass in a lit frame */}
      <mesh geometry={BOX} material={frame} position={[0, 1.95, 0]} scale={[W + 0.1, H + 0.1, 0.06]} raycast={noRay} />
      <mesh geometry={BOX} material={M.screen} position={[0, 1.95, 0.02]} scale={[W, H, 0.07]} castShadow raycast={noRay} />
      <group position={[0, 1.95 + H / 2 - 0.32, 0.07]}>
        {(() => {
          let y = 0;
          return lines.map((l, i) => {
            const el = (
              <Text key={i} font={l.font} fontSize={l.size} direction="rtl" anchorX="center" anchorY="top" maxWidth={W - 0.3} textAlign="center" position={[0, y, 0]} color={l.color} raycast={noRay}>
                {l.text}
              </Text>
            );
            y -= l.size * 1.75 + (i === 0 ? 0.08 : 0);
            return el;
          });
        })()}
      </group>
      {/* status beacon */}
      <mesh ref={beacon} geometry={new THREE.SphereGeometry(1, 20, 12)} material={glow(tone, 3)} position={[0, 3.35, 0]} raycast={noRay} />
      {/* click target */}
      <mesh
        geometry={BOX}
        position={[0, 1.9, 0.2]}
        scale={[W + 0.6, 3.4, 1]}
        visible={false}
        onClick={onClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = '';
        }}
      />
    </group>
  );
}

/** Pergola over the board, with climbing plants on its beams. */
function Pergola() {
  const posts: [number, number][] = [
    [-2.6, -2.4],
    [2.6, -2.4],
    [-2.6, 0.2],
    [2.6, 0.2],
  ];
  return (
    <group>
      {posts.map(([x, z], i) => (
        <mesh key={i} geometry={BOX} material={M.wood} position={[x, 1.6, z]} scale={[0.18, 3.2, 0.18]} castShadow raycast={noRay} />
      ))}
      {[-2.6, 2.6].map((x) => (
        <mesh key={x} geometry={BOX} material={M.wood} position={[x, 3.25, -1.1]} scale={[0.2, 0.22, 3.2]} castShadow raycast={noRay} />
      ))}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} geometry={BOX} material={M.wood} position={[-2.8 + i * 0.7, 3.42, -1.1]} scale={[0.1, 0.12, 3.4]} castShadow raycast={noRay} />
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <mesh key={`v${i}`} geometry={BLOOM} material={M.vine} position={[-2.7 + (i % 7) * 0.9, 3.55, -2.2 + Math.floor(i / 7) * 2.1]} scale={[0.9, 0.35, 0.8]} castShadow raycast={noRay} />
      ))}
    </group>
  );
}

export default function Garden() {
  const { hedges, blooms } = useGardenParts();
  return (
    <group position={[GARDEN.x, 0, GARDEN.z]} rotation={[0, GARDEN.face, 0]}>
      <mesh material={M.gravel} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={noRay}>
        <circleGeometry args={[GARDEN.r + 0.6, 48]} />
      </mesh>
      <mesh geometry={CYL} material={M.stone} position={[0, 0.05, 0]} scale={[GARDEN.r * 2 + 1.4, 0.06, GARDEN.r * 2 + 1.4]} receiveShadow raycast={noRay} />
      <Batch geometry={BOX} material={M.hedge} items={hedges} />
      <Batch geometry={BLOOM} material={new THREE.MeshStandardMaterial({ roughness: 0.6 })} items={blooms} colors={BLOOM_COLORS} />
      {/* two benches facing the board */}
      {[-1.6, 1.6].map((x) => (
        <group key={x} position={[x, 0, 2.6]} rotation={[0, Math.PI + (x > 0 ? 0.25 : -0.25), 0]}>
          <mesh geometry={BOX} material={M.wood} position={[0, 0.48, 0]} scale={[1.7, 0.08, 0.48]} castShadow raycast={noRay} />
          <mesh geometry={BOX} material={M.wood} position={[0, 0.8, -0.22]} scale={[1.7, 0.4, 0.06]} castShadow raycast={noRay} />
          <mesh geometry={BOX} material={M.steel} position={[0, 0.24, 0]} scale={[1.5, 0.46, 0.4]} raycast={noRay} />
        </group>
      ))}
      <Pergola />
      <Board />
    </group>
  );
}
