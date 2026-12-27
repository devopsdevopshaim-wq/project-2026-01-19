'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useTexture } from '@react-three/drei';
import { asset } from '@/lib/utils';
import { NIGHT, onNight } from './night';
import { addLamps } from './NightSky';
import { POOL_AT, SPLASHES, SWIMMERS, WATER } from './poolPlan';
import PoolPeople from './PoolPeople';

/**
 * The neighbourhood pool. Its shapes and its light come from Blender (blender/pool_scene.py): the
 * bounce of the bulbs, the bar and the underwater lamps is path-traced and baked, once for the
 * night and once for the day; the page mixes the two and adds what moves: the water, its caustics
 * on the tiles, the splashes and the people.
 */

const MODEL = asset('/models/pool/pool.glb');
const TIME = { value: 0 };
const RINGS = { value: Array.from({ length: SPLASHES.length }, () => new THREE.Vector4(0, 0, 99, 0)) };
const BODIES = { value: Array.from({ length: SWIMMERS.length }, () => new THREE.Vector3(0, 0, 0)) };

/** The water's slope at p from wind, splashes and swimmers (metres, in the pool's frame). */
const WAVES = /* glsl */ `
  uniform float uTime;
  uniform vec4 uRings[${SPLASHES.length}];
  uniform vec3 uBodies[${SWIMMERS.length}];
  vec2 wave(vec2 p, vec2 d, float k, float w, float a){ return d * cos(dot(p, d) * k + uTime * w) * a * k; }
  vec2 slope(vec2 p){
    vec2 g = wave(p, vec2(0.8, 0.6), 2.1, 1.7, 0.011) + wave(p, vec2(-0.55, 0.84), 3.7, 2.3, 0.006)
      + wave(p, vec2(0.97, -0.26), 6.3, 3.1, 0.0032) + wave(p + sin(p.yx * 0.9) * 0.5, vec2(-0.9, -0.44), 9.7, 3.9, 0.0018) + wave(p, vec2(0.2, 0.98), 14.0, 5.0, 0.0011);
    for (int i = 0; i < ${SPLASHES.length}; i++) {
      vec4 r = uRings[i];
      if (r.z > 6.0) continue;
      vec2 d = p - r.xy; float l = length(d) + 1e-3;
      float front = r.z * 1.9;
      float x = l - front;
      float a = r.w * exp(-r.z * 0.75) * exp(-x * x * (x > 0.0 ? 9.0 : 0.9)) / (0.6 + l * 0.35);
      g += d / l * sin(x * 9.0) * a * 0.42;
    }
    for (int i = 0; i < ${SWIMMERS.length}; i++) {
      vec3 b = uBodies[i];
      if (b.z < 0.01) continue;
      vec2 d = p - b.xy; float l = length(d) + 1e-3;
      g += d / l * sin(l * 11.0 - uTime * 7.0) * b.z * exp(-l * 1.35) * 0.2;
    }
    return g;
  }`;
const waves = (u: Record<string, THREE.IUniform>) => Object.assign(u, { uTime: TIME, uRings: RINGS, uBodies: BODIES });

/** The baked light as a material: night and day mixed; under the water also refraction and caustics. */
function baked(night: THREE.Texture, day: THREE.Texture, scale: [number, number], wet: boolean) {
  for (const t of [night, day]) {
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
  }
  const m = new THREE.MeshBasicMaterial({ map: night });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = NIGHT;
    sh.uniforms.uDay = { value: day };
    if (wet) waves(sh.uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAt; uniform float uNight; uniform sampler2D uDay;
        ${wet ? WAVES : ''}
        float net(vec2 p, float t){
          // caustics: bright threads where three drifting wave fields meet
          mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
          vec2 q = p; float s = 0.0;
          for (int i = 0; i < 3; i++) { q = r * q * 1.27 + vec2(t * 0.31, -t * 0.23); vec2 w = q + 0.55 * sin(q.yx * 1.7 + t * 0.9); s += abs(sin(w.x) + cos(w.y)); }
          return pow(max(0.0, 1.0 - s * 0.36), 3.0) * 3.2;
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `vec2 uvb = vMapUv;
        ${
          wet
            ? `vec3 at = vAt - vec3(${POOL_AT.map((v) => v.toFixed(3)).join(', ')});
        float under = step(at.y, ${(WATER.y - 0.01).toFixed(3)}) * step(abs(at.x), ${(WATER.x + 0.01).toFixed(2)}) * step(abs(at.z), ${(WATER.z + 0.01).toFixed(2)});
        vec2 gw = under > 0.5 ? slope(at.xz) : vec2(0.0);
        // seen through the moving surface the tiles sway (kept off the edges of each face)
        float rim = smoothstep(0.0, 0.35, ${WATER.x.toFixed(1)} - abs(at.x)) * smoothstep(0.0, 0.35, ${WATER.z.toFixed(1)} - abs(at.z));
        uvb += gw * 0.011 * rim * under;`
            : ''
        }
        vec3 lit = mix(texture2D(uDay, uvb).rgb * ${scale[1].toFixed(2)}, texture2D(map, uvb).rgb * ${scale[0].toFixed(2)}, uNight);
        ${wet ? 'if (under > 0.5) lit *= 0.86 + net(at.xz * 1.5 + at.y * 0.8 + gw * 1.2, uTime) * mix(0.75, 0.42, uNight);' : ''}
        diffuseColor.rgb *= lit;`,
      );
  };
  m.customProgramCacheKey = () => `baked-${wet}-${scale}`;
  return m;
}

function waterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: waves({ uNight: NIGHT }),
    vertexShader: 'varying vec3 vP; varying vec3 vW; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      uniform float uNight; varying vec3 vP; varying vec3 vW;
      ${WAVES}
      void main(){
        vec2 p = vP.xz;
        vec2 g = slope(p);
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 v = normalize(cameraPosition - vW);
        vec3 r = reflect(-v, n); r.y = abs(r.y) + 0.02;
        float f = 0.035 + 0.965 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
        // the sky, and at night the strings of bulbs over the terrace, found where the ray meets them
        vec3 sky = mix(mix(vec3(0.62, 0.74, 0.88), vec3(0.2, 0.42, 0.8), smoothstep(0.0, 0.7, r.y)), mix(vec3(0.13, 0.12, 0.16), vec3(0.025, 0.04, 0.09), smoothstep(0.0, 0.5, r.y)), uNight);
        vec3 h = vec3(p.x, ${WATER.y.toFixed(2)}, p.y) + r * ((3.1 - (${WATER.y.toFixed(2)})) / r.y);
        float b = 0.0;
        if (abs(h.x) < 9.2) {
          float dx = (fract(h.x / 1.269 + 0.5) - 0.5) * 1.269;
          for (int i = 0; i < 4; i++) {
            float zr = i == 0 ? -12.4 : i == 1 ? -4.1 : i == 2 ? 2.2 : 12.6;
            float dz = h.z - zr;
            b += exp(-(dx * dx + dz * dz) * 26.0) * 34.0 + exp(-(dx * dx * 0.3 + dz * dz) * 2.0) * 0.5;
          }
        }
        sky += vec3(1.0, 0.66, 0.32) * b * uNight;
        // the sun's sparkle by day
        sky += vec3(1.0, 0.95, 0.85) * pow(max(dot(r, normalize(vec3(0.45, 0.8, 0.4))), 0.0), 700.0) * 30.0 * (1.0 - uNight);
        // the water's own colour, and foam where someone has just gone in
        vec3 body = mix(vec3(0.06, 0.32, 0.42), vec3(0.02, 0.2, 0.29), uNight);
        float foam = 0.0;
        for (int i = 0; i < ${SPLASHES.length}; i++) {
          vec4 s = uRings[i];
          if (s.z > 4.0) continue;
          vec2 d = p - s.xy; float l = length(d);
          float cells = 0.5 + 0.5 * sin(p.x * 23.0 + g.x * 30.0) * sin(p.y * 21.0 + g.y * 30.0 + s.z * 3.0);
          foam += s.w * smoothstep(0.35 + s.z * 0.55, 0.1, l) * exp(-s.z * 1.1) * (0.4 + 0.8 * cells);
        }
        for (int i = 0; i < ${SWIMMERS.length}; i++) if (uBodies[i].z > 0.5) foam += 0.3 * exp(-pow(length(p - uBodies[i].xy) * 2.1, 2.0)) * (0.5 + 0.5 * sin(p.x * 31.0 + uTime * 9.0) * sin(p.y * 27.0));
        // the waterline: the surface climbs a little on the tiles and catches the light
        float wall = min(${WATER.x.toFixed(1)} - abs(p.x), ${WATER.z.toFixed(1)} - abs(p.y));
        foam += 0.55 * smoothstep(0.055 + 0.03 * sin((p.x + p.y) * 7.0 + uTime * 1.6), 0.0, wall);
        // light gathered on the crests, so the surface shows where it mirrors nothing
        float crest = smoothstep(0.045, 0.13, length(g));
        foam += 0.16 * crest;
        foam = clamp(foam, 0.0, 0.92);
        vec3 col = mix(body, sky, f);
        // a slanting look goes through more water
        float a = mix(0.27 + 0.3 * (1.0 - max(v.y, 0.0)), 1.0, clamp(f + b * f * uNight * 0.25, 0.0, 1.0));
        vec3 white = mix(vec3(0.95), vec3(0.55, 0.78, 0.85), uNight);
        gl_FragColor = vec4(mix(col, white, foam), max(a, foam));
      }`,
  });
}

/** Droplets thrown up by every splash; they fly on the GPU. */
function Spray({ low }: { low: boolean }) {
  const per = low ? 60 : 170;
  const [geo, mat] = useMemo(() => {
    const n = per * SPLASHES.length;
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      seed[i * 4] = Math.floor(i / per);
      for (let k = 1; k < 4; k++) seed[i * 4 + k] = Math.abs(Math.sin(i * 12.9898 * k + k * 78.233) * 43758.5453) % 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uRings: RINGS, uNight: NIGHT, uPx: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform vec4 uRings[${SPLASHES.length}]; uniform float uPx; attribute vec4 aSeed; varying float vA;
        void main(){
          vec4 r = uRings[int(aSeed.x + 0.5)];
          float delay = aSeed.w * 0.16; // the crown first, the column in the middle a moment later
          float t = r.z - delay;
          float a = aSeed.y * 6.2832;
          float mid = step(0.62, aSeed.z);
          float out_ = mix(0.9 + 1.9 * aSeed.z, 0.35 * aSeed.w, mid) * (0.6 + 0.5 * r.w);
          float up = mix(1.6 + 2.4 * aSeed.w, 3.0 + 3.2 * fract(aSeed.y * 7.0), mid) * (0.55 + 0.55 * r.w);
          vec3 p = vec3(r.x, ${WATER.y.toFixed(2)}, r.y) + vec3(cos(a) * (0.2 + out_ * t), up * t - 4.9 * t * t, sin(a) * (0.2 + out_ * t));
          vA = (t > 0.0 && p.y > ${WATER.y.toFixed(2)} && r.w > 0.0) ? 0.85 : 0.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = vA > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = clamp(uPx * (0.03 + 0.05 * aSeed.y) * (0.7 + 0.5 * r.w) / -mv.z, 0.0, 40.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNight; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * vA; if (a < 0.02) discard;
          gl_FragColor = vec4(mix(vec3(1.0), vec3(0.62, 0.84, 0.92), uNight), a); }`,
    });
    return [g, m] as const;
  }, [per]);
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat]);
  useFrame(({ gl, camera }) => {
    const h = gl.domElement.height;
    mat.uniforms.uPx.value = h / 2 / Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360);
  });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={4} raycast={() => null} />;
}

export default function Pool({ low }: { low: boolean }) {
  const gltf = useGLTF(MODEL, false, true);
  const q = low ? '-s' : '';
  const [an, ad, fn, fd] = useTexture(['arch_night', 'arch_day', 'furniture_night', 'furniture_day'].map((n) => asset(`/models/pool/${n}${q}.webp`)));
  const water = useMemo(waterMaterial, []);
  const root = useRef<THREE.Group>(null);
  const bulbs = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffb15c' }), []);
  useEffect(() => onNight((n) => (bulbs.emissiveIntensity = 0.1 + 6 * n)), [bulbs]);
  const scene = useMemo(() => {
    const s = gltf.scene.clone(true);
    const by: Record<string, THREE.Material> = { arch: baked(an, ad, [2, 1.2], true), furniture: baked(fn, fd, [2, 1.2], false), bulbs };
    s.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.material = by[m.name] ?? by[m.parent?.name ?? ''] ?? by.furniture;
      m.castShadow = false;
      m.raycast = () => null;
    });
    return s;
  }, [gltf, an, ad, fn, fd, bulbs]);
  // light for the people: the bulbs' and, from below, the water's
  useEffect(() => {
    const [X, Y, Z] = POOL_AT;
    const lamp = (x: number, y: number, z: number, color: string, power: number) => ({ x: X + x, y: Y + y, z: Z + z, color, power });
    return addLamps([
      ...[-12.4, -4, 2.2, 12.6].flatMap((z) => [lamp(-5.5, 3.5, z, '#ffc48a', 55), lamp(5.5, 3.5, z, '#ffc48a', 55)]),
      lamp(0, 2.6, -16.6, '#ffc07a', 40),
      lamp(0, -0.9, -4.5, '#8fe2f5', 50),
      lamp(0, -0.9, 5, '#8fe2f5', 55),
    ]);
  }, []);
  useFrame(({ clock }) => {
    const t = (TIME.value = clock.elapsedTime);
    SPLASHES.forEach((s, i) => RINGS.value[i].set(s.x, s.z, Math.min(99, t - s.t), s.k));
    SWIMMERS.forEach((s, i) => BODIES.value[i].set(s.x, s.z, s.k));
  });
  return (
    <group ref={root} position={POOL_AT}>
      <primitive object={scene} />
      <mesh position={[0, WATER.y, 0]} material={water} renderOrder={3} raycast={() => null}>
        <planeGeometry args={[WATER.x * 2, WATER.z * 2]} onUpdate={(g) => void (g.userData.flat ||= !!g.rotateX(-Math.PI / 2))} />
      </mesh>
      <Spray low={low} />
      <PoolPeople low={low} />
    </group>
  );
}

useGLTF.preload(MODEL, false, true);
