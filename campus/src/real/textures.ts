import * as THREE from 'three';

/**
 * Procedural textures for the real city (no third-party content): Californian house walls
 * (stucco, two floors of windows with white frames and a door) and roof shingles. Drawn once on a canvas.
 */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, r: () => number) => void, seed: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, seeded(seed));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

let houseTex: THREE.CanvasTexture | null = null;
/** 8 m × 6 m of house wall: white-ish stucco (tinted per house by vertex colour), 2 floors. */
export function houseWallTexture() {
  if (houseTex) return houseTex;
  const W = 512;
  const H = 384; // 64 px per metre
  houseTex = canvasTex(
    W,
    H,
    (c, r) => {
      c.fillStyle = '#f2efe9';
      c.fillRect(0, 0, W, H);
      // stucco grain
      for (let i = 0; i < 26000; i++) {
        const v = 200 + Math.floor(r() * 55);
        c.fillStyle = `rgba(${v},${v - 4},${v - 10},${0.18 * r()})`;
        c.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
      }
      // weathering towards the ground
      const g = c.createLinearGradient(0, H * 0.6, 0, H);
      g.addColorStop(0, 'rgba(90,80,60,0)');
      g.addColorStop(1, 'rgba(90,80,60,0.18)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      const win = (x: number, y: number, w: number, h: number) => {
        c.fillStyle = '#fbfbf7'; // frame / trim
        c.fillRect(x - 7, y - 7, w + 14, h + 14);
        const gl = c.createLinearGradient(x, y, x + w, y + h);
        gl.addColorStop(0, '#3d4b5a');
        gl.addColorStop(0.55, '#1d2630');
        gl.addColorStop(1, '#55697c');
        c.fillStyle = gl;
        c.fillRect(x, y, w, h);
        c.fillStyle = 'rgba(255,255,255,0.85)'; // mullions
        c.fillRect(x + w / 2 - 2, y, 4, h);
        c.fillRect(x, y + h / 2 - 2, w, 4);
        c.fillStyle = 'rgba(0,0,0,0.25)'; // sill shadow
        c.fillRect(x - 7, y + h + 7, w + 14, 5);
      };
      // upper floor (top of the canvas = 6 m): two windows
      win(70, 60, 92, 100);
      win(330, 60, 92, 100);
      // ground floor: a window, the front door, a wide window
      win(60, 240, 100, 96);
      c.fillStyle = '#fbfbf7';
      c.fillRect(232, 214, 72, 170);
      c.fillStyle = '#6b4a32';
      c.fillRect(240, 222, 56, 162);
      c.fillStyle = '#d9b56a';
      c.fillRect(284, 300, 6, 6);
      win(350, 240, 120, 96);
      // eave shadow at the top
      const e = c.createLinearGradient(0, 0, 0, 26);
      e.addColorStop(0, 'rgba(0,0,0,0.35)');
      e.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = e;
      c.fillRect(0, 0, W, 26);
    },
    7,
  );
  return houseTex;
}

let shingleTex: THREE.CanvasTexture | null = null;
/** Asphalt / clay shingles, 4 m per tile; tinted per roof by vertex colour. */
export function shingleTexture() {
  if (shingleTex) return shingleTex;
  const S = 512;
  shingleTex = canvasTex(
    S,
    S,
    (c, r) => {
      c.fillStyle = '#b8b0a6';
      c.fillRect(0, 0, S, S);
      const rowH = 24;
      for (let y = 0; y < S; y += rowH) {
        const off = (y / rowH) % 2 ? 18 : 0;
        for (let x = -off; x < S; x += 36) {
          const v = 150 + Math.floor(r() * 90);
          c.fillStyle = `rgb(${v},${v - 6},${v - 12})`;
          c.fillRect(x + 1, y + 1, 34, rowH - 3);
        }
        c.fillStyle = 'rgba(0,0,0,0.35)';
        c.fillRect(0, y + rowH - 3, S, 3);
      }
      for (let i = 0; i < 9000; i++) {
        c.fillStyle = `rgba(0,0,0,${0.12 * r()})`;
        c.fillRect(r() * S, r() * S, 2, 2);
      }
    },
    11,
  );
  return shingleTex;
}

/**
 * Breaks up the tiling of a ground texture: large patches of lighter, darker and drier grass
 * from world-space noise, so a lawn never shows its repeat.
 */
export function addGroundVariation<T extends THREE.Material>(mat: T, strength = 0.35): T {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vGW;
        float gh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float n = gn(vGW * 0.012) * 0.55 + gn(vGW * 0.05) * 0.3 + gn(vGW * 0.21) * 0.15;
          vec3 dry = vec3(0.78, 0.72, 0.5);
          diffuseColor.rgb *= mix(0.78, 1.18, n);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * dry * 1.25, smoothstep(0.62, 0.85, n) * ${strength.toFixed(2)});
        }`,
      );
  };
  mat.customProgramCacheKey = () => `ground-var-${strength}`;
  return mat;
}

let glassTex: { map: THREE.CanvasTexture; orm: THREE.CanvasTexture } | null = null;
/**
 * Curtain-wall glass, 12 m × 8.6 m (4 panels, 2 floors): tall clear panes with slim aluminium
 * mullions and a white floor slab / sun canopy at every floor, as on Apple Park. "orm" carries
 * roughness (green) and metalness (blue): the panes are smooth mirrors, the slabs matte.
 */
export function glassTextures() {
  if (glassTex) return glassTex;
  const W = 512;
  const H = 368; // 12 m × 8.6 m at ~42 px/m
  const floorPx = H / 2;
  const slab = 22;
  const panel = W / 4;
  const mull = 4;
  const map = canvasTex(
    W,
    H,
    (c, r) => {
      for (let f = 0; f < 2; f++) {
        const y0 = f * floorPx;
        // the pane: dark blue-green glass, a little lighter towards the top (sky reflected)
        for (let p = 0; p < 4; p++) {
          const g = c.createLinearGradient(0, y0, 0, y0 + floorPx);
          const k = r() * 0.06;
          g.addColorStop(0, `rgb(${150 + k * 200},${178 + k * 200},${188 + k * 200})`);
          g.addColorStop(1, `rgb(${96 + k * 150},${122 + k * 150},${132 + k * 150})`);
          c.fillStyle = g;
          c.fillRect(p * panel, y0, panel, floorPx);
          c.fillStyle = 'rgba(205,212,218,0.95)';
          c.fillRect(p * panel, y0, mull, floorPx); // mullion
        }
        // white slab and canopy edge at the floor line, with its shadow on the glass below
        c.fillStyle = '#eef0ee';
        c.fillRect(0, y0 + floorPx - slab, W, slab);
        c.fillStyle = 'rgba(255,255,255,0.9)';
        c.fillRect(0, y0 + floorPx - slab, W, 3);
        const sh = c.createLinearGradient(0, y0, 0, y0 + 26);
        sh.addColorStop(0, 'rgba(0,0,0,0.35)');
        sh.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = sh;
        c.fillRect(0, y0, W, 26);
      }
    },
    71,
  );
  const orm = canvasTex(
    W,
    H,
    (c) => {
      // R unused, G = roughness, B = metalness
      c.fillStyle = 'rgb(0,8,120)'; // panes: smooth, half mirror (light glass that still shows a little of what is behind)
      c.fillRect(0, 0, W, H);
      for (let f = 0; f < 2; f++) {
        const y0 = f * floorPx;
        c.fillStyle = 'rgb(0,150,0)';
        c.fillRect(0, y0 + floorPx - slab, W, slab);
        c.fillStyle = 'rgb(0,90,200)';
        for (let p = 0; p < 4; p++) c.fillRect(p * panel, y0, mull, floorPx);
      }
    },
    72,
  );
  orm.colorSpace = THREE.NoColorSpace;
  glassTex = { map, orm };
  return glassTex;
}
