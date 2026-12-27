'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { FACADE_NIGHT } from '@/three/district/facade';
import { applyNight, NIGHT, onNight, useNight } from './night';

/** Where the moon stands: high in the south-west, behind the visitor's left shoulder. */
export const MOON = new THREE.Vector3(-0.5, 0.62, 0.42).normalize();

const DAY_FOG = new THREE.Color('#c9d3df');
const NIGHT_FOG = new THREE.Color('#10182b');

/** The night over the day's sky: a deep blue dome with stars, the moon and the city's glow. */
export default function NightSky() {
  const night = useNight((s) => s.night);
  const scene = useThree((s) => s.scene);
  const dome = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: { uNight: NIGHT, uTime: { value: 0 }, uMoon: { value: MOON } },
        vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p; }',
        fragmentShader: /* glsl */ `
          uniform float uNight; uniform float uTime; uniform vec3 uMoon; varying vec3 vDir;
          float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
          void main(){
            vec3 d = normalize(vDir);
            float h = max(d.y, 0.0);
            vec3 col = mix(vec3(0.030, 0.042, 0.085), vec3(0.007, 0.012, 0.034), smoothstep(0.0, 0.55, h));
            // the city's light on the haze along the horizon
            col += vec3(0.07, 0.044, 0.028) * exp(-h * 9.0);
            // stars: one at most in each cell of a grid on the sphere, a few of them bright
            vec3 g = d * 130.0; vec3 c = floor(g);
            float r = h3(c);
            vec3 at = c + 0.3 + 0.4 * vec3(h3(c + 3.1), h3(c + 7.7), h3(c + 11.3));
            float s = step(0.965, r) * smoothstep(0.34, 0.0, length(g - at));
            float mag = pow(fract(r * 271.0), 5.0) * 2.2 + 0.12;
            float tw = 0.8 + 0.2 * sin(uTime * (1.5 + 3.0 * fract(r * 91.0)) + r * 400.0);
            col += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.86, 0.7), fract(r * 53.0)) * s * mag * tw * smoothstep(0.03, 0.3, h);
            // thin moonlit clouds
            float cl = vn(vec3(d.xz / (d.y + 0.25) * 2.2 + uTime * 0.004, 1.0)) * 0.6 + vn(vec3(d.xz / (d.y + 0.25) * 5.5, 4.0)) * 0.4;
            float m = max(dot(d, uMoon), 0.0);
            col += vec3(0.05, 0.06, 0.085) * smoothstep(0.5, 0.85, cl) * (0.35 + 1.4 * pow(m, 6.0)) * smoothstep(0.02, 0.2, h);
            // the moon with its seas, and its halo
            float disc = smoothstep(0.99955, 0.99965, m);
            vec3 seas = vec3(1.0) * (0.72 + 0.5 * vn(d * 120.0));
            col = mix(col, vec3(1.9, 1.85, 1.7) * seas, disc);
            col += vec3(0.30, 0.34, 0.44) * pow(m, 1400.0) + vec3(0.045, 0.055, 0.08) * pow(m, 60.0);
            // under the horizon: the haze the land fades into
            col = mix(vec3(0.0052, 0.0091, 0.0242), col, smoothstep(-0.03, 0.012, d.y));
            gl_FragColor = vec4(col, uNight);
          }`,
      }),
    [],
  );
  const shown = useRef(-1);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((st, dt) => {
    const want = night ? 1 : 0;
    const d = want - NIGHT.value;
    NIGHT.value = Math.abs(d) < 0.004 ? want : NIGHT.value + d * Math.min(1, dt * 1.6);
    const n = NIGHT.value;
    mat.uniforms.uTime.value = st.clock.elapsedTime;
    FACADE_NIGHT.value = n;
    if (dome.current) {
      dome.current.visible = n > 0.001;
      dome.current.position.copy(st.camera.position);
    }
    // the sky files arrive later and set their own daylight, so these are set every frame
    scene.environmentIntensity = 0.8 + (0.045 - 0.8) * n;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerpColors(DAY_FOG, NIGHT_FOG, n);
      scene.fog.density = 0.00042 + (0.0011 - 0.00042) * n;
    }
    if (shown.current !== n) {
      shown.current = n;
      applyNight();
    }
  });
  return (
    <mesh ref={dome} material={mat} renderOrder={-10} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[2000, 48, 24]} />
    </mesh>
  );
}

/* ───────────── the light of the street lamps ───────────── */

/** A soft round patch of light, drawn once. */
let spot: THREE.Texture | null = null;
function spotTexture() {
  if (spot) return spot;
  const n = 128;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.min(1, Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2));
      // light on the ground under a lamp: falls with the square of the slant, to nothing at the rim
      const v = Math.pow(1 / (1 + r * r * 5.5), 1.5) * (1 - r * r) ** 2;
      const i = (y * n + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = Math.round(255 * v);
      data[i + 3] = 255;
    }
  spot = new THREE.DataTexture(data, n, n);
  spot.magFilter = THREE.LinearFilter;
  spot.minFilter = THREE.LinearFilter;
  spot.needsUpdate = true;
  return spot;
}

export function lightPatch(color: string, power: number, map = spotTexture()) {
  const m = new THREE.MeshBasicMaterial({ map, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const base = new THREE.Color(color).multiplyScalar(power);
  return { m, set: (n: number) => void m.color.copy(base).multiplyScalar(n) };
}

export interface Lamp {
  x: number;
  y: number;
  z: number;
  color: string;
  power: number;
}
/** Every lamp in the neighbourhood, filled by the lamps themselves. */
const LAMPS: Lamp[] = [];
export function addLamps(list: Lamp[]) {
  LAMPS.push(...list);
  return () => {
    for (const l of list) LAMPS.splice(LAMPS.indexOf(l), 1);
  };
}

/** Real light from the few lamps nearest to what you look at, so walls, trees and people catch it. */
export function NearLamps({ n }: { n: number }) {
  const refs = useRef<(THREE.PointLight | null)[]>([]);
  const at = useRef<number[]>(Array(n).fill(-1));
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null;
  const next = useRef(0);
  const want = useRef<number[]>([]);
  useFrame((st, dt) => {
    const cam = st.camera.position;
    const t = controls?.target ?? cam;
    if (st.clock.elapsedTime > next.current) {
      next.current = st.clock.elapsedTime + 0.4;
      // from high above their light is only the patches on the ground
      const far = cam.y > 45;
      want.current = far
        ? []
        : LAMPS.map(({ x, z }, i) => [Math.hypot(x - t.x, z - t.z) + 0.4 * Math.hypot(x - cam.x, z - cam.z), i])
            .sort((a, b) => a[0] - b[0])
            .slice(0, n)
            .map((q) => q[1]);
    }
    const free = want.current.filter((i) => !at.current.includes(i));
    refs.current.forEach((l, k) => {
      if (!l) return;
      const mine = at.current[k];
      const keep = want.current.includes(mine);
      const goal = keep && LAMPS[mine] ? LAMPS[mine].power * NIGHT.value : 0;
      l.intensity += (goal - l.intensity) * Math.min(1, dt * 5);
      if (!keep && l.intensity < 0.5) {
        const i = free.shift();
        at.current[k] = i ?? -1;
        const p = i === undefined ? undefined : LAMPS[i];
        if (p) {
          l.position.set(p.x, p.y, p.z);
          l.color.set(p.color);
        }
      }
    });
  });
  return (
    <>
      {Array.from({ length: n }, (_, k) => (
        <pointLight key={k} ref={(l) => void (refs.current[k] = l)} color="#ffcf8f" intensity={0} distance={22} decay={1.7} />
      ))}
    </>
  );
}

/** The pools of light under a row of lamps (and the lamps' places, for NearLamps). */
export function LampPatches({ spots, size = 17 }: { spots: [number, number][]; size?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const patch = useMemo(() => lightPatch('#ffc98a', 0.3), []);
  const geo = useMemo(() => new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), [size]);
  useEffect(() => onNight(patch.set), [patch]);
  useEffect(() => {
    const m = ref.current!;
    const x4 = new THREE.Matrix4();
    spots.forEach(([x, z], i) => m.setMatrixAt(i, x4.makeTranslation(x, 0.185, z)));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    return addLamps(spots.map(([x, z]) => ({ x, y: 4.5, z, color: '#ffcf8f', power: 26 })));
  }, [spots]);
  return <instancedMesh ref={ref} args={[geo, patch.m, spots.length]} raycast={() => null} renderOrder={1} />;
}
