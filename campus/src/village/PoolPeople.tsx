'use client';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { person, preloadPerson } from '@/three/world/People';
import { asset } from '@/lib/utils';
import { eveningCopy, preloadPoolClips, useActor } from './actor';
import { rng } from './layout';
import { BEDS, chair, deckAt, floorAt, POOL_AT, splash, SWIMMERS, WATER } from './poolPlan';
import { Stander } from './Standers';

/*
 * The people at the pool. Some go round for ever: along the deck to the board or the edge, a look
 * at the water, a jump (cannonball, star or dive), under and up again, a crawl to the steps, out,
 * and round once more. Others swim laps, chat in the shallow water, lie on the sunbeds or sit at
 * the tables. Two avatars in swimwear, in three looks each, play them all.
 */

type P = [number, number];
const G = 9.81;
/** The clips' take-off (blender/pool_clips.py). */
const OFF = 0.62;
/** The two avatars' looks: null is the avatar's own. */
interface Look {
  f: boolean;
  v: 0 | 1 | 2;
}

/** A swimmer: the avatar in its look, on a pivot at the hips so the body can tip and lie flat. */
function useSwimmer(look: Look, seed: number) {
  const name = look.f ? 'sports-female-01' : 'sports-male-01';
  const actor = useActor(person(name), seed, EXTRA, true);
  const urls = look.v ? ['body', 'head'].map((p) => asset(`/models/pool/${name}-${look.v}-${p}.webp`)) : [];
  const maps = useTexture(urls);
  const { scene } = actor;
  const hip = useMemo(() => {
    let y = 0.95;
    scene.traverse((o) => {
      if (o.name === 'Bip01') y = o.position.y * scene.scale.y;
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh || !maps.length) return;
      const dress = (src: THREE.Material) => {
        const t = /head/i.test(src.name) ? maps[1] : /body/i.test(src.name) ? maps[0] : undefined;
        if (t) {
          t.flipY = false;
          t.colorSpace = THREE.SRGBColorSpace;
          t.needsUpdate = true;
        }
        return eveningCopy(src, t);
      };
      m.material = Array.isArray(m.material) ? m.material.map(dress) : dress(m.material);
    });
    return y;
  }, [scene, maps]);
  return { ...actor, hip };
}
const EXTRA = ['talk', 'laugh', 'cheer'];

function Body({ who, root, pivot }: { who: ReturnType<typeof useSwimmer>; root: React.RefObject<THREE.Group | null>; pivot: React.RefObject<THREE.Group | null> }) {
  return (
    <group ref={root}>
      <group ref={pivot} position={[0, who.hip, 0]}>
        <group position={[0, -who.hip, 0]}>
          <primitive object={who.scene} />
        </group>
      </group>
    </group>
  );
}
const toward = (a: number, b: number, k: number) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, k);
};
const ease = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/* ───────────── round and round: jump, swim, climb out ───────────── */

interface Spot {
  /** where the feet are at take-off, and the way in from the deck */
  at: P;
  yaw: number;
  way: P[];
  dive: boolean;
}
const SPOTS: Spot[] = [
  // the board, from its south end: both sides of the deck lead there
  {
    at: [0, 9.85],
    yaw: Math.PI,
    way: [
      [0, 14.5],
      [0, 13.7],
      [0, 13],
    ],
    dive: true,
  },
  { at: [-5.2, 7.2], yaw: Math.PI / 2, way: [[-6.2, 7.2]], dive: true },
  { at: [5.2, 6.2], yaw: -Math.PI / 2, way: [[6.2, 6.2]], dive: true },
  { at: [-5.2, 3], yaw: Math.PI / 2, way: [[-6.2, 3]], dive: false },
  { at: [5.2, 2.4], yaw: -Math.PI / 2, way: [[6.2, 2.4]], dive: false },
  { at: [2.9, 11.2], yaw: Math.PI, way: [[2.9, 12.2]], dive: true },
];
/** Who is about to jump, or lands, where: one at a time in one place. */
const BUSY = new Map<number, P>();
export const LAST_JUMP = { t: -99 };

function routeToSpot(x: number, spot: Spot): P[] {
  const [first] = spot.way;
  const side = Math.abs(first[0]) > 4 ? Math.sign(first[0]) : x < 0 ? -1 : 1;
  const pts: P[] = [
    [x, -12],
    [side * 6.2, -12],
  ];
  if (Math.abs(first[0]) <= 4) pts.push([side * 6.2, first[1] > 14 ? 14.5 : 12.2]);
  return [...pts, ...spot.way, spot.at];
}

function Jumper({ id, look, seed, start }: { id: number; look: Look; seed: number; start: number }) {
  const who = useSwimmer(look, seed);
  const root = useRef<THREE.Group>(null);
  const pivot = useRef<THREE.Group>(null);
  const r = useMemo(() => rng(seed * 611 + 3), [seed]);
  const s = useRef({
    phase: 'walk' as 'walk' | 'wait' | 'jump' | 'swim' | 'climb',
    t: 0,
    x: 0,
    z: -12,
    y: 0,
    yaw: 0,
    pitch: 0,
    vy: 0,
    vh: 0,
    wet: false,
    spot: SPOTS[start % SPOTS.length],
    pts: [] as P[],
    clip: 'bomb',
    started: false,
    speed: 1.15,
  });
  const exit = useMemo(() => 0.4 + (id % 4) * 0.95, [id]);
  useEffect(
    () => () => {
      BUSY.delete(id);
      SWIMMERS[id].k = 0;
    },
    [id],
  );
  useFrame((st, raw) => {
    const dt = Math.min(raw, 0.05);
    const b = s.current;
    if (!root.current || !pivot.current) return;
    if (!b.started) {
      // the first time round: somewhere along the way, so not everyone comes from the steps
      b.started = true;
      const pts = routeToSpot(exit, b.spot);
      const cut = Math.min(pts.length - 2, 1 + (id % 3));
      [b.x, b.z] = pts[cut];
      b.pts = pts.slice(cut + 1);
    }
    b.t += dt;
    const water = WATER.y;
    let hipY = b.y;
    if (b.phase === 'walk' || b.phase === 'climb') {
      const [tx, tz] = b.pts[0] ?? [b.x, b.z];
      const d = Math.hypot(tx - b.x, tz - b.z);
      const inWater = b.z > -11 && b.z < 11 && Math.abs(b.x) < 5;
      const v = inWater ? 0.55 : b.speed;
      if (d < 0.12 || !b.pts.length) {
        b.pts.shift();
        if (!b.pts.length) {
          b.phase = 'wait';
          b.t = -0.6 - r() * 2.6;
        }
      } else {
        b.yaw = toward(b.yaw, Math.atan2(tx - b.x, tz - b.z), dt * 7);
        // straight at the point: the board is narrow
        b.x += ((tx - b.x) / d) * Math.min(d, v * dt);
        b.z += ((tz - b.z) / d) * Math.min(d, v * dt);
        who.play('walk', 0.35, v / who.gait.walk);
      }
      const ground = inWater ? floorAt(b.z) : deckAt(b.x, b.z);
      b.y += (ground + who.hip - b.y) * Math.min(1, dt * (inWater ? 5 : 10));
      if (b.y === 0) b.y = who.hip;
      b.pitch += (0 - b.pitch) * Math.min(1, dt * 3);
      hipY = b.y;
      SWIMMERS[id].k += ((inWater ? 0.4 : 0) - SWIMMERS[id].k) * Math.min(1, dt * 3);
    } else if (b.phase === 'wait') {
      b.yaw = toward(b.yaw, b.spot.yaw, dt * 6);
      b.pitch *= 1 - Math.min(1, dt * 6);
      who.play('idle', 0.3);
      const land: P = [b.spot.at[0] + Math.sin(b.spot.yaw) * 2.2, b.spot.at[1] + Math.cos(b.spot.yaw) * 2.2];
      if (b.t > 0) {
        const clear = [...BUSY].every(([k, p]) => k === id || Math.hypot(p[0] - land[0], p[1] - land[1]) > 3) && SWIMMERS.every((w, k) => k === id || w.k < 0.05 || Math.hypot(w.x - land[0], w.z - land[1]) > 1.8);
        if (clear) {
          BUSY.set(id, land);
          b.phase = 'jump';
          b.t = 0;
          b.wet = false;
          b.yaw = b.spot.yaw;
          const k = r();
          b.clip = b.spot.dive && k < 0.45 ? 'dive' : k < 0.75 ? 'bomb' : 'star';
          b.vy = b.clip === 'dive' ? 2.9 : 3.3;
          b.vh = b.clip === 'dive' ? 2.7 : 2.1;
          who.play(b.clip, 0.2, 1, true);
        } else b.t = -0.7;
      }
    } else if (b.phase === 'jump') {
      const ground = deckAt(b.spot.at[0], b.spot.at[1]) + who.hip;
      if (b.t < OFF) {
        // down into the knees and up; the toes push off
        const dip = b.t < 0.4 ? ease(b.t / 0.4) * 0.235 : 0.235 * (1 - ease((b.t - 0.4) / 0.2));
        b.y = ground - dip + Math.max(0, b.t - 0.52) * 0.8;
      } else if (!b.wet) {
        b.vy -= G * dt;
        b.y += b.vy * dt;
        b.x += Math.sin(b.yaw) * b.vh * dt;
        b.z += Math.cos(b.yaw) * b.vh * dt;
        const s1 = b.t - OFF;
        // a diver turns over the hands; the others lean back a little
        const want = b.clip === 'dive' ? 0.15 + 2.35 * ease(s1 / 0.72) : -0.12 * ease(s1 / 0.4);
        b.pitch += (want - b.pitch) * Math.min(1, dt * 18);
        const reach = b.clip === 'dive' ? 0.75 : b.clip === 'star' ? 0.55 : 0.32;
        if (b.vy < 0 && b.y - reach < water) {
          b.wet = true;
          splash(b.x, b.z, st.clock.elapsedTime, b.clip === 'dive' ? 0.65 : b.clip === 'bomb' ? 1.35 : 1.05);
          LAST_JUMP.t = st.clock.elapsedTime;
        }
      } else {
        // under: the water stops the fall and lifts the body back
        const surf = b.clip === 'dive' ? water - 0.16 : water - 0.62;
        b.vy += ((surf - b.y) * 9 - b.vy * 4.2) * dt;
        b.vh *= 1 - Math.min(1, dt * (b.clip === 'dive' ? 0.9 : 2.6));
        b.y = Math.max(b.y + b.vy * dt, floorAt(b.z) + 0.42);
        b.x = THREE.MathUtils.clamp(b.x + Math.sin(b.yaw) * b.vh * dt, -4.4, 4.4);
        b.z = THREE.MathUtils.clamp(b.z + Math.cos(b.yaw) * b.vh * dt, -8, 10.3);
        const want = b.clip === 'dive' ? Math.PI / 2 : 0;
        b.pitch += (want - b.pitch) * Math.min(1, dt * 2.2);
        SWIMMERS[id].k += (0.7 - SWIMMERS[id].k) * Math.min(1, dt * 2);
        if (b.t > (b.clip === 'dive' ? 2.7 : 4.1)) {
          b.phase = 'swim';
          b.t = 0;
          BUSY.delete(id);
        } else if (b.t > 2.55 && b.clip !== 'dive') who.play('tread', 0.3);
      }
      hipY = b.y;
    } else {
      // the crawl to the steps, keeping to one's own side
      who.play('crawl', 0.6, 1.02);
      const tx = b.z > -4 ? b.x + THREE.MathUtils.clamp(exit - b.x, -1.2, 1.2) : exit;
      const tz = b.z > -4 ? b.z - 3 : -9.2;
      b.yaw = toward(b.yaw, Math.atan2(tx - b.x, tz - b.z), dt * 1.8);
      const v = 0.95 * ease(b.t / 1.2);
      b.x += Math.sin(b.yaw) * v * dt;
      b.z += Math.cos(b.yaw) * v * dt;
      b.x = THREE.MathUtils.clamp(b.x, -4.3, 4.3);
      b.z = Math.min(b.z, 10.3);
      b.pitch += (Math.PI / 2 - 0.04 - b.pitch) * Math.min(1, dt * 2.4);
      b.y += (water - 0.13 + Math.sin(b.t * 4.2) * 0.02 - b.y) * Math.min(1, dt * 2.5);
      hipY = b.y;
      SWIMMERS[id].k += (1 - SWIMMERS[id].k) * Math.min(1, dt * 2);
      if (b.z < -8) {
        b.phase = 'climb';
        b.spot = SPOTS[Math.floor(r() * SPOTS.length)];
        b.speed = 1.05 + r() * 0.35;
        b.pts = [[exit, -11.3], ...routeToSpot(exit, b.spot)];
      }
    }
    // the ripples start at the shoulders
    SWIMMERS[id].x = b.x + Math.sin(b.yaw) * 0.4 * Math.sin(b.pitch);
    SWIMMERS[id].z = b.z + Math.cos(b.yaw) * 0.4 * Math.sin(b.pitch);
    root.current.position.set(b.x, 0, b.z);
    root.current.rotation.y = b.yaw;
    pivot.current.position.y = hipY;
    pivot.current.rotation.x = b.pitch;
    who.tick(raw, st, POOL_AT[0] + b.x, 0, POOL_AT[2] + b.z);
  });
  return <Body who={who} root={root} pivot={pivot} />;
}

/** Up and down the west lane, for ever. */
function Lapper({ id, look, seed, x, from }: { id: number; look: Look; seed: number; x: number; from: number }) {
  const who = useSwimmer(look, seed);
  const root = useRef<THREE.Group>(null);
  const pivot = useRef<THREE.Group>(null);
  const s = useRef({ z: from, dir: 1, yaw: 0, t: 0 });
  useEffect(() => () => void (SWIMMERS[id].k = 0), [id]);
  useFrame((st, raw) => {
    const dt = Math.min(raw, 0.05);
    const b = s.current;
    if (!root.current || !pivot.current) return;
    b.t += dt;
    who.play('crawl', 0.4, 0.95);
    if (b.z > 8.6) b.dir = -1;
    if (b.z < -7.4) b.dir = 1;
    b.yaw = toward(b.yaw, b.dir > 0 ? 0 : Math.PI, dt * 2);
    b.z += Math.cos(b.yaw) * 0.9 * dt;
    const px = x + Math.sin(b.yaw) * 0.45;
    root.current.position.set(px, 0, b.z);
    root.current.rotation.y = b.yaw;
    pivot.current.position.y = WATER.y - 0.13 + Math.sin(b.t * 4) * 0.02;
    pivot.current.rotation.x = Math.PI / 2 - 0.04;
    Object.assign(SWIMMERS[id], { x: px, z: b.z + Math.cos(b.yaw) * 0.4, k: 1 });
    who.tick(raw, st, POOL_AT[0] + px, 0, POOL_AT[2] + b.z);
  });
  return <Body who={who} root={root} pivot={pivot} />;
}

/** Standing on the bottom where it is shallow, chatting. */
function Wader({ id, look, seed, x, z, ry }: { id: number; look: Look; seed: number; x: number; z: number; ry: number }) {
  const who = useSwimmer(look, seed);
  const root = useRef<THREE.Group>(null);
  const pivot = useRef<THREE.Group>(null);
  useEffect(() => {
    Object.assign(SWIMMERS[id], { x, z, k: 0.28 });
    return () => void (SWIMMERS[id].k = 0);
  }, [id, x, z]);
  useFrame((st, raw) => {
    if (!root.current || !pivot.current) return;
    const k = (st.clock.elapsedTime + seed * 3.7) % 21;
    who.play(k < 9 ? 'talk' : k < 13 ? 'laugh' : 'idle', 0.6);
    root.current.position.set(x, floorAt(z), z);
    root.current.rotation.y = ry;
    who.tick(raw, st, POOL_AT[0] + x, 0, POOL_AT[2] + z);
  });
  return <Body who={who} root={root} pivot={pivot} />;
}

/** On a sunbed: hips where the back is hinged, legs to the water. */
function Lounger({ bed, look, seed }: { bed: number; look: Look; seed: number }) {
  const who = useSwimmer(look, seed);
  const root = useRef<THREE.Group>(null);
  const pivot = useRef<THREE.Group>(null);
  const [side, z] = BEDS[bed];
  useFrame((st, raw) => {
    if (!root.current || !pivot.current) return;
    who.play('lounge', 0);
    root.current.position.set(side * 8.52, 0, z);
    root.current.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    pivot.current.position.y = 0.53;
    who.tick(raw, st, POOL_AT[0] + side * 8.5, 0, POOL_AT[2] + z);
  });
  return <Body who={who} root={root} pivot={pivot} />;
}

/* ───────────── everyone ───────────── */

const F = (v: 0 | 1 | 2): Look => ({ f: true, v });
const M = (v: 0 | 1 | 2): Look => ({ f: false, v });

for (const n of ['sports-female-01', 'sports-male-01']) preloadPerson(person(n), EXTRA);
preloadPoolClips();

export default function PoolPeople({ low }: { low: boolean }) {
  const jumpers: Look[] = low ? [M(0), F(1)] : [M(0), F(1), M(2), F(2), M(1)];
  const beds: [number, Look][] = low
    ? [
        [2, F(0)],
        [8, M(1)],
      ]
    : [
        [0, M(1)],
        [3, F(0)],
        [5, F(1)],
        [6, F(2)],
        [9, M(2)],
        [10, M(0)],
      ];
  return (
    <group>
      {jumpers.map((look, i) => (
        <Suspense key={i} fallback={null}>
          <Jumper id={i} look={look} seed={501 + i * 7} start={i} />
        </Suspense>
      ))}
      <Suspense fallback={null}>
        <Lapper id={5} look={F(0)} seed={551} x={-2.6} from={-3} />
      </Suspense>
      {!low && (
        <Suspense fallback={null}>
          <Wader id={6} look={F(2)} seed={561} x={-3.6} z={-5.7} ry={0.5} />
        </Suspense>
      )}
      {!low && (
        <Suspense fallback={null}>
          <Wader id={7} look={M(1)} seed={567} x={-3.1} z={-4.7} ry={0.5 + Math.PI} />
        </Suspense>
      )}
      {beds.map(([bed, look], i) => (
        <Suspense key={bed} fallback={null}>
          <Lounger bed={bed} look={look} seed={571 + i * 5} />
        </Suspense>
      ))}
      {/* clothed: at the tables, behind and before the bar */}
      <Stander local url={person('business-female-03')} seed={601} {...chair(0, 0)} clips={['sit']} />
      <Stander local url={person('male-adult-04')} seed={602} {...chair(0, 2)} clips={['sit']} />
      {!low && (
        <>
          <Stander local url={person('female-adult-13')} seed={603} {...chair(1, 1)} clips={['sit']} />
          <Stander local url={person('male-adult-16')} seed={604} {...chair(1, 2)} clips={['sit']} />
          <Stander local url={person('female-adult-06')} seed={605} {...chair(3, 0)} clips={['sit']} />
          <Stander local url={person('male-adult-12')} seed={606} {...chair(3, 3)} clips={['sit']} />
          <Stander local url={person('female-party-02')} seed={607} x={-1.2} z={-14.7} ry={2.4} clips={['talk', 'laugh', 'idle']} />
          <Stander local url={person('male-adult-13')} seed={608} x={-0.3} z={-14.6} ry={-2.2} clips={['laugh', 'talk', 'idle']} />
          <Stander local url={person('female-adult-17')} seed={610} x={6.6} z={9.4} ry={-1.9} clips={['idle', 'talk']} cheers />
          <Stander local url={person('male-child-02')} seed={611} x={7} z={8.4} ry={-1.7} clips={['idle']} cheers />
        </>
      )}
      <Stander local url={person('business-male-02')} seed={609} x={1.2} z={-17.2} ry={0} clips={['idle', 'talk']} />
    </group>
  );
}
