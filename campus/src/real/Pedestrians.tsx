'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { humanFor, useAnimSwitch, useCharacter } from '@/three/world/People';
import type { CityData } from './geometry';

/**
 * People walking the sidewalks of the real city: the campus's animated characters (Michelle,
 * Soldier) on the sidewalks of the streets that have one (6–15 m wide, see buildCity) and on the
 * narrow footpaths, like the paths inside Apple Park's ring. There are only a
 * few dozen, so they live where you look: anyone left far behind the view walks back in on a
 * sidewalk near it. At an intersection a walker turns into a connecting street, at a dead end
 * they turn around. Hidden from high up, where a person would be under a pixel.
 */

interface Street {
  p: number[];
  /** distance from the centre line to where people walk (the sidewalk, or one side of a footpath) */
  off: number;
  /** walking surface height: the sidewalk, or the paving of a footpath */
  y: number;
}

/** Where each street ends, to find the next street at an intersection. */
interface Net {
  streets: Street[];
  /** street ends by 8 m cell: "cx,cz" → [street, end (0 start, 1 end)] */
  ends: Map<string, [number, 0 | 1][]>;
}

const CELL = 8;
const cell = (x: number, z: number) => `${Math.round(x / CELL)},${Math.round(z / CELL)}`;

function buildNet(roads: CityData['roads']): Net {
  // streets with a sidewalk (see buildCity), and the narrow footpaths and lanes, walked on themselves
  const streets: Street[] = roads
    .filter((r) => r.w <= 15 && r.p.length >= 4)
    .map((r) => (r.w >= 6 ? { p: r.p, off: r.w / 2 + 1.6, y: 0.1 } : { p: r.p, off: Math.min(0.9, r.w / 4), y: 0.135 }));
  const ends = new Map<string, [number, 0 | 1][]>();
  streets.forEach((s, i) => {
    const add = (x: number, z: number, e: 0 | 1) => {
      const k = cell(x, z);
      if (!ends.has(k)) ends.set(k, []);
      ends.get(k)!.push([i, e]);
    };
    add(s.p[0], s.p[1], 0);
    add(s.p[s.p.length - 2], s.p[s.p.length - 1], 1);
  });
  return { streets, ends };
}

/** A walker's place on the network: street, segment, distance along it, direction, side. */
interface Place {
  st: number;
  seg: number;
  t: number;
  dir: 1 | -1;
  side: 1 | -1;
}

const segLen = (p: number[], i: number) => Math.hypot(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]);

/** A random place on a sidewalk within `r` m of (x, z), or anywhere when none is that close. */
function placeNear(net: Net, x: number, z: number, r: number, rnd: () => number): Place | null {
  if (!net.streets.length) return null;
  for (let tries = 0; tries < 400; tries++) {
    const st = Math.floor(rnd() * net.streets.length);
    const p = net.streets[st].p;
    const seg = Math.floor(rnd() * (p.length / 2 - 1));
    const len = segLen(p, seg);
    if (len < 3) continue;
    const t = rnd() * len;
    const k = t / len;
    const px = p[seg * 2] + (p[seg * 2 + 2] - p[seg * 2]) * k;
    const pz = p[seg * 2 + 1] + (p[seg * 2 + 3] - p[seg * 2 + 1]) * k;
    if (tries < 380 && Math.hypot(px - x, pz - z) > r) continue;
    return { st, seg, t, dir: rnd() < 0.5 ? 1 : -1, side: rnd() < 0.5 ? 1 : -1 };
  }
  return null;
}

/** Walks `d` metres along the network; true when the walker turned around or changed street. */
function advance(net: Net, w: Place, d: number, rnd: () => number) {
  let p = net.streets[w.st].p;
  w.t += d * w.dir;
  for (let guard = 0; guard < 8; guard++) {
    const len = segLen(p, w.seg);
    if (w.t >= 0 && w.t <= len) return;
    const nSeg = p.length / 2 - 1;
    if (w.t > len && w.seg < nSeg - 1) {
      w.t -= len;
      w.seg++;
      continue;
    }
    if (w.t < 0 && w.seg > 0) {
      w.seg--;
      w.t += segLen(p, w.seg);
      continue;
    }
    // the end of the street: another street from here, or back the way we came
    const atEnd: 0 | 1 = w.t > len ? 1 : 0;
    const ex = atEnd ? p[p.length - 2] : p[0];
    const ez = atEnd ? p[p.length - 1] : p[1];
    const next = (net.ends.get(cell(ex, ez)) ?? []).filter(([s]) => s !== w.st);
    if (next.length && rnd() < 0.85) {
      const [s, e] = next[Math.floor(rnd() * next.length)];
      w.st = s;
      p = net.streets[s].p;
      w.dir = e === 0 ? 1 : -1;
      w.seg = e === 0 ? 0 : p.length / 2 - 2;
      w.t = e === 0 ? 0.1 : segLen(p, w.seg) - 0.1;
    } else {
      w.dir = w.dir === 1 ? -1 : 1;
      w.t = atEnd ? len - 0.1 : 0.1;
    }
    return;
  }
}

const FAR = 320;
const NEAR = 140;
/** Above this camera height people are not drawn (they would be under a pixel). */
const HIDE_ABOVE = 900;

function Pedestrian({ net, seed, url }: { net: Net; seed: number; url: string }) {
  const { scene, actions, gait } = useCharacter(url, seed);
  const play = useAnimSwitch(actions);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null;
  const rnd = useMemo(() => {
    let t = seed * 2654435761;
    return () => {
      t = (t + 0x6d2b79f5) >>> 0;
      let x = Math.imul(t ^ (t >>> 15), 1 | t);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }, [seed]);
  const place = useRef<Place | null>(null);
  const speed = useMemo(() => 1.15 + rnd() * 0.4, [rnd]);
  const heading = useRef(0);
  const check = useRef(rnd());
  useEffect(() => {
    place.current = null;
  }, [net]);
  useFrame((st, dt) => {
    dt = Math.min(dt, 0.1);
    const target = controls?.target ?? new THREE.Vector3();
    scene.visible = st.camera.position.y < HIDE_ABOVE;
    if (!scene.visible) return;
    // anyone far from the view walks back in near it (checked about once a second each)
    check.current -= dt;
    if (!place.current || check.current < 0) {
      check.current = 1;
      const w = place.current;
      let far = true;
      if (w) {
        const p = net.streets[w.st].p;
        far = Math.hypot(p[w.seg * 2] - target.x, p[w.seg * 2 + 1] - target.z) > FAR;
      }
      if (far) place.current = placeNear(net, target.x, target.z, NEAR, rnd);
    }
    const w = place.current;
    if (!w) return;
    advance(net, w, speed * dt, rnd);
    const s = net.streets[w.st];
    const p = s.p;
    const i = w.seg * 2;
    const len = segLen(p, w.seg) || 1;
    const ux = (p[i + 2] - p[i]) / len;
    const uz = (p[i + 3] - p[i + 1]) / len;
    // right-hand walking: the side is fixed per walker, the direction decides which way they face
    const x = p[i] + ux * w.t - uz * s.off * w.side;
    const z = p[i + 1] + uz * w.t + ux * s.off * w.side;
    let want = Math.atan2(ux * w.dir, uz * w.dir);
    let dh = want - heading.current;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    // a sudden turn (a corner, a new street) is eased, not snapped
    want = heading.current + dh * Math.min(1, dt * 6);
    heading.current = want;
    scene.position.set(x, s.y, z);
    scene.rotation.y = heading.current;
    play('walk', 0.3, speed / gait.walk);
  });
  return <primitive object={scene} />;
}

export function Pedestrians({ roads, low }: { roads: CityData['roads']; low: boolean }) {
  const net = useMemo(() => buildNet(roads), [roads]);
  const people = useMemo(() => Array.from({ length: low ? 12 : 36 }, (_, k) => ({ seed: 501 + k * 37, url: humanFor(k) })), [low]);
  if (!net.streets.length) return null;
  return (
    <>
      {people.map((p) => (
        <Pedestrian key={p.seed} net={net} seed={p.seed} url={p.url} />
      ))}
    </>
  );
}
