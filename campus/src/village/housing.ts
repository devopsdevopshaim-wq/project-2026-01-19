import * as THREE from 'three';
import { NIGHT } from './night';

/**
 * Israeli apartment-block façades, drawn once on a canvas: Jerusalem-stone or plaster walls,
 * aluminium windows with roller shutters at different heights, and stacked balconies with
 * stone parapets or glass rails. The tile is 6 floors × 6 bays in the same layout as the photo
 * façades (see facadeGeometry), so floors and bays land where the building's geometry puts them.
 */

const S = 1024;
const CELL = S / 6;
/** Where floor 1's slab and bay 1's pier sit on the tile (matches facadeGeometry's U0 / V0). */
const OX = 90;
const OY = 115;

export interface Cladding {
  wall: string;
  joint: string;
  /** stone courses (true) or smooth plaster */
  stone: boolean;
  /** which of the six bays are balcony stacks */
  balconies: number[];
  glassRail: boolean;
}

export const CLADDINGS: Cladding[] = [
  { wall: '#e6d8bd', joint: '#cdbd9f', stone: true, balconies: [1, 4], glassRail: false },
  { wall: '#efece6', joint: '#dcd8cf', stone: false, balconies: [0, 2, 5], glassRail: true },
  { wall: '#e2cfb0', joint: '#c9b493', stone: true, balconies: [2, 3], glassRail: true },
];

function hash(a: number, b: number) {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function shade(hex: string, k: number) {
  const c = new THREE.Color(hex).multiplyScalar(k);
  return `#${c.getHexString()}`;
}

/** Draw `fn` at (x, y) and at its wrapped copies, so cells crossing the tile's edge repeat. */
function wrapped(g: CanvasRenderingContext2D, x: number, y: number, fn: (x: number, y: number) => void) {
  for (const dx of [0, -S, S]) for (const dy of [0, -S, S]) fn(x + dx, y + dy);
  void g;
}

export function claddingTexture(c: Cladding, seed: number) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = c.wall;
  g.fillRect(0, 0, S, S);
  // stone courses: 38 cm rows with staggered joints, each stone a slightly different tone
  if (c.stone) {
    const row = CELL / 8;
    for (let y = 0; y < S; y += row) {
      const shift = (Math.round(y / row) % 2) * 22;
      for (let x = -shift; x < S; x += 44 + hash(x, y + seed) * 26) {
        const w = 44 + hash(x + 1, y) * 26;
        g.fillStyle = shade(c.wall, 0.95 + hash(x, y * 3 + seed) * 0.09);
        g.fillRect(x, y, w, row);
        g.fillStyle = c.joint;
        g.fillRect(x, y, 2, row);
      }
      g.fillStyle = c.joint;
      g.fillRect(0, y, S, 2);
    }
  } else {
    // plaster: a faint mottling
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(0,0,0,${0.012 + hash(i, seed) * 0.02})`;
      g.fillRect(hash(i, 1) * S, hash(i, 2) * S, 8 + hash(i, 3) * 26, 6 + hash(i, 4) * 18);
    }
  }
  for (let fl = 0; fl < 6; fl++) {
    // the floor's top edge on the canvas (canvas y grows downward, floors upward)
    const top = OY - (fl + 1) * CELL;
    // the slab line between floors
    wrapped(g, 0, top + CELL - 5, (x, y) => {
      g.fillStyle = shade(c.wall, 0.88);
      g.fillRect(x, y, S, 7);
    });
    for (let b = 0; b < 6; b++) {
      const left = OX + b * CELL;
      const balcony = c.balconies.includes(b);
      wrapped(g, left, top, (x, y) => (balcony ? drawBalcony(g, c, x, y, hash(b, fl + seed)) : drawWindow(g, c, x, y, hash(b * 7, fl + seed), b % 3 === 1)));
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function drawWindow(g: CanvasRenderingContext2D, c: Cladding, x: number, y: number, h: number, wide: boolean) {
  const w = wide ? 112 : 78;
  const ht = wide ? 92 : 98;
  const wx = x + (CELL - w) / 2;
  const wy = y + 36;
  // a stone sill and lintel
  g.fillStyle = shade(c.wall, 0.8);
  g.fillRect(wx - 8, wy + ht + 2, w + 16, 7);
  // the aluminium frame and the dark glass
  g.fillStyle = '#d9dcdf';
  g.fillRect(wx - 4, wy - 4, w + 8, ht + 8);
  const grd = g.createLinearGradient(0, wy, 0, wy + ht);
  grd.addColorStop(0, '#3b4a5a');
  grd.addColorStop(1, '#1d2733');
  g.fillStyle = grd;
  g.fillRect(wx, wy, w, ht);
  g.fillStyle = '#d9dcdf';
  g.fillRect(wx + w / 2 - 2, wy, 4, ht);
  // the roller shutter, down a different amount at every window
  const down = Math.floor(h * h * 0.85 * ht);
  g.fillStyle = '#c9ccc9';
  g.fillRect(wx - 4, wy - 14, w + 8, 12);
  if (down > 4) {
    g.fillStyle = '#d6d8d4';
    g.fillRect(wx, wy, w, down);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    for (let k = 4; k < down; k += 5) g.fillRect(wx, wy + k, w, 1);
  }
  // an air conditioner under some windows
  if (h > 0.62) {
    g.fillStyle = '#eeeeea';
    g.fillRect(wx + w - 34, wy + ht + 12, 40, 24);
    g.fillStyle = '#b7bab6';
    for (let k = 0; k < 4; k++) g.fillRect(wx + w - 30 + k * 9, wy + ht + 16, 5, 16);
  }
}

function drawBalcony(g: CanvasRenderingContext2D, c: Cladding, x: number, y: number, h: number) {
  // the recess, in shadow, with a glass door and a window
  g.fillStyle = shade(c.wall, 0.52);
  g.fillRect(x + 8, y + 18, CELL - 16, CELL - 24);
  g.fillStyle = '#26313d';
  g.fillRect(x + 22, y + 34, 58, CELL - 46);
  g.fillRect(x + 92, y + 44, 56, 62);
  g.fillStyle = '#cfd3d6';
  g.fillRect(x + 50, y + 34, 3, CELL - 46);
  // laundry or a plant on some balconies
  if (h > 0.55) {
    g.fillStyle = h > 0.8 ? '#5c8a3a' : '#e7e2d6';
    g.fillRect(x + 100, y + 92, 34, 24);
  }
  // the parapet: stone, or glass on a thin rail
  const py = y + CELL - 62;
  if (c.glassRail) {
    g.fillStyle = 'rgba(170,200,215,0.55)';
    g.fillRect(x + 8, py, CELL - 16, 56);
    g.fillStyle = '#e4e6e7';
    g.fillRect(x + 8, py - 3, CELL - 16, 5);
  } else {
    g.fillStyle = shade(c.wall, 1.04);
    g.fillRect(x + 6, py, CELL - 12, 56);
    g.fillStyle = shade(c.wall, 0.86);
    g.fillRect(x + 6, py, CELL - 12, 5);
  }
}

/** The same tile seen at night: only the glass, glowing (white; the shader chooses which and how). */
function glowTexture(c: Cladding, seed: number) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S / 2;
  const g = cv.getContext('2d')!;
  g.scale(0.5, 0.5);
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  for (let fl = 0; fl < 6; fl++)
    for (let b = 0; b < 6; b++) {
      const top = OY - (fl + 1) * CELL;
      const wide = b % 3 === 1;
      wrapped(g, OX + b * CELL, top, (x, y) => {
        const soft = g.createLinearGradient(0, y + 30, 0, y + CELL - 20);
        soft.addColorStop(0, '#ffffff');
        soft.addColorStop(1, '#8a8a8a');
        g.fillStyle = soft;
        if (c.balconies.includes(b)) {
          // the balcony door and window, and a little light on the recess around them
          g.fillStyle = '#1c1c1c';
          g.fillRect(x + 8, y + 18, CELL - 16, CELL - 80);
          g.fillStyle = soft;
          g.fillRect(x + 22, y + 34, 58, CELL - 96);
          g.fillRect(x + 92, y + 44, 56, 62);
          return;
        }
        const w = wide ? 112 : 78;
        const ht = wide ? 92 : 98;
        const h = hash(b * 7, fl + seed);
        const down = Math.floor(h * h * 0.85 * ht);
        const wx = x + (CELL - w) / 2;
        g.fillRect(wx, y + 36 + down, w / 2 - 2, ht - down);
        g.fillRect(wx + w / 2 + 2, y + 36 + down, w / 2 - 2, ht - down);
      });
    }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

const cache = new Map<number, THREE.MeshStandardMaterial>();
/** One material per cladding, shared by every building that wears it. */
export function claddingMaterial(i: number) {
  let m = cache.get(i);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: claddingTexture(CLADDINGS[i], i * 17 + 3), roughness: 0.88, metalness: 0, emissive: '#ffffff', emissiveMap: glowTexture(CLADDINGS[i], i * 17 + 3) });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = NIGHT;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nuniform float uNight;\nfloat wh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }')
        .replace(
          '#include <emissivemap_fragment>',
          `{
            // one flat's window: the cell on the wall, and which stretch of street it stands on
            vec2 cell = floor(vMapUv * 6.0 - vec2(${(OX / CELL).toFixed(4)}, ${((S - OY) / CELL).toFixed(4)}));
            vec3 id = vec3(cell, floor((vAt.x + vAt.z) / 90.0));
            float r = wh(id);
            vec3 lamp = mix(vec3(1.0, 0.6, 0.27), vec3(1.0, 0.86, 0.66), wh(id + 5.0));
            if (r > 0.40) lamp = vec3(0.4, 0.58, 1.0);
            totalEmissiveRadiance = lamp * texture2D(emissiveMap, vEmissiveMapUv).g * step(r, 0.44) * uNight * (0.45 + 0.8 * wh(id + 9.0));
          }`,
        );
    };
    m.customProgramCacheKey = () => 'cladding-night';
    cache.set(i, m);
  }
  return m;
}
