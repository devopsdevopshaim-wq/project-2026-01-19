'use client';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { asset } from '@/lib/utils';
import { useCampus } from '@/store/useCampus';
import { glow } from '../shared';
import { POOL } from './site';
import { concreteSet } from './textures';

const RIM_H = 0.62;
const WATER_Y = 0.52;
const FLOOR_Y = 0.16;
const JETS = [-2.6, 0, 2.6];
const DROPS = 90;
const noRay = () => null;

/**
 * Shallow reflecting pool in front of SPIDER.
 * Water = physical material with real refraction (transmission, IOR 1.33) and two
 * counter-moving normal-map ripple layers (base + clear-coat), so the tiled basin
 * and the underwater light strips are seen through moving water, while the sky,
 * sun and buildings reflect off the surface.
 */
export default function Water() {
  const quality = useCampus((s) => s.quality);
  const time = useCampus((s) => s.timeOfDay);
  const normals = useTexture(asset('/textures/waternormals.jpg'));
  const c = concreteSet();
  const { w, d } = POOL;

  const water = useMemo(() => {
    const n1 = normals.clone();
    const n2 = normals.clone();
    for (const n of [n1, n2]) {
      n.wrapS = n.wrapT = THREE.RepeatWrapping;
      n.needsUpdate = true;
    }
    n1.repeat.set(1.6, 1);
    n2.repeat.set(2.6, 1.7);
    const high = quality === 'high';
    return new THREE.MeshPhysicalMaterial({
      color: high ? '#7cc4d6' : '#2f6f82',
      roughness: 0.03,
      metalness: 0,
      ior: 1.33,
      transmission: high ? 0.96 : 0,
      thickness: 0.35,
      attenuationColor: new THREE.Color('#3f9bb5'),
      attenuationDistance: 1.4,
      transparent: !high,
      opacity: high ? 1 : 0.82,
      normalMap: n1,
      normalScale: new THREE.Vector2(0.35, 0.35),
      clearcoat: 0.35,
      clearcoatRoughness: 0.03,
      clearcoatNormalMap: n2,
      clearcoatNormalScale: new THREE.Vector2(0.25, 0.25),
      // the golden-hour sky is very bright: keep the reflection from washing the pool out
      envMapIntensity: high ? 0.3 : 0.3,
      specularIntensity: 0.4,
    });
  }, [normals, quality]);

  const rimMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: c.map, normalMap: c.normalMap, roughnessMap: c.roughnessMap, color: '#e4e0d8' }),
    [c],
  );
  const tileMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1f5a6e', roughness: 0.3, metalness: 0.05 }), []);

  useFrame((_, dt) => {
    const n1 = water.normalMap!;
    const n2 = water.clearcoatNormalMap!;
    n1.offset.x += dt * 0.012;
    n1.offset.y += dt * 0.007;
    n2.offset.x -= dt * 0.009;
    n2.offset.y += dt * 0.011;
  });

  const rim = 0.45;
  const lightStrength = time === 'night' ? 3.2 : 1.6;

  return (
    <group position={[POOL.x, 0, POOL.z]}>
      {/* coping */}
      <mesh geometry={BOXG} material={rimMat} position={[0, RIM_H / 2, d / 2 + rim / 2]} scale={[w + rim * 2, RIM_H, rim]} castShadow receiveShadow raycast={noRay} />
      <mesh geometry={BOXG} material={rimMat} position={[0, RIM_H / 2, -d / 2 - rim / 2]} scale={[w + rim * 2, RIM_H, rim]} castShadow receiveShadow raycast={noRay} />
      <mesh geometry={BOXG} material={rimMat} position={[w / 2 + rim / 2, RIM_H / 2, 0]} scale={[rim, RIM_H, d]} castShadow receiveShadow raycast={noRay} />
      <mesh geometry={BOXG} material={rimMat} position={[-w / 2 - rim / 2, RIM_H / 2, 0]} scale={[rim, RIM_H, d]} castShadow receiveShadow raycast={noRay} />
      {/* tiled basin */}
      <mesh geometry={BOXG} material={tileMat} position={[0, FLOOR_Y / 2, 0]} scale={[w, FLOOR_Y, d]} receiveShadow raycast={noRay} />
      {/* underwater light strips along the long walls and under each jet */}
      <mesh geometry={BOXG} material={glow('#67e8f9', lightStrength)} position={[0, FLOOR_Y + 0.02, d / 2 - 0.12]} scale={[w - 0.3, 0.03, 0.06]} raycast={noRay} />
      <mesh geometry={BOXG} material={glow('#67e8f9', lightStrength)} position={[0, FLOOR_Y + 0.02, -d / 2 + 0.12]} scale={[w - 0.3, 0.03, 0.06]} raycast={noRay} />
      {JETS.map((x) => (
        <mesh key={x} material={glow('#a5f3fc', lightStrength)} position={[x, FLOOR_Y + 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRay}>
          <circleGeometry args={[0.28, 24]} />
        </mesh>
      ))}
      {/* water surface */}
      <mesh material={water} position={[0, WATER_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={noRay}>
        <planeGeometry args={[w, d, 1, 1]} />
      </mesh>
      <Fountain />
    </group>
  );
}

const BOXG = new THREE.BoxGeometry(1, 1, 1);

/** Three vertical jets: droplets on ballistic arcs, a translucent core and expanding ripples. */
function Fountain() {
  const drops = useRef<THREE.InstancedMesh>(null);
  const ripples = useRef<THREE.Group>(null);
  const seeds = useMemo(() => {
    const r = Array.from({ length: JETS.length * DROPS }, (_, i) => {
      const a = (i * 2.399963) % (Math.PI * 2);
      return { a, spread: 0.18 + ((i * 7919) % 100) / 100 * 0.28, phase: ((i * 4111) % 1000) / 1000, h: 2.1 + ((i * 271) % 100) / 100 * 0.5 };
    });
    return r;
  }, []);
  const dropMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#eefbff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.7, emissive: '#8adfff', emissiveIntensity: 0.25 }), []);
  const coreMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f0fdff', transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false }), []);
  const rippleMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#e0f7ff', transparent: true, opacity: 0.5, depthWrite: false }), []);
  const tmp = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    drops.current?.computeBoundingSphere();
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const m = drops.current;
    if (m) {
      for (let j = 0; j < JETS.length; j++) {
        for (let i = 0; i < DROPS; i++) {
          const s = seeds[j * DROPS + i];
          const p = (t * 0.75 + s.phase) % 1;
          const rr = s.spread * p;
          tmp.position.set(JETS[j] + Math.cos(s.a) * rr, WATER_Y + s.h * 4 * p * (1 - p), Math.sin(s.a) * rr);
          const sc = 0.03 + 0.02 * (1 - p);
          tmp.scale.set(sc, sc * 1.8, sc);
          tmp.updateMatrix();
          m.setMatrixAt(j * DROPS + i, tmp.matrix);
        }
      }
      m.instanceMatrix.needsUpdate = true;
    }
    const g = ripples.current;
    if (g) {
      g.children.forEach((c, i) => {
        const p = (t * 0.45 + (i % 3) / 3) % 1;
        c.scale.setScalar(0.2 + p * 1.4);
        ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - p);
      });
    }
  });

  return (
    <group>
      <instancedMesh ref={drops} args={[SPHERE_G, dropMat, JETS.length * DROPS]} frustumCulled={false} raycast={noRay} />
      {JETS.map((x) => (
        <mesh key={x} material={coreMat} position={[x, WATER_Y + 1.1, 0]} raycast={noRay}>
          <cylinderGeometry args={[0.025, 0.06, 2.2, 8, 1, true]} />
        </mesh>
      ))}
      <group ref={ripples}>
        {JETS.flatMap((x) =>
          [0, 1, 2].map((k) => (
            <mesh key={`${x}-${k}`} material={rippleMat.clone()} position={[x, WATER_Y + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRay}>
              <ringGeometry args={[0.5, 0.56, 40]} />
            </mesh>
          )),
        )}
      </group>
    </group>
  );
}

const SPHERE_G = new THREE.SphereGeometry(1, 8, 6);

useTexture.preload(asset('/textures/waternormals.jpg'));
