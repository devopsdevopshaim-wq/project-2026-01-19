'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Environment, Sky, Stars } from '@react-three/drei';
import { create } from 'zustand';
import { useCampus } from '@/store/useCampus';
import { asset } from '@/lib/utils';
import { SKY, skyMaterial } from '../materials';

/** Golden-hour sun: low in the west-north-west, behind and to the left of the default view. */
export const SUN_DIR = new THREE.Vector3(-0.52, 0.27, -0.81).normalize();
const DAY_FOG = '#e3d6c2';

/** The visible sun disc, shared with the god-rays effect. */
export const useSun = create<{ mesh: THREE.Mesh | null }>(() => ({ mesh: null }));

function SunDisc() {
  const ref = useRef<THREE.Mesh>(null);
  useEffect(() => {
    useSun.setState({ mesh: ref.current });
    return () => useSun.setState({ mesh: null });
  }, []);
  const p = SUN_DIR.clone().multiplyScalar(1200);
  return (
    <mesh ref={ref} position={p} raycast={() => null}>
      <sphereGeometry args={[26, 24, 12]} />
      <meshBasicMaterial color="#ffd9a3" fog={false} toneMapped={false} transparent opacity={0.95} />
    </mesh>
  );
}

function NightDome() {
  const mat = useMemo(() => skyMaterial(), []);
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh material={mat} renderOrder={-1} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[900, 48, 24]} />
    </mesh>
  );
}

function KeyLight({ position, color, intensity, map, extent, far }: { position: THREE.Vector3; color: string; intensity: number; map: number; extent: number; far: number }) {
  return (
    <directionalLight
      key={`${map}-${extent}`}
      position={position}
      intensity={intensity}
      color={color}
      castShadow
      shadow-mapSize={[map, map]}
      shadow-radius={4}
      shadow-bias={-0.0003}
      shadow-normalBias={0.04}
      shadow-camera-left={-extent}
      shadow-camera-right={extent}
      shadow-camera-top={extent}
      shadow-camera-bottom={-extent}
      shadow-camera-near={10}
      shadow-camera-far={far}
    />
  );
}

/** Sky, fog, sun/moon, fill lights and the reflection environment for the current time of day. */
export default function Atmosphere() {
  const time = useCampus((s) => s.timeOfDay);
  const quality = useCampus((s) => s.quality);
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const map = quality === 'high' ? 4096 : 2048;
  const day = time === 'day';

  useEffect(() => {
    const color = new THREE.Color(day ? DAY_FOG : SKY.fog);
    scene.fog = new THREE.FogExp2(color, day ? 0.0009 : 0.0034);
    scene.background = color;
    // ACES filmic with a balanced exposure (the HDRI and sun intensities are set for 1.1)
    gl.toneMappingExposure = 1.1;
  }, [day, scene, gl]);

  return (
    <>
      {day ? (
        <>
          <Sky distance={1500} sunPosition={SUN_DIR.clone().multiplyScalar(100)} turbidity={4.5} rayleigh={1.4} mieCoefficient={0.0035} mieDirectionalG={0.82} />
          <SunDisc />
          <hemisphereLight args={['#a9c8ff', '#5b4c3a', 0.6]} />
          <KeyLight position={SUN_DIR.clone().multiplyScalar(420)} color="#ffdfba" intensity={2.7} map={map} extent={190} far={900} />
          {/* cool skylight bounce from the opposite side so shadowed façades keep detail */}
          <directionalLight position={[60, 50, 90]} intensity={0.45} color="#9ec5ff" />
          {/* golden-hour HDRI (Poly Haven, CC0, self-hosted) for reflections and soft ambient light */}
          <Environment files={asset('/hdr/sunset.exr')} environmentIntensity={0.8} environmentRotation={[0, Math.PI * 0.85, 0]} />
        </>
      ) : (
        <>
          <NightDome />
          <Stars radius={500} depth={120} count={3500} factor={7} saturation={0.3} fade speed={0.35} />
          <hemisphereLight args={['#7d9cff', '#0c0f1a', 0.32]} />
          <KeyLight position={new THREE.Vector3(140, 240, 115)} color="#cfdcff" intensity={1.7} map={map} extent={190} far={700} />
          <directionalLight position={[-70, 18, -90]} intensity={1.1} color="#a78bfa" />
          <directionalLight position={[80, 10, -30]} intensity={0.35} color="#38bdf8" />
          <Environment files={asset('/hdr/city.exr')} environmentIntensity={0.42} environmentRotation={[0, Math.PI / 3, 0]} />
        </>
      )}
    </>
  );
}
