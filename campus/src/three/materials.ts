import * as THREE from 'three';
import { TIME } from './shared';
import { concreteSet } from './world/textures';
import { addSnow } from './world/weather';

/* ─────────────────────────── procedural ground textures ─────────────────────────── */

function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function canvas(size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!] as const;
}

function speckle(ctx: CanvasRenderingContext2D, size: number, r: () => number, n: number, alpha: number) {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(r() * 255);
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    ctx.fillRect(r() * size, r() * size, 1 + r() * 2, 1 + r() * 2);
  }
}

let groundTex: { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } | null = null;
/** Large-format architectural stone slabs with grout joints, tiled over the whole site. */
export function groundTextures() {
  if (groundTex) return groundTex;
  const size = 1024;
  const r = rand(11);
  const [c, ctx] = canvas(size);
  const [rc, rctx] = canvas(size);
  const tiles = 4;
  const t = size / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const l = 11 + r() * 4;
      ctx.fillStyle = `hsl(220 12% ${l}%)`;
      ctx.fillRect(x * t, y * t, t, t);
      const g = 120 + Math.floor(r() * 60);
      rctx.fillStyle = `rgb(${g},${g},${g})`;
      rctx.fillRect(x * t, y * t, t, t);
    }
  }
  speckle(ctx, size, r, 26000, 0.1);
  speckle(rctx, size, r, 12000, 0.3);
  ctx.strokeStyle = 'rgba(3,5,10,0.55)';
  rctx.strokeStyle = 'rgb(255,255,255)';
  for (const k of [ctx, rctx]) {
    k.lineWidth = 3;
    for (let i = 0; i <= tiles; i++) {
      k.beginPath();
      k.moveTo(i * t, 0);
      k.lineTo(i * t, size);
      k.moveTo(0, i * t);
      k.lineTo(size, i * t);
      k.stroke();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const rough = new THREE.CanvasTexture(rc);
  for (const tx of [map, rough]) {
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.anisotropy = 8;
  }
  groundTex = { map, rough };
  return groundTex;
}

let plazaTex: { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } | null = null;
/** Polished radial stone for the central plaza: concentric bands and radial joints. */
export function plazaTextures() {
  if (plazaTex) return plazaTex;
  const size = 2048;
  const r = rand(5);
  const [c, ctx] = canvas(size);
  const [rc, rctx] = canvas(size);
  const cx = size / 2;
  const bands = 9;
  for (let b = bands; b > 0; b--) {
    const rad = (b / bands) * cx;
    const l = b % 2 ? 22 : 17;
    ctx.fillStyle = `hsl(218 14% ${l}%)`;
    ctx.beginPath();
    ctx.arc(cx, cx, rad, 0, Math.PI * 2);
    ctx.fill();
    const g = b % 2 ? 70 : 110;
    rctx.fillStyle = `rgb(${g},${g},${g})`;
    rctx.beginPath();
    rctx.arc(cx, cx, rad, 0, Math.PI * 2);
    rctx.fill();
  }
  speckle(ctx, size, r, 60000, 0.12);
  for (const [k, col] of [
    [ctx, 'rgba(5,8,16,0.8)'],
    [rctx, 'rgb(230,230,230)'],
  ] as const) {
    k.strokeStyle = col;
    k.lineWidth = 3;
    for (let b = 1; b <= bands; b++) {
      k.beginPath();
      k.arc(cx, cx, (b / bands) * cx, 0, Math.PI * 2);
      k.stroke();
    }
    for (let b = 2; b <= bands; b++) {
      const n = b * 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + b * 0.3;
        k.beginPath();
        k.moveTo(cx + Math.cos(a) * ((b - 1) / bands) * cx, cx + Math.sin(a) * ((b - 1) / bands) * cx);
        k.lineTo(cx + Math.cos(a) * (b / bands) * cx, cx + Math.sin(a) * (b / bands) * cx);
        k.stroke();
      }
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const rough = new THREE.CanvasTexture(rc);
  map.anisotropy = rough.anisotropy = 8;
  plazaTex = { map, rough };
  return plazaTex;
}

/* ─────────────────────────────── building material kit ─────────────────────────────── */

export interface BuildingKit {
  /** White architectural concrete / composite cladding. */
  facade: THREE.MeshPhysicalMaterial;
  /** Tinted curtain-wall glass. Uses real transmission in high quality. */
  glass: THREE.MeshPhysicalMaterial;
  /** Dark anodised metal for mullions, roofs, equipment. */
  metal: THREE.MeshPhysicalMaterial;
  /** Brushed light metal / aluminium. */
  alu: THREE.MeshPhysicalMaterial;
  /** Neon trims (bloom). */
  accent: THREE.MeshBasicMaterial;
  /** Planting on roofs and courtyards. */
  green: THREE.MeshStandardMaterial;
  /** Photovoltaic panels. */
  solar: THREE.MeshPhysicalMaterial;
  /** Structural lattice (dome frame). */
  wire: THREE.MeshBasicMaterial;
  /** Procedural lit floors seen through the glass. */
  interior: THREE.ShaderMaterial;
  /** Photographed façade for the office volumes (set once its textures have loaded). */
  photo?: THREE.MeshStandardMaterial;
}

let concreteCache: { normalMap: THREE.Texture; roughnessMap: THREE.Texture } | null = null;
/** Shared concrete relief (normal + roughness), tiled a few times per surface. */
function concreteMaps() {
  if (!concreteCache) {
    const c = concreteSet();
    const normalMap = c.normalMap.clone();
    const roughnessMap = c.roughnessMap.clone();
    for (const t of [normalMap, roughnessMap]) {
      t.repeat.set(3, 3);
      t.needsUpdate = true;
    }
    concreteCache = { normalMap, roughnessMap };
  }
  return concreteCache;
}

/**
 * Real flat roofs are not white: every upward-facing surface of the cladding becomes a grey
 * bitumen membrane with gravel and weathering stains (world-space noise, so no texture seams).
 * Applied after addSnow, so it reuses the snow pass's world position and "up" varyings and the
 * snow still settles on top of it.
 */
function addRoof<T extends THREE.Material>(mat: T): T {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.call(mat, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        float roofHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float roofNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(roofHash(i), roofHash(i + vec2(1.0, 0.0)), f.x), mix(roofHash(i + vec2(0.0, 1.0)), roofHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float up = smoothstep(0.82, 0.95, vSnowUp);
          float grit = roofHash(floor(vSnowW.xz * 9.0));
          float stain = roofNoise(vSnowW.xz * 0.18) * 0.6 + roofNoise(vSnowW.xz * 0.9) * 0.4;
          vec3 membrane = mix(vec3(0.20, 0.205, 0.21), vec3(0.33, 0.325, 0.31), stain);
          membrane *= 0.88 + grit * 0.24;
          diffuseColor.rgb = mix(diffuseColor.rgb, membrane, up);
        }`,
      );
  };
  mat.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|roof`;
  mat.needsUpdate = true;
  return mat;
}

export function createKit(color: string, highQuality: boolean): BuildingKit {
  const accentColor = new THREE.Color(color);
  const glass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d6e6f7').lerp(accentColor, 0.1),
    // reflective architectural glass that still shows the lit floors behind it
    // (fully metallic glass would be an opaque mirror)
    metalness: highQuality ? 0.25 : 0.7,
    roughness: 0.1,
    transmission: highQuality ? 0.88 : 0,
    thickness: 0.3,
    ior: 1.45,
    attenuationColor: new THREE.Color('#9ec2ea'),
    attenuationDistance: 8,
    envMapIntensity: 1.8,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    specularIntensity: 1,
    transparent: true,
    opacity: highQuality ? 1 : 0.62,
    side: THREE.DoubleSide,
  });
  return {
    // architectural concrete: surface relief and varying roughness instead of flat plastic
    facade: addRoof(addSnow(new THREE.MeshPhysicalMaterial({
      color: '#bdbcb6',
      ...concreteMaps(),
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 1,
      metalness: 0.02,
      clearcoat: 0.1,
      clearcoatRoughness: 0.6,
      envMapIntensity: 0.85,
      transparent: true,
    }), 0.95)),
    glass,
    metal: new THREE.MeshPhysicalMaterial({ color: '#1a2130', roughness: 0.32, metalness: 0.9, envMapIntensity: 1.2, transparent: true }),
    alu: new THREE.MeshPhysicalMaterial({ color: '#b9c2cf', roughness: 0.25, metalness: 0.95, envMapIntensity: 1.1, transparent: true }),
    accent: new THREE.MeshBasicMaterial({ color: accentColor.clone().multiplyScalar(2.6), toneMapped: false, transparent: true }),
    green: addSnow(new THREE.MeshStandardMaterial({ color: '#1f6b46', roughness: 0.85, flatShading: true, transparent: true }), 0.8),
    solar: new THREE.MeshPhysicalMaterial({
      color: '#0d1d3d',
      roughness: 0.15,
      metalness: 0.7,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.6,
      transparent: true,
    }),
    wire: new THREE.MeshBasicMaterial({ color: '#8ea3bd', wireframe: true, transparent: true }),
    interior: interiorMaterial(color),
  };
}

export function disposeKit(kit: BuildingKit) {
  // the photo façade belongs to its own hook (shared textures): not disposed with the kit
  Object.entries(kit).forEach(([k, m]) => k !== 'photo' && m?.dispose());
}

/** Applies the fade of the whole exterior (cutaway / dimmed buildings). */
export function setKitOpacity(kit: BuildingKit, base: { glass: number }, o: number) {
  // Opaque while solid: glass transmission only "sees" opaque objects, so the lit
  // interior and the structure must stay in the opaque pass until the cutaway starts.
  const solid = o > 0.98;
  for (const m of [kit.facade, kit.metal, kit.alu, kit.accent, kit.green, kit.solar, kit.wire, ...(kit.photo ? [kit.photo] : [])]) {
    m.opacity = o;
    m.transparent = !solid;
    m.depthWrite = solid;
  }
  kit.glass.opacity = base.glass * o;
  kit.glass.depthWrite = false;
  kit.interior.uniforms.uOpacity.value = o;
  kit.interior.transparent = !solid;
  kit.interior.depthWrite = solid;
}

/**
 * The building's interior as seen through the glass: floor slabs every 3.2 units,
 * ceiling light strips and randomly lit bays tinted by the building colour.
 * Works in world space, so any box placed inside a glass volume looks occupied.
 */
function interiorMaterial(color: string) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: TIME, uColor: { value: new THREE.Color(color) }, uOpacity: { value: 1 }, uFloor: { value: 3.2 }, uFloorOffset: { value: 0 } },
    transparent: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; uniform float uTime; uniform float uFloor; uniform float uFloorOffset;
      varying vec3 vWorld; varying vec3 vNormalW;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float along = abs(vNormalW.x) > 0.5 ? vWorld.z : vWorld.x;
        float fl = floor((vWorld.y - uFloorOffset) / uFloor);
        float fy = fract((vWorld.y - uFloorOffset) / uFloor);
        vec2 cell = vec2(floor(along / 1.8), fl);
        float lit = step(0.32, hash(cell));
        float warm = hash(cell + 7.3);
        vec3 light = mix(vec3(1.0, 0.86, 0.66), vec3(0.75, 0.88, 1.0), warm);
        light = mix(light, uColor, 0.28);
        float ceiling = smoothstep(0.86, 0.93, fy) * (1.0 - smoothstep(0.95, 1.0, fy));
        float slab = step(fy, 0.07);
        vec3 col = vec3(0.025, 0.03, 0.045);
        col += light * lit * (0.75 + 0.35 * fy);
        col += light * ceiling * 2.4;
        col = mix(col, vec3(0.06, 0.07, 0.09), slab);
        float top = step(0.9, vNormalW.y);
        col = mix(col, vec3(0.03, 0.035, 0.05), top);
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });
}

/* ─────────────────────────────── sky & effects shaders ─────────────────────────────── */

export const SKY = {
  zenith: '#01030a',
  mid: '#070d24',
  horizon: '#1a2350',
  glow: '#3b2a6b',
  fog: '#0b1230',
};

/** Twilight-to-midnight gradient dome; its bottom matches the fog so the horizon dissolves. */
export function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(SKY.zenith) },
      uMid: { value: new THREE.Color(SKY.mid) },
      uHorizon: { value: new THREE.Color(SKY.horizon) },
      uGlow: { value: new THREE.Color(SKY.glow) },
      uFog: { value: new THREE.Color(SKY.fog) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uGlow; uniform vec3 uFog;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.18, h));
        col = mix(col, uZenith, smoothstep(0.18, 0.75, h));
        // warm-violet glow on one side of the horizon (last light of dusk)
        float side = pow(max(0.0, dot(normalize(vec2(vDir.x, vDir.z)), normalize(vec2(-0.6, -0.8)))), 3.0);
        col += uGlow * side * (1.0 - smoothstep(0.0, 0.25, h)) * 0.9;
        col = mix(uFog, col, smoothstep(-0.04, 0.03, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

const beamCache = new Map<string, THREE.ShaderMaterial>();
/** Vertical data beam: scrolling bright packets fading towards the top. */
export function beamMaterial(color: string) {
  let m = beamCache.get(color);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { uTime: TIME, uColor: { value: new THREE.Color(color) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
        void main() {
          float fade = (1.0 - vUv.y) * (1.0 - vUv.y);
          float packets = smoothstep(0.7, 1.0, fract(vUv.y * 9.0 - uTime * 0.8));
          float core = 0.35 + packets * 1.4;
          gl_FragColor = vec4(uColor * core * 2.2, fade * (0.35 + packets * 0.65));
        }
      `,
    });
    beamCache.set(color, m);
  }
  return m;
}
