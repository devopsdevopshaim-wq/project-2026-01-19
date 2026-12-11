import * as THREE from 'three';
import { rng } from './site';

/**
 * Procedural PBR texture sets (albedo + normal + roughness) drawn once on canvases.
 * Normals are derived from a height field with a Sobel filter, so joints, bevels and
 * surface grain catch the low sun correctly instead of being painted on.
 */

export interface PbrSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

function makeCanvas(size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

/** Value noise (tileable) used for grain and macro variation. */
function noiseField(size: number, cell: number, seed: number) {
  const r = rng(seed);
  const n = Math.ceil(size / cell);
  const grid = Array.from({ length: n * n }, () => r());
  const at = (x: number, y: number) => grid[((y + n) % n) * n + ((x + n) % n)];
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = x / cell;
      const gy = y / cell;
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const tx = gx - x0;
      const ty = gy - y0;
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
      const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
      out[y * size + x] = a + (b - a) * sy;
    }
  }
  return out;
}

function fbm(size: number, seed: number, cells = [64, 24, 8, 3]) {
  const out = new Float32Array(size * size);
  let amp = 0.5;
  let total = 0;
  cells.forEach((c, i) => {
    const f = noiseField(size, c, seed + i * 101);
    for (let k = 0; k < out.length; k++) out[k] += f[k] * amp;
    total += amp;
    amp *= 0.55;
  });
  for (let k = 0; k < out.length; k++) out[k] /= total;
  return out;
}

export function normalFromHeight(h: Float32Array, size: number, strength: number) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) * strength;
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / len) * 0.5 * 255 + 127;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function finish(map: HTMLCanvasElement, normal: HTMLCanvasElement, rough: HTMLCanvasElement): PbrSet {
  const t = (c: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { map: t(map, true), normalMap: t(normal, false), roughnessMap: t(rough, false) };
}

function paint(size: number, fn: (x: number, y: number) => [number, number, number]) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b] = fn(x, y);
      const i = (y * size + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

const cache = new Map<string, PbrSet>();

/**
 * Interlocking concrete pavers in a basket-weave bond (texture = 2 m × 2 m),
 * bevelled edges, sand joints and per-stone colour variation.
 */
export function paverSet(): PbrSet {
  const hit = cache.get('pavers');
  if (hit) return hit;
  const size = 1024;
  const unit = size / 16; // paver = 2 units × 1 unit (≈ 25 × 12.5 cm)
  const grain = fbm(size, 3, [32, 8, 3]);
  const r = rng(77);
  const tone = Array.from({ length: 4096 }, () => r());
  const height = new Float32Array(size * size);
  const id = new Int32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // basket-weave bond: 2×2 blocks of two 2:1 pavers, alternating orientation
      const u = x / unit;
      const v = y / unit;
      const bx = Math.floor(u / 2);
      const by = Math.floor(v / 2);
      const fu = u - bx * 2;
      const fv = v - by * 2;
      let lu: number;
      let lv: number;
      let brick: number;
      if (((bx + by) & 1) === 0) {
        const row = Math.floor(fv);
        lu = fu / 2;
        lv = fv - row;
        brick = (bx * 131 + by * 71 + row * 17) & 4095;
      } else {
        const col = Math.floor(fu);
        lu = fu - col;
        lv = fv / 2;
        brick = (bx * 131 + by * 71 + col * 29 + 7) & 4095;
      }
      const edge = Math.min(lu, 1 - lu, lv, 1 - lv);
      const bevel = Math.min(1, edge / 0.06);
      const joint = edge < 0.018 ? 0 : 1;
      const i = y * size + x;
      height[i] = joint * (0.4 + 0.6 * Math.sqrt(bevel)) + grain[i] * 0.12;
      id[i] = joint ? brick : -1;
    }
  }
  const map = paint(size, (x, y) => {
    const i = y * size + x;
    if (id[i] < 0) return [92, 86, 76];
    const t = tone[id[i]];
    const g = grain[i];
    const base = 150 + t * 36 + (g - 0.5) * 34;
    return [base * 1.03, base * 0.99, base * 0.93];
  });
  const rough = paint(size, (x, y) => {
    const i = y * size + x;
    const v = id[i] < 0 ? 250 : 175 + grain[i] * 50;
    return [v, v, v];
  });
  const set = finish(map, normalFromHeight(height, size, 2.2), rough);
  cache.set('pavers', set);
  return set;
}

/** Brushed / board-marked concrete for aprons, kerbs and planters. */
export function concreteSet(): PbrSet {
  const hit = cache.get('concrete');
  if (hit) return hit;
  const size = 512;
  const g = fbm(size, 9, [48, 16, 4, 2]);
  const streak = noiseField(size, 3, 41);
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; i++) {
    const x = i % size;
    height[i] = g[i] * 0.6 + streak[(i - x) + ((x * 7) % size)] * 0.15;
  }
  const map = paint(size, (x, y) => {
    const v = 168 + (g[y * size + x] - 0.5) * 40;
    return [v, v * 0.995, v * 0.97];
  });
  const rough = paint(size, (x, y) => {
    const v = 200 + g[y * size + x] * 40;
    return [v, v, v];
  });
  const set = finish(map, normalFromHeight(height, size, 1.2), rough);
  cache.set('concrete', set);
  return set;
}

/** Fine-aggregate asphalt for the shuttle ring road. */
export function asphaltSet(): PbrSet {
  const hit = cache.get('asphalt');
  if (hit) return hit;
  const size = 512;
  const g = fbm(size, 21, [16, 4, 2, 1]);
  const map = paint(size, (x, y) => {
    const v = 52 + (g[y * size + x] - 0.5) * 38;
    return [v, v, v * 1.04];
  });
  const rough = paint(size, (x, y) => {
    const v = 215 + g[y * size + x] * 30;
    return [v, v, v];
  });
  const set = finish(map, normalFromHeight(g, size, 3), rough);
  cache.set('asphalt', set);
  return set;
}

/** Clipped boxwood hedge: dense small-leaf canopy. */
export function hedgeSet(): PbrSet {
  const hit = cache.get('hedge');
  if (hit) return hit;
  const size = 512;
  const g = fbm(size, 13, [10, 5, 2]);
  const map = paint(size, (x, y) => {
    const v = g[y * size + x];
    return [24 + v * 40, 58 + v * 70, 26 + v * 30];
  });
  const rough = paint(size, () => [215, 215, 215]);
  const set = finish(map, normalFromHeight(g, size, 6), rough);
  cache.set('hedge', set);
  return set;
}

/** Low-frequency light/dark patches, used as an AO map to break up texture tiling on lawns. */
export function macroVariation(): THREE.Texture {
  const size = 256;
  const g = fbm(size, 5, [64, 32, 12]);
  const c = paint(size, (x, y) => {
    const v = 150 + g[y * size + x] * 105;
    return [v, v, v];
  });
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
