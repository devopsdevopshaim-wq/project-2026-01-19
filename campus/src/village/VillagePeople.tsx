'use client';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { humanFor, NEIGHBOURS, person, preloadPerson, useAnimSwitch, useCharacter } from '@/three/world/People';
import { useActor } from './actor';
import { NORTH_ROAD, RING, ROAD, SOUTH_ROAD, BLVD_WALK, DOOR, DOOR_OPEN, HOUSE, LOT_D, MID_Z, NV, PITCH, rng, ROOMS, roomIndex, streetZ, toWorld, useVillage, VILLAS, WALK, type Villa } from './layout';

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

const NO_CLIPS: string[] = [];
const PHONE = ['phone'];
/** Where a leader is, for whoever walks beside them. */
interface Lead {
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  out: boolean;
}

/** Walks beside a leader: a partner, a friend, a child holding the pace. */
function Beside({ url, seed, lead, side, back }: { url: string; seed: number; lead: React.RefObject<Lead>; side: number; back: number }) {
  const { scene, gait, play, tick } = useActor(url, seed, NO_CLIPS);
  const s = useRef({ x: 0, z: 0, yaw: 0, on: false });
  useFrame((st, raw) => {
    const dt = Math.min(raw, 0.1);
    const b = s.current;
    const l = lead.current;
    if (!l.out) {
      scene.visible = false;
      b.on = false;
      return;
    }
    const tx = l.pos.x + Math.cos(l.yaw) * side - Math.sin(l.yaw) * back;
    const tz = l.pos.z - Math.sin(l.yaw) * side - Math.cos(l.yaw) * back;
    if (!b.on) Object.assign(b, { x: tx, z: tz, yaw: l.yaw, on: true });
    const dx = tx - b.x;
    const dz = tz - b.z;
    const d = Math.hypot(dx, dz);
    // at a corner the outer one hurries, the inner one waits
    const v = Math.min(l.speed * 1.45, d * 2.6 + l.speed * 0.25);
    const step = Math.min(d, v * dt);
    if (d > 0.02) {
      b.x += (dx / d) * step;
      b.z += (dz / d) * step;
    }
    b.yaw = turn(b.yaw, d > 0.5 ? Math.atan2(dx, dz) : l.yaw, dt * 5);
    const real = dt > 0 ? step / dt : 0;
    if (real > 0.25) play('walk', 0.3, Math.min(1.8, real / gait.walk));
    else play('idle', 0.4);
    scene.position.set(b.x, 0, b.z);
    scene.rotation.y = b.yaw;
    tick(raw, st, scene.position.x, 0, scene.position.z);
  });
  return <primitive object={scene} />;
}

type Party = 'alone' | 'phone' | 'couple' | 'family';

/** A neighbour: picks a villa, walks there, goes in, comes out, and on to the next. */
function Walker({ seed, url, party = 'alone', mates = [] }: { seed: number; url: string; party?: Party; mates?: string[] }) {
  const { scene, gait, play, tick } = useActor(url, seed, party === 'phone' ? PHONE : NO_CLIPS);
  const r = useMemo(() => rng(seed * 7919 + 5), [seed]);
  const lane = useMemo(() => (r() - 0.5) * (party === 'alone' || party === 'phone' ? 0.9 : 0.3), [r, party]);
  const speed = useMemo(() => (party === 'family' ? 0.9 : 1.05) + r() * 0.35, [r, party]);
  const lead = useRef<Lead>({ pos: new THREE.Vector3(), yaw: 0, speed: 1, out: false });
  const rest = useRef({ at: 0, until: 0 });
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
  /** A villa near what you are looking at: that is where people are worth being. */
  const near = (look: THREE.Vector3) => {
    let best = pick(-1);
    for (let k = 0; k < 9; k++) {
      const i = pick(-1);
      if (Math.hypot(VILLAS[i].x - look.x, VILLAS[i].z - look.z) < Math.hypot(VILLAS[best].x - look.x, VILLAS[best].z - look.z)) best = i;
    }
    return best;
  };
  useFrame((st, dt) => {
    dt = Math.min(dt, 0.1);
    const t = st.clock.elapsedTime;
    const look = (st.controls as unknown as { target: THREE.Vector3 } | null)?.target ?? st.camera.position;
    if (!plan.current) {
      // start somewhere on a sidewalk in front of some villa, part way along
      const v = VILLAS[seed % 3 ? near(look) : pick(-1)];
      const g = w(v, DOOR.x + (r() - 0.5) * 20, LOT_D / 2);
      pos.set(g[0], 0, walkOf(v) + lane);
      const next = r() < 0.6 ? near(look) : pick(v.i);
      plan.current = { pts: routeTo(pos.x, pos.z, VILLAS[next], lane), villa: next, inside: -1, leaving: false };
    }
    const p = plan.current;
    lead.current.out = p.inside <= 0;
    if (p.inside > 0) {
      scene.visible = false;
      if (t < p.inside || useVillage.getState().selected === p.villa) return;
      // time to go: open a door (nobody saw who went in where) and walk out
      p.villa = near(look);
      const v = VILLAS[p.villa];
      DOOR_OPEN[p.villa] = t;
      p.inside = -1;
      p.leaving = true;
      const [hx, hz] = w(v, DOOR.x, HOUSE.z1 - 0.9);
      pos.set(hx, 0, hz);
      heading.current = v.ry;
      const g = w(v, DOOR.x, LOT_D / 2 - 0.2);
      p.pts = [w(v, DOOR.x, HOUSE.z1 + 0.7), g, [g[0], walkOf(v) + lane]];
    }
    // off the screen and far from where you look: gone in somewhere, to come out of a door near you
    if (t > 5 && !scene.visible && Math.hypot(pos.x - look.x, pos.z - look.z) > 70) {
      p.inside = t + 0.5 + r() * 12;
      return;
    }
    if (!p.pts.length) {
      if (p.leaving) {
        // mostly to a neighbour near by, now and then across the neighbourhood
        const next = r() < 0.75 ? near(look) : pick(p.villa);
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
    // on the phone one stops now and then to finish a sentence
    const q = rest.current;
    if (party === 'phone' && t > q.at) {
      if (q.at) q.until = t + 6 + r() * 8;
      q.at = t + 22 + r() * 30;
    }
    if (t < q.until) play('phone', 0.5);
    else if (d < 0.3) {
      p.pts.shift();
      // the last two points are the doorstep and the hall: open the door at the step, vanish inside
      if (!p.leaving && p.pts.length === 1) DOOR_OPEN[p.villa] = t;
      if (!p.leaving && !p.pts.length) p.inside = t + 3 + r() * 9;
    } else {
      heading.current = turn(heading.current, Math.atan2(dx, dz), dt * 6);
      pos.x += Math.sin(heading.current) * speed * dt;
      pos.z += Math.cos(heading.current) * speed * dt;
      play('walk', 0.3, speed / gait.walk);
    }
    separate(seed, pos, dt);
    scene.position.copy(pos);
    scene.rotation.y = heading.current;
    Object.assign(lead.current, { yaw: heading.current, speed });
    lead.current.pos.copy(pos);
    // too far to see: not drawn (they keep walking)
    tick(dt, st, pos.x, 0, pos.z);
  });
  return (
    <>
      <primitive object={scene} />
      {mates.map((m, i) => (
        <Suspense key={m} fallback={null}>
          <Beside url={m} seed={seed + 1 + i} lead={lead} side={i ? -0.62 : 0.68} back={i ? 0.25 : 0.05} />
        </Suspense>
      ))}
    </>
  );
}

/** Out for an evening run, up and down the ring road's outer sidewalk. */
function Jogger({ url, seed, side, from }: { url: string; seed: number; side: 1 | -1; from: number }) {
  const { scene, gait, play, tick } = useActor(url, seed, NO_CLIPS);
  const s = useRef({ z: from, dir: seed % 2 ? 1 : -1, yaw: 0 });
  useFrame((st, raw) => {
    const dt = Math.min(raw, 0.1);
    const b = s.current;
    if (b.z > SOUTH_ROAD + 38) b.dir = -1;
    if (b.z < NORTH_ROAD) b.dir = 1;
    b.yaw = turn(b.yaw, b.dir > 0 ? 0 : Math.PI, dt * 3);
    b.z += Math.cos(b.yaw) * 2.7 * dt;
    play('run', 0.3, 2.7 / gait.run);
    scene.position.set(side * (RING + ROAD + 1) + Math.sin(b.yaw) * 0.4 - b.dir * 0.35, 0.14, b.z);
    scene.rotation.y = b.yaw;
    tick(raw, st, scene.position.x, 0, scene.position.z);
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

const adult = (k: number) => NEIGHBOURS.filter((u) => !u.includes('child'))[k % (NEIGHBOURS.length - 2)];

/** Everyone who walks the streets: people alone, on the phone, couples, families, joggers. */
export default function Walkers({ low }: { low: boolean }) {
  const cast = useMemo(() => {
    const out: { seed: number; url: string; party: Party; mates: string[] }[] = [];
    const n = low ? 9 : 34;
    for (let k = 0; k < n; k++) {
      const party: Party = k % 7 === 2 || k % 7 === 5 ? 'couple' : k % 7 === 3 ? 'family' : k % 7 === 6 ? 'phone' : 'alone';
      const child = person(k % 2 ? 'female-child-01' : k % 4 ? 'male-child-01' : 'male-child-02');
      const mates = party === 'couple' ? [adult(k * 5 + 8)] : party === 'family' ? [adult(k * 5 + 8), child] : [];
      out.push({ seed: 21 + k * 13, url: adult(k * 5 + 1), party, mates });
    }
    for (const c of out) {
      preloadPerson(c.url, c.party === 'phone' ? PHONE : NO_CLIPS);
      for (const m of c.mates) preloadPerson(m);
    }
    return out;
  }, [low]);
  return (
    <>
      {cast.map((c) => (
        <Suspense key={c.seed} fallback={null}>
          <Walker {...c} />
        </Suspense>
      ))}
      <Suspense fallback={null}>
        <Jogger url={person('sports-female-02')} seed={901} side={-1} from={20} />
        {!low && <Jogger url={person('sports-male-04')} seed={902} side={-1} from={-30} />}
        {!low && <Jogger url={person('sports-male-04')} seed={903} side={1} from={10} />}
      </Suspense>
    </>
  );
}
