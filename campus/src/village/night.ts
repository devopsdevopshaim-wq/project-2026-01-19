import * as THREE from 'three';
import { create } from 'zustand';

/** Day or night in the neighbourhood (it opens at night). The page's button switches it. */
export const useNight = create<{ night: boolean }>(() => ({ night: true }));

/** 0 = day, 1 = night; eased every frame and shared by every material that changes with the hour. */
export const NIGHT = { value: 1 };

/** Things to update when the level moves (lamps, lit signs, headlights). */
const items = new Set<(n: number) => void>();
export function onNight(fn: (n: number) => void) {
  items.add(fn);
  fn(NIGHT.value);
  return () => void items.delete(fn);
}
export function applyNight() {
  for (const fn of items) fn(NIGHT.value);
}

/** A lamp or screen: its glow by day and by night. */
export function glowing<T extends THREE.MeshStandardMaterial>(m: T, day: number, night: number) {
  onNight((n) => (m.emissiveIntensity = day + (night - day) * n));
  return m;
}
/** An unlit picture or sign: full by day, dimmed to `k` by night so it does not glare. */
export const dimmed = (k: number) => (m: THREE.MeshBasicMaterial | null) => (m ? onNight((n) => m.color.setScalar(1 + (k - 1) * n)) : undefined);

/**
 * Numbers the boxes of a merged geometry (`per` vertices each), so that every window can be lit or
 * dark on its own.
 */
export function numberBoxes(g: THREE.BufferGeometry, per: number) {
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = 1 + Math.floor(i / per);
  g.setAttribute('aWin', new THREE.BufferAttribute(a, 1));
  return g;
}

/** Glass that lights up at night: about `share` of the windows, warm, each a little different. */
export function litWindows<T extends THREE.MeshStandardMaterial>(m: T, share: number, power: number) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = NIGHT;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aWin;\nflat varying float vWin;\nvarying vec3 vRoom;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vRoom = (instanceMatrix * vec4(position, 1.0)).xyz;
          vec2 wAt = floor(instanceMatrix[3].xz * 4.0 + 0.5);
        #else
          vRoom = (modelMatrix * vec4(position, 1.0)).xyz;
          vec2 wAt = floor(modelMatrix[3].xz * 4.0 + 0.5);
        #endif
        vWin = fract(sin(dot(vec3(wAt, aWin), vec3(12.9898, 78.233, 37.719))) * 4375.5453);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nflat varying float vWin;\nvarying vec3 vRoom;\nuniform float uNight;\nfloat r1(float x){ return fract(sin(x * 127.1) * 43758.5453); }')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float on = step(vWin, ${share.toFixed(2)});
          float k = fract(vWin * 57.31);
          vec3 lamp = mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.84, 0.62), k);
          if (k > 0.93) lamp = vec3(0.45, 0.62, 1.0); // a television
          // the room behind: brighter to the ceiling, curtains in folds, furniture against the light, sashes
          float u = vRoom.x + vRoom.z;
          float up = fract((vRoom.y + 0.05) / 3.3);
          float slot = floor(u / 0.9 + k * 7.0);
          float curtain = step(0.52, r1(slot * 0.37 + floor(vWin * 911.0)));
          float room = mix(0.34 + 0.95 * up * up, (0.62 + 0.28 * up) * (0.88 + 0.12 * sin(u * 34.0)), curtain);
          float shelf = 0.16 + 0.2 * r1(floor(u / 0.55) + floor(vWin * 517.0));
          room *= mix(1.0, 0.42, (1.0 - curtain) * step(up, shelf));
          room *= smoothstep(0.012, 0.03, abs(fract(u / 1.35) - 0.5) * 1.35);
          totalEmissiveRadiance += lamp * room * on * uNight * ${power.toFixed(2)} * (0.45 + 0.75 * fract(vWin * 91.7));
        }`,
      );
  };
  m.customProgramCacheKey = () => `lit-${share}-${power}`;
  return m;
}

/** A shop's front: by night the lit shelves show behind the glass, in rows of blurred colours. */
export function shopWindow<T extends THREE.MeshStandardMaterial>(m: T) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = NIGHT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoom = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoom;\nuniform float uNight;\nfloat r2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float y = vRoom.y;
          vec2 at = vec2(vRoom.x / 0.23, y / 0.42);
          vec2 id = floor(at);
          vec2 in_ = fract(at);
          float tall = 0.45 + 0.45 * r2(id);
          vec3 goods = 0.35 + 0.65 * vec3(r2(id + 1.3), r2(id + 5.1), r2(id + 9.7));
          float item = smoothstep(0.0, 0.12, in_.x) * smoothstep(1.0, 0.88, in_.x) * smoothstep(tall, tall - 0.1, in_.y);
          float shelf = step(0.92, in_.y);
          vec3 back = vec3(1.0, 0.8, 0.52) * (0.35 + 0.3 * smoothstep(0.3, 3.2, y));
          // aisles between the shelves, and the ceiling's strip of light
          float aisle = smoothstep(0.35, 0.5, abs(fract(vRoom.x / 3.6) - 0.5) * 1.35);
          vec3 c = mix(mix(back, goods * 0.62, item * 0.85), vec3(0.16, 0.12, 0.09), shelf);
          c = mix(c, back * 1.25, aisle);
          c = mix(c, back * 0.55, step(y, 0.42));
          c = mix(c, vec3(1.25, 1.1, 0.85), smoothstep(2.75, 2.95, y));
          totalEmissiveRadiance += c * mix(0.16, 0.95, uNight);
        }`,
      );
  };
  m.customProgramCacheKey = () => 'shop-window';
  return m;
}
