'use client';
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { shotSet, type useShots } from '@/lib/shots';
import { DOOR, enterRoom, H, HOUSE, MID_Z, ROOMS, useVillage, type Room, type RoomId, type Villa } from './layout';
import { box, MAT, villaMatrix } from './Villas';
import { WALK_DRAG } from './walkState';
import { plaque, useCanvasTexture, useShotTexture } from './tex';

type Shots = ReturnType<typeof useShots>;

/* The villa you chose, opened like a doll's house: no roof, the outer walls cut low, and four
 * furnished rooms, each with one picture of the site on its wall. */

const T = 0.09; // half a wall
const LOW = 1.05;
const merge = (gs: THREE.BufferGeometry[]) => {
  // three's mergeGeometries needs one index kind; boxes all have one
  const out = new THREE.BufferGeometry();
  const all = gs.map((g) => g.toNonIndexed());
  const n = all.reduce((s, g) => s + g.attributes.position.count, 0);
  for (const name of ['position', 'normal', 'uv'] as const) {
    const size = all[0].attributes[name].itemSize;
    const arr = new Float32Array(n * size);
    let o = 0;
    for (const g of all) {
      arr.set(g.attributes[name].array as Float32Array, o);
      o += g.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  for (const g of [...gs, ...all]) g.dispose();
  out.computeBoundingSphere();
  return out;
};

type B = [number, number, number, number, number, number];
const X0 = HOUSE.x0;
const X1 = HOUSE.x1;
const Z0 = HOUSE.z0;
const Z1 = HOUSE.z1;
const DL = DOOR.x - DOOR.w / 2;
const DR = DOOR.x + DOOR.w / 2;
/** The living room's glass front, while you walk inside (the walls are up then). */
export const GLASS: B = [-5.6, -0.4, 0.3, 2.95, Z1 - 0.03, Z1 + 0.03];

/**
 * The walls as boxes [x0, x1, y0, y1, z0, z1]. Seen from above (walk false) the front and the
 * sides are cut low, like a doll's house; walking inside (walk true) they are full height, with
 * the living room's glass front and the front door's opening.
 */
export function wallBoxes(walk: boolean): B[] {
  const top = walk ? H : LOW;
  const front: B[] = walk
    ? [
        [X0 - T, GLASS[0], 0, H, Z1 - T, Z1 + T],
        [GLASS[0], GLASS[1], 0, GLASS[2], Z1 - T, Z1 + T],
        [GLASS[0], GLASS[1], GLASS[3], H, Z1 - T, Z1 + T],
        [GLASS[1], DL, 0, H, Z1 - T, Z1 + T],
        [DL, DR, DOOR.h, H, Z1 - T, Z1 + T],
      ]
    : [[X0 - T, DL, 0, LOW, Z1 - T, Z1 + T]];
  return [
    ...front,
    [DR, X1 + T, 0, top, Z1 - T, Z1 + T],
    [X0 - T, X0 + T, 0, top, Z0 - T, Z1 + T],
    [X1 - T, X1 + T, 0, top, Z0 - T, Z1 + T],
    [X0 - T, X1 + T, 0, H, Z0 - T, Z0 + T],
    // between the front and the back rooms, with two doorways
    [X0 + T, -1.4, 0, H, MID_Z - T, MID_Z + T],
    [-0.4, 0.4, 0, H, MID_Z - T, MID_Z + T],
    [1.4, X1 - T, 0, H, MID_Z - T, MID_Z + T],
    [-1.4, -0.4, 2.3, H, MID_Z - T, MID_Z + T],
    [0.4, 1.4, 2.3, H, MID_Z - T, MID_Z + T],
    // left from right, with a doorway in front and one at the back
    [-T, T, 0, H, MID_Z + T, -1.6],
    [-T, T, 0, H, -0.4, Z1 - T],
    [-T, T, 2.3, H, -1.6, -0.4],
    [-T, T, 0, H, Z0 + T, -5.5],
    [-T, T, 0, H, -4.3, MID_Z - T],
    [-T, T, 2.3, H, -5.5, -4.3],
  ];
}
const walls = (walk: boolean) => merge(wallBoxes(walk).map((b) => box(...b)));

/** What you bump into on the floor (x0, x1, z0, z1): the furniture and the plants. */
export const FURNITURE: [number, number, number, number][] = [
  [-5.2, -1.6, 0.2, 1.05], // sofa
  [-4.1, -2.7, -1.2, -0.5], // low table
  [-5, -1.8, MID_Z, MID_Z + 0.5], // console
  [5.1, 5.8, -1.9, 0.6], // bench
  [-4.6, -1.4, -6.65, -5.85], // desk
  [-3.35, -2.65, -5.45, -4.89], // chair
  [-5.9, -5.5, -6.7, -3.3], // bookcase
  [4.05, 5.25, -4.4, -3.5], // armchair
  [1.2, 1.8, -4.2, -3.6], // side table
];

function furniture() {
  const wood: THREE.BufferGeometry[] = [];
  const fabric: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const legs = (xa: number, xb: number, za: number, zb: number, h: number) => {
    for (const [x, z] of [
      [xa + 0.05, za + 0.05],
      [xb - 0.05, za + 0.05],
      [xa + 0.05, zb - 0.05],
      [xb - 0.05, zb - 0.05],
    ])
      dark.push(box(x - 0.03, x + 0.03, 0.06, h, z - 0.03, z + 0.03));
  };
  /* the living room: a sofa facing the big picture, a low table, a console under the picture */
  fabric.push(box(-5, -1.8, 0.06, 0.48, 0.2, 1.05), box(-5, -1.8, 0.48, 0.95, 0.82, 1.05), box(-5.2, -5, 0.06, 0.7, 0.2, 1.05), box(-1.8, -1.6, 0.06, 0.7, 0.2, 1.05));
  wood.push(box(-4.1, -2.7, 0.36, 0.42, -1.2, -0.5), box(-5, -1.8, 0.06, 0.5, MID_Z + T, MID_Z + 0.5));
  legs(-4.1, -2.7, -1.2, -0.5, 0.36);
  /* the lobby: a bench by the wall and a runner from the door to the site's door */
  wood.push(box(5.1, 5.8, 0.4, 0.46, -1.9, 0.6));
  legs(5.1, 5.8, -1.9, 0.6, 0.4);
  /* the study: a desk under the picture, a chair, a bookcase */
  wood.push(box(-4.6, -1.4, 0.72, 0.78, -6.65, -5.85));
  legs(-4.6, -1.4, -6.65, -5.85, 0.72);
  fabric.push(box(-3.35, -2.65, 0.42, 0.5, -5.45, -4.95), box(-3.35, -2.65, 0.5, 1.05, -4.97, -4.89));
  dark.push(box(-3.04, -2.96, 0.06, 0.42, -5.24, -5.16));
  wood.push(box(-5.9, -5.5, 0.06, 2.3, -6.7, -3.3));
  for (const y of [0.5, 1, 1.5, 2]) dark.push(box(-5.5, -5.48, y, y + 0.03, -6.7, -3.3));
  /* the phone room: an armchair and a side table */
  fabric.push(box(4.2, 5.1, 0.06, 0.45, -4.4, -3.5), box(4.2, 5.1, 0.45, 1, -3.62, -3.5), box(4.05, 4.2, 0.06, 0.65, -4.4, -3.5), box(5.1, 5.25, 0.06, 0.65, -4.4, -3.5));
  wood.push(box(1.2, 1.8, 0.5, 0.55, -4.2, -3.6));
  legs(1.2, 1.8, -4.2, -3.6, 0.5);
  return { wood: merge(wood), fabric: merge(fabric), dark: merge(dark) };
}

const INSIDE = {
  wall: new THREE.MeshStandardMaterial({ color: '#f7f4ee', roughness: 0.9 }),
  floor: new THREE.MeshStandardMaterial({ color: '#c9a77c', roughness: 0.55 }),
  fabric: new THREE.MeshStandardMaterial({ color: '#5b6b7f', roughness: 0.95 }),
  pot: new THREE.MeshStandardMaterial({ color: '#e8e2d6', roughness: 0.7 }),
  leaf: new THREE.MeshStandardMaterial({ color: '#3f7a3a', roughness: 0.8 }),
};
const ceilingGeo = box(X0 - T, X1 + T, H, H + 0.12, Z0 - T, Z1 + T);
const glassGeo = box(...GLASS);
const potGeo = new THREE.CylinderGeometry(0.22, 0.17, 0.45, 18);
potGeo.translate(0, 0.28, 0);
const leafGeo = new THREE.IcosahedronGeometry(0.42, 1);
leafGeo.translate(0, 0.95, 0);
const PLANTS: [number, number][] = [
  [-5.5, -2.2],
  [0.55, 1.05],
  [5.5, 1.05],
  [-0.55, -6.5],
  [5.5, -6.5],
];
for (const [x, z] of PLANTS) FURNITURE.push([x - 0.25, x + 0.25, z - 0.25, z + 0.25]);

/** A picture, cropped to fill its frame (like CSS object-fit: cover, from the top). */
function useCover(tex: THREE.Texture | null, w: number, h: number) {
  return useMemo(() => {
    if (!tex) return null;
    const img = tex.image as { width?: number; height?: number } | undefined;
    const iw = img?.width || 16;
    const ih = img?.height || 10;
    const want = w / h;
    const have = iw / ih;
    if (Math.abs(want - have) < 0.02) return tex;
    const t = tex.clone();
    if (have > want) {
      t.repeat.set(want / have, 1);
      t.offset.set((1 - want / have) / 2, 0);
    } else {
      t.repeat.set(1, have / want);
      t.offset.set(0, 1 - have / want);
    }
    t.needsUpdate = true;
    return t;
  }, [tex, w, h]);
}

function Picture({ v, room, url, fallbackNote }: { v: Villa; room: Room; url: string | undefined; fallbackNote: string }) {
  const tex = useShotTexture(v.site, url, fallbackNote);
  const [w, h] = room.size;
  const map = useCover(tex, w, h);
  const current = useVillage((s) => s.room === room.id);
  const lobby = room.id === 'lobby';
  const label = useCanvasTexture(
    () => (lobby ? plaque('כניסה לאתר', 'לחצו על התמונה, או על "כניסה לאתר" בכרטיס', v.site.color) : plaque(room.name, room.shows, v.site.color)),
    [lobby, room.name, room.shows, v.site.color],
  );
  const [px, py, pz] = room.pic;
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (useVillage.getState().walk) {
      // walking: a drag looks around, a plain click opens the picture (the lobby's: the site)
      if (WALK_DRAG.moved) return;
      if (lobby) window.open(v.site.url, '_blank', 'noopener');
      else useVillage.setState({ zoom: room.id });
    } else if (!current) enterRoom(room.id);
    else if (lobby) window.open(v.site.url, '_blank', 'noopener');
    else useVillage.setState({ zoom: room.id });
  };
  const frameColor = lobby ? v.site.color : '#2b2f36';
  return (
    <group position={[px, py, pz]}>
      <mesh position={[0, 0, -0.035]}>
        <boxGeometry args={[w + (lobby ? 0.36 : 0.16), h + (lobby ? 0.36 : 0.16), 0.05]} />
        <meshStandardMaterial color={frameColor} emissive={lobby ? frameColor : '#000000'} emissiveIntensity={lobby ? 0.55 : 0} roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh
        onClick={click}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial key={map?.uuid ?? 'none'} map={map} color={map ? '#ffffff' : '#111827'} toneMapped={false} />
      </mesh>
      {label && (
        <mesh position={[0, h / 2 + (lobby ? 0.42 : 0.3), 0.01]}>
          <planeGeometry args={[lobby ? 2.6 : 1.9, lobby ? 0.54 : 0.4]} />
          <meshBasicMaterial map={label} transparent toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

export default function OpenVilla({ v, shots }: { v: Villa; shots: Shots }) {
  const walk = useVillage((s) => s.walk);
  const geo = useMemo(() => ({ walls: walls(walk), ...furniture() }), [walk]);
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);
  const matrix = useMemo(() => villaMatrix(v), [v]);
  const set = shotSet(shots, v.site.key);
  const urls: Record<RoomId, string | undefined> = {
    lobby: set.hero,
    salon: set.s1 ?? set.hero,
    study: set.s2 ?? set.s1 ?? set.hero,
    phone: set.m ?? set.hero,
  };
  const [accent] = useState(() => new THREE.MeshStandardMaterial({ color: v.site.color, roughness: 0.9 }));
  useEffect(() => () => accent.dispose(), [accent]);
  return (
    <group matrixAutoUpdate={false} matrix={matrix}>
      <mesh geometry={useMemo(() => box(HOUSE.x0 - T, HOUSE.x1 + T, 0, 0.06, HOUSE.z0 - T, HOUSE.z1 + T), [])} material={INSIDE.floor} receiveShadow />
      <mesh geometry={geo.walls} material={INSIDE.wall} castShadow receiveShadow />
      <mesh geometry={geo.wood} material={MAT.wood} castShadow receiveShadow />
      <mesh geometry={geo.fabric} material={INSIDE.fabric} castShadow receiveShadow />
      <mesh geometry={geo.dark} material={MAT.trim} castShadow />
      {/* rugs in the site's colour: under the sofa, and a runner from the front door to the site's door */}
      <mesh position={[-3.4, 0.07, -0.5]} material={accent} receiveShadow>
        <boxGeometry args={[3.6, 0.015, 2.6]} />
      </mesh>
      <mesh position={[3.4, 0.07, -0.6]} material={accent} receiveShadow>
        <boxGeometry args={[1.3, 0.015, 3.6]} />
      </mesh>
      <mesh position={[3.4, 0.07, -4.9]} material={accent} receiveShadow>
        <cylinderGeometry args={[1.1, 1.1, 0.015, 40]} />
      </mesh>
      {PLANTS.map(([x, z], k) => (
        <group key={k} position={[x, 0.06, z]}>
          <mesh geometry={potGeo} material={INSIDE.pot} castShadow />
          <mesh geometry={leafGeo} material={INSIDE.leaf} castShadow />
        </group>
      ))}
      {ROOMS.map((r) => (
        <Picture key={r.id} v={v} room={r} url={urls[r.id]} fallbackNote={r.id === 'lobby' ? 'אין צילום עדיין' : 'התמונה תצולם בסבב הבא'} />
      ))}
      {/* walking inside: a ceiling with lamps, and glass in the living room's front */}
      {walk && (
        <>
          <mesh geometry={ceilingGeo} material={INSIDE.wall} castShadow receiveShadow />
          <mesh geometry={glassGeo} material={MAT.rail} />
          {ROOMS.map((r) => (
            <mesh key={r.id} position={[r.centre[0], H - 0.03, r.centre[1]]} rotation={[Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.35, 32]} />
              <meshBasicMaterial color={[2.4, 2.1, 1.7]} toneMapped={false} />
            </mesh>
          ))}
        </>
      )}
      {/* a warm light in every room */}
      {ROOMS.map((r) => (
        <pointLight key={r.id} position={[r.centre[0], 2.8, r.centre[1]]} intensity={walk ? 10 : 5} distance={walk ? 9 : 7} decay={1.6} color="#ffe2bd" />
      ))}
    </group>
  );
}
