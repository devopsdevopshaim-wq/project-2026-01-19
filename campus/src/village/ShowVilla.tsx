'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html, useGLTF, useTexture } from '@react-three/drei';
import { asset } from '@/lib/utils';
import { SHOW_LOT } from './city';
import { LOT_D, LOT_W, useVillage, visitShow, type ShowFloor } from './layout';
import { glowing, onNight } from './night';
import { addLamps } from './NightSky';
import { SHOW_LAMPS, SHOW_ROOMS } from './showPlan';
import { gateSign, useCanvasTexture } from './tex';
import { box, MAT } from './Villas';
import { WALKER } from './walkState';

/*
 * The show villa: a house designed as architects do (design/villa: plans, elevations, areas) and
 * built here from the very same drawing, furnished on both floors. From outside it is whole; the
 * page can lift its roof or its upper floor off, and you can walk in and up the stair.
 *
 * public/models/villa comes from scripts/villa-dump.cjs, blender/villa_light.py (its lamps' light,
 * baked) and scripts/villa-pack.mjs. Each mesh says "<part>|<surface>".
 */

const MODEL = asset('/models/villa/villa.glb');
const Y0 = 0.06; // the floor, a little above the garden
const FIRST = 3.2;
export const SHOW_COLOR = '#f2b36b';

const at = (x: number, y: number, z: number) => new THREE.Vector3(SHOW_LOT.x + x, y, SHOW_LOT.z + z);
/** Where the camera goes for each view: the house sits in the upper part, above its card. */
export function showView(floor: ShowFloor) {
  if (floor === 'out') return { pos: at(-9.5, 6.6, 19), target: at(0.4, 1.5, -0.6) };
  const y = floor === 'first' ? FIRST : 0;
  return { pos: at(-1.5, y + 14.2, 8.8), target: at(0, y, -1.3) };
}

/** The lamps' light: how strong by day and by night (the bake is divided by 3, and three.js wants it times π). */
const LIGHT = { day: 3.2, night: 7.5 };

/** Which way each wall of a cutaway faces: the ones toward the camera are cut low. */
const SIDES: Record<string, [number, number]> = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

const CEILING = box(-5.8, 5.8, 6.06, 6.19, -6.8, 1.3);
const GLOBE = glowing(new THREE.MeshStandardMaterial({ color: '#fff6e6', emissive: '#ffdcae' }), 0.35, 1.6);

function useParts(low: boolean) {
  const gltf = useGLTF(MODEL, false, true);
  const [light, wood, tile, stone] = useTexture([low ? 'light-s' : 'light', 'wood', 'tile', 'stonefloor'].map((n) => asset(`/models/villa/${n}.webp`)));
  const parts = useMemo(() => {
    light.colorSpace = THREE.SRGBColorSpace;
    light.channel = 1;
    light.flipY = false;
    light.needsUpdate = true;
    for (const t of [wood, tile, stone]) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      t.needsUpdate = true;
    }
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
    const kinds: Record<string, THREE.MeshStandardMaterialParameters> = {
      matte: { vertexColors: true, roughness: 0.93 },
      satin: { vertexColors: true, roughness: 0.45 },
      metal: { vertexColors: true, roughness: 0.35, metalness: 0.45 },
      mirror: { color: '#dde5ea', roughness: 0.08, metalness: 0.75 },
      wood: { map: wood, roughness: 0.6 },
      tile: { map: tile, roughness: 0.35 },
      stonefloor: { map: stone, roughness: 0.45 },
    };
    const glass = std({ color: '#a8c9d8', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false });
    const outside = std({ vertexColors: true, roughness: 0.93 }); // the roof
    const front = std({ color: '#5b3b26', roughness: 0.5, emissive: '#5b3b26', emissiveIntensity: 0.22 });
    const lit: Record<string, THREE.MeshStandardMaterial> = {};
    const cut: Record<string, THREE.MeshStandardMaterial> = {};
    for (const [k, o] of Object.entries(kinds)) {
      lit[k] = std({ ...o, lightMap: light });
      // the cut walls of a lifted floor are not in the bake: an even glow instead
      cut[k] = std({ ...o, emissive: '#ffd9ae' });
    }
    cut.ceiling = std({ color: '#f1efea', roughness: 0.95, emissive: '#ffd9ae' });
    const root = gltf.scene.clone(true);
    const groups: Record<string, THREE.Object3D[]> = {};
    const meshes: THREE.Mesh[] = [];
    root.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh));
    let door: THREE.Mesh | null = null;
    for (const m of meshes) {
      // GLTFLoader cleans names, so the pair travels as extra data (see villa-pack.mjs)
      const [g, kind] = ((m.userData.part as string) ?? (m.parent?.userData.part as string)).split('|');
      m.material = kind === 'front' ? front : kind === 'glass' ? glass : g === 'R' ? outside : (/\.(cut|hi|lo)/.test(g) ? cut : lit)[kind];
      m.castShadow = kind !== 'glass' && kind !== 'mirror' && !kinds[kind]?.map;
      m.receiveShadow = kind !== 'glass';
      if (kind === 'glass') m.renderOrder = 2;
      m.raycast = () => null;
      if (g === 'door') door = m;
      else (groups[g] ||= []).push(m);
    }
    // the front door turns on its hinge (its west edge)
    const hinge = new THREE.Group();
    const leaf = door as THREE.Mesh | null;
    if (leaf) {
      const b = new THREE.Box3().setFromObject(leaf);
      hinge.position.set(b.min.x, 0, (b.min.z + b.max.z) / 2);
      root.add(hinge);
      root.updateMatrixWorld(true);
      hinge.attach(leaf);
    }
    // the lamps themselves, seen only with the ceilings on
    // the upper floor's ceiling, a little under the roof slab: the moon's shadows leave a bright edge there
    const ceiling = new THREE.Mesh(CEILING, cut.ceiling);
    ceiling.raycast = () => null;
    root.add(ceiling);
    (groups['F.full'] ||= []).push(ceiling);
    const globe = new THREE.SphereGeometry(0.14, 20, 14);
    const stem = new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6).translate(0, 0.32, 0);
    for (const [x, f, z] of SHOW_LAMPS) {
      const l = new THREE.Mesh(globe, GLOBE);
      l.position.set(x, [2.95, 6.2][f] - 0.5, z);
      const s = new THREE.Mesh(stem, MAT.trim);
      l.add(s);
      l.raycast = s.raycast = () => null;
      root.add(l);
      (groups['GF'[f] + '.full'] ||= []).push(l);
    }
    return { root, groups, hinge, lit, cut, own: [...Object.values(lit), ...Object.values(cut), glass, front, outside] };
  }, [gltf, light, wood, tile, stone]);
  useEffect(
    () =>
      onNight((n) => {
        for (const m of Object.values(parts.lit)) m.lightMapIntensity = LIGHT.day + (LIGHT.night - LIGHT.day) * n;
        for (const m of Object.values(parts.cut)) m.emissiveIntensity = 0.06 + 0.2 * n;
      }),
    [parts],
  );
  useEffect(() => () => parts.own.forEach((m) => m.dispose()), [parts]);
  return parts;
}

function House({ low }: { low: boolean }) {
  const { root, groups, hinge } = useParts(low);
  const open = useRef(0);
  useFrame(({ camera, controls }, dt) => {
    const s = useVillage.getState();
    const floor = s.place === 'show' && !s.walk ? s.floor : 'out';
    const t = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;
    const dx = camera.position.x - (t?.x ?? SHOW_LOT.x);
    const dz = camera.position.z - (t?.z ?? SHOW_LOT.z);
    const len = Math.hypot(dx, dz) || 1;
    const seen = floor === 'ground' ? 'G' : 'F';
    // the furniture is small: from across the neighbourhood nobody sees it
    const near = Math.hypot(camera.position.x - SHOW_LOT.x, camera.position.y, camera.position.z - SHOW_LOT.z) < 95;
    for (const [g, list] of Object.entries(groups)) {
      const [lv, part = ''] = g.split('.');
      let on: boolean;
      if (floor === 'out') on = lv === 'R' || part === 'full' || (part === '' && near);
      else if (part === '') on = lv === 'G' || (lv === 'F' && floor === 'first');
      else if (part === 'full') on = floor === 'first' && lv === 'G';
      else if (part === 'cut') on = lv === seen;
      else {
        const [sx, sz] = SIDES[part[2]];
        const facing = (dx * sx + dz * sz) / len > 0.22;
        on = lv === seen && facing === part.startsWith('lo');
      }
      for (const m of list) m.visible = on;
    }
    hinge.visible = floor !== 'ground';
    const want = s.walk && s.place === 'show' && Math.hypot(WALKER.x - 2.9, WALKER.z - 1.35) < 2.4 ? 1 : 0;
    open.current += (want - open.current) * Math.min(1, dt * 4);
    hinge.rotation.y = open.current * 1.5;
  });
  return <primitive object={root} position={[0, Y0, 0]} />;
}

/* ───────────── the lot, as on the site plan ───────────── */

const LAWN = new THREE.MeshStandardMaterial({ color: '#6f9a4a', roughness: 1 });
const PAVE = new THREE.MeshStandardMaterial({ color: '#cdc8bd', roughness: 0.88 });
const LAMP = glowing(new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffb66b' }), 0.1, 5);
const W = LOT_W / 2;
const D = LOT_D / 2;
const LAWN_GEO = box(-W, W, 0, 0.03, -D, D);
const PAVING: THREE.BufferGeometry[] = [box(2.3, 3.5, 0.01, 0.055, 1.5, D), box(-5.5, -2.5, 0.01, 0.05, 2.8, D), box(-5.1, -0.3, 0.01, 0.055, -8.7, -7)];
const WALLS = [box(-W, -W + 0.15, 0, 1, -D, D), box(W - 0.15, W, 0, 1, -D, D), box(-W, W, 0, 1, -D, -D + 0.15), box(-W, -5.5, 0, 1, D - 0.15, D), box(-2.5, 2.3, 0, 1, D - 0.15, D), box(3.5, W, 0, 1, D - 0.15, D)];
const LAMPS = [box(3.6, 3.7, 1.9, 2.15, 1.5, 1.58), box(2.1, 2.2, 1.9, 2.15, 1.5, 1.58), box(-5.45, -5.35, 1.9, 2.15, -7.08, -7), box(-0.05, 0.05, 1.9, 2.15, -7.08, -7)];
const HIT = box(-6, 6, 0, 7.2, -7, 1.5);
const SIGN = new THREE.PlaneGeometry(2.3, 0.674);
const RING = (() => {
  const s = new THREE.Shape([[-7.6, -9.1], [7.6, -9.1], [7.6, 9.1], [-7.6, 9.1]].map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(new THREE.Path([[-7.2, -8.7], [-7.2, 8.7], [7.2, 8.7], [7.2, -8.7]].map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
})();

function Lot() {
  const sign = useCanvasTexture(() => gateSign('וילה לדוגמה', 'שתי קומות · 204 מ"ר', SHOW_COLOR), []);
  useEffect(() => {
    const p = (x: number, y: number, z: number, power: number) => ({ x: SHOW_LOT.x + x, y, z: SHOW_LOT.z + z, color: '#ffc07a', power });
    return addLamps([p(2.9, 2.2, 3.2, 7), p(-2.7, 2.2, -8.2, 5)]);
  }, []);
  return (
    <>
      <mesh geometry={LAWN_GEO} material={LAWN} receiveShadow raycast={() => null} />
      {PAVING.map((g, k) => (
        <mesh key={k} geometry={g} material={PAVE} receiveShadow raycast={() => null} />
      ))}
      {WALLS.map((g, k) => (
        <mesh key={k} geometry={g} material={MAT.stone} castShadow receiveShadow raycast={() => null} />
      ))}
      {LAMPS.map((g, k) => (
        <mesh key={k} geometry={g} material={LAMP} raycast={() => null} />
      ))}
      {sign && (
        <mesh geometry={SIGN} position={[5.5, 0.62, D + 0.01]} raycast={() => null}>
          <meshBasicMaterial map={sign} toneMapped={false} color="#c8c8c8" />
        </mesh>
      )}
    </>
  );
}

function Marks() {
  const here = useVillage((s) => s.place === 'show');
  const floor = useVillage((s) => s.floor);
  const walk = useVillage((s) => s.walk);
  const tag = useRef<HTMLDivElement>(null);
  const out = () => {
    if (tag.current) tag.current.style.display = 'none';
    document.body.style.cursor = '';
  };
  // choosing the villa takes the pointer's target away, so no "out" comes
  useEffect(() => {
    if (here) out();
  }, [here]);
  if (here) {
    if (walk || floor === 'out') return null;
    const f = floor === 'first' ? 1 : 0;
    return (
      <>
        {SHOW_ROOMS.filter((r) => r.floor === f).map((r) => (
          <Html key={r.name} position={[r.at[0], f * FIRST + 0.5, r.at[1]]} center zIndexRange={[15, 10]} style={{ pointerEvents: 'none' }}>
            <div dir="rtl" className="whitespace-nowrap rounded-md bg-slate-950/80 px-1.5 py-0.5 text-xs font-bold text-white max-md:text-[10px]">
              {r.name}
            </div>
          </Html>
        ))}
      </>
    );
  }
  return (
    <>
      <mesh
        geometry={HIT}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          visitShow();
        }}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          useVillage.setState({ hovered: null });
          if (tag.current) tag.current.style.display = '';
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={out}
      >
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      <mesh geometry={RING} position={[0, 0.06, 0]} raycast={() => null}>
        <meshBasicMaterial color={[1.9, 1.2, 0.5]} toneMapped={false} />
      </mesh>
      <Html position={[0, 9.5, 0]} center zIndexRange={[25, 20]} style={{ pointerEvents: 'none' }}>
        <div ref={tag} dir="rtl" className="whitespace-nowrap rounded-lg border bg-slate-950/90 px-3 py-1.5 text-center text-sm font-bold text-white shadow-xl" style={{ borderColor: SHOW_COLOR, display: 'none' }}>
          וילה לדוגמה
          <div className="text-xs font-normal text-slate-300">שתי קומות מרוהטות · לחץ להיכנס</div>
        </div>
      </Html>
    </>
  );
}

export default function ShowVilla({ low }: { low: boolean }) {
  return (
    <group position={[SHOW_LOT.x, 0, SHOW_LOT.z]} rotation={[0, SHOW_LOT.ry, 0]}>
      <House low={low} />
      <Lot />
      <Marks />
    </group>
  );
}

useGLTF.preload(MODEL, false, true);
