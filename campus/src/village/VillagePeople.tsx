'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { humanFor, useAnimSwitch, useCharacter } from '@/three/world/People';
import { BLVD_WALK, DOOR, DOOR_OPEN, HOUSE, LOT_D, MID_Z, NV, PITCH, rng, ROOMS, roomIndex, streetZ, toWorld, useVillage, VILLAS, WALK, type Villa } from './layout';

/* People of the neighbourhood: they walk the sidewalks from villa to villa, open the front door,
 * go in, stay a while and come out again. In the villa you opened, two people live: the host
 * walks to whichever room you look at and turns to you; the other wanders between the rooms. */

type P = [number, number];
const CROWD = new Map<number, THREE.Vector3>();

function turn(a: number, b: number, k: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, k);
}

function separate(id: number, pos: THREE.Vector3, dt: number) {
  for (const [k, o] of CROWD) {
    if (k === id) continue;
    const dx = pos.x - o.x;
    const dz = pos.z - o.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.01 && d < 0.7) {
      const push = ((0.7 - d) / d) * dt * 2.2;
      pos.x += dx * push;
      pos.z += dz * push;
    }
  }
}

const v3 = new THREE.Vector3();
const w = (v: Villa, x: number, z: number): P => {
  toWorld(v, x, 0, z, v3);
  return [v3.x, v3.z];
};
/** The sidewalk in front of villa v, where its garden path starts. */
const walkOf = (v: Villa) => streetZ(v.street) - v.side * WALK;

/**
 * From a point on a sidewalk (or a garden gate) to villa v's front door: along the street to the
 * boulevard, along the boulevard (across it if needed) to v's street, along it to the gate.
 */
function routeTo(x: number, z: number, v: Villa, lane: number): P[] {
  const pts: P[] = [];
  const gate = w(v, DOOR.x, LOT_D / 2 - 0.2);
  const tz = walkOf(v) + lane;
  const sg: P = [gate[0], tz];
  const onBlvd = Math.abs(x) < BLVD_WALK + 1.5;
  const k = Math.round(-z / PITCH);
  const cz = onBlvd ? z : streetZ(k) + (z < streetZ(k) ? -WALK : WALK) + lane;
  const sameWalk = !onBlvd && Math.abs(cz - tz) < 1.2 && Math.sign(x) === Math.sign(gate[0]);
  if (!sameWalk) {
    let bx = (Math.sign(x) || 1) * (BLVD_WALK + lane * 0.5);
    if (!onBlvd) pts.push([bx, cz]);
    if (Math.sign(bx) !== Math.sign(gate[0])) {
      bx = Math.sign(gate[0]) * (BLVD_WALK + lane * 0.5);
      pts.push([bx, onBlvd ? z : cz]);
    }
    pts.push([bx, tz]);
  }
  pts.push(sg, gate, w(v, DOOR.x, HOUSE.z1 + 0.7), w(v, DOOR.x, HOUSE.z1 - 0.9));
  return pts;
}

interface Plan {
  pts: P[];
  villa: number;
  /** inside the villa until (s); -1 when walking */
  inside: number;
  leaving: boolean;
}

/** A neighbour: picks a villa, walks there, goes in, comes out, and on to the next. */
function Walker({ seed }: { seed: number }) {
  const { scene, actions, gait } = useCharacter(humanFor(seed), seed);
  const play = useAnimSwitch(actions);
  const r = useMemo(() => rng(seed * 7919 + 5), [seed]);
  const lane = useMemo(() => (r() - 0.5) * 0.9, [r]);
  const speed = useMemo(() => 1.05 + r() * 0.35, [r]);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const plan = useRef<Plan | null>(null);
  const heading = useRef(0);
  useEffect(() => {
    CROWD.set(seed, pos);
    return () => void CROWD.delete(seed);
  }, [seed, pos]);
  const pick = (not: number) => {
    const sel = useVillage.getState().selected;
    let i = Math.floor(r() * NV);
    for (let k = 0; k < 4 && (i === not || i === sel); k++) i = Math.floor(r() * NV);
    return i;
  };
  useFrame((st, dt) => {
    dt = Math.min(dt, 0.1);
    const t = st.clock.elapsedTime;
    if (!plan.current) {
      // start somewhere on a sidewalk in front of a random villa, part way along
      const v = VILLAS[pick(-1)];
      const g = w(v, DOOR.x + (r() - 0.5) * 20, LOT_D / 2);
      pos.set(g[0], 0, walkOf(v) + lane);
      const next = pick(v.i);
      plan.current = { pts: routeTo(pos.x, pos.z, VILLAS[next], lane), villa: next, inside: -1, leaving: false };
    }
    const p = plan.current;
    if (p.inside > 0) {
      scene.visible = false;
      if (t < p.inside || useVillage.getState().selected === p.villa) return;
      // time to go: open the door and walk out
      const v = VILLAS[p.villa];
      DOOR_OPEN[p.villa] = t;
      p.inside = -1;
      p.leaving = true;
      const g = w(v, DOOR.x, LOT_D / 2 - 0.2);
      p.pts = [w(v, DOOR.x, HOUSE.z1 + 0.7), g, [g[0], walkOf(v) + lane]];
    }
    if (!p.pts.length) {
      if (p.leaving) {
        const next = pick(p.villa);
        p.pts = routeTo(pos.x, pos.z, VILLAS[next], lane);
        p.villa = next;
        p.leaving = false;
      }
      return;
    }
    const [tx, tz] = p.pts[0];
    const dx = tx - pos.x;
    const dz = tz - pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.3) {
      p.pts.shift();
      // the last two points are the doorstep and the hall: open the door at the step, vanish inside
      if (!p.leaving && p.pts.length === 1) DOOR_OPEN[p.villa] = t;
      if (!p.leaving && !p.pts.length) p.inside = t + 8 + r() * 22;
    } else {
      heading.current = turn(heading.current, Math.atan2(dx, dz), dt * 6);
      pos.x += Math.sin(heading.current) * speed * dt;
      pos.z += Math.cos(heading.current) * speed * dt;
      play('walk', 0.3, speed / gait.walk);
    }
    separate(seed, pos, dt);
    scene.position.copy(pos);
    scene.rotation.y = heading.current;
    // too far to see: skip drawing (they keep walking)
    scene.visible = st.camera.position.distanceToSquared(pos) < 240 * 240;
  });
  return <primitive object={scene} />;
}

/* ───────────── inside the open villa ───────────── */

/** Room graph: the doorway between two rooms (villa frame). */
const LINKS: Record<string, P> = {
  'lobby-salon': [0, -1],
  'lobby-phone': [0.9, MID_Z],
  'salon-study': [-0.9, MID_Z],
  'phone-study': [0, -4.9],
};
const ROOM_IDS = ROOMS.map((x) => x.id);
const link = (a: string, b: string) => LINKS[`${a}-${b}`] ?? LINKS[`${b}-${a}`];
function roomPath(from: number, to: number): P[] {
  // ROOMS go round the house (lobby, salon, study, phone): walk round the shorter way
  if (from === to) return [];
  const dir = (to - from + 4) % 4 <= 2 ? 1 : -1;
  const pts: P[] = [];
  for (let k = from; k !== to; k = (k + dir + 4) % 4) {
    const n = (k + dir + 4) % 4;
    pts.push(link(ROOM_IDS[k], ROOM_IDS[n]));
    if (n !== to) pts.push(ROOMS[n].centre);
  }
  return pts;
}
const standAt = (k: number, host: boolean): P => ROOMS[k].stands[host ? 0 : 1];

function Resident({ v, seed, host }: { v: Villa; seed: number; host: boolean }) {
  const { scene, actions, gait } = useCharacter(humanFor(seed), seed);
  const play = useAnimSwitch(actions);
  const r = useMemo(() => rng(seed * 131 + 9), [seed]);
  const start = host ? 0 : 1 + Math.floor(r() * 3);
  const room = useRef(start);
  const pts = useRef<P[]>([]);
  const until = useRef(0);
  const local = useMemo(() => new THREE.Vector2(...standAt(start, host)), [start, host]);
  const heading = useRef(0);
  const wanted = useVillage((s) => s.room);
  useEffect(() => {
    if (!host) return;
    const to = Math.max(0, roomIndex(wanted));
    pts.current = [...roomPath(room.current, to), standAt(to, true)];
    room.current = to;
  }, [wanted, host]);
  useFrame((st, dt) => {
    dt = Math.min(dt, 0.1);
    const t = st.clock.elapsedTime;
    if (!pts.current.length) {
      if (!host && t > until.current) {
        const to = (room.current + 1 + Math.floor(r() * 3)) % 4;
        pts.current = [...roomPath(room.current, to), standAt(to, false)];
        room.current = to;
      }
      // the host turns to you; the other looks at the room's picture
      const cam = st.camera.position;
      const inv = new THREE.Vector3(cam.x - v.x, 0, cam.z - v.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -v.ry);
      const want = host ? Math.atan2(inv.x - local.x, inv.z - local.y) : Math.PI;
      heading.current = turn(heading.current, want, dt * 4);
      play('idle');
    } else {
      const [tx, tz] = pts.current[0];
      const dx = tx - local.x;
      const dz = tz - local.y;
      const d = Math.hypot(dx, dz);
      if (d < 0.2) {
        pts.current.shift();
        if (!pts.current.length) until.current = t + 5 + r() * 6;
      } else {
        heading.current = turn(heading.current, Math.atan2(dx, dz), dt * 7);
        const s = host ? 1.35 : 1;
        local.x += Math.sin(heading.current) * s * dt;
        local.y += Math.cos(heading.current) * s * dt;
        play('walk', 0.25, s / gait.walk);
      }
    }
    toWorld(v, local.x, 0.06, local.y, scene.position);
    scene.rotation.y = heading.current + v.ry;
  });
  return <primitive object={scene} />;
}

export function Residents() {
  const sel = useVillage((s) => s.selected);
  if (sel === null) return null;
  const v = VILLAS[sel];
  return (
    <group key={sel}>
      <Resident v={v} seed={3 + sel * 2} host />
      <Resident v={v} seed={4 + sel * 2} host={false} />
    </group>
  );
}

export default function Walkers({ n }: { n: number }) {
  const seeds = useMemo(() => Array.from({ length: n }, (_, k) => 21 + k * 13), [n]);
  return (
    <>
      {seeds.map((s) => (
        <Walker key={s} seed={s} />
      ))}
    </>
  );
}
