'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text, useGLTF } from '@react-three/drei';
import { asset } from '@/lib/utils';
import { FONT_BOLD, glow } from '../shared';
import { ROAD_R, STOP, polar, rng } from './site';

const noRay = () => null;

/* ─────────────────────────────── birds ─────────────────────────────── */

const BIRDS = [
  { url: '/models/stork.glb', scale: 0.016, r: 62, h: 34, speed: 0.12, phase: 0 },
  { url: '/models/stork.glb', scale: 0.015, r: 66, h: 37, speed: 0.12, phase: 0.35 },
  { url: '/models/flamingo.glb', scale: 0.014, r: 48, h: 27, speed: -0.15, phase: 1.7 },
  { url: '/models/parrot.glb', scale: 0.012, r: 36, h: 22, speed: 0.2, phase: 3.1 },
  { url: '/models/parrot.glb', scale: 0.011, r: 38, h: 23.5, speed: 0.2, phase: 3.35 },
];

function Bird({ url, scale, r, h, speed, phase }: (typeof BIRDS)[number]) {
  const gltf = useGLTF(asset(url), false, true);
  const { mesh, mixer } = useMemo(() => {
    const m = (gltf.scene.children[0] as THREE.Mesh).clone();
    m.castShadow = true;
    const mx = new THREE.AnimationMixer(m);
    mx.clipAction(gltf.animations[0]).setDuration(0.9 + Math.abs(phase % 0.4)).play();
    return { mesh: m, mixer: mx };
  }, [gltf, phase]);
  useEffect(() => () => void mixer.stopAllAction(), [mixer]);
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    mixer.update(Math.min(dt, 0.1));
    const t = clock.elapsedTime * speed + phase;
    const x = Math.sin(t) * r;
    const z = Math.cos(t) * r * 0.8;
    const y = h + Math.sin(t * 3) * 1.5;
    const gg = g.current;
    if (!gg) return;
    const dx = Math.cos(t) * r * speed;
    const dz = -Math.sin(t) * r * 0.8 * speed;
    gg.position.set(x, y, z);
    gg.rotation.set(0, Math.atan2(dx, dz), -Math.sign(speed) * 0.25);
  });
  return (
    <group ref={g} scale={scale}>
      <primitive object={mesh} />
    </group>
  );
}

/* ─────────────────────────────── drones ─────────────────────────────── */

const droneMat = {
  body: new THREE.MeshPhysicalMaterial({ color: '#e5e9ef', roughness: 0.25, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }),
  dark: new THREE.MeshStandardMaterial({ color: '#1b2029', roughness: 0.4, metalness: 0.6 }),
  rotor: new THREE.MeshBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
  parcel: new THREE.MeshStandardMaterial({ color: '#b08a5a', roughness: 0.85 }),
};

function Drone({ seed }: { seed: number }) {
  const r = useMemo(() => rng(seed), [seed]);
  const params = useMemo(() => ({ rad: 30 + r() * 26, h: 15 + r() * 8, speed: (0.05 + r() * 0.04) * (r() < 0.5 ? -1 : 1), phase: r() * 6, wobble: 0.6 + r() }), [r]);
  const g = useRef<THREE.Group>(null);
  const rotors = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime * params.speed + params.phase;
    const x = Math.sin(t) * params.rad + Math.sin(t * 3.1) * 4;
    const z = Math.cos(t * 0.9) * params.rad * 0.85;
    const y = params.h + Math.sin(clock.elapsedTime * params.wobble) * 0.6;
    const gg = g.current;
    if (gg) {
      const dx = Math.cos(t) * params.rad * params.speed;
      const dz = -Math.sin(t * 0.9) * params.rad * 0.85 * params.speed * 0.9;
      gg.position.set(x, y, z);
      gg.rotation.y = Math.atan2(dx, dz);
      gg.rotation.x = 0.12; // pitched forward into the direction of travel
    }
    rotors.current?.children.forEach((c) => (c.rotation.y += dt * 60));
  });
  const arms: [number, number][] = [
    [0.55, 0.55],
    [-0.55, 0.55],
    [0.55, -0.55],
    [-0.55, -0.55],
  ];
  return (
    <group ref={g} scale={1.5}>
      <RoundedBox args={[0.62, 0.2, 0.8]} radius={0.08} material={droneMat.body} castShadow raycast={noRay} />
      <mesh material={droneMat.dark} position={[0, -0.06, 0.38]} raycast={noRay}>
        <sphereGeometry args={[0.07, 12, 8]} />
      </mesh>
      {arms.map(([x, z], i) => (
        <group key={i}>
          <mesh material={droneMat.dark} position={[x / 2, 0, z / 2]} rotation={[0, Math.atan2(x, z), 0]} raycast={noRay}>
            <boxGeometry args={[0.06, 0.05, 0.78]} />
          </mesh>
          <mesh material={droneMat.dark} position={[x, 0.08, z]} raycast={noRay}>
            <cylinderGeometry args={[0.05, 0.05, 0.12, 10]} />
          </mesh>
          <mesh material={glow(z > 0 ? (x > 0 ? '#22c55e' : '#ef4444') : '#f8fafc', 2.5)} position={[x, -0.04, z]} raycast={noRay}>
            <sphereGeometry args={[0.035, 8, 6]} />
          </mesh>
        </group>
      ))}
      <group ref={rotors}>
        {arms.map(([x, z], i) => (
          <mesh key={i} material={droneMat.rotor} position={[x, 0.15, z]} raycast={noRay}>
            <cylinderGeometry args={[0.32, 0.32, 0.01, 24]} />
          </mesh>
        ))}
      </group>
      {seed % 2 === 0 && (
        <mesh material={droneMat.parcel} position={[0, -0.32, 0]} castShadow raycast={noRay}>
          <boxGeometry args={[0.34, 0.28, 0.4]} />
        </mesh>
      )}
    </group>
  );
}

/* ─────────────────────────────── shuttle ─────────────────────────────── */

const podMat = {
  shell: new THREE.MeshPhysicalMaterial({ color: '#f1f4f8', roughness: 0.2, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#2a3c52', roughness: 0.05, metalness: 0.6, clearcoat: 1, envMapIntensity: 1.6 }),
  tyre: new THREE.MeshStandardMaterial({ color: '#16181c', roughness: 0.8 }),
};

/** Lane radius (counter-clockwise, outer lane). */
const LANE_R = ROAD_R + 1.6;

function Pod({ offset }: { offset: number }) {
  const g = useRef<THREE.Group>(null);
  const s = useRef({ a: offset, v: 7, dwell: 0, served: false });
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const st = s.current;
    // distance (along the lane) to the stop, ahead of us
    let ahead = (STOP.angle - st.a) % (Math.PI * 2);
    if (ahead < 0) ahead += Math.PI * 2;
    const dist = ahead * LANE_R;
    if (st.dwell > 0) {
      st.dwell -= dt;
      st.v = 0;
      if (st.dwell <= 0) st.served = true;
    } else {
      let target = 7;
      if (!st.served && dist < 26) target = Math.max(0, (dist / 26) * 7);
      if (!st.served && dist < 0.3) {
        st.dwell = 6;
        target = 0;
      }
      if (st.served && dist > 30 && dist < LANE_R * Math.PI) st.served = false;
      st.v += (target - st.v) * Math.min(1, dt * (target > st.v ? 0.8 : 2.5));
      st.a += (st.v * dt) / LANE_R;
    }
    const gg = g.current;
    if (gg) {
      const [x, z] = polar(LANE_R, st.a);
      gg.position.set(x, 0.12, z);
      gg.rotation.y = st.a + Math.PI / 2;
    }
  });
  return (
    <group ref={g}>
      <RoundedBox args={[2.3, 2.3, 4.6]} radius={0.55} smoothness={4} position={[0, 1.45, 0]} material={podMat.shell} castShadow receiveShadow raycast={noRay} />
      <RoundedBox args={[2.34, 1.05, 4.2]} radius={0.3} smoothness={3} position={[0, 1.75, 0]} material={podMat.glass} raycast={noRay} />
      <mesh material={glow('#38bdf8', 2.6)} position={[0, 0.72, 0]} raycast={noRay}>
        <boxGeometry args={[2.34, 0.05, 4.4]} />
      </mesh>
      <mesh material={glow('#fff7e6', 3)} position={[0, 1.15, 2.31]} raycast={noRay}>
        <boxGeometry args={[1.6, 0.08, 0.02]} />
      </mesh>
      <mesh material={glow('#ef4444', 2.4)} position={[0, 1.15, -2.31]} raycast={noRay}>
        <boxGeometry args={[1.6, 0.08, 0.02]} />
      </mesh>
      {[
        [1.05, 1.5],
        [-1.05, 1.5],
        [1.05, -1.5],
        [-1.05, -1.5],
      ].map(([x, z], i) => (
        <mesh key={i} material={podMat.tyre} position={[x, 0.34, z]} rotation={[0, 0, Math.PI / 2]} raycast={noRay}>
          <cylinderGeometry args={[0.34, 0.34, 0.26, 20]} />
        </mesh>
      ))}
    </group>
  );
}

const shelterMat = {
  glass: new THREE.MeshPhysicalMaterial({ color: '#dbe9f5', roughness: 0.05, transmission: 0.9, thickness: 0.02, transparent: true, opacity: 0.6 }),
  steel: new THREE.MeshStandardMaterial({ color: '#3b4250', roughness: 0.35, metalness: 0.85 }),
  roof: new THREE.MeshStandardMaterial({ color: '#e7eaee', roughness: 0.4 }),
  wood: new THREE.MeshStandardMaterial({ color: '#9a6b45', roughness: 0.55 }),
};

/** Glass shuttle shelter with bench, roof light and a station sign. */
function Shelter() {
  const [x, z] = polar(STOP.r, STOP.angle);
  return (
    <group position={[x, 0.12, z]} rotation={[0, STOP.angle, 0]}>
      <mesh material={shelterMat.glass} position={[0, 1.3, 1.1]} raycast={noRay}>
        <boxGeometry args={[5, 2.4, 0.05]} />
      </mesh>
      {[-2.5, 2.5].map((sx) => (
        <group key={sx}>
          <mesh material={shelterMat.glass} position={[sx, 1.3, 0.35]} raycast={noRay}>
            <boxGeometry args={[0.05, 2.4, 1.5]} />
          </mesh>
          <mesh material={shelterMat.steel} position={[sx, 1.3, 1.1]} castShadow raycast={noRay}>
            <boxGeometry args={[0.1, 2.6, 0.1]} />
          </mesh>
        </group>
      ))}
      <mesh material={shelterMat.roof} position={[0, 2.65, 0.25]} castShadow receiveShadow raycast={noRay}>
        <boxGeometry args={[5.6, 0.18, 2.2]} />
      </mesh>
      <mesh material={glow('#fde68a', 2.2)} position={[0, 2.55, 0.25]} raycast={noRay}>
        <boxGeometry args={[4.6, 0.03, 0.12]} />
      </mesh>
      <mesh material={shelterMat.wood} position={[0, 0.5, 0.75]} castShadow raycast={noRay}>
        <boxGeometry args={[3.6, 0.08, 0.5]} />
      </mesh>
      <group position={[3.4, 0, -0.2]}>
        <mesh material={shelterMat.steel} position={[0, 1.4, 0]} castShadow raycast={noRay}>
          <boxGeometry args={[0.12, 2.8, 0.12]} />
        </mesh>
        <mesh material={shelterMat.steel} position={[0, 2.55, -0.01]} raycast={noRay}>
          <boxGeometry args={[1.5, 0.6, 0.06]} />
        </mesh>
        <Text font={FONT_BOLD} fontSize={0.22} direction="rtl" position={[0, 2.55, -0.05]} rotation={[0, Math.PI, 0]} color="#f8fafc" anchorX="center" anchorY="middle" raycast={noRay}>
          תחנת שאטל
        </Text>
      </group>
    </group>
  );
}

export default function Life() {
  return (
    <group>
      {BIRDS.map((b, i) => (
        <Bird key={i} {...b} />
      ))}
      {[1, 2, 3].map((s) => (
        <Drone key={s} seed={s * 17} />
      ))}
      <Shelter />
      <Pod offset={0.6} />
      <Pod offset={Math.PI + 0.6} />
    </group>
  );
}

for (const b of new Set(BIRDS.map((x) => x.url))) useGLTF.preload(asset(b), false, true);
