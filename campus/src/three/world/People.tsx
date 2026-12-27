'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { asset } from '@/lib/utils';
import type { RoomKind } from '@/data/types';
import { ARC_R, POOL, benchSpots, polar, rng, sitePaths } from './site';
import { SHORE, shorePoint } from './plan';
import { districts, districtToWorld, forecourtLen } from '@/data/districts';
import { useCampus } from '@/store/useCampus';

export const XBOT = asset('/models/xbot.glb');
const GESTURES = new Set(['agree', 'headShake']);

/**
 * Xbot's gesture clips are authored as deltas over the bind pose (three.js converts
 * them the same way in its own example). Played normally they snap the body into a
 * T-pose, so they are made additive and layered on top of the idle loop.
 */
const additiveCache = new WeakMap<THREE.AnimationClip[], THREE.AnimationClip[]>();
function withAdditiveGestures(clips: THREE.AnimationClip[]) {
  let out = additiveCache.get(clips);
  if (!out) {
    out = clips.map((c) => {
      if (!GESTURES.has(c.name)) return c;
      const a = c.clone();
      THREE.AnimationUtils.makeClipAdditive(a);
      return a;
    });
    additiveCache.set(clips, out);
  }
  return out;
}
const SOLDIER = asset('/models/soldier.glb');
export const MICHELLE = asset('/models/michelle.glb');
const GROUND_Y = 0.14;

/**
 * Realistic rigged people (textured skin and clothes) used across the campus.
 * Any model on the standard Mixamo skeleton works: walk, idle and gestures come from the
 * shared clip library below, not from the model. To add your own (e.g. from Mixamo),
 * export it as GLB, run `node scripts/prepare-human.mjs in.glb public/models/<name>.glb`
 * and add `asset('/models/<name>.glb')` here.
 */
/**
 * Microsoft Rocketbox people (MIT): everyday and work clothes, children, many backgrounds.
 * Built by scripts/prepare-rocketbox.mjs; they share the Biped skeleton of the clips in
 * people/anim/ (female and male walk, idle, run), so no retargeting is needed.
 */
const ROCKETBOX = [
  'female-adult-01', 'male-adult-01', 'business-female-01', 'male-adult-06', 'female-adult-03', 'business-male-02',
  'female-adult-05', 'male-adult-08', 'medical-female-01', 'male-adult-09', 'female-adult-06', 'construction-male-02',
  'female-adult-08', 'male-adult-12', 'business-female-03', 'male-adult-16', 'female-adult-12', 'business-male-04',
  'female-adult-15', 'male-adult-18', 'female-party-02', 'male-adult-19', 'female-child-01', 'male-child-01',
].map((n) => asset(`/models/people/${n}.glb`));
const isRocketbox = (url: string) => url.includes('/models/people/');
/** More of them, for the villa neighbourhood only (the campus crowd is cast by HUMAN_MODELS below). */
export const NEIGHBOURS = [
  ...ROCKETBOX,
  ...['female-adult-13', 'male-adult-04', 'female-adult-17', 'male-adult-13'].map((n) => asset(`/models/people/${n}.glb`)),
];
export const person = (name: string) => asset(`/models/people/${name}.glb`);
const rocketboxClips = (url: string, extra: string[] = []) => {
  const g = /\/(female|male)-/.exec(url)?.[1] === 'female' ? 'f' : 'm';
  return ['walk', 'idle', 'run', ...extra].map((c) => asset(`/models/people/anim/${g}_${c}.glb`));
};
/** Every walking person model; humanFor spreads them over the seeds (the Mixamo two among them). */
export const HUMAN_MODELS = [...ROCKETBOX.slice(0, 12), MICHELLE, ...ROCKETBOX.slice(12), SOLDIER];
export function humanFor(seed: number) {
  return HUMAN_MODELS[seed % HUMAN_MODELS.length];
}
/** The Mixamo clip library (idle, walk, run, agree, headShake) shared by every human model. */
const CLIPS = XBOT;

/**
 * Retargets a clip from the library skeleton onto another Mixamo skeleton in world space.
 * For every bone, the rotation the source bone makes *relative to its own rest pose* (in
 * world space) is applied on top of the target bone's rest pose, then converted back to a
 * local rotation, parents first. This works whatever the armature orientation or the
 * bones' local axes are, as long as both skeletons rest upright in a T-pose (all Mixamo
 * characters do). Hips also get the source's (height-scaled) bob and sway.
 */
function retargetWorld(targetRoot: THREE.Object3D, sourceRoot: THREE.Object3D, clip: THREE.AnimationClip, fps = 30) {
  const bonesOf = (root: THREE.Object3D) => {
    const list: THREE.Bone[] = [];
    root.traverse((o) => {
      if ((o as THREE.Bone).isBone) list.push(o as THREE.Bone);
    });
    return list;
  };
  targetRoot.updateMatrixWorld(true);
  sourceRoot.updateMatrixWorld(true);
  const tBones = bonesOf(targetRoot); // pre-order: parents before children
  const sByName = new Map(bonesOf(sourceRoot).map((b) => [b.name, b]));
  const wq = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
  const wp = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
  const sRest = new Map([...sByName].map(([n, b]) => [n, wq(b).invert()]));
  const tRest = new Map(tBones.map((b) => [b, wq(b)]));
  const HIP = 'mixamorigHips';
  const tHip = tBones.find((b) => b.name === HIP);
  const sHip = sByName.get(HIP);
  const sHipRest = sHip ? wp(sHip) : new THREE.Vector3();
  const tHipRest = tHip ? wp(tHip) : new THREE.Vector3();
  const ratio = sHipRest.y > 0 ? tHipRest.y / sHipRest.y : 1;

  const mixer = new THREE.AnimationMixer(sourceRoot);
  mixer.clipAction(clip).play();
  const frames = Math.max(2, Math.round(clip.duration * fps) + 1);
  const times = new Float32Array(frames);
  const quats = new Map(tBones.map((b) => [b, new Float32Array(frames * 4)]));
  const hipPos = new Float32Array(frames * 3);
  const world = new Map<THREE.Object3D, THREE.Quaternion>();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();

  for (let f = 0; f < frames; f++) {
    const t = Math.min(clip.duration, (f / (frames - 1)) * clip.duration);
    times[f] = t;
    mixer.setTime(t);
    sourceRoot.updateMatrixWorld(true);
    world.clear();
    for (const bone of tBones) {
      const parentWorld = world.get(bone.parent!) ?? wq(bone.parent!);
      const src = sByName.get(bone.name);
      let w: THREE.Quaternion;
      if (src) {
        // world-space delta of the source bone from its rest pose, applied to our rest pose
        w = wq(src).multiply(sRest.get(bone.name)!).multiply(tRest.get(bone)!);
      } else {
        w = parentWorld.clone().multiply(bone.quaternion);
      }
      world.set(bone, w);
      q.copy(parentWorld).invert().multiply(w);
      q.toArray(quats.get(bone)!, f * 4);
      if (bone === tHip && sHip) {
        v.copy(wp(sHip)).sub(sHipRest).multiplyScalar(ratio).add(tHipRest);
        bone.parent!.worldToLocal(v);
        v.toArray(hipPos, f * 3);
      }
    }
  }
  mixer.stopAllAction();
  const tracks: THREE.KeyframeTrack[] = tBones.map((b) => new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, quats.get(b)!));
  if (tHip) tracks.push(new THREE.VectorKeyframeTrack(`${tHip.name}.position`, times, hipPos));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

/** Everyday clothing tones (used to recolour the library mannequin, if it is ever shown). */
const CLOTHES = ['#2b3a55', '#4a4f57', '#7a6a58', '#c9c4b8', '#3e5b4a', '#6b2f3a', '#1f2933', '#8a8f98', '#b5523b', '#2f6f8f', '#d9d2c5', '#59466b'];
const TRIM = ['#16181d', '#2a2622', '#3a3f47', '#1d2b24'];

type Anim = 'idle' | 'walk' | 'run' | 'agree' | 'headShake';

const RETARGETED = ['idle', 'walk', 'run', 'agree', 'headShake'];
const retargetCache = new Map<string, THREE.AnimationClip[]>();
/**
 * Clips for a given model: a model that ships its own Idle + Walk (e.g. Soldier) uses them
 * (authored for its exact rest pose); the library skeleton uses the library as-is; any other
 * Mixamo model gets the library retargeted onto it (once, cached).
 */
/**
 * Rocketbox clips onto a Rocketbox person: rotations as they are; of the translations only the
 * root's (Bip01: height and bob), scaled to this person's hip height (children are shorter) and
 * with any drift along the ground taken out, so the walk stays in place.
 */
const biped = new Map<string, THREE.AnimationClip[]>();
function bipedClips(url: string, model: THREE.Object3D, sources: THREE.AnimationClip[][]) {
  const key = url + sources.map(([c]) => c.name).join();
  const hit = biped.get(key);
  if (hit) return hit;
  let restY = 0;
  model.traverse((o) => {
    if (o.name === 'Bip01') restY = o.position.y;
  });
  // how high the clips' own actor carries the hips when standing (the second source is the idle)
  const stand = sources[1]?.[0].tracks.find((t) => t.name === 'Bip01.position');
  let standY = 0;
  if (stand) for (let k = 1; k < stand.values.length; k += 3) standY += stand.values[k] / (stand.values.length / 3);
  const out = sources.map(([c], i) => {
    const tracks: THREE.KeyframeTrack[] = [];
    for (const t of c.tracks) {
      if (t.name.endsWith('.quaternion')) tracks.push(t);
      else if (t.name === 'Bip01.position' && restY > 0) {
        const v = Float32Array.from(t.values);
        const n = v.length / 3;
        let my = 0;
        for (let k = 0; k < n; k++) my += v[k * 3 + 1];
        // walking and standing clips are fitted to the rest height; a seat's height is real
        const ratio = restY / ((i > 2 ? standY : my / n) || restY);
        const dx = (v[(n - 1) * 3] - v[0]) / Math.max(1, n - 1);
        const dz = (v[(n - 1) * 3 + 2] - v[2]) / Math.max(1, n - 1);
        const x0 = v[0];
        const z0 = v[2];
        for (let k = 0; k < n; k++) {
          v[k * 3] = (v[k * 3] - x0 - dx * k) * ratio;
          v[k * 3 + 1] *= ratio;
          v[k * 3 + 2] = (v[k * 3 + 2] - z0 - dz * k) * ratio;
        }
        tracks.push(new THREE.VectorKeyframeTrack(t.name, t.times, v));
      }
    }
    return new THREE.AnimationClip(c.name, c.duration, tracks);
  });
  biped.set(key, out);
  return out;
}

function clipsForModel(url: string, model: THREE.Object3D, own: THREE.AnimationClip[], library: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }) {
  if (url === CLIPS) return withAdditiveGestures(library.animations);
  const has = (n: string) => own.some((c) => c.name.toLowerCase() === n);
  if (has('idle') && has('walk')) return own;
  const hit = retargetCache.get(url);
  if (hit) return hit;
  const target = cloneSkinned(model) as THREE.Object3D;
  const source = cloneSkinned(library.scene) as THREE.Object3D;
  const out: THREE.AnimationClip[] = [];
  for (const name of RETARGETED) {
    const clip = library.animations.find((c) => c.name === name);
    if (!clip) continue;
    const r = retargetWorld(target, source, clip);
    if (GESTURES.has(name)) THREE.AnimationUtils.makeClipAdditive(r);
    out.push(r);
  }
  retargetCache.set(url, out);
  return out;
}

/**
 * The ground speed a clip's stride implies (m/s at scale 1): while a foot is planted it
 * moves backwards relative to the hips exactly as fast as the body should move forwards.
 * Playing the clip at speed / natural keeps the feet from sliding.
 */
const gaitCache = new Map<string, { walk: number; run: number }>();
function measureGait(url: string, model: THREE.Object3D, clips: THREE.AnimationClip[]) {
  const hit = gaitCache.get(url);
  if (hit) return hit;
  const root = cloneSkinned(model) as THREE.Object3D;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.scale.setScalar(1);
  let hips: THREE.Object3D | null = null;
  const feet: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (/Hips$|^Bip01_Pelvis$/.test(o.name) && !hips) hips = o;
    if (/(Left|Right)Foot$|^Bip01_[LR]_Foot$/.test(o.name)) feet.push(o);
  });
  const speedOf = (name: string, fallback: number) => {
    const clip = clips.find((c) => c.name.toLowerCase() === name);
    if (!clip || !hips || feet.length < 2) return fallback;
    const mixer = new THREE.AnimationMixer(root);
    mixer.clipAction(clip).play();
    const n = 90;
    const dt = clip.duration / n;
    const samples = feet.map(() => [] as { y: number; z: number }[]);
    const v = new THREE.Vector3();
    const h = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      mixer.setTime(i * dt);
      root.updateMatrixWorld(true);
      (hips as THREE.Object3D).getWorldPosition(h);
      feet.forEach((f, k) => {
        f.getWorldPosition(v);
        samples[k].push({ y: v.y, z: v.z - h.z });
      });
    }
    mixer.stopAllAction();
    const speeds: number[] = [];
    for (const sm of samples) {
      const minY = Math.min(...sm.map((p) => p.y));
      for (let i = 1; i < sm.length; i++) {
        // planted: within 3 cm of the lowest point, moving backwards
        if (sm[i].y < minY + 0.03 && sm[i - 1].y < minY + 0.03) {
          const vz = -(sm[i].z - sm[i - 1].z) / dt;
          if (vz > 0) speeds.push(vz);
        }
      }
    }
    if (speeds.length < 4) return fallback;
    speeds.sort((a, b) => a - b);
    const med = speeds[Math.floor(speeds.length / 2)];
    return med > fallback * 0.4 && med < fallback * 2.5 ? med : fallback;
  };
  const out = { walk: speedOf('walk', 1.3), run: speedOf('run', 3.4) };
  if (typeof window !== 'undefined') ((window as unknown as { __gait?: Record<string, unknown> }).__gait ??= {})[url] = out;
  gaitCache.set(url, out);
  return out;
}

/**
 * One rigged character: a skeleton-safe clone of the shared glTF with its own
 * materials and its own animation mixer.
 */
export function useCharacter(url: string, seed: number, recolor = false) {
  const { scene, clips, gait } = useRig(url, seed, recolor);
  const { actions } = useAnimations(clips, scene);
  return { scene, actions, gait };
}

const NONE: string[] = [];
/** Starts a person's downloads ahead of time, so a crowd loads together and not one after the other. */
export function preloadPerson(url: string, extra: string[] = NONE) {
  useGLTF.preload(url, false, true);
  if (isRocketbox(url)) useGLTF.preload(rocketboxClips(url, extra), false, true);
}
/** The character without a running mixer: its scene, clips and gait. `extra`: more Rocketbox clips (sit, talk…). */
export function useRig(url: string, seed: number, recolor = false, extra: string[] = NONE) {
  const gltf = useGLTF(url, false, true);
  // a Rocketbox person brings its clip files; anyone else asks for the library again (already loaded)
  const sources = useGLTF(isRocketbox(url) ? rocketboxClips(url, extra) : [CLIPS], false, true);
  const library = useGLTF(CLIPS, false, true);
  const scene = useMemo(() => {
    const s = cloneSkinned(gltf.scene) as THREE.Object3D;
    const r = rng(seed * 31 + 7);
    const clothes = new THREE.Color(CLOTHES[Math.floor(r() * CLOTHES.length)]);
    const trim = new THREE.Color(TRIM[Math.floor(r() * TRIM.length)]);
    // people are not all the same height
    s.scale.setScalar(0.94 + r() * 0.12);
    s.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      if (recolor) {
        const src = m.material as THREE.MeshStandardMaterial;
        const joints = /joint/i.test(src.name);
        m.material = new THREE.MeshStandardMaterial({
          color: joints ? trim : clothes,
          roughness: joints ? 0.45 : 0.72,
          metalness: joints ? 0.35 : 0.02,
          envMapIntensity: 0.8,
        });
      }
    });
    return s;
  }, [gltf, seed, recolor]);
  useEffect(
    () => () => {
      if (!recolor) return;
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) (m.material as THREE.Material).dispose();
      });
    },
    [scene, recolor],
  );
  const clips = useMemo(
    () => (isRocketbox(url) ? bipedClips(url, gltf.scene, sources.map((x) => x.animations)) : clipsForModel(url, gltf.scene, gltf.animations, library)),
    [url, gltf, library, sources],
  );
  const gait = useMemo(() => {
    const g = measureGait(url, gltf.scene, clips);
    const k = scene.scale.x;
    return { walk: g.walk * k, run: g.run * k };
  }, [url, gltf, clips, scene]);
  return { scene, clips, gait };
}

/**
 * Cross-fades between base clips (idle / walk). Gestures are additive: they play once
 * on top of whatever base clip is running and never replace it.
 * Works for both models (Xbot: lower-case clip names, Soldier: Capitalised).
 */
export function useAnimSwitch(actions: Record<string, THREE.AnimationAction | null>) {
  const current = useRef<string | null>(null);
  return (name: Anim, fade = 0.35, timeScale = 1) => {
    const key = actions[name] ? name : actions[name[0].toUpperCase() + name.slice(1)] ? name[0].toUpperCase() + name.slice(1) : null;
    if (!key) return;
    const next = actions[key]!;
    if (GESTURES.has(name)) {
      next.blendMode = THREE.AdditiveAnimationBlendMode;
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = false;
      next.reset().setEffectiveWeight(1).fadeIn(0.25).play();
      return;
    }
    next.timeScale = timeScale;
    if (current.current === key) return;
    const prev = current.current ? actions[current.current] : null;
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    prev?.fadeOut(fade);
    current.current = key;
  };
}

/* ───────────────────────────── walkers ───────────────────────────── */

interface Node {
  x: number;
  z: number;
  pause: number;
}

/**
 * A walking loop: out along a path to a building entrance, a short stop, back to the
 * plaza on the other lane, then along the plaza arc to the next path. Right-hand traffic.
 */
function campusRoute(seed: number): Node[] {
  const r = rng(seed * 977 + 13);
  const order = [...sitePaths.keys()].sort(() => r() - 0.5).slice(0, 3 + Math.floor(r() * 3));
  const arcR = ARC_R + (r() - 0.5) * 1.1;
  const lane = 0.75 + r() * 0.3;
  const nodes: Node[] = [];
  const pt = (rad: number, a: number, side: number, pause = 0): Node => {
    const [x, z] = polar(rad, a);
    return { x: x - Math.cos(a) * lane * side, z: z + Math.sin(a) * lane * side, pause };
  };
  order.forEach((idx, k) => {
    const p = sitePaths[idx];
    const a = p.angle;
    nodes.push(pt(arcR + 1.5, a, 1));
    nodes.push(pt(p.end + 1.2, a, 1, 2.5 + r() * 5));
    nodes.push(pt(p.end + 0.4, a, -1));
    nodes.push(pt(arcR + 1.5, a, -1));
    const b = sitePaths[order[(k + 1) % order.length]].angle;
    let delta = b - a;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    const steps = Math.max(2, Math.ceil(Math.abs(delta) / 0.1));
    for (let s = 1; s < steps; s++) {
      const [x, z] = polar(arcR, a + (delta * s) / steps);
      nodes.push({ x, z, pause: s === Math.floor(steps / 2) && r() < 0.25 ? 2 + r() * 3 : 0 });
    }
  });
  return nodes;
}

/** Up and down the lakeside promenade, keeping right, with a stop at the railing to look at the water. */
function promenadeRoute(seed: number, t0: number, t1: number): Node[] {
  const r = rng(seed * 131 + 7);
  const lane = 1.1 + r() * 0.8;
  const mid = (SHORE.promIn + SHORE.promOut) / 2;
  const out: Node[] = [];
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const [x, z] = shorePoint(t0 + ((t1 - t0) * i) / n, mid - lane);
    out.push({ x, z, pause: i === Math.floor(n * (0.3 + r() * 0.4)) && r() < 0.7 ? 4 + r() * 6 : 0 });
  }
  for (let i = n; i >= 0; i--) {
    const [x, z] = shorePoint(t0 + ((t1 - t0) * i) / n, mid + lane);
    out.push({ x, z, pause: 0 });
  }
  return out;
}

/** Along the boulevard's sidewalk to a district building's door and back out, building after building. */
function boulevardRoute(seed: number): Node[] {
  const r = rng(seed * 71 + 3);
  const picks = [...districts].sort(() => r() - 0.5).slice(0, 3);
  picks.sort((a, b) => Math.atan2(a.position[0], a.position[1]) - Math.atan2(b.position[0], b.position[1]));
  const out: Node[] = [];
  for (const d of picks) {
    const doorX = d.width / 2 - 2.4;
    const walk = (lz: number, side: number, pause = 0) => {
      const [x, , z] = districtToWorld(d, doorX + side * 1.1, 0, lz);
      out.push({ x, z, pause });
    };
    walk(forecourtLen() - 1.5, 1);
    walk(d.depth / 2 + 3.5, 1, 3 + r() * 4);
    walk(d.depth / 2 + 3.5, -1);
    walk(forecourtLen() - 1.5, -1);
  }
  return out;
}

/** Samples a closed route into a smooth curve (centripetal Catmull-Rom) every ~0.4 m. */
function smoothPath(nodes: Node[]) {
  const curve = new THREE.CatmullRomCurve3(
    nodes.map((n) => new THREE.Vector3(n.x, 0, n.z)),
    true,
    'centripetal',
  );
  const len = curve.getLength();
  const count = Math.max(16, Math.round(len / 0.4));
  const pts = curve.getSpacedPoints(count).slice(0, count);
  // pauses snap to the nearest sample
  const pauses = new Map<number, number>();
  nodes.forEach((n) => {
    if (n.pause <= 0) return;
    let best = 0;
    let bd = Infinity;
    pts.forEach((p, i) => {
      const d = (p.x - n.x) ** 2 + (p.z - n.z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    pauses.set(best, n.pause);
  });
  return { pts, step: len / count, len, pauses };
}

/** Everyone outdoors, for spacing: walkers update theirs each frame; standing people register once. */
interface Agent {
  id: number;
  x: number;
  z: number;
  /** Unit heading (0,0 when standing). */
  hx: number;
  hz: number;
  group: number;
}
const CROWD: Agent[] = [];
let agentId = 0;
function useAgent(group: number) {
  return useMemo(() => {
    const a: Agent = { id: ++agentId, x: 1e6, z: 1e6, hx: 0, hz: 0, group };
    CROWD.push(a);
    return a;
  }, [group]);
}
function useAgentCleanup(a: Agent) {
  useEffect(
    () => () => {
      const i = CROWD.indexOf(a);
      if (i >= 0) CROWD.splice(i, 1);
    },
    [a],
  );
}

function angleLerp(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

interface WalkerProps {
  seed: number;
  nodes: Node[];
  /** Cruising speed (m/s). */
  speed: number;
  y?: number;
  run?: boolean;
  /** Companions: same route and pace, side by side (lateral offsets in metres). */
  people?: { seed: number; offset: number; url?: string }[];
  start?: number;
}

/**
 * A person (or a pair) walking a smooth route. Speed eases up and down (starting off,
 * slowing for bends and before stops), the walk clip plays at exactly the rate the
 * stride needs for that speed, people step aside and slow down for whoever is in front,
 * and glance at the people they pass.
 */
function Walker({ seed, nodes, speed, y = GROUND_Y, run = false, people, start }: WalkerProps) {
  const path = useMemo(() => smoothPath(nodes), [nodes]);
  const crew = people ?? [{ seed, offset: 0 }];
  const agent = useAgent(seed);
  useAgentCleanup(agent);
  const st = useRef({
    s: (start ?? rng(seed)()) * path.len,
    v: 0,
    pause: 0,
    lastStop: -1,
    side: 0,
    heading: 0,
    x: 0,
    z: 0,
    nx: 0,
    nz: 0,
  });

  // the controller: arc-length position, speed and avoidance (shared by the whole group)
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const S = st.current;
    const n = path.pts.length;
    const at = (s: number) => {
      const f = (((s / path.step) % n) + n) % n;
      const i = Math.floor(f);
      const a = path.pts[i];
      const b = path.pts[(i + 1) % n];
      const k = f - i;
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, i };
    };
    const here = at(S.s);
    const ahead = at(S.s + 1.6);
    let tx = ahead.x - here.x;
    let tz = ahead.z - here.z;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    // bend ahead: compare the heading now and 2.5 m on
    const far = at(S.s + 4.1);
    const bend = Math.abs(Math.atan2(tx * (far.z - ahead.z) - tz * (far.x - ahead.x), tx * (far.x - ahead.x) + tz * (far.z - ahead.z)));
    let target = speed * (1 - Math.min(0.45, bend * 0.55));

    // stops: brake smoothly into the stop point, wait, then set off again
    let toStop = Infinity;
    const idx = Math.floor((((S.s / path.step) % n) + n) % n);
    for (let k = 0; k < 25; k++) {
      const j = (idx + k) % n;
      if (path.pauses.has(j) && j !== S.lastStop) {
        toStop = k * path.step - (((S.s / path.step) % 1) + 1) % 1 * path.step;
        if (toStop < 0.15) {
          S.pause = path.pauses.get(j)!;
          S.lastStop = j;
          toStop = Infinity;
        }
        break;
      }
    }
    if (S.pause > 0) {
      S.pause -= dt;
      target = 0;
    } else if (toStop < Infinity) {
      target = Math.min(target, Math.sqrt(2 * 0.9 * Math.max(0, toStop)));
    }
    if (S.lastStop >= 0 && Math.abs(idx - S.lastStop) > 6) S.lastStop = -1;

    // personal space: slow down and drift sideways for someone ahead
    let push = 0;
    for (const o of CROWD) {
      if (o.group === agent.group) continue;
      const dx = o.x - here.x;
      const dz = o.z - here.z;
      const d = Math.hypot(dx, dz);
      if (d > 3.2 || d < 0.01) continue;
      const fwd = (dx * tx + dz * tz) / d;
      if (fwd < 0.25) continue;
      const lat = dx * tz - dz * tx; // + = to the right of the heading
      const oncoming = o.hx * tx + o.hz * tz < -0.3;
      const closeness = 1 - d / 3.2;
      push += (lat >= 0 ? -1 : 1) * closeness * (oncoming ? 1 : 0.7);
      if (Math.abs(lat) < 0.9) target *= 1 - closeness * (oncoming ? 0.35 : 0.8);
    }
    S.side += (THREE.MathUtils.clamp(push, -1, 1) * 0.9 - S.side) * Math.min(1, dt * 1.6);

    // acceleration limits: people ease into and out of a walk
    const acc = target > S.v ? 1.1 : 1.6;
    S.v += THREE.MathUtils.clamp(target - S.v, -acc * dt, acc * dt);
    S.s += S.v * dt;

    const desired = Math.atan2(tx, tz);
    S.heading = angleLerp(S.heading, desired, Math.min(1, dt * (S.v > 0.2 ? 3.2 : 1.2)));
    S.nx = Math.cos(S.heading);
    S.nz = -Math.sin(S.heading);
    S.x = here.x + S.nx * S.side;
    S.z = here.z + S.nz * S.side;
    agent.x = S.x;
    agent.z = S.z;
    agent.hx = S.v > 0.2 ? Math.sin(S.heading) : 0;
    agent.hz = S.v > 0.2 ? Math.cos(S.heading) : 0;
  });

  return (
    <>
      {crew.map((p) => (
        <Strider key={p.seed} seed={p.seed} url={p.url} offset={p.offset} state={st} y={y} run={run} chat={crew.length > 1} />
      ))}
    </>
  );
}

/** One body following a walker controller: picks idle/walk/run, matches the clip rate to the speed, turns the head. */
function Strider({ seed, url, offset, state, y, run, chat }: { seed: number; url?: string; offset: number; state: React.MutableRefObject<{ v: number; heading: number; x: number; z: number; nx: number; nz: number; pause: number }>; y: number; run: boolean; chat: boolean }) {
  const { scene, actions, gait } = useCharacter(url ?? humanFor(seed), seed);
  const play = useAnimSwitch(actions);
  const group = useRef<THREE.Group>(null);
  const head = useMemo(() => {
    let h: THREE.Bone | null = null;
    scene.traverse((o) => {
      if (!h && /Head$/.test(o.name) && (o as THREE.Bone).isBone) h = o as THREE.Bone;
    });
    return h as THREE.Bone | null;
  }, [scene]);
  const look = useRef({ yaw: 0, nextGesture: 4 + rng(seed)() * 8 });
  const yawQ = useMemo(() => new THREE.Quaternion(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const S = state.current;
    const g = group.current;
    if (!g) return;
    g.position.set(S.x + S.nx * offset, y, S.z + S.nz * offset);
    g.rotation.y = S.heading;
    if (S.v < 0.12) play('idle', 0.45);
    else if (run && S.v > gait.walk * 1.4) play('run', 0.3, THREE.MathUtils.clamp(S.v / gait.run, 0.6, 1.5));
    else play('walk', 0.3, THREE.MathUtils.clamp(S.v / gait.walk, 0.45, 1.6));

    // glance at the nearest person within a few metres in front (head only, gently)
    let want = 0;
    let best = 4.5;
    for (const o of CROWD) {
      const dx = o.x - g.position.x;
      const dz = o.z - g.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.6 || d > best) continue;
      const rel = Math.atan2(dx, dz) - S.heading;
      const a = Math.atan2(Math.sin(rel), Math.cos(rel));
      if (Math.abs(a) > 1.4) continue;
      best = d;
      want = THREE.MathUtils.clamp(a, -0.6, 0.6);
    }
    const L = look.current;
    L.yaw += (want - L.yaw) * Math.min(1, dt * 2.2);
    if (head) head.quaternion.multiply(yawQ.setFromAxisAngle(up, L.yaw));

    // pairs talk while they walk or stand
    if (chat) {
      L.nextGesture -= dt;
      if (L.nextGesture <= 0) {
        play(Math.random() < 0.6 ? 'agree' : 'headShake', 0.3);
        L.nextGesture = 5 + Math.random() * 9;
      }
    }
  });

  return (
    <group ref={group}>
      <primitive object={scene} />
    </group>
  );
}

/** Registers someone standing still (talkers, guards, sitters) so walkers give them room. */
function useStanding(x: number, z: number, seed: number) {
  const a = useAgent(seed + 100000);
  useAgentCleanup(a);
  a.x = x;
  a.z = z;
}

/* ───────────────────────── standing / talking people ───────────────────────── */

function Talker({ seed, x, z, face, y = GROUND_Y, url, chatty = true }: { seed: number; x: number; z: number; face: number; y?: number; url?: string; chatty?: boolean }) {
  const { scene, actions } = useCharacter(url ?? humanFor(seed), seed);
  const play = useAnimSwitch(actions);
  useStanding(x, z, seed);
  const st = useRef({ wait: 1 + rng(seed)() * 4, gesture: 0 });
  const r = useMemo(() => rng(seed + 5), [seed]);
  useEffect(() => {
    play('idle', 0.01);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // idle → a nod or head-shake now and then → back to idle (a conversation, not a loop)
  useFrame((_, dt) => {
    if (!chatty) return;
    const s = st.current;
    if (s.gesture > 0) {
      s.gesture -= dt;
      return;
    }
    s.wait -= dt;
    if (s.wait <= 0) {
      play(r() < 0.55 ? 'agree' : 'headShake', 0.3);
      s.gesture = 2.6;
      s.wait = 3 + r() * 5;
    }
  });
  return (
    <group position={[x, y, z]} rotation={[0, face, 0]}>
      <primitive object={scene} />
    </group>
  );
}

/**
 * Someone sitting on a bench. None of the free models has a sitting clip, so the idle
 * clip keeps the upper body breathing and the hips/knees are bent procedurally after
 * the mixer has posed the skeleton each frame.
 */
const SIT_BENDS: Record<string, number> = {
  mixamorigLeftUpLeg: -1.5,
  mixamorigRightUpLeg: -1.5,
  mixamorigLeftLeg: 1.45,
  mixamorigRightLeg: 1.45,
};
function Sitter({ seed, bench }: { seed: number; bench: { x: number; z: number; a: number } }) {
  const { scene, actions } = useCharacter(MICHELLE, seed);
  const play = useAnimSwitch(actions);
  useStanding(bench.x, bench.z, seed);
  const bones = useMemo(() => {
    const out: { bone: THREE.Bone; q: THREE.Quaternion }[] = [];
    scene.traverse((o) => {
      const b = o as THREE.Bone;
      if (b.isBone && SIT_BENDS[b.name] !== undefined) out.push({ bone: b, q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), SIT_BENDS[b.name]) });
    });
    return out;
  }, [scene]);
  useEffect(() => {
    play('idle', 0.01);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // runs after the mixer (registered later in this component), so the bend sticks
  useFrame(() => {
    for (const { bone, q } of bones) bone.quaternion.multiply(q);
  });
  // facing away from the backrest, pelvis on the seat
  const fx = Math.sin(bench.a);
  const fz = Math.cos(bench.a);
  return (
    <group position={[bench.x - fx * 0.16, 0.5 - 0.5, bench.z - fz * 0.16]} rotation={[0, bench.a + Math.PI, 0]}>
      <primitive object={scene} />
    </group>
  );
}

/** Small groups standing at building entrances and by the plaza, facing each other. */
function useGroups() {
  return useMemo(() => {
    const out: { x: number; z: number; face: number; seed: number }[] = [];
    const spots: [number, number, number][] = [];
    [0, 2, 4].forEach((k, gi) => {
      const p = sitePaths[k % sitePaths.length];
      const a = p.angle;
      const [cx, cz] = polar(p.end + 2.2, a);
      const side = gi % 2 ? 1 : -1;
      spots.push([cx + Math.cos(a) * 5.2 * side, cz - Math.sin(a) * 5.2 * side, gi === 1 ? 3 : 2]);
    });
    // a pair chatting at the plaza edge beside the pool
    spots.push([POOL.x + POOL.w / 2 + 3.4, POOL.z + 1.5, 2]);
    let seed = 100;
    for (const [cx, cz, n] of spots) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.4;
        const x = cx + Math.sin(a) * 0.75;
        const z = cz + Math.cos(a) * 0.75;
        out.push({ x, z, face: Math.atan2(cx - x, cz - z), seed: seed++ });
      }
    }
    return out;
  }, []);
}

/**
 * Campus life. Mounted a moment after the scene so the one-off contact-shadow bake
 * does not capture people in their starting positions.
 */
/** Who walks where: the campus loops, two pairs, the promenade (strollers, a pair, a jogger) and the boulevard. */
function useWalkers(light: boolean) {
  return useMemo(() => {
    const out: WalkerProps[] = [];
    const campus = light ? 8 : 11;
    for (let i = 1; i <= campus; i++) out.push({ seed: i, nodes: campusRoute(i), speed: 1.15 + rng(i * 3)() * 0.3 });
    // couples strolling side by side on the campus
    out.push({ seed: 40, nodes: campusRoute(40), speed: 1.0, people: [{ seed: 40, offset: -0.36 }, { seed: 41, offset: 0.36 }] });
    if (!light) out.push({ seed: 42, nodes: campusRoute(42), speed: 1.05, people: [{ seed: 43, offset: -0.38 }, { seed: 44, offset: 0.38 }] });
    // lakeside promenade
    const prom = light ? 2 : 4;
    for (let i = 0; i < prom; i++) {
      const seed = 60 + i;
      out.push({ seed, nodes: promenadeRoute(seed, -0.42 - i * 0.04, 0.38 + i * 0.05), speed: 0.95 + rng(seed)() * 0.3, y: 0.1, start: i / prom });
    }
    out.push({ seed: 70, nodes: promenadeRoute(70, -0.5, 0.5), speed: 0.9, y: 0.1, people: [{ seed: 71, offset: -0.38 }, { seed: 72, offset: 0.38 }] });
    out.push({ seed: 75, nodes: promenadeRoute(75, -0.62, 0.62), speed: 2.7, y: 0.1, run: true });
    // SPIDER boulevard: people going in and out of the district's buildings
    const blvd = light ? 2 : 4;
    for (let i = 0; i < blvd; i++) out.push({ seed: 80 + i, nodes: boulevardRoute(80 + i), speed: 1.2 + rng(80 + i)() * 0.25, y: 0.05 });
    return out;
  }, [light]);
}

export default function People() {
  const groups = useGroups();
  const light = useCampus((s) => s.quality === 'low');
  const walkers = useWalkers(light);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 2500);
    return () => clearTimeout(t);
  }, []);
  if (!ready) return null;
  return (
    <group>
      {walkers.map((w) => (
        <Walker key={w.seed} {...w} />
      ))}
      {groups.map((g) => (
        <Talker key={g.seed} {...g} />
      ))}
      {/* security at the SPIDER entrance, beside the pool */}
      <Talker seed={900} x={-POOL.w / 2 - 2.4} z={10.9} face={0.3} url={SOLDIER} chatty={false} />
      <Talker seed={901} x={POOL.w / 2 + 2.4} z={10.9} face={-0.3} url={SOLDIER} chatty={false} />
      {/* two people resting on plaza benches */}
      {benchSpots()
        .filter((_, i) => i === 1 || i === 6)
        .map((b, i) => (
          <Sitter key={i} seed={700 + i} bench={b} />
        ))}
    </group>
  );
}

/* ───────────────────────── people inside the rooms ───────────────────────── */

const WORK_SPOT: Partial<Record<RoomKind, { p: [number, number, number]; face: number }>> = {
  dashboard: { p: [0.75, 0.42, 1.0], face: Math.PI },
  admin: { p: [0.35, 0.42, -1.45], face: Math.PI },
  data: { p: [0, 0.42, 1.85], face: Math.PI },
  analytics: { p: [1.4, 0.42, -1.6], face: Math.PI + 0.4 },
  lab: { p: [-0.8, 0.42, -1.55], face: Math.PI },
};

/** A person at work in a room (standing at the desk, rack or bench). */
export function RoomWorker({ kind, seed }: { kind: RoomKind; seed: number }) {
  const spot = WORK_SPOT[kind];
  if (!spot) return null;
  return <Talker seed={seed} x={spot.p[0]} y={spot.p[1]} z={spot.p[2]} face={spot.face} />;
}

export const WORKER_KINDS = Object.keys(WORK_SPOT) as RoomKind[];

useGLTF.preload(XBOT, false, true);
useGLTF.preload(SOLDIER, false, true);
useGLTF.preload(MICHELLE, false, true);
