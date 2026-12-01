'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { asset } from '@/lib/utils';
import type { RoomKind } from '@/data/types';
import { ARC_R, POOL, benchSpots, polar, rng, sitePaths } from './site';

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
export const HUMAN_MODELS = [MICHELLE, MICHELLE, SOLDIER];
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

type Anim = 'idle' | 'walk' | 'agree' | 'headShake';

const RETARGETED = ['idle', 'walk', 'agree', 'headShake'];
const retargetCache = new Map<string, THREE.AnimationClip[]>();
/**
 * Clips for a given model: a model that ships its own Idle + Walk (e.g. Soldier) uses them
 * (authored for its exact rest pose); the library skeleton uses the library as-is; any other
 * Mixamo model gets the library retargeted onto it (once, cached).
 */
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
 * One rigged character: a skeleton-safe clone of the shared glTF with its own
 * materials and its own animation mixer.
 */
export function useCharacter(url: string, seed: number, recolor = false) {
  const gltf = useGLTF(url, false, true);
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
  const clips = useMemo(() => clipsForModel(url, gltf.scene, gltf.animations, library), [url, gltf, library]);
  const { actions } = useAnimations(clips, scene);
  return { scene, actions };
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
function makeRoute(seed: number): Node[] {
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

function angleLerp(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function Walker({ seed }: { seed: number }) {
  const { scene, actions } = useCharacter(humanFor(seed), seed);
  const play = useAnimSwitch(actions);
  const route = useMemo(() => makeRoute(seed), [seed]);
  const group = useRef<THREE.Group>(null);
  const st = useRef({ i: 1 + (seed % (route.length - 1)), x: route[seed % route.length].x, z: route[seed % route.length].z, pause: 0, heading: 0 });
  const speed = useMemo(() => 1.2 + rng(seed)() * 0.35, [seed]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const s = st.current;
    const target = route[s.i];
    let desired = s.heading;
    if (s.pause > 0) {
      s.pause -= dt;
      play('idle');
      const next = route[s.i];
      desired = Math.atan2(next.x - s.x, next.z - s.z);
    } else {
      const dx = target.x - s.x;
      const dz = target.z - s.z;
      const d = Math.hypot(dx, dz);
      const step = speed * dt;
      if (d <= step) {
        s.x = target.x;
        s.z = target.z;
        if (target.pause > 0) s.pause = target.pause;
        s.i = (s.i + 1) % route.length;
      } else {
        s.x += (dx / d) * step;
        s.z += (dz / d) * step;
        desired = Math.atan2(dx, dz);
      }
      play('walk', 0.35, speed / 1.3);
    }
    s.heading = angleLerp(s.heading, desired, Math.min(1, dt * 4.5));
    const g = group.current;
    if (g) {
      g.position.set(s.x, GROUND_Y, s.z);
      g.rotation.y = s.heading;
    }
  });

  return (
    <group ref={group}>
      <primitive object={scene} />
    </group>
  );
}

/* ───────────────────────── standing / talking people ───────────────────────── */

function Talker({ seed, x, z, face, y = GROUND_Y, url, chatty = true }: { seed: number; x: number; z: number; face: number; y?: number; url?: string; chatty?: boolean }) {
  const { scene, actions } = useCharacter(url ?? humanFor(seed), seed);
  const play = useAnimSwitch(actions);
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
export default function People() {
  const groups = useGroups();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 2500);
    return () => clearTimeout(t);
  }, []);
  if (!ready) return null;
  return (
    <group>
      {Array.from({ length: 14 }, (_, i) => (
        <Walker key={i} seed={i + 1} />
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
