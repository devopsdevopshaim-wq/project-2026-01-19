'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { canEmbed, floors } from '@/data/floors';
import { DB, levelY, type District } from '@/data/districts';
import { useCampus } from '@/store/useCampus';
import { BOX, FONT_BOLD } from '../shared';

/**
 * Entering a site in first person, like a person entering an apartment building:
 * walk up to the glass entrance (it slides open), cross the marble lobby, call the lift, step in
 * and turn round, the doors close, the cab rises with the floor display counting, the doors open
 * on the floor's corridor, walk to the apartment door with the site's name on it, it opens onto
 * daylight and the site opens. Every surface on the way is real geometry inside the tower.
 *
 * Local space of the building: front +z, ground (plinth top) at DB.base. Nothing here is drawn
 * unless a visit to this building is in progress.
 */

const noRay = () => null;
const EYE = 1.62;
const WALK = 1.45; // m/s, an unhurried walk

/* ─────────────────────────────── layout ─────────────────────────────── */

export interface WalkLayout {
  W: number;
  D: number;
  doorX: number;
}

/** Shared plan of the ground floor and of every typical floor. */
function plan(l: WalkLayout) {
  const { W, D, doorX } = l;
  const zf = D / 2 - 0.35; // entrance line (glass front)
  const zb = -D / 2 + 3.4; // lobby back wall = lift doors = corridor back wall
  const eX = Math.min(1.6, W / 2 - 3); // our lift; its twin is mirrored at -eX
  const xl = -W / 2 + 0.9;
  const xr = W / 2 - 0.9;
  const corrD = 2.2; // corridor width (z)
  const aptX = eX - 4.4; // the apartment door, on the corridor's front wall
  return { W, D, doorX, zf, zb, eX, xl, xr, corrD, aptX, cabD: 2.1, cabW: 2.2, doorW: 1.2, doorH: 2.25 };
}
type Plan = ReturnType<typeof plan>;

/* ─────────────────────────────── materials ─────────────────────────────── */

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, repeat: [number, number], srgb = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function rand(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Polished marble tiles, wood panelling, corridor carpet: drawn once, shared by every building. */
function makeMaterials() {
  const r = rand(7);
  const marble = canvasTex(
    1024,
    (g, s) => {
      g.fillStyle = '#e9e5de';
      g.fillRect(0, 0, s, s);
      // soft grey veins
      for (let i = 0; i < 46; i++) {
        g.strokeStyle = `rgba(${120 + r() * 40},${118 + r() * 40},${115 + r() * 40},${0.08 + r() * 0.16})`;
        g.lineWidth = 0.6 + r() * 2.6;
        g.beginPath();
        let x = r() * s;
        let y = r() * s;
        g.moveTo(x, y);
        for (let k = 0; k < 9; k++) {
          x += (r() - 0.3) * 140;
          y += (r() - 0.5) * 90;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      // 4 × 4 tiles with fine grout
      g.strokeStyle = 'rgba(80,76,70,0.35)';
      g.lineWidth = 2;
      for (let i = 0; i <= 4; i++) {
        g.beginPath();
        g.moveTo((i * s) / 4, 0);
        g.lineTo((i * s) / 4, s);
        g.moveTo(0, (i * s) / 4);
        g.lineTo(s, (i * s) / 4);
        g.stroke();
      }
    },
    [3, 3],
  );
  const wood = canvasTex(
    512,
    (g, s) => {
      g.fillStyle = '#7a4e2e';
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 220; i++) {
        const y = r() * s;
        g.strokeStyle = `rgba(${40 + r() * 60},${22 + r() * 30},${10 + r() * 16},${0.15 + r() * 0.25})`;
        g.lineWidth = 0.5 + r() * 2;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(s * 0.3, y + (r() - 0.5) * 10, s * 0.7, y + (r() - 0.5) * 10, s, y);
        g.stroke();
      }
      // vertical panel joints
      g.fillStyle = 'rgba(25,14,8,0.55)';
      for (let i = 0; i < 4; i++) g.fillRect((i * s) / 4, 0, 3, s);
    },
    [1, 1],
  );
  wood.rotation = Math.PI / 2;
  const carpet = canvasTex(
    256,
    (g, s) => {
      g.fillStyle = '#3a4150';
      g.fillRect(0, 0, s, s);
      const img = g.getImageData(0, 0, s, s);
      for (let i = 0; i < img.data.length; i += 4) {
        const n = (r() - 0.5) * 26;
        img.data[i] += n;
        img.data[i + 1] += n;
        img.data[i + 2] += n;
      }
      g.putImageData(img, 0, 0);
      g.strokeStyle = 'rgba(190,160,110,0.35)';
      g.lineWidth = 6;
      g.strokeRect(14, 14, s - 28, s - 28);
    },
    [6, 1],
  );
  const lit = (c: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
  // Interiors are shut off from the sun by the tower: a little emissive stands in for the ceiling lights.
  const std = (p: THREE.MeshStandardMaterialParameters, glow = 0.32) => {
    const m = new THREE.MeshStandardMaterial(p);
    m.emissive = new THREE.Color(p.color ?? '#ffffff').multiplyScalar(glow);
    if (p.map) m.emissiveMap = p.map;
    return m;
  };
  return {
    marble: std({ map: marble, color: '#d9d3c9', roughness: 0.16, metalness: 0, envMapIntensity: 0.6 }, 0.16),
    wood: std({ map: wood, color: '#ffffff', roughness: 0.55 }, 0.3),
    plaster: std({ color: '#e6e1d7', roughness: 0.92 }, 0.4),
    corridorWall: std({ color: '#d9d2c4', roughness: 0.9 }, 0.38),
    carpet: std({ map: carpet, roughness: 1 }, 0.35),
    steel: new THREE.MeshStandardMaterial({ color: '#c3c8cf', roughness: 0.28, metalness: 0.92, emissive: '#2a2e33' }),
    darkSteel: new THREE.MeshStandardMaterial({ color: '#3a3f47', roughness: 0.35, metalness: 0.85 }),
    mirror: new THREE.MeshStandardMaterial({ color: '#8f8a80', roughness: 0.3, metalness: 0.9, envMapIntensity: 0.35, emissive: '#2a2622' }),
    stone: std({ color: '#cfc8bb', roughness: 0.35 }, 0.32),
    door: std({ color: '#4a2f1d', roughness: 0.45 }, 0.22),
    frame: std({ color: '#2b2621', roughness: 0.5 }, 0.15),
    brass: new THREE.MeshStandardMaterial({ color: '#d4b26a', roughness: 0.25, metalness: 1, emissive: '#3a2a10' }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#dbeafe', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
    light: lit('#fff3dc', 2.2),
    daylight: lit('#fffaf0', 3.2),
    display: lit('#ff9a3c', 2.4),
    leaf: std({ color: '#3d6b2f', roughness: 0.8, flatShading: true }, 0.2),
    pot: std({ color: '#2f2f33', roughness: 0.6 }, 0.15),
    sofa: std({ color: '#55606e', roughness: 0.95 }, 0.2),
  };
}
type Mats = ReturnType<typeof makeMaterials>;
let shared: Mats | null = null;
const mats = () => (shared ??= makeMaterials());

const LEAF = new THREE.IcosahedronGeometry(0.5, 1);

function B({ m, p, s, r }: { m: THREE.Material; p: [number, number, number]; s: [number, number, number]; r?: [number, number, number] }) {
  return <mesh geometry={BOX} material={m} position={p} scale={s} rotation={r} castShadow receiveShadow raycast={noRay} />;
}

function Plant({ x, y, z, h = 1.4 }: { x: number; y: number; z: number; h?: number }) {
  const M = mats();
  return (
    <group position={[x, y, z]}>
      <B m={M.pot} p={[0, 0.3, 0]} s={[0.55, 0.6, 0.55]} />
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} geometry={LEAF} material={M.leaf} position={[Math.sin(i * 2.4) * 0.22, 0.75 + i * (h / 6), Math.cos(i * 2.4) * 0.22]} scale={0.55 - i * 0.05} raycast={noRay} />
      ))}
    </group>
  );
}

/* ─────────────────────────────── the set ─────────────────────────────── */

interface Doors {
  lobbyL: THREE.Mesh | null;
  lobbyR: THREE.Mesh | null;
  liftL: THREE.Mesh | null;
  liftR: THREE.Mesh | null;
  cab: THREE.Group | null;
  cabL: THREE.Mesh | null;
  cabR: THREE.Mesh | null;
  landL: THREE.Mesh | null;
  landR: THREE.Mesh | null;
  apt: THREE.Group | null;
}

/** A wall along x at depth z with a doorway [cx ± w/2] × [0, h], from y0 to y1. */
function WallWithDoor({ m, x0, x1, z, y0, y1, cx, w, h, t = 0.16 }: { m: THREE.Material; x0: number; x1: number; z: number; y0: number; y1: number; cx: number; w: number; h: number; t?: number }) {
  const a = cx - w / 2;
  const b = cx + w / 2;
  return (
    <group>
      <B m={m} p={[(x0 + a) / 2, (y0 + y1) / 2, z]} s={[a - x0, y1 - y0, t]} />
      <B m={m} p={[(b + x1) / 2, (y0 + y1) / 2, z]} s={[x1 - b, y1 - y0, t]} />
      <B m={m} p={[cx, (y0 + h + y1) / 2, z]} s={[w, y1 - y0 - h, t]} />
    </group>
  );
}

/** Brushed-steel lift portal with two sliding leaves and a floor display above. */
function LiftPortal({ P, x, y, z, refs, display, dir = 1 }: { P: Plan; x: number; y: number; z: number; refs?: [(m: THREE.Mesh | null) => void, (m: THREE.Mesh | null) => void]; display?: string; dir?: 1 | -1 }) {
  const M = mats();
  const w = P.doorW;
  return (
    <group position={[x, y, z]}>
      <B m={M.steel} p={[-w / 2 - 0.08, P.doorH / 2, dir * 0.05]} s={[0.16, P.doorH + 0.1, 0.12]} />
      <B m={M.steel} p={[w / 2 + 0.08, P.doorH / 2, dir * 0.05]} s={[0.16, P.doorH + 0.1, 0.12]} />
      <B m={M.steel} p={[0, P.doorH + 0.08, dir * 0.05]} s={[w + 0.32, 0.16, 0.12]} />
      <mesh ref={refs?.[0]} geometry={BOX} material={M.steel} position={[-w / 4, P.doorH / 2, dir * 0.02]} scale={[w / 2, P.doorH, 0.04]} raycast={noRay} />
      <mesh ref={refs?.[1]} geometry={BOX} material={M.steel} position={[w / 4, P.doorH / 2, dir * 0.02]} scale={[w / 2, P.doorH, 0.04]} raycast={noRay} />
      {display !== undefined && (
        <group position={[0, P.doorH + 0.42, dir * 0.03]} rotation={[0, dir === 1 ? 0 : Math.PI, 0]}>
          <B m={M.darkSteel} p={[0, 0, -0.01]} s={[0.5, 0.28, 0.02]} />
          <Text font={FONT_BOLD} fontSize={0.2} anchorX="center" anchorY="middle" position={[0, 0, 0.005]} material={M.display} raycast={noRay}>
            {display}
          </Text>
        </group>
      )}
      {/* call button */}
      <group position={[w / 2 + 0.38, 1.15, dir * 0.03]}>
        <B m={M.steel} p={[0, 0, 0]} s={[0.12, 0.22, 0.02]} />
        <mesh geometry={BOX} material={M.display} position={[0, 0.03, dir * 0.015]} scale={[0.05, 0.05, 0.01]} raycast={noRay} />
      </group>
    </group>
  );
}

function Lobby({ P, name, refs, level }: { P: Plan; name: string; refs: React.MutableRefObject<Doors>; level: string }) {
  const M = mats();
  const y0 = DB.base;
  const ceil = y0 + DB.lobbyH - 0.35;
  const { xl, xr, zf, zb, eX, doorX } = P;
  const midZ = (zf + zb) / 2;
  const lights = useMemo(() => {
    const out: [number, number][] = [];
    for (let x = xl + 1.6; x < xr - 1; x += 2.6) for (let z = zb + 1.4; z < zf - 0.8; z += 2.4) out.push([x, z]);
    return out;
  }, [xl, xr, zb, zf]);
  return (
    <group>
      {/* marble floor, plaster ceiling with light panels */}
      <mesh geometry={BOX} material={M.marble} position={[(xl + xr) / 2, y0 + 0.01, midZ]} scale={[xr - xl, 0.02, zf - zb]} receiveShadow raycast={noRay} />
      <B m={M.plaster} p={[(xl + xr) / 2, ceil + 0.05, midZ]} s={[xr - xl, 0.1, zf - zb]} />
      {lights.map(([x, z], i) => (
        <mesh key={i} geometry={BOX} material={M.light} position={[x, ceil - 0.01, z]} scale={[1.1, 0.02, 0.5]} raycast={noRay} />
      ))}
      {/* glass front with the entrance, glass sides */}
      <WallWithDoor m={M.glass} x0={xl} x1={xr} z={zf} y0={y0} y1={ceil} cx={doorX} w={2.7} h={2.85} t={0.03} />
      <B m={M.glass} p={[xl, (y0 + ceil) / 2, midZ]} s={[0.03, ceil - y0, zf - zb]} />
      <B m={M.glass} p={[xr, (y0 + ceil) / 2, midZ]} s={[0.03, ceil - y0, zf - zb]} />
      {/* entrance: frame and two sliding glass leaves */}
      <group position={[doorX, y0, zf]}>
        <B m={M.darkSteel} p={[0, 2.92, 0]} s={[2.9, 0.14, 0.14]} />
        <B m={M.darkSteel} p={[1.42, 1.45, 0]} s={[0.1, 2.9, 0.14]} />
        <B m={M.darkSteel} p={[-1.42, 1.45, 0]} s={[0.1, 2.9, 0.14]} />
        <mesh ref={(m) => void (refs.current.lobbyL = m)} geometry={BOX} material={M.glass} position={[-0.68, 1.42, 0.04]} scale={[1.34, 2.8, 0.03]} raycast={noRay} />
        <mesh ref={(m) => void (refs.current.lobbyR = m)} geometry={BOX} material={M.glass} position={[0.68, 1.42, 0.04]} scale={[1.34, 2.8, 0.03]} raycast={noRay} />
        {/* entrance mat */}
        <B m={M.carpet} p={[0, 0.015, -1.2]} s={[2.4, 0.01, 1.6]} />
      </group>
      {/* back wall: walnut panelling around the two lifts, the building's name above */}
      <WallWithDoor m={M.wood} x0={xl} x1={-eX + P.doorW / 2 + 0.2} z={zb} y0={y0} y1={ceil} cx={-eX} w={P.doorW} h={P.doorH} />
      <WallWithDoor m={M.wood} x0={-eX + P.doorW / 2 + 0.2} x1={xr} z={zb} y0={y0} y1={ceil} cx={eX} w={P.doorW} h={P.doorH} />
      <LiftPortal P={P} x={eX} y={y0} z={zb + 0.08} refs={[(m) => void (refs.current.liftL = m), (m) => void (refs.current.liftR = m)]} display={level} />
      <LiftPortal P={P} x={-eX} y={y0} z={zb + 0.08} display="0" />
      <Text font={FONT_BOLD} fontSize={0.42} direction="rtl" anchorX="center" anchorY="middle" position={[0, y0 + 3.55, zb + 0.1]} material={M.brass} raycast={noRay}>
        {name}
      </Text>
      {/* reception desk with a stone top, a bench and plants */}
      <group position={[xl + 2.4, y0, midZ + 0.6]}>
        <B m={M.wood} p={[0, 0.55, 0]} s={[0.7, 1.1, 3.2]} />
        <B m={M.stone} p={[0.05, 1.13, 0]} s={[0.9, 0.06, 3.4]} />
        <mesh geometry={BOX} material={M.light} position={[0.36, 0.25, 0]} scale={[0.01, 0.05, 3.1]} raycast={noRay} />
      </group>
      <group position={[xr - 1.0, y0, midZ - 0.4]}>
        <B m={M.sofa} p={[0, 0.25, 0]} s={[0.8, 0.5, 2.6]} />
        <B m={M.sofa} p={[0.32, 0.65, 0]} s={[0.18, 0.5, 2.6]} />
      </group>
      <Plant x={xl + 0.6} y={y0} z={zf - 0.7} />
      <Plant x={xr - 0.6} y={y0} z={zb + 0.7} h={1.7} />
      <Plant x={xl + 0.6} y={y0} z={zb + 0.7} h={1.7} />
    </group>
  );
}

/** The lift cab: mirror, walnut walls, handrail, lit ceiling, button panel with the floor display. */
function Cab({ P, refs, level }: { P: Plan; refs: React.MutableRefObject<Doors>; level: string }) {
  const M = mats();
  const { cabW: w, cabD: dd, doorW } = P;
  const h = 2.5;
  return (
    <group ref={(g) => void (refs.current.cab = g)} position={[P.eX, DB.base, P.zb - dd / 2 - 0.1]}>
      <B m={M.marble} p={[0, 0.02, 0]} s={[w, 0.04, dd]} />
      <B m={M.plaster} p={[0, h + 0.05, 0]} s={[w, 0.1, dd]} />
      <mesh geometry={BOX} material={M.light} position={[0, h - 0.01, 0]} scale={[w - 0.5, 0.02, dd - 0.5]} raycast={noRay} />
      <B m={M.mirror} p={[0, h / 2 + 0.2, -dd / 2]} s={[w, h - 0.4, 0.04]} />
      <B m={M.wood} p={[0, 0.2, -dd / 2]} s={[w, 0.4, 0.05]} />
      <B m={M.wood} p={[-w / 2, h / 2, 0]} s={[0.05, h, dd]} />
      <B m={M.wood} p={[w / 2, h / 2, 0]} s={[0.05, h, dd]} />
      <B m={M.brass} p={[0, 0.95, -dd / 2 + 0.07]} s={[w - 0.3, 0.04, 0.04]} />
      {/* front wall around the door */}
      <WallWithDoor m={M.steel} x0={-w / 2} x1={w / 2} z={dd / 2} y0={0} y1={h} cx={0} w={doorW} h={P.doorH} t={0.06} />
      <mesh ref={(m) => void (refs.current.cabL = m)} geometry={BOX} material={M.steel} position={[-doorW / 4, P.doorH / 2, dd / 2 - 0.06]} scale={[doorW / 2, P.doorH, 0.03]} raycast={noRay} />
      <mesh ref={(m) => void (refs.current.cabR = m)} geometry={BOX} material={M.steel} position={[doorW / 4, P.doorH / 2, dd / 2 - 0.06]} scale={[doorW / 2, P.doorH, 0.03]} raycast={noRay} />
      {/* button panel beside the door (inside, facing the back) */}
      <group position={[w / 2 - 0.35, 1.3, dd / 2 - 0.05]} rotation={[0, Math.PI, 0]}>
        <B m={M.darkSteel} p={[0, 0, 0]} s={[0.3, 0.9, 0.02]} />
        <Text font={FONT_BOLD} fontSize={0.13} anchorX="center" anchorY="middle" position={[0, 0.33, 0.015]} material={M.display} raycast={noRay}>
          {level}
        </Text>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} geometry={BOX} material={i === 7 ? M.display : M.steel} position={[(i % 2) * 0.12 - 0.06, 0.15 - Math.floor(i / 2) * 0.12, 0.015]} scale={[0.07, 0.07, 0.01]} raycast={noRay} />
        ))}
      </group>
    </group>
  );
}

/** The floor's corridor: carpet, lit ceiling, neighbours' doors and the site's apartment door. */
function Corridor({ P, y, f, refs, level }: { P: Plan; y: number; f: WalkDest; refs: React.MutableRefObject<Doors>; level: string }) {
  const M = mats();
  const { xl, xr, zb, corrD, eX, aptX } = P;
  const zc = zb + corrD;
  const h = 2.7;
  const plaque = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(f.color).multiplyScalar(1.6), toneMapped: false }), [f.color]);
  useEffect(() => () => plaque.dispose(), [plaque]);
  const neighbours = [aptX + 3.2, aptX - 2.6].filter((x) => x > xl + 1 && x < xr - 1 && Math.abs(x - aptX) > 1.5);
  return (
    <group position={[0, y, 0]}>
      <mesh geometry={BOX} material={M.carpet} position={[(xl + xr) / 2, 0.01, zb + corrD / 2]} scale={[xr - xl, 0.02, corrD]} receiveShadow raycast={noRay} />
      <B m={M.plaster} p={[(xl + xr) / 2, h + 0.05, zb + corrD / 2]} s={[xr - xl, 0.1, corrD]} />
      {Array.from({ length: Math.floor((xr - xl) / 2.4) }, (_, i) => (
        <mesh key={i} geometry={BOX} material={M.light} position={[xl + 1.2 + i * 2.4, h - 0.01, zb + corrD / 2]} scale={[0.5, 0.02, 0.5]} raycast={noRay} />
      ))}
      {/* back wall with the lift, front wall with the apartment doors, end walls */}
      <WallWithDoor m={M.corridorWall} x0={xl} x1={xr} z={zb} y0={0} y1={h} cx={eX} w={P.doorW} h={P.doorH} />
      <LiftPortal P={P} x={eX} y={0} z={zb + 0.08} refs={[(m) => void (refs.current.landL = m), (m) => void (refs.current.landR = m)]} display={level} />
      <WallWithDoor m={M.corridorWall} x0={xl} x1={xr} z={zc} y0={0} y1={h} cx={aptX} w={1.0} h={2.15} />
      <B m={M.corridorWall} p={[xl, h / 2, zb + corrD / 2]} s={[0.16, h, corrD]} />
      <B m={M.corridorWall} p={[xr, h / 2, zb + corrD / 2]} s={[0.16, h, corrD]} />
      {/* a window at the far end: daylight */}
      <mesh geometry={BOX} material={M.daylight} position={[xl + 0.09, 1.5, zb + corrD / 2]} scale={[0.01, 1.4, 1.1]} raycast={noRay} />
      <B m={M.frame} p={[xl + 0.1, 1.5, zb + corrD / 2]} s={[0.04, 1.5, 0.08]} />
      <Plant x={xr - 0.5} y={0} z={zb + 0.5} h={1.2} />
      {/* skirting */}
      <B m={M.wood} p={[(xl + xr) / 2, 0.06, zb + 0.09]} s={[xr - xl, 0.12, 0.02]} />
      {neighbours.map((x, i) => (
        <group key={i} position={[x, 0, zc - 0.09]}>
          <B m={M.frame} p={[0, 1.1, 0]} s={[1.1, 2.25, 0.04]} />
          <B m={M.door} p={[0, 1.07, -0.02]} s={[0.95, 2.12, 0.04]} />
          <B m={M.brass} p={[0.36, 1.05, -0.06]} s={[0.12, 0.03, 0.04]} />
        </group>
      ))}
      {/* the site's door: frame, plaque with the floor number and the site's name */}
      <group position={[aptX, 0, zc]}>
        <B m={M.frame} p={[-0.56, 1.1, -0.06]} s={[0.1, 2.25, 0.12]} />
        <B m={M.frame} p={[0.56, 1.1, -0.06]} s={[0.1, 2.25, 0.12]} />
        <B m={M.frame} p={[0, 2.2, -0.06]} s={[1.22, 0.1, 0.12]} />
        {/* hinge on the left (seen from the corridor): the leaf swings into the apartment */}
        <group ref={(g) => void (refs.current.apt = g)} position={[0.5, 0, 0]}>
          <B m={M.door} p={[-0.5, 1.07, 0]} s={[1.0, 2.14, 0.05]} />
          <B m={M.brass} p={[-0.88, 1.05, -0.05]} s={[0.14, 0.03, 0.05]} />
          <B m={M.brass} p={[-0.5, 1.55, -0.03]} s={[0.04, 0.04, 0.02]} />
        </group>
        <group position={[0, 2.5, -0.1]} rotation={[0, Math.PI, 0]}>
          <mesh geometry={BOX} material={plaque} position={[0, 0, -0.01]} scale={[1.9, 0.36, 0.02]} raycast={noRay} />
          <Text font={FONT_BOLD} fontSize={0.16} direction="rtl" anchorX="center" anchorY="middle" maxWidth={1.8} position={[0, 0, 0.005]} color="#0b1220" raycast={noRay}>
            {`${f.number} · ${f.title}`}
          </Text>
        </group>
        {/* behind the door: a bright apartment, the site's colour in the light */}
        <mesh geometry={BOX} material={M.daylight} position={[0, 1.4, 1.6]} scale={[3, 2.8, 0.02]} raycast={noRay} />
        <mesh geometry={BOX} material={plaque} position={[0, 0.02, 0.8]} scale={[1.6, 0.01, 1.4]} raycast={noRay} />
        <B m={M.plaster} p={[-1.5, 1.4, 0.8]} s={[0.05, 2.8, 1.6]} />
        <B m={M.plaster} p={[1.5, 1.4, 0.8]} s={[0.05, 2.8, 1.6]} />
        <B m={M.plaster} p={[0, 2.8, 0.8]} s={[3, 0.05, 1.6]} />
      </group>
    </group>
  );
}

/* ─────────────────────────────── the walk ─────────────────────────────── */

type V = THREE.Vector3;
interface Leg {
  dur: number;
  /** progress 0…1 → camera position and the point it looks at (building-local) */
  at: (k: number, pos: V, look: V) => void;
  /** side effects (doors, cab) at this leg's progress */
  fx?: (k: number) => void;
  ease?: (k: number) => number;
}

const smooth = (k: number) => k * k * (3 - 2 * k);
const inOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const clamp01 = (k: number) => Math.min(1, Math.max(0, k));

/** Fade to white over the canvas at the end of the walk (a CSS variable read by the HUD overlay). */
function setFade(v: number) {
  document.documentElement.style.setProperty('--visit-fade', v.toFixed(3));
}

export interface WalkDest {
  number: number;
  title: string;
  color: string;
}
export interface WalkRun {
  id: number;
  skip: boolean;
}
export interface WalkDone {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControlsImpl | null;
  /** building-local → world */
  toWorld: THREE.Matrix4;
  D: number;
}

/**
 * The walk itself, for any building: `frame` places it in the world, `run` reads the visit in
 * progress (or null), `onDone` hands over at the end (or on skip). With `bridge`, the building's
 * own shell is swapped for this lobby behind a short flash at the door (`onInside`).
 */
export function WalkIn({
  frame,
  layout,
  dest,
  run,
  onDone,
  bridge = false,
  onInside,
}: {
  frame: { position: [number, number]; rotationY: number; name: string };
  layout: WalkLayout;
  dest: WalkDest;
  run: () => WalkRun | null;
  onDone: (h: WalkDone) => void;
  bridge?: boolean;
  onInside?: (inside: boolean) => void;
}) {
  const P = useMemo(() => plan(layout), [layout]);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const f = dest;
  const refs = useRef<Doors>({ lobbyL: null, lobbyR: null, liftL: null, liftR: null, cab: null, cabL: null, cabR: null, landL: null, landR: null, apt: null });
  const [level, setLevel] = useState('0');
  const levelRef = useRef('0');
  const insideRef = useRef(false);
  const cb = useRef({ onDone, onInside });
  cb.current = { onDone, onInside };
  const setInside = (v: boolean) => {
    if (insideRef.current === v) return;
    insideRef.current = v;
    cb.current.onInside?.(v);
  };

  const toWorld = useMemo(
    () => new THREE.Matrix4().compose(new THREE.Vector3(frame.position[0], 0, frame.position[1]), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), frame.rotationY), new THREE.Vector3(1, 1, 1)),
    [frame.position, frame.rotationY],
  );

  const yF = levelY(f.number);

  /** The whole route, as legs of a timeline. */
  const legs = useMemo<Leg[]>(() => {
    const { doorX, zf, zb, eX, aptX, corrD, cabD } = P;
    const g = DB.base + EYE;
    const yr = yF + EYE;
    const zCab = zb - cabD / 2 - 0.1;
    // stand at the back of the cab, so the doors and the button panel are in view
    const zIn = zCab - 0.45;
    const zCorr = zb + corrD / 2;
    const r = refs.current;
    const slide = (l: THREE.Mesh | null, rr: THREE.Mesh | null, k: number, half: number, base: number) => {
      if (l) l.position.x = -base - k * half;
      if (rr) rr.position.x = base + k * half;
    };
    const lobbyDoors = (k: number) => slide(r.lobbyL, r.lobbyR, k, 1.28, 0.68);
    const liftDoors = (k: number) => slide(r.liftL, r.liftR, k, P.doorW / 2 - 0.04, P.doorW / 4);
    const cabDoors = (k: number) => slide(r.cabL, r.cabR, k, P.doorW / 2 - 0.04, P.doorW / 4);
    const landDoors = (k: number) => slide(r.landL, r.landR, k, P.doorW / 2 - 0.04, P.doorW / 4);
    const cabY = (y: number) => {
      if (r.cab) r.cab.position.y = y;
    };
    const startZ = zf + 5.2;
    const lobbyPath = new THREE.QuadraticBezierCurve3(new THREE.Vector3(doorX, g, zf - 0.4), new THREE.Vector3(doorX * 0.35 + eX * 0.65, g, (zf + zb) / 2 + 1.2), new THREE.Vector3(eX, g, zb + 1.35));
    const corrPath = new THREE.QuadraticBezierCurve3(new THREE.Vector3(eX, yr, zCorr + 0.05), new THREE.Vector3(eX - 1.1, yr, zCorr), new THREE.Vector3(aptX, yr, zCorr - 0.15));
    const tmp = new THREE.Vector3();
    const n = f.number;
    const rideDur = Math.min(6, 2.4 + n * 0.32);
    return [
      {
        // up to the entrance; the glass leaves slide apart as we come near
        dur: (startZ - zf) / WALK,
        at: (k, p, l) => {
          p.set(doorX, g, startZ + (zf + 0.2 - startZ) * k);
          l.set(doorX, g - 0.15, zb);
        },
        fx: (k) => {
          lobbyDoors(smooth(clamp01((k - 0.45) / 0.4)));
          // another building's shell around this lobby: swap them behind a flash at the door
          if (bridge) {
            setFade(k > 0.62 ? Math.sin((Math.PI * (k - 0.62)) / 0.38) * 0.92 : 0);
            setInside(k >= 0.81);
          }
        },
        ease: (k) => k,
      },
      {
        // across the lobby to the lifts; ours is called and opens on the way
        dur: lobbyPath.getLength() / WALK + 0.6,
        at: (k, p, l) => {
          lobbyPath.getPoint(Math.min(1, k * 1.05), p);
          lobbyPath.getPoint(Math.min(1, k * 1.05 + 0.25), tmp);
          l.copy(tmp).lerp(new THREE.Vector3(eX, DB.base + 1.4, zb), smooth(clamp01((k - 0.4) / 0.6)));
          l.y = g - 0.1 - 0.15 * k;
        },
        fx: (k) => {
          lobbyDoors(1 - smooth(clamp01(k / 0.3)));
          liftDoors(smooth(clamp01((k - 0.55) / 0.35)));
          cabDoors(smooth(clamp01((k - 0.55) / 0.35)));
        },
      },
      {
        // step into the cab
        dur: 1.5,
        at: (k, p, l) => {
          p.set(eX, g, zb + 1.35 + (zIn - zb - 1.35) * k);
          l.set(eX, g - 0.2, zIn - 3);
        },
      },
      {
        // turn round to face the doors; they close
        dur: 1.8,
        at: (k, p, l) => {
          p.set(eX, g, zIn);
          const a = Math.PI * smooth(clamp01(k / 0.6));
          l.set(eX + Math.sin(a) * 0.8, g - 0.1, zIn - Math.cos(a) * 3);
        },
        fx: (k) => {
          const c = 1 - smooth(clamp01((k - 0.45) / 0.5));
          liftDoors(c);
          cabDoors(c);
        },
        ease: (k) => k,
      },
      {
        // the ride: the cab really climbs the shaft, the display counts the floors
        dur: rideDur,
        at: (k, p, l) => {
          const y = DB.base + (yF - DB.base) * inOut(k);
          const hum = Math.sin(k * 90) * 0.002 * Math.sin(Math.PI * k);
          p.set(eX, y + EYE + hum, zIn);
          l.set(eX + 0.25, y + EYE - 0.32, zIn + 3);
        },
        fx: (k) => {
          const y = DB.base + (yF - DB.base) * inOut(k);
          cabY(y);
          const lv = String(Math.max(0, Math.min(n, Math.round(((y - levelY(1)) / DB.floorH) + 1))));
          if (lv !== levelRef.current) {
            levelRef.current = lv;
            setLevel(lv);
          }
        },
        ease: (k) => k,
      },
      {
        // the doors open on the corridor
        dur: 1.2,
        at: (_k, p, l) => {
          p.set(eX, yr, zIn);
          l.set(eX, yr - 0.12, zIn + 3);
        },
        fx: (k) => {
          cabY(yF);
          if (levelRef.current !== String(n)) {
            levelRef.current = String(n);
            setLevel(String(n));
          }
          const o = smooth(clamp01((k - 0.2) / 0.7));
          cabDoors(o);
          landDoors(o);
        },
        ease: (k) => k,
      },
      {
        // out of the lift and into the corridor
        dur: 1.6,
        at: (k, p, l) => {
          p.set(eX, yr, zIn + (zCorr + 0.05 - zIn) * k);
          l.set(eX - 2.2 * smooth(clamp01((k - 0.5) / 0.5)), yr - 0.1, zCorr + 2.5 * (1 - k) + 0.3);
        },
      },
      {
        // along the corridor to the door with the site's name
        dur: corrPath.getLength() / WALK + 0.4,
        at: (k, p, l) => {
          corrPath.getPoint(k, p);
          corrPath.getPoint(Math.min(1, k + 0.3), tmp);
          l.copy(tmp).lerp(new THREE.Vector3(aptX, yr - 0.05, zb + corrD + 1), smooth(clamp01((k - 0.55) / 0.45)));
        },
        fx: (k) => cabDoors(1 - smooth(clamp01(k / 0.4))),
      },
      {
        // the door swings open onto light; step in as the view fades to white
        dur: 2.2,
        at: (k, p, l) => {
          p.set(aptX, yr, zCorr - 0.15 + 0.9 * smooth(clamp01((k - 0.45) / 0.55)));
          l.set(aptX, yr - 0.05, zb + corrD + 2);
        },
        fx: (k) => {
          if (r.apt) r.apt.rotation.y = 1.45 * smooth(clamp01(k / 0.55));
          setFade(smooth(clamp01((k - 0.55) / 0.45)));
        },
        ease: (k) => k,
      },
    ];
  }, [f.number, P, yF, bridge]);

  const S = useRef({ id: -1, leg: 0, t: 0, done: true });
  const look = useMemo(() => new THREE.Vector3(), []);
  const lookCur = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const saved = useRef<{ fov: number; near: number } | null>(null);

  const finish = () => {
    S.current.done = true;
    if (saved.current) {
      camera.fov = saved.current.fov;
      camera.near = saved.current.near;
      camera.updateProjectionMatrix();
      saved.current = null;
    }
    setInside(false);
    cb.current.onDone({ camera, controls, toWorld, D: P.D });
    // let the fade lift once the site is on screen
    setTimeout(() => setFade(0), 250);
  };

  useEffect(
    () => () => {
      setFade(0);
      if (saved.current) {
        camera.fov = saved.current.fov;
        camera.near = saved.current.near;
        camera.updateProjectionMatrix();
        saved.current = null;
      }
    },
    [camera],
  );

  useFrame((_, rawDt) => {
    const v = run();
    const st = S.current;
    if (!v || !legs.length) return;
    if (v.id !== st.id) {
      st.id = v.id;
      st.leg = 0;
      st.t = 0;
      st.done = false;
      levelRef.current = '0';
      setLevel('0');
      const r = refs.current;
      if (r.cab) r.cab.position.y = DB.base;
      if (r.apt) r.apt.rotation.y = 0;
      useCampus.getState().setFlying(true);
      saved.current = { fov: camera.fov, near: camera.near };
      camera.fov = 62;
      camera.near = 0.08;
      camera.updateProjectionMatrix();
      legs[0].at(0, pos, look);
      lookCur.copy(look);
      // reduced motion: no walk, straight to the site
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        finish();
        return;
      }
    }
    if (st.done) return;
    if (v.skip) {
      finish();
      return;
    }
    if (controls) controls.enabled = false;
    // real time (capped): a slow device still walks at walking pace
    const dt = Math.min(rawDt, 0.25);
    st.t += dt;
    let leg = legs[st.leg];
    while (st.t >= leg.dur) {
      leg.fx?.(1);
      st.t -= leg.dur;
      st.leg += 1;
      if (st.leg >= legs.length) {
        finish();
        return;
      }
      leg = legs[st.leg];
    }
    const k = (leg.ease ?? smooth)(clamp01(st.t / leg.dur));
    leg.at(k, pos, look);
    leg.fx?.(k);
    // a soft footstep bob while walking
    const walking = st.leg !== 3 && st.leg !== 4 && st.leg !== 5;
    if (walking) pos.y += Math.sin((st.t * WALK * Math.PI) / 0.38) * 0.012;
    lookCur.lerp(look, 1 - Math.exp(-dt * 7));
    camera.position.copy(pos).applyMatrix4(toWorld);
    const lw = lookCur.clone().applyMatrix4(toWorld);
    camera.up.set(0, 1, 0);
    camera.lookAt(lw);
    if (controls) controls.target.copy(lw);
  });

  return (
    <group>
      <Lobby P={P} name={frame.name} refs={refs} level={level} />
      <Cab P={P} refs={refs} level={level} />
      <Corridor P={P} y={yF} f={f} refs={refs} level={level} />
    </group>
  );
}

/** A neighbourhood tower: the visit (store `visit`) to one of its floors. */
export default function Walkthrough({ d, layout }: { d: District; layout: WalkLayout }) {
  const visit = useCampus((s) => s.visit);
  const f = visit ? floors[visit.floor] : null;
  if (!f || f.district !== d.id) return null;
  const run = () => {
    const v = useCampus.getState().visit;
    return v && floors[v.floor]?.district === d.id ? v : null;
  };
  const onDone = ({ camera, controls, toWorld, D }: WalkDone) => {
    const g = useCampus.getState();
    const floor = g.visit?.floor ?? f.index;
    const fl = floors[floor];
    g.endVisit();
    g.setFlying(false);
    g.setActiveFloor(floor);
    if (fl.url && canEmbed(fl.url) && !g.embed) g.openEmbed({ url: fl.url, title: `${d.name} · קומה ${fl.number} · ${fl.title}` });
    // back outside, facing the floor we visited
    if (controls) {
      const y = levelY(fl.number) + DB.floorH / 2;
      controls.target.set(0, y, D / 2).applyMatrix4(toWorld);
      camera.position.set(9, y + 4, D / 2 + 27).applyMatrix4(toWorld);
      controls.enabled = true;
      controls.update();
    }
  };
  return <WalkIn frame={d} layout={layout} dest={f} run={run} onDone={onDone} />;
}
