'use client';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, PerformanceMonitor, Stars } from '@react-three/drei';
import { Selection } from '@react-three/postprocessing';
import { placedBuildings } from '@/lib/layout';
import { useCampus } from '@/store/useCampus';
import { asset } from '@/lib/utils';
import { TIME } from './shared';
import { SKY, skyMaterial } from './materials';
import Plaza from './Plaza';
import Building from './Building';
import CameraRig from './CameraRig';
import Effects from './Effects';

/** Advances the one shared shader clock. */
function Clock() {
  useFrame((_, dt) => {
    TIME.value += Math.min(dt, 0.1);
  });
  return null;
}

function SkyDome() {
  const mat = useMemo(() => skyMaterial(), []);
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh material={mat} renderOrder={-1} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[900, 48, 24]} />
    </mesh>
  );
}

function Lights() {
  const quality = useCampus((s) => s.quality);
  const map = quality === 'high' ? 4096 : 2048;
  return (
    <>
      <hemisphereLight args={['#7d9cff', '#0c0f1a', 0.32]} />
      {/* moonlight: the key light, soft PCF shadows over the whole campus */}
      <directionalLight
        key={map}
        position={[55, 95, 45]}
        intensity={1.7}
        color="#cfdcff"
        castShadow
        shadow-mapSize={[map, map]}
        shadow-radius={4}
        shadow-bias={-0.0003}
        shadow-normalBias={0.035}
        shadow-camera-left={-95}
        shadow-camera-right={95}
        shadow-camera-top={95}
        shadow-camera-bottom={-95}
        shadow-camera-near={20}
        shadow-camera-far={260}
      />
      {/* last light of dusk from the glowing side of the horizon */}
      <directionalLight position={[-70, 18, -90]} intensity={1.1} color="#a78bfa" />
      <directionalLight position={[80, 10, -30]} intensity={0.35} color="#38bdf8" />
      {/* city HDRI for glass and metal reflections (self-hosted, no CDN) */}
      <Environment files={asset('/hdr/city.exr')} environmentIntensity={0.42} environmentRotation={[0, Math.PI / 3, 0]} />
    </>
  );
}

export default function CampusCanvas({ onReady }: { onReady?: () => void }) {
  const quality = useCampus((s) => s.quality);
  const degraded = useCampus((s) => s.degraded);
  const setQuality = useCampus((s) => s.setQuality);
  const setDegraded = useCampus((s) => s.setDegraded);

  const forced = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const q = new URLSearchParams(window.location.search).get('quality');
    return q === 'high' || q === 'low' ? q : null;
  }, []);

  useEffect(() => {
    // ?quality=high|low pins the mode (and disables the monitor).
    // Otherwise only phones and touch tablets start in the lighter profile; desktop always
    // starts (and stays) in full quality and the monitor can only lower resolution and AO.
    if (forced) setQuality(forced);
    else if (window.matchMedia('(max-width: 768px) and (pointer: coarse)').matches) setQuality('low');
  }, [setQuality, forced]);

  const maxDpr = quality === 'high' ? (degraded ? 1.25 : 2) : 1.5;

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, maxDpr]}
      camera={{ position: [160, 170, 200], fov: 42, near: 0.5, far: 2000 }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        onReady?.();
      }}
      onPointerMissed={() => {
        useCampus.getState().setHoveredBuilding(null);
        useCampus.getState().setHoveredRoom(null);
      }}
      aria-label="קמפוס תלת-ממדי של האתרים והמערכות"
    >
      <color attach="background" args={[SKY.fog]} />
      <fogExp2 attach="fog" args={[SKY.fog, 0.0034]} />
      {!forced && (
        <PerformanceMonitor onDecline={() => setDegraded(true)} onIncline={() => setDegraded(false)} flipflops={3} onFallback={() => setDegraded(true)} />
      )}
      <Clock />
      <SkyDome />
      <Stars radius={500} depth={120} count={3500} factor={7} saturation={0.3} fade speed={0.35} />
      <Lights />
      <Selection>
        <Plaza />
        {placedBuildings.map((p) => (
          <Building key={p.def.id} p={p} />
        ))}
        <Effects />
      </Selection>
      <CameraRig />
    </Canvas>
  );
}
