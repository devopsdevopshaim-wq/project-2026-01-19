'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useCampus } from '@/store/useCampus';

/**
 * Weather: a warm sunny day, a winter rain storm or snow.
 * WX holds the current (smoothly blended) amounts, updated once per frame by
 * <WeatherDriver/>; every layer that reacts to the weather reads it in its own useFrame,
 * so switching weather fades over a few seconds instead of popping.
 */
export type { Weather } from '@/store/useCampus';
import type { Weather } from '@/store/useCampus';

export const WX = {
  /** 0…1 rain intensity. */
  rain: 0,
  /** 0…1 snowfall and snow cover. */
  snow: 0,
  /** 0…1 overcast: dimmer sun, flatter light, grey haze. */
  grey: 0,
};

const TARGET: Record<Weather, typeof WX> = {
  sunny: { rain: 0, snow: 0, grey: 0 },
  cloudy: { rain: 0, snow: 0, grey: 0.7 },
  rain: { rain: 1, snow: 0, grey: 1 },
  snow: { rain: 0, snow: 1, grey: 0.85 },
};

/** Shared shader uniform: how much snow lies on upward-facing surfaces. */
const SNOW = { value: 0 };

/**
 * Lets snow settle on a material: surfaces whose world normal points up turn white as
 * WX.snow rises (grass, roofs, slab edges, the tops of leaves), with a little breakup so
 * it does not look painted. Chains any existing onBeforeCompile (e.g. the wind sway).
 */
export function addSnow<T extends THREE.Material>(mat: T, amount = 1): T {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.call(mat, shader, renderer);
    shader.uniforms.uSnow = SNOW;
    shader.uniforms.uSnowAmt = { value: amount };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vSnowUp;\nvarying vec3 vSnowW;')
      .replace(
        '#include <defaultnormal_vertex>',
        '#include <defaultnormal_vertex>\nvSnowUp = normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz).y;',
      )
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvSnowW = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSnow; uniform float uSnowAmt; varying float vSnowUp; varying vec3 vSnowW;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float n = fract(sin(dot(floor(vSnowW.xz * 1.7), vec2(12.9898, 78.233))) * 43758.5453);
          float cover = uSnow * uSnowAmt * smoothstep(0.25, 0.7, vSnowUp + (n - 0.5) * 0.25);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.97), clamp(cover, 0.0, 1.0));
        }`,
      );
  };
  mat.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|snow${amount}`;
  mat.needsUpdate = true;
  return mat;
}

export function WeatherDriver() {
  useFrame((_, dt) => {
    const t = TARGET[useCampus.getState().weather];
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 0.9);
    WX.rain += (t.rain - WX.rain) * k;
    WX.snow += (t.snow - WX.snow) * k;
    WX.grey += (t.grey - WX.grey) * k;
    SNOW.value = WX.snow;
  });
  return null;
}

/**
 * Rain streaks or snowflakes in a box that travels with the camera. All motion is in the
 * vertex shader (positions wrap inside the box), so tens of thousands of drops cost no CPU.
 */
function Precipitation({ kind, count }: { kind: 'rain' | 'snow'; count: number }) {
  const camera = useThree((s) => s.camera);
  const box = kind === 'rain' ? new THREE.Vector3(90, 50, 90) : new THREE.Vector3(110, 60, 110);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i++) seeds[i] = Math.random();
    if (kind === 'rain') {
      // a streak = two vertices with the same seed; `end` picks the top or the bottom
      const pos = new Float32Array(count * 2 * 3);
      const seed2 = new Float32Array(count * 2 * 3);
      const end = new Float32Array(count * 2);
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < 2; k++) {
          seed2.set(seeds.subarray(i * 3, i * 3 + 3), (i * 2 + k) * 3);
          end[i * 2 + k] = k;
        }
      }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('seed', new THREE.BufferAttribute(seed2, 3));
      g.setAttribute('end', new THREE.BufferAttribute(end, 1));
    } else {
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      g.setAttribute('seed', new THREE.BufferAttribute(seeds, 3));
      g.setAttribute('end', new THREE.BufferAttribute(new Float32Array(count), 1));
    }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    return g;
  }, [kind, count]);
  useEffect(() => () => geo.dispose(), [geo]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uCam: { value: new THREE.Vector3() },
          uBox: { value: box },
          uAmount: { value: 0 },
          uSnow: { value: kind === 'snow' ? 1 : 0 },
          uColor: { value: new THREE.Color(kind === 'rain' ? '#c9d6e6' : '#ffffff') },
        },
        vertexShader: /* glsl */ `
          attribute vec3 seed; attribute float end;
          uniform float uTime; uniform vec3 uCam; uniform vec3 uBox; uniform float uAmount; uniform float uSnow;
          varying float vA;
          void main() {
            float fall = mix(26.0, 1.6, uSnow) * (0.8 + seed.y * 0.4);
            vec3 p = seed * uBox;
            p.y -= uTime * fall;
            // snow drifts and swirls; rain leans with the wind
            p.x += mix(uTime * 3.0 + p.y * 0.12, sin(uTime * 0.7 + seed.z * 40.0) * 1.6 + uTime * 0.6, uSnow);
            p.z += mix(uTime * 1.2, cos(uTime * 0.5 + seed.x * 30.0) * 1.4, uSnow);
            // wrap into a box centred on the camera
            vec3 base = uCam - uBox * 0.5;
            p = base + mod(p - base, uBox);
            // streak: the second vertex sits higher and against the wind
            p += end * vec3(-0.09, 0.95, -0.04);
            // only part of the drops are visible at light intensities
            vA = step(seed.z, uAmount) * mix(0.42, 0.9, uSnow);
            // drops below ground vanish
            vA *= step(0.0, p.y);
            vec4 mv = viewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = mix(1.0, clamp((0.8 + seed.x * 1.4) * 60.0 / max(1.0, -mv.z), 1.0, 5.0), uSnow);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; uniform float uSnow; varying float vA;
          void main() {
            float a = vA;
            if (uSnow > 0.5) {
              float d = length(gl_PointCoord - 0.5);
              a *= smoothstep(0.5, 0.15, d);
            }
            if (a < 0.01) discard;
            gl_FragColor = vec4(uColor, a);
          }
        `,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kind],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  const obj = useRef<THREE.Object3D>(null);

  useFrame((_, dt) => {
    mat.uniforms.uTime.value += Math.min(dt, 0.1);
    mat.uniforms.uCam.value.copy(camera.position);
    const amount = kind === 'rain' ? WX.rain : WX.snow;
    mat.uniforms.uAmount.value = amount;
    if (obj.current) obj.current.visible = amount > 0.01;
  });

  return kind === 'rain' ? (
    <lineSegments ref={obj as React.RefObject<THREE.LineSegments>} geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />
  ) : (
    <points ref={obj as React.RefObject<THREE.Points>} geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />
  );
}

/** Lightning flashes during the rain storm (a brief, cool fill light every 9–20 s). */
function Lightning() {
  const light = useRef<THREE.DirectionalLight>(null);
  const st = useRef({ next: 8, t: -1 });
  useFrame(({ clock }) => {
    const l = light.current;
    if (!l) return;
    const now = clock.elapsedTime;
    const s = st.current;
    if (WX.rain < 0.8) {
      l.intensity = 0;
      return;
    }
    if (now > s.next) {
      s.t = now;
      s.next = now + 9 + Math.random() * 11;
    }
    const e = now - s.t;
    // double flicker
    l.intensity = e < 0.08 ? 3.5 : e > 0.16 && e < 0.24 ? 2.2 : 0;
  });
  return <directionalLight ref={light} position={[-120, 200, -80]} color="#dfe8ff" intensity={0} />;
}

/**
 * Low cloud deck: a dome that greys the sky out as the weather turns. It must sit inside
 * drei's <Sky> (a 1500 m box, faces 750 m away) and outside the ground (700 m).
 */
function Overcast() {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#8b96a3', transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, fog: false }), []);
  const mesh = useRef<THREE.Mesh>(null);
  const night = useCampus((s) => s.timeOfDay === 'night');
  useFrame(() => {
    mat.opacity = WX.grey * 0.94;
    mat.color.set(night ? '#1b2130' : WX.snow > 0.5 ? '#b9c2cc' : '#7d8894');
    if (mesh.current) mesh.current.visible = WX.grey > 0.01;
  });
  return (
    <mesh ref={mesh} material={mat} renderOrder={-1} raycast={() => null}>
      <sphereGeometry args={[730, 48, 24]} />
    </mesh>
  );
}

export default function WeatherFx() {
  const quality = useCampus((s) => s.quality);
  const high = quality === 'high';
  return (
    <>
      <WeatherDriver />
      <Overcast />
      <Precipitation kind="rain" count={high ? 14000 : 6000} />
      <Precipitation kind="snow" count={high ? 16000 : 7000} />
      <Lightning />
    </>
  );
}
