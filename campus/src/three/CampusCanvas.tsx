'use client';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Selection } from '@react-three/postprocessing';
import { placedBuildings } from '@/lib/layout';
import { useCampus } from '@/store/useCampus';
import { TIME } from './shared';
import { SKY } from './materials';
import Atmosphere from './world/Atmosphere';
import Foliage from './world/Foliage';
import Water from './world/Water';
import People from './world/People';
import Life from './world/Life';
import Neighborhood from './world/Neighborhood';
import Skyline from './world/Skyline';
import { FacadeNight } from './district/facade';
import Waterfront from './world/Waterfront';
import WeatherFx from './world/weather';
import Garden from './world/Garden';
import Props from './world/Props';
import Plaza from './Plaza';
import Building from './Building';
import CameraRig from './CameraRig';
import Effects from './Effects';

/**
 * Large screens have the navigation rail on the start (right) edge: shift the projection so the
 * scene is centred in the space left beside it, easing when the rail folds or unfolds.
 */
function RailOffset() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const folded = useCampus((s) => !!s.buildingId || s.directoryOpen || !!s.activeFloor);
  // walking into a building in first person: the full width, no rail
  const walking = useCampus((s) => (!!s.visit && !s.visit.skip) || (!!s.entry && !s.entry.skip));
  const cur = useRef(0);
  useEffect(() => () => camera.clearViewOffset(), [camera]);
  useFrame(() => {
    const want = size.width >= 1024 && !walking ? ((folded ? 64 : 248) + 16) / 2 : 0;
    if (Math.abs(want - cur.current) < 0.25 && camera.view?.offsetX === cur.current) return;
    cur.current += (want - cur.current) * 0.12;
    if (Math.abs(want - cur.current) < 0.25) cur.current = want;
    camera.setViewOffset(size.width, size.height, cur.current, 0, size.width, size.height);
  });
  return null;
}

/** Advances the one shared shader clock. */
function Clock() {
  useFrame((_, dt) => {
    TIME.value += Math.min(dt, 0.1);
  });
  return null;
}

export default function CampusCanvas({ onReady }: { onReady?: () => void }) {
  const quality = useCampus((s) => s.quality);
  const degraded = useCampus((s) => s.degraded);
  const setQuality = useCampus((s) => s.setQuality);
  const setDegraded = useCampus((s) => s.setDegraded);
  // The status board covers the whole scene behind a blur: stop drawing frames nobody sees.
  const paused = useCampus((s) => s.healthOpen);
  const software = useCampus((s) => s.software);

  const forced = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const q = new URLSearchParams(window.location.search).get('quality');
    return q === 'high' || q === 'low' ? q : null;
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const t = q.get('time');
    if (t === 'day' || t === 'night') useCampus.getState().setTimeOfDay(t);
    const w = q.get('weather');
    if (w === 'sunny' || w === 'cloudy' || w === 'rain' || w === 'snow') useCampus.getState().setWeather(w);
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
      frameloop={paused ? 'demand' : 'always'}
      shadows="percentage"
      dpr={[1, maxDpr]}
      camera={{ position: [160, 170, 200], fov: 42, near: 0.5, far: 6000 }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl, scene, camera }) => {
        // ?debug exposes the scene for inspection from the browser console / tests
        if (new URLSearchParams(window.location.search).has('debug')) Object.assign(window as object, { __scene: scene, __store: useCampus, __camera: camera });
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        // A software renderer (SwiftShader, llvmpipe: no GPU, or a blocklisted driver) can't keep up
        // with AO and full resolution, so it starts in the lighter profile unless ?quality pins one.
        if (!forced) {
          const ctx = gl.getContext();
          const info = ctx.getExtension('WEBGL_debug_renderer_info');
          const name = String(ctx.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : ctx.RENDERER) || '');
          if (/swiftshader|llvmpipe|softpipe|software/i.test(name)) {
            setQuality('low');
            useCampus.getState().setSoftware(true);
          }
        }
        onReady?.();
      }}
      onPointerMissed={() => {
        useCampus.getState().setHoveredBuilding(null);
        useCampus.getState().setHoveredRoom(null);
      }}
      aria-label="קמפוס תלת-ממדי של האתרים והמערכות"
    >
      <color attach="background" args={[SKY.fog]} />
      {!forced && (
        <PerformanceMonitor
          onDecline={() => setDegraded(true)}
          onIncline={() => setDegraded(false)}
          flipflops={3}
          // the device keeps struggling even with lower resolution: switch to the light profile
          onFallback={() => {
            setDegraded(true);
            setQuality('low');
          }}
        />
      )}
      <Clock />
      <FacadeNight />
      <RailOffset />
      <Suspense fallback={null}>
        <Atmosphere />
      </Suspense>
      <Selection>
        {/* each layer streams in on its own, so a slow asset never blanks the scene */}
        <Suspense fallback={null}>
          <Plaza />
        </Suspense>
        {placedBuildings.map((p) => (
          <Suspense key={p.def.id} fallback={null}>
            <Building p={p} />
          </Suspense>
        ))}
        <Suspense fallback={null}>
          <Water />
        </Suspense>
        <Suspense fallback={null}>
          <Neighborhood />
        </Suspense>
        {/* the far city is thousands of instances and a heavy façade shader: too much without a GPU */}
        {!software && (
          <Suspense fallback={null}>
            <Skyline />
          </Suspense>
        )}
        <Suspense fallback={null}>
          <Skyline />
        </Suspense>
        <Suspense fallback={null}>
          <Waterfront />
        </Suspense>
        <Suspense fallback={null}>
          <Garden />
        </Suspense>
        <Suspense fallback={null}>
          <Foliage />
        </Suspense>
        <Suspense fallback={null}>
          <Props />
        </Suspense>
        <Suspense fallback={null}>
          <People />
        </Suspense>
        <Suspense fallback={null}>
          <Life />
        </Suspense>
        <WeatherFx />
        <Effects />
      </Selection>
      <CameraRig />
    </Canvas>
  );
}
