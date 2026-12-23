import { rng } from './layout';
import { loops } from './city';

/**
 * The moving traffic, without three.js: each car follows a closed loop on its right-hand lane
 * (see loops in city.ts), slows for the car ahead and gives way at crossings.
 */

interface Path {
  xs: Float32Array;
  zs: Float32Array;
  /** distance from the start to each point */
  ds: Float32Array;
  len: number;
}

function pathOf(pts: [number, number][]): Path {
  const n = pts.length;
  const xs = new Float32Array(n + 1);
  const zs = new Float32Array(n + 1);
  const ds = new Float32Array(n + 1);
  let d = 0;
  for (let i = 0; i <= n; i++) {
    const [x, z] = pts[i % n];
    if (i) d += Math.hypot(x - xs[i - 1], z - zs[i - 1]);
    xs[i] = x;
    zs[i] = z;
    ds[i] = d;
  }
  return { xs, zs, ds, len: d };
}

export interface Car {
  path: Path;
  s: number;
  i: number;
  v: number;
  max: number;
  x: number;
  z: number;
  yaw: number;
  /** how long it has been held up (s): past a few seconds it goes anyway */
  waited: number;
}

const STEPS = 10;
/** Each car's next 2.5 s along its road, 0.25 s apart (x, z pairs). */
const FUT: Float32Array[] = [];
const TURN: number[] = [];
const TMP = new Float32Array(4);

/** Where car c will be `ahead` metres farther along its loop (does not move it). */
function at(c: Car, ahead: number, out: Float32Array, o: number) {
  const p = c.path;
  let s = c.s + ahead;
  let i = c.i;
  if (s >= p.len) {
    s -= p.len;
    i = 0;
  }
  while (p.ds[i + 1] < s) i++;
  const t = (s - p.ds[i]) / Math.max(1e-6, p.ds[i + 1] - p.ds[i]);
  out[o] = p.xs[i] + (p.xs[i + 1] - p.xs[i]) * t;
  out[o + 1] = p.zs[i] + (p.zs[i + 1] - p.zs[i]) * t;
}

function sample(c: Car) {
  const p = c.path;
  while (c.s >= p.len) {
    c.s -= p.len;
    c.i = 0;
  }
  while (p.ds[c.i + 1] < c.s) c.i++;
  const t = (c.s - p.ds[c.i]) / Math.max(1e-6, p.ds[c.i + 1] - p.ds[c.i]);
  const x0 = p.xs[c.i];
  const z0 = p.zs[c.i];
  const dx = p.xs[c.i + 1] - x0;
  const dz = p.zs[c.i + 1] - z0;
  c.x = x0 + dx * t;
  c.z = z0 + dz * t;
  const want = Math.atan2(dx, dz);
  let d = want - c.yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  c.yaw = Math.atan2(Math.sin(c.yaw + d * 0.35), Math.cos(c.yaw + d * 0.35));
}

/** One step of the traffic: each car follows its loop, slows for the car ahead, gives way at crossings. */
export function stepTraffic(cars: Car[], dt: number) {
  while (FUT.length < cars.length) FUT.push(new Float32Array(STEPS * 2));
  cars.forEach((c, i) => {
    const v = Math.max(c.v, 3);
    for (let k = 0; k < STEPS; k++) at(c, (k + 1) * 0.25 * v, FUT[i], k * 2);
    // how much the road turns over the next 12 m: 0 on a straight, about 1.6 through a corner
    const f = FUT[i];
    const h0 = Math.atan2(f[2] - f[0], f[3] - f[1]);
    at(c, 12, TMP, 0);
    at(c, 14, TMP, 2);
    const h1 = Math.atan2(TMP[2] - TMP[0], TMP[3] - TMP[1]);
    TURN[i] = Math.max(Math.abs(Math.atan2(Math.sin(c.yaw - h0), Math.cos(c.yaw - h0))), Math.abs(Math.atan2(Math.sin(h1 - c.yaw), Math.cos(h1 - c.yaw))));
  });
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    const fx = Math.sin(c.yaw);
    const fz = Math.cos(c.yaw);
    // the nearest car in front, in a narrow cone; when two see each other, the lower number goes first
    let gap = 1e9;
    for (let j = 0; j < cars.length; j++) {
      if (j === i) continue;
      const o = cars[j];
      const dx = o.x - c.x;
      const dz = o.z - c.z;
      const ahead = dx * fx + dz * fz;
      if (ahead <= 0 || ahead > 16) continue;
      if (Math.abs(dx * fz - dz * fx) > 2.2) continue;
      const ox = Math.sin(o.yaw);
      const oz = Math.cos(o.yaw);
      const sees = -dx * ox - dz * oz > 0 && Math.abs(-dx * oz + dz * ox) < 2.2;
      if (sees && j > i) continue;
      gap = Math.min(gap, ahead);
    }
    // crossings: compare where both cars will be along their own roads over the next 2.5 s
    // (±0.5 s); if they would meet, the one farther from the meeting point gives way
    let hold = 1e9;
    const fi = FUT[i];
    for (let j = 0; j < cars.length; j++) {
      if (j === i) continue;
      const o = cars[j];
      if (Math.abs(o.x - c.x) > 32 || Math.abs(o.z - c.z) > 32) continue;
      const ox = Math.sin(o.yaw);
      const oz = Math.cos(o.yaw);
      // in the same lane and clearly ahead or behind: the following rule above handles it
      const along = (o.x - c.x) * fx + (o.z - c.z) * fz;
      if (fx * ox + fz * oz > 0.8 && Math.abs((o.x - c.x) * fz - (o.z - c.z) * fx) < 1.9 && Math.abs(along) > 4.5) continue;
      const fj = FUT[j];
      let best = 1e9;
      let bk = 0;
      let bm = 0;
      for (let k = 0; k < STEPS; k++)
        for (let m = Math.max(0, k - 2); m <= Math.min(STEPS - 1, k + 2); m++) {
          const d = Math.hypot(fi[k * 2] - fj[m * 2], fi[k * 2 + 1] - fj[m * 2 + 1]);
          if (d < best) {
            best = d;
            bk = k;
            bm = m;
          }
        }
      if (best > 3.3) continue;
      // the same pair of moments from both cars' side, so the two always agree on who goes first:
      // one clearly there first (0.75 s) goes; otherwise the car on the straight (the main road)
      // goes and the turning one gives way; a tie goes to the lower number
      if (bk + 3 <= bm) continue;
      if (bk < bm + 3) {
        const ti = TURN[i];
        const tj = TURN[j];
        if (ti < tj - 0.15 || (Math.abs(ti - tj) <= 0.15 && i < j)) continue;
      }
      hold = Math.min(hold, Math.hypot(fi[bk * 2] - c.x, fi[bk * 2 + 1] - c.z));
    }
    // is anything at all right in front (any direction)? then never creep on
    let blocked = false;
    for (let j = 0; j < cars.length && !blocked; j++) {
      if (j === i) continue;
      const dx = cars[j].x - c.x;
      const dz = cars[j].z - c.z;
      const ahead = dx * fx + dz * fz;
      if (!(ahead > 0 && ahead < 6 && Math.abs(dx * fz - dz * fx) < 2.6)) continue;
      // nose to nose, each in the other's way: the lower number creeps through
      const ox = Math.sin(cars[j].yaw);
      const oz = Math.cos(cars[j].yaw);
      const back = -dx * ox - dz * oz;
      const mutual = back > 0 && back < 6 && Math.abs(-dx * oz + dz * ox) < 2.6;
      blocked = !mutual || j < i;
    }
    // slower through the turns
    const p = c.path;
    const k = Math.min(p.xs.length - 2, c.i + 2);
    const head = Math.atan2(p.xs[k + 1] - p.xs[k], p.zs[k + 1] - p.zs[k]);
    const turn = Math.abs(Math.atan2(Math.sin(head - c.yaw), Math.cos(head - c.yaw)));
    let want = c.max * (turn > 0.2 ? 0.55 : 1);
    if (gap < 16) want = Math.min(want, Math.max(0, (gap - 6) * 0.9));
    if (hold < 1e9) want = Math.min(want, Math.max(0, (hold - 4.5) * 0.8));
    c.waited = want < 0.3 ? c.waited + dt : 0;
    // held up too long (a knot of three at a crossing): creep on, unless a car is right in front
    if (c.waited > 4 && !blocked) want = 1.5;
    c.v += (want - c.v) * Math.min(1, dt * (want < c.v ? 3 : 1.2));
    c.s += c.v * dt;
    sample(c);
  }
}

/** The moving cars, each on its loop, spread along it. */
export function makeCars(low: boolean): Car[] {
  const r = rng(55);
  const out: Car[] = [];
  loops().forEach((l, li) => {
    if (low && li % 2) return;
    const path = pathOf(l.pts);
    for (let k = 0; k < l.cars; k++) {
      const c: Car = { path, s: (path.len * (k + 0.1 + r() * 0.5)) / l.cars, i: 0, v: 0, max: 7.5 + r() * 3, x: 0, z: 0, yaw: 0, waited: 0 };
      sample(c);
      // never start on top of another car (the loops meet at the crossings)
      for (let n = 0; n < 40 && out.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 12); n++) {
        c.s = (c.s + 9) % path.len;
        c.i = 0;
        sample(c);
      }
      c.yaw = Math.atan2(path.xs[c.i + 1] - path.xs[c.i], path.zs[c.i + 1] - path.zs[c.i]);
      out.push(c);
    }
  });
  return out;
}
