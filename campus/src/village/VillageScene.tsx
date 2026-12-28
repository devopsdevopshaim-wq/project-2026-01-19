'use client';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF, useAnimations } from '@react-three/drei';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { useShots } from '@/lib/shots';
import { asset } from '@/lib/utils';
import { useLiveAvatar } from '@/lib/liveAvatar';
import { Effects, Ground, Sky } from '@/real/World';
import { Instanced, mat4, useTreeParts, type Variant } from '@/three/world/Foliage';
import { BLVD, DOOR, EAST, HOUSE, LOT_D, LOT_W, NORTH, PLAZA_Z, rng, SOUTH, ROAD, ROOMS, STREET_HALVES, STREETS, streetZ, toWorld, useVillage, VILLAS, type ShowFloor } from './layout';
import Villas, { MAT } from './Villas';
import OpenVilla from './OpenVilla';
import Walk from './Walk';
import Surroundings from './Surroundings';
import Traffic from './Traffic';
import Walkers, { Residents } from './VillagePeople';
import StreetLife from './Standers';
import Pool from './Pool';
import ShowVilla, { showView } from './ShowVilla';
import { POOL_AT, POOL_HOLE } from './poolPlan';
import { dimmed, glowing, NIGHT } from './night';
import NightSky, { LampPatches, MOON, NearLamps } from './NightSky';
import { plaque, useCanvasTexture } from './tex';

type Shots = ReturnType<typeof useShots>;
const ROBOT = asset('/models/robot.glb');

/* ───────────── streets ───────────── */

const ASPHALT = new THREE.MeshStandardMaterial({ color: '#3a3d42', roughness: 0.92 });
const PAVING = new THREE.MeshStandardMaterial({ color: '#c9c4ba', roughness: 0.88 });
const PAINT = new THREE.MeshStandardMaterial({ color: '#f1efe6', roughness: 0.8 });
const unitBox = new THREE.BoxGeometry(1, 1, 1);
unitBox.translate(0, 0.5, 0);

/** Boxes from (x0, x1, z0, z1, y-top) lists, one instanced mesh per material. */
function Slabs({ list, material, h = 0.12, shadow = false }: { list: [number, number, number, number][]; material: THREE.Material; h?: number; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current!;
    const o = new THREE.Object3D();
    list.forEach(([x0, x1, z0, z1], i) => {
      o.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      o.scale.set(x1 - x0, h, z1 - z0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [list, h]);
  return <instancedMesh ref={ref} args={[unitBox, material, list.length]} receiveShadow castShadow={shadow} raycast={() => null} />;
}

function Streets() {
  const parts = useMemo(() => {
    const roads: [number, number, number, number][] = [[-BLVD, BLVD, NORTH, SOUTH]];
    const walks: [number, number, number, number][] = [];
    const paint: [number, number, number, number][] = [];
    // the boulevard's sidewalks, broken where each street meets it
    let z = SOUTH;
    for (let k = 0; k < STREETS; k++) {
      const zs = streetZ(k);
      for (const s of [-1, 1]) walks.push(s < 0 ? [-BLVD - 2.5, -BLVD, zs + ROAD, z] : [BLVD, BLVD + 2.5, zs + ROAD, z]);
      z = zs - ROAD;
      roads.push([-EAST, EAST, zs - ROAD, zs + ROAD]);
      for (const s of [-1, 1]) {
        walks.push([s < 0 ? -EAST : BLVD + 2.5, s < 0 ? -BLVD - 2.5 : EAST, zs + ROAD, zs + ROAD + 2], [s < 0 ? -EAST : BLVD + 2.5, s < 0 ? -BLVD - 2.5 : EAST, zs - ROAD - 2, zs - ROAD]);
        // a zebra crossing where the boulevard's sidewalk crosses the street
        for (let b = 0; b < 5; b++) {
          const zz = zs - ROAD + 0.8 + b * 1.6;
          const x0 = s * (BLVD + 0.3);
          paint.push(s < 0 ? [x0 - 2, x0, zz, zz + 0.7] : [x0, x0 + 2, zz, zz + 0.7]);
        }
        // the street's centre line
        for (let x = BLVD + 4; x < EAST - 2; x += 6) paint.push(s < 0 ? [-x - 3, -x, zs - 0.08, zs + 0.08] : [x, x + 3, zs - 0.08, zs + 0.08]);
      }
    }
    for (const s of [-1, 1]) walks.push(s < 0 ? [-BLVD - 2.5, -BLVD, NORTH, z] : [BLVD, BLVD + 2.5, NORTH, z]);
    // the boulevard's centre line
    for (let zz = NORTH + 2; zz < PLAZA_Z - 20; zz += 7) paint.push([-0.1, 0.1, zz, zz + 3.5]);
    return { roads, walks, paint };
  }, []);
  return (
    <>
      <Slabs list={parts.roads} material={ASPHALT} h={0.04} />
      <Slabs list={parts.walks} material={PAVING} h={0.14} />
      <Slabs list={parts.paint} material={PAINT} h={0.05} />
      {STREET_HALVES.map((p) => (
        <StreetName key={`${p.street}${p.half}`} street={p.street} half={p.half} names={p.groups.map((g) => g.name)} color={p.groups[0]?.color ?? '#94a3b8'} />
      ))}
    </>
  );
}

/** The street's name painted on the road by the boulevard, and on a sign at the corner. */
function StreetName({ street, half, names, color }: { street: number; half: 1 | -1; names: string[]; color: string }) {
  const text = `רחוב ${names.join(' ו')}`;
  const tex = useCanvasTexture(() => plaque(text, half > 0 ? 'מזרחה מהשדרה' : 'מערבה מהשדרה', color), [text, half, color]);
  if (!tex) return null;
  const zs = streetZ(street);
  return (
    <>
      <mesh position={[half * 22, 0.06, zs]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14, 2.9]} />
        <meshBasicMaterial ref={dimmed(0.35)} map={tex} transparent toneMapped={false} />
      </mesh>
      <group position={[half * (BLVD + 2.2), 0, zs + ROAD + 1.4]}>
        <mesh position={[0, 1.6, 0]} material={MAT.trim}>
          <cylinderGeometry args={[0.06, 0.06, 3.2, 8]} />
        </mesh>
        <mesh position={[0, 3, 0.04]}>
          <planeGeometry args={[2.6, 0.54]} />
          <meshBasicMaterial ref={dimmed(0.6)} map={tex} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </>
  );
}

/* ───────────── gardens: paths, hedges, gate walls, trees ───────────── */

const HEDGE = new THREE.MeshStandardMaterial({ color: '#4d7a3a', roughness: 0.95 });
const LAWN = new THREE.MeshStandardMaterial({ color: '#6f9a4a', roughness: 1 });

function Gardens({ low }: { low: boolean }) {
  const { paths, hedges, gates, lawns, trees } = useMemo(() => {
    const paths: THREE.Matrix4[] = [];
    const hedges: THREE.Matrix4[] = [];
    const gates: THREE.Matrix4[] = [];
    const lawns: THREE.Matrix4[] = [];
    const trees: { v: Variant; m: THREE.Matrix4 }[] = [];
    const r = rng(5);
    const p = new THREE.Vector3();
    const put = (list: THREE.Matrix4[], vi: (typeof VILLAS)[number], x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) => {
      toWorld(vi, (x0 + x1) / 2, y0, (z0 + z1) / 2, p);
      list.push(mat4(p.x, p.y, p.z, [x1 - x0, y1 - y0, z1 - z0], vi.ry));
    };
    const hw = LOT_W / 2;
    const hd = LOT_D / 2;
    for (const v of VILLAS) {
      put(lawns, v, -hw, hw, -hd, hd, 0, 0.03);
      put(paths, v, DOOR.x - 0.7, DOOR.x + 0.7, HOUSE.z1, hd, 0.03, 0.07);
      put(paths, v, -6.5, -3.6, HOUSE.z1, hd, 0.03, 0.06); // the driveway
      put(hedges, v, -hw + 0.1, -6.8, hd - 0.6, hd - 0.05, 0, 0.9);
      put(hedges, v, -3.4, DOOR.x - 0.9, hd - 0.6, hd - 0.05, 0, 0.9);
      put(hedges, v, -hw + 0.05, -hw + 0.6, -hd, hd, 0, 0.9);
      put(hedges, v, hw - 0.6, hw - 0.05, -hd, hd, 0, 0.9);
      put(gates, v, 4, 6.4, hd - 0.55, hd - 0.05, 0, 1.05); // the low wall with the name sign
      if (!low) {
        const variants: Variant[] = ['oak_a', 'oak_b', 'ash', 'aspen'];
        toWorld(v, -4.2 + r() * 0.6, 0, hd - 3.2, p);
        trees.push({ v: variants[Math.floor(r() * 4)], m: mat4(p.x, 0, p.z, 6 + r() * 2, r() * 6.28) });
        toWorld(v, 6.6, 0, -hd + 1.2, p);
        trees.push({ v: r() < 0.5 ? 'bush_a' : 'bush_b', m: mat4(p.x, 0, p.z, 1.6, r() * 6.28) });
      }
    }
    // trees along the boulevard and around the plaza
    for (let z = NORTH + 6; z < SOUTH - 4; z += 11) {
      if (STREET_HALVES.some((h) => Math.abs(z - streetZ(h.street)) < ROAD + 3)) continue;
      for (const s of [-1, 1]) trees.push({ v: 'ash', m: mat4(s * (BLVD + 1.25), 0, z, 8.5 + r() * 1.5, r() * 6.28) });
    }
    return { paths, hedges, gates, lawns, trees };
  }, [low]);
  const unit = useMemo(() => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    g.translate(0, 0.5, 0);
    return g;
  }, []);
  return (
    <>
      <InstancedBoxes geo={unit} mats={lawns} material={LAWN} />
      <InstancedBoxes geo={unit} mats={paths} material={PAVING} />
      <InstancedBoxes geo={unit} mats={hedges} material={HEDGE} shadow />
      <InstancedBoxes geo={unit} mats={gates} material={MAT.stone} shadow />
      <Suspense fallback={null}>{trees.length > 0 && <Trees trees={trees} />}</Suspense>
    </>
  );
}

function InstancedBoxes({ geo, mats, material, shadow = false }: { geo: THREE.BufferGeometry; mats: readonly THREE.Matrix4[]; material: THREE.Material; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current!;
    mats.forEach((x, i) => m.setMatrixAt(i, x));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [mats]);
  return <instancedMesh ref={ref} args={[geo, material, mats.length]} castShadow={shadow} receiveShadow raycast={() => null} />;
}

function Trees({ trees }: { trees: { v: Variant; m: THREE.Matrix4 }[] }) {
  const parts = useTreeParts();
  const by = useMemo(() => {
    const o = {} as Record<Variant, THREE.Matrix4[]>;
    for (const t of trees) (o[t.v] ||= []).push(t.m);
    return o;
  }, [trees]);
  return (
    <>
      {(Object.keys(by) as Variant[]).map((v) => (
        <group key={v}>
          <Instanced part={parts[v].branches} matrices={by[v]} />
          <Instanced part={parts[v].leaves} matrices={by[v]} />
        </group>
      ))}
    </>
  );
}

/** Street lamps along every sidewalk, down the boulevard and round the plaza. */
function Lamps() {
  const [mats, spots] = useMemo(() => {
    const out: THREE.Matrix4[] = [];
    for (let k = 0; k < STREETS; k++)
      for (let x = BLVD + 14; x < EAST; x += 15) for (const s of [-1, 1]) for (const side of [-1, 1]) out.push(mat4(s * x, 0, streetZ(k) + side * (ROAD + 0.35), 1));
    // the boulevard: between its trees, clear of the corners
    for (let z = NORTH + 11.5; z < PLAZA_Z - 18; z += 22) {
      if (STREET_HALVES.some((h) => Math.abs(z - streetZ(h.street)) < ROAD + 3)) continue;
      for (const s of [-1, 1]) out.push(mat4(s * (BLVD + 0.45), 0, z, 1));
    }
    for (let k = 0; k < 8; k++) out.push(mat4(Math.sin(((k + 0.5) * Math.PI) / 4) * 13.5, 0.14, PLAZA_Z + Math.cos(((k + 0.5) * Math.PI) / 4) * 13.5, 1));
    return [out, out.map((m) => [m.elements[12], m.elements[14]] as [number, number])] as const;
  }, []);
  const pole = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.07, 0.1, 4.6, 8);
    g.translate(0, 2.3, 0);
    return g;
  }, []);
  const head = useMemo(() => {
    const g = new THREE.SphereGeometry(0.26, 14, 10);
    g.translate(0, 4.7, 0);
    return g;
  }, []);
  const glow = useMemo(() => glowing(new THREE.MeshStandardMaterial({ color: '#fff7e6', emissive: '#ffcf8a' }), 0.3, 5), []);
  return (
    <>
      <InstancedBoxes geo={pole} mats={mats} material={MAT.trim} shadow />
      <InstancedBoxes geo={head} mats={mats} material={glow} />
      <LampPatches spots={spots} />
    </>
  );
}

/* ───────────── the entrance plaza: a fountain, Jarvis, the live guide's screen ───────────── */

function Plaza() {
  const title = useCanvasTexture(() => plaque('שכונת האתרים', `${VILLAS.length} וילות · וילה לכל אתר`, '#38bdf8'), []);
  return (
    <group position={[0, 0, PLAZA_Z]}>
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <cylinderGeometry args={[17, 17, 0.14, 72]} />
        <meshStandardMaterial color="#a59e92" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow material={MAT.stone}>
        <cylinderGeometry args={[4.2, 4.4, 0.7, 48]} />
      </mesh>
      <mesh position={[0, 0.78, 0]}>
        <cylinderGeometry args={[3.9, 3.9, 0.05, 48]} />
        <meshStandardMaterial color="#5aa7d6" roughness={0.05} metalness={0.4} />
      </mesh>
      <mesh position={[0, 1.4, 0]} castShadow material={MAT.stone}>
        <cylinderGeometry args={[0.5, 0.7, 1.4, 24]} />
      </mesh>
      {/* the entrance arch, its name toward the arriving visitor */}
      <group position={[0, 0, 19]}>
        {[-6, 6].map((x) => (
          <mesh key={x} position={[x, 3, 0]} castShadow material={MAT.trim}>
            <boxGeometry args={[0.5, 6, 0.5]} />
          </mesh>
        ))}
        <mesh position={[0, 6.2, 0]} castShadow material={MAT.trim}>
          <boxGeometry args={[12.6, 0.5, 0.6]} />
        </mesh>
        {title && (
          <>
            <mesh position={[0, 5, 0.32]}>
              <planeGeometry args={[8, 1.66]} />
              <meshBasicMaterial ref={dimmed(0.7)} map={title} transparent toneMapped={false} />
            </mesh>
            <mesh position={[0, 5, -0.32]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[8, 1.66]} />
              <meshBasicMaterial ref={dimmed(0.7)} map={title} transparent toneMapped={false} />
            </mesh>
          </>
        )}
      </group>
      <Suspense fallback={null}>
        <Jarvis />
      </Suspense>
      <LiveScreen />
    </group>
  );
}

/** Jarvis by the fountain: waves when you choose a villa, a thumbs-up when you come back. */
function Jarvis() {
  const gltf = useGLTF(ROBOT, false, true);
  const scene = useMemo(() => {
    const s = cloneSkinned(gltf.scene) as THREE.Object3D;
    s.scale.setScalar(0.32);
    s.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        (o as THREE.Mesh).frustumCulled = false;
      }
    });
    return s;
  }, [gltf]);
  const { actions } = useAnimations(gltf.animations, scene);
  const selected = useVillage((s) => s.selected);
  useEffect(() => void actions.Idle?.play(), [actions]);
  useEffect(() => {
    const g = actions[selected === null ? 'ThumbsUp' : 'Wave'];
    if (!g) return;
    g.reset().setLoop(THREE.LoopOnce, 1).fadeIn(0.2).play();
    const t = setTimeout(() => g.fadeOut(0.4), 1800);
    return () => clearTimeout(t);
  }, [selected, actions]);
  return (
    <group position={[0, 0.14, 7]}>
      <primitive object={scene} />
    </group>
  );
}

/** The live guide's video (LiveAvatar) on a screen over the fountain, while a call is on. */
function LiveScreen() {
  const video = useLiveAvatar((s) => s.video);
  const tex = useMemo(() => {
    if (!video) return null;
    const t = new THREE.VideoTexture(video);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [video]);
  useEffect(() => () => tex?.dispose(), [tex]);
  if (!tex) return null;
  return (
    <group position={[0, 5.2, 0]}>
      {[0, Math.PI].map((ry) => (
        <group key={ry} rotation={[0, ry, 0]}>
          <mesh position={[0, 0, 0.06]}>
            <planeGeometry args={[2.6, 3.45]} />
            <meshBasicMaterial map={tex} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh>
        <boxGeometry args={[2.8, 3.65, 0.1]} />
        <meshStandardMaterial color="#0f172a" emissive="#fb7185" emissiveIntensity={1.2} />
      </mesh>
    </group>
  );
}

/* ───────────── light and camera ───────────── */

const DAY_SKY = new THREE.Color('#dfe9ff');
const NIGHT_SKY = new THREE.Color('#5b74b8');
const DAY_EARTH = new THREE.Color('#7d8a5a');
const NIGHT_EARTH = new THREE.Color('#4a3a2c');

function Sun({ low }: { low: boolean }) {
  const ref = useRef<THREE.DirectionalLight>(null);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null;
  const sky = useRef<THREE.HemisphereLight>(null);
  const day = useMemo(() => new THREE.Vector3(0.45, 0.8, 0.4).normalize(), []);
  useFrame(() => {
    const l = ref.current;
    // by night the same light is the moon's: it goes out at dusk and comes back from the other side
    const n = NIGHT.value;
    const dir = n > 0.5 ? MOON : day;
    if (l && sky.current) {
      l.intensity = n > 0.5 ? (n - 0.5) * 2 * 1.05 : 3 * (1 - n * 2);
      l.color.set(n > 0.5 ? '#a9c2ff' : '#fff1dc');
      sky.current.intensity = 0.65 + (0.55 - 0.65) * n;
      sky.current.color.lerpColors(DAY_SKY, NIGHT_SKY, n);
      sky.current.groundColor.lerpColors(DAY_EARTH, NIGHT_EARTH, n);
    }
    const t = controls?.target;
    if (!l || !t) return;
    l.target.position.set(t.x, 0, t.z);
    l.position.set(t.x + dir.x * 150, dir.y * 150, t.z + dir.z * 150);
    l.target.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight ref={sky} args={['#dfe9ff', '#7d8a5a', 0.65]} />
      <directionalLight
        ref={ref}
        intensity={3}
        color="#fff1dc"
        castShadow={!low}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={70}
        shadow-camera-bottom={-70}
        shadow-camera-near={20}
        shadow-camera-far={320}
      />
    </>
  );
}

export const OVERVIEW = { pos: new THREE.Vector3(58, 92, 118), target: new THREE.Vector3(0, 0, -78) };

/** Where the camera goes: the whole neighbourhood, a villa from above its front garden, or a room. */
function viewFor(sel: number | null, room: string | null, place: string | null, floor: ShowFloor) {
  if (sel === null && place === 'show') return showView(floor);
  if (sel === null && place === 'pool') return { pos: new THREE.Vector3(POOL_AT[0] + 13.5, 8.5, POOL_AT[2] + 21.5), target: new THREE.Vector3(POOL_AT[0] - 0.5, 0, POOL_AT[2] - 0.5) };
  if (sel === null) return { pos: OVERVIEW.pos.clone(), target: OVERVIEW.target.clone() };
  const v = VILLAS[sel];
  const r = ROOMS.find((x) => x.id === room);
    // aimed at the front garden, so the house sits above the villa's card
  if (!r) return { pos: toWorld(v, 1.5, 14, 19.5), target: toWorld(v, 0, 0, 2.2) };
  return { pos: toWorld(v, ...r.eye), target: toWorld(v, r.pic[0], r.pic[1] - 0.45, r.pic[2]) };
}

function CameraFly({ reduced }: { reduced: boolean }) {
  const controls = useThree((s) => s.controls) as unknown as OrbitImpl | null;
  const camera = useThree((s) => s.camera);
  const selected = useVillage((s) => s.selected);
  const room = useVillage((s) => s.room);
  const walk = useVillage((s) => s.walk);
  const place = useVillage((s) => s.place);
  const floor = useVillage((s) => s.floor);
  const fly = useRef<{ from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; k: number; lift: number } | null>(null);
  useEffect(() => {
    if (!controls) return;
    if (walk) {
      // the walk drives the camera itself
      fly.current = null;
      return;
    }
    const { pos, target } = viewFor(selected, room, place, floor);
    const inside = room !== null;
    // inside a room the view turns around where you stand, outside it circles the villa
    controls.minDistance = inside ? 0.6 : 4;
    controls.maxDistance = inside ? 6 : 420;
    controls.maxPolarAngle = inside ? Math.PI * 0.62 : Math.PI * 0.46;
    controls.enablePan = !inside;
    if (reduced) {
      camera.position.copy(pos);
      controls.target.copy(target);
      controls.update();
      fly.current = null;
      return;
    }
    const d = camera.position.distanceTo(pos);
    fly.current = { from: camera.position.clone(), to: pos, tFrom: controls.target.clone(), tTo: target, k: 0, lift: inside ? 0 : Math.min(30, d * 0.18) };
  }, [selected, room, place, floor, walk, controls, camera, reduced]);
  useFrame((_, dt) => {
    const f = fly.current;
    if (!f || !controls) return;
    f.k = Math.min(1, f.k + dt / (f.from.distanceTo(f.to) > 60 ? 2.2 : 1.3));
    const e = f.k < 0.5 ? 4 * f.k ** 3 : 1 - (-2 * f.k + 2) ** 3 / 2;
    camera.position.lerpVectors(f.from, f.to, e);
    camera.position.y += Math.sin(Math.PI * e) * f.lift;
    controls.target.lerpVectors(f.tFrom, f.tTo, e);
    controls.update();
    if (f.k >= 1) fly.current = null;
  });
  return null;
}

export default function VillageScene({ shots, low, reduced }: { shots: Shots; low: boolean; reduced: boolean }) {
  const selected = useVillage((s) => s.selected);
  return (
    <Canvas
      shadows={!low}
      dpr={[1, low ? 1.5 : 2]}
      camera={{ position: OVERVIEW.pos.toArray(), fov: 50, near: 0.1, far: 2500 }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      onPointerMissed={() => useVillage.setState({ hovered: null })}
      onCreated={({ gl, scene, camera, get }) => {
        gl.toneMapping = THREE.NoToneMapping;
        if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __scene: scene, __cam: camera, __village: useVillage, __get: get });
      }}
    >
      <Suspense fallback={null}>
        <Sky />
        <Ground hole={POOL_HOLE} />
      </Suspense>
      <NightSky />
      <NearLamps n={low ? 2 : 4} />
      <Sun low={low} />
      <Streets />
      <Gardens low={low} />
      <Lamps />
      <Plaza />
      <Surroundings low={low} />
      <Traffic low={low} />
      <Villas shots={shots} />
      {selected !== null && <OpenVilla key={selected} v={VILLAS[selected]} shots={shots} />}
      <Suspense fallback={null}>
        <Walkers low={low} />
        <Residents />
      </Suspense>
      <Suspense fallback={null}>
        <Pool low={low} />
      </Suspense>
      <Suspense fallback={null}>
        <ShowVilla low={low} />
      </Suspense>
      <Suspense fallback={null}>
        <StreetLife low={low} />
      </Suspense>
      <OrbitControls makeDefault enableDamping maxPolarAngle={Math.PI * 0.46} minDistance={4} maxDistance={420} target={OVERVIEW.target.toArray()} />
      <CameraFly reduced={reduced} />
      <Walk reduced={reduced} />
      <Effects low={low} />
    </Canvas>
  );
}

useGLTF.preload(ROBOT, false, true);
