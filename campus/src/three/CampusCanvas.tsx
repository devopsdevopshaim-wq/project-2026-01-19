'use client';
import { useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { AdaptiveDpr, Environment, Lightformer, PerformanceMonitor, Stars } from '@react-three/drei';
import { placedBuildings } from '@/lib/layout';
import { useCampus } from '@/store/useCampus';
import { TIME } from './shared';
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

function Lights() {
  return (
    <>
      <hemisphereLight args={['#9cc4ff', '#0a1020', 0.55]} />
      <ambientLight intensity={0.12} />
      <directionalLight
        position={[45, 80, 35]}
        intensity={1.9}
        color="#f1f5ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-80}
        shadow-camera-right={80}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
        shadow-camera-near={10}
        shadow-camera-far={220}
      />
      <directionalLight position={[-60, 30, -40]} intensity={0.35} color="#818cf8" />
      {/* Local, procedural environment for reflections: no HDR download. */}
      <Environment resolution={64} frames={1}>
        <Lightformer intensity={1.2} color="#7dd3fc" position={[0, 6, -10]} scale={[20, 4, 1]} />
        <Lightformer intensity={0.8} color="#c4b5fd" position={[10, 3, 6]} scale={[10, 3, 1]} rotation-y={-Math.PI / 2} />
        <Lightformer intensity={0.5} color="#ffffff" position={[0, 12, 0]} scale={[30, 30, 1]} rotation-x={Math.PI / 2} />
      </Environment>
    </>
  );
}

export default function CampusCanvas({ onReady }: { onReady?: () => void }) {
  const quality = useCampus((s) => s.quality);
  const setQuality = useCampus((s) => s.setQuality);

  useEffect(() => {
    // Phones and small tablets start in the light profile; the monitor can raise it later.
    if (window.matchMedia('(max-width: 768px), (pointer: coarse)').matches) setQuality('low');
  }, [setQuality]);

  return (
    <Canvas
      shadows="percentage"
      dpr={quality === 'high' ? [1, 2] : [1, 1.25]}
      camera={{ position: [140, 160, 180], fov: 42, near: 0.5, far: 700 }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      onCreated={() => onReady?.()}
      onPointerMissed={() => {
        useCampus.getState().setHoveredBuilding(null);
        useCampus.getState().setHoveredRoom(null);
      }}
      aria-label="קמפוס תלת-ממדי של האתרים והמערכות"
    >
      <color attach="background" args={['#060a14']} />
      <fog attach="fog" args={['#060a14', 120, 320]} />
      <PerformanceMonitor onDecline={() => setQuality('low')} onIncline={() => setQuality('high')} flipflops={3} onFallback={() => setQuality('low')} />
      <AdaptiveDpr />
      <Clock />
      <Lights />
      <Stars radius={260} depth={60} count={2500} factor={5} saturation={0.4} fade speed={0.4} />
      <Plaza />
      {placedBuildings.map((p) => (
        <Building key={p.def.id} p={p} />
      ))}
      <CameraRig />
      <Effects />
    </Canvas>
  );
}
