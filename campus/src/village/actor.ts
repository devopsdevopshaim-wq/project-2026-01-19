import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { RootState } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useRig } from '@/three/world/People';
import { asset } from '@/lib/utils';
import { onNight } from './night';

/** The pool motions, keyframed in Blender on the same skeleton (blender/pool_clips.py). */
const POOL_CLIPS = asset('/models/pool/clips.glb');
export const preloadPoolClips = () => useGLTF.preload(POOL_CLIPS, false, true);

/**
 * What bounces off walls and pavements onto people after dark, which the few real lamps miss: a
 * little of their own colours, by night only. One copy of each material, shared by its wearers.
 */
const evening = new WeakMap<THREE.Material, THREE.Material>();
export function eveningCopy(src: THREE.Material, map?: THREE.Texture) {
  const m = (src as THREE.MeshStandardMaterial).clone();
  if (map) m.map = map;
  if (m.emissive) {
    m.emissiveMap = m.map;
    m.emissive.set('#ffe6cc');
    onNight((n) => (m.emissiveIntensity = 0.13 * n));
  }
  return m;
}
function dress(scene: THREE.Object3D) {
  const of = (src: THREE.Material) => {
    let m = evening.get(src);
    if (!m) {
      evening.set(src, (m = eveningCopy(src)));
      evening.set(m, m);
    }
    return m;
  };
  scene.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(of) : of(m.material);
  });
}

/** What the camera sees, worked out once a frame for everybody. */
const frustum = new THREE.Frustum();
const viewProj = new THREE.Matrix4();
const ball = new THREE.Sphere(new THREE.Vector3(), 1.7);
let seenAt = -1;
function inView(cam: THREE.Camera, x: number, y: number, z: number, frame: number) {
  if (seenAt !== frame) {
    seenAt = frame;
    viewProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProj);
  }
  ball.center.set(x, y + 0.9, z);
  return frustum.intersectsSphere(ball);
}

/** How far people are drawn, and how much less often the far ones move their limbs. */
export const SEEN = 210;

/**
 * A person with a mixer of their own that costs nothing while out of sight and less when far:
 * call `tick` once a frame with where they are in the world. `play` cross-fades to a clip; `once` holds its last pose.
 */
export function useActor(url: string, seed: number, extra: string[], pool = false) {
  const { scene, clips, gait } = useRig(url, seed, false, extra);
  const poolGltf = useGLTF(POOL_CLIPS, false, true);
  const actor = useMemo(() => {
    dress(scene);
    const skins: THREE.Object3D[] = [];
    scene.traverse((o) => (o as THREE.Mesh).isMesh && skins.push(o));
    let shadow = true;
    const mixer = new THREE.AnimationMixer(scene);
    const actions = new Map<string, THREE.AnimationAction>();
    for (const c of [...clips, ...(pool ? poolGltf.animations : [])]) actions.set(c.name.toLowerCase(), mixer.clipAction(c));
    let now = '';
    let owed = 0;
    let skip = seed % 5;
    return {
      play(name: string, fade = 0.35, speed = 1, once = false, from = 0) {
        const a = actions.get(name);
        if (!a) return;
        a.timeScale = speed;
        if (now === name) return;
        a.reset().setEffectiveWeight(1);
        a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
        a.clampWhenFinished = once;
        a.time = from * a.getClip().duration;
        a.fadeIn(now ? fade : 0).play();
        if (now) actions.get(now)?.fadeOut(fade);
        now = name;
      },
      tick(dt: number, st: RootState, x: number, y: number, z: number) {
        const cam = st.camera;
        const dist = Math.hypot(cam.position.x - x, cam.position.y - y, cam.position.z - z);
        scene.visible = dist < SEEN && inView(cam, x, y, z, st.gl.info.render.frame + st.clock.elapsedTime);
        if (!scene.visible) return;
        if (shadow !== dist < 55) {
          shadow = !shadow;
          for (const m of skins) m.castShadow = shadow;
        }
        owed += dt;
        const every = dist > 130 ? 5 : dist > 60 ? 3 : 1;
        if (++skip % every) return;
        mixer.update(owed);
        owed = 0;
      },
      stop() {
        mixer.stopAllAction();
        now = '';
      },
    };
  }, [scene, clips, poolGltf, pool, seed]);
  useEffect(() => () => actor.stop(), [actor]);
  return { scene, gait, play: actor.play, tick: actor.tick };
}
