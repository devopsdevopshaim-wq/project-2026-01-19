import * as THREE from 'three';

/**
 * Geometries and materials shared by every building and room.
 * One instance each for the whole app: meshes only scale them, so the GPU
 * holds a single copy no matter how many buildings are on the campus.
 */
export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
export const CYL_LOW = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
export const PLANE = new THREE.PlaneGeometry(1, 1);
export const SPHERE = new THREE.SphereGeometry(0.5, 24, 16);

export const MAT = {
  ground: new THREE.MeshStandardMaterial({ color: '#0b1220', roughness: 0.95, metalness: 0 }),
  plaza: new THREE.MeshStandardMaterial({ color: '#131c30', roughness: 0.7, metalness: 0.15 }),
  // light granite plinth (a dark blue-glossy pad reads as a game board, not a site)
  plinth: new THREE.MeshStandardMaterial({ color: '#9a978f', roughness: 0.85, metalness: 0 }),
  roomFloor: new THREE.MeshStandardMaterial({ color: '#1e2a40', roughness: 0.55, metalness: 0.1 }),
  wall: new THREE.MeshPhysicalMaterial({ color: '#c3cad6', roughness: 0.55, metalness: 0.02, clearcoat: 0.15, envMapIntensity: 0.6 }),
  desk: new THREE.MeshPhysicalMaterial({ color: '#d5dbe4', roughness: 0.25, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
  dark: new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.35, metalness: 0.6 }),
  chair: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.6, metalness: 0.2 }),
  rack: new THREE.MeshPhysicalMaterial({ color: '#111827', roughness: 0.28, metalness: 0.85, clearcoat: 0.5 }),
  trunk: new THREE.MeshStandardMaterial({ color: '#3b2f2a', roughness: 0.9 }),
  leaf: new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.8, flatShading: true }),
  lampPost: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.7 }),
};

/** Glowing (bloom) materials per accent colour, cached. */
const glowCache = new Map<string, THREE.MeshBasicMaterial>();
export function glow(color: string, strength = 2.2): THREE.MeshBasicMaterial {
  const key = `${color}|${strength}`;
  let m = glowCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), toneMapped: false });
    glowCache.set(key, m);
  }
  return m;
}

/** One time uniform shared by all animated shaders, advanced once per frame. */
export const TIME = { value: 0 };

const screenCache = new Map<string, THREE.ShaderMaterial>();
/** Animated "data screen": scanlines, a moving graph and a grid, in the accent colour. */
export function screenMaterial(color: string): THREE.ShaderMaterial {
  let m = screenCache.get(color);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { uTime: TIME, uColor: { value: new THREE.Color(color) } },
      toneMapped: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
        void main() {
          vec2 uv = vUv;
          float grid = step(0.97, fract(uv.x * 12.0)) + step(0.95, fract(uv.y * 6.0));
          float wave = 0.5 + 0.28 * sin(uv.x * 9.0 + uTime * 1.4) + 0.12 * sin(uv.x * 23.0 - uTime * 2.1);
          float line = smoothstep(0.035, 0.0, abs(uv.y - wave));
          float bars = step(uv.y, 0.25 * (0.5 + 0.5 * sin(floor(uv.x * 18.0) * 1.7 + uTime))) * step(0.3, fract(uv.x * 18.0));
          float scan = 0.85 + 0.15 * sin(uv.y * 220.0 + uTime * 6.0);
          vec3 base = vec3(0.02, 0.04, 0.08);
          vec3 col = base + uColor * (grid * 0.18 + line * 1.6 + bars * 0.7);
          float edge = step(uv.x, 0.012) + step(0.988, uv.x) + step(uv.y, 0.02) + step(0.98, uv.y);
          col += uColor * edge * 1.2;
          gl_FragColor = vec4(col * scan, 1.0);
        }
      `,
    });
    screenCache.set(color, m);
  }
  return m;
}

const pathCache = new Map<string, THREE.ShaderMaterial>();
/** Flowing light along a pathway, from the plaza towards a building. */
export function pathMaterial(color: string, length: number): THREE.ShaderMaterial {
  const key = `${color}|${length.toFixed(1)}`;
  let m = pathCache.get(key);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { uTime: TIME, uColor: { value: new THREE.Color(color) }, uLen: { value: length } },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uColor; uniform float uLen; varying vec2 vUv;
        void main() {
          float side = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
          float edge = smoothstep(0.1, 0.0, abs(vUv.x - 0.06)) + smoothstep(0.1, 0.0, abs(vUv.x - 0.94));
          float dash = smoothstep(0.55, 1.0, fract(vUv.y * uLen / 3.5 - uTime * 0.45));
          float center = smoothstep(0.18, 0.0, abs(vUv.x - 0.5));
          float a = side * (0.12 + edge * 0.55 + dash * center * 0.9);
          gl_FragColor = vec4(uColor * (1.2 + dash * 1.5), a);
        }
      `,
    });
    pathCache.set(key, m);
  }
  return m;
}

const portalCache = new Map<string, THREE.ShaderMaterial>();
/** Swirling portal surface (live-preview rooms). */
export function portalMaterial(color: string): THREE.ShaderMaterial {
  let m = portalCache.get(color);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { uTime: TIME, uColor: { value: new THREE.Color(color) } },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
        void main() {
          vec2 p = vUv - 0.5;
          float r = length(p) * 2.0;
          float a = atan(p.y, p.x);
          float swirl = 0.5 + 0.5 * sin(a * 5.0 + r * 12.0 - uTime * 2.5);
          float alpha = smoothstep(1.0, 0.75, r) * (0.35 + swirl * 0.5);
          gl_FragColor = vec4(uColor * (0.8 + swirl * 1.8), alpha);
        }
      `,
    });
    portalCache.set(color, m);
  }
  return m;
}

export const FONT_BOLD = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/fonts/heebo-800.woff`;
export const FONT_MEDIUM = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/fonts/heebo-500.woff`;
