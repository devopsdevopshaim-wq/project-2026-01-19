'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Sky, Stars } from '@react-three/drei';
import { create } from 'zustand';
import { useCampus } from '@/store/useCampus';
import { asset } from '@/lib/utils';
import { SKY, skyMaterial } from '../materials';
import { WX } from './weather';

/** Direction to the sun for an elevation / azimuth in degrees (azimuth clockwise from north = −z). */
export function sunDir(elev: number, az: number) {
  const e = THREE.MathUtils.degToRad(Math.max(elev, 3));
  const a = THREE.MathUtils.degToRad(az);
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
}

/**
 * Presentation daylight: a high late-morning sun from the east-south-east, on the camera's
 * side of the default view, so façades are lit and shadows fall away from the viewer
 * (the clear, bright look of an architectural visualisation).
 */
export const SUN_DIR = sunDir(52, 112);
/** Clear-day haze at the horizon: pale blue, so the distant city fades into the sky. */
const DAY_FOG = '#d3e1ef';

/** The visible sun disc, shared with the god-rays effect. */
export const useSun = create<{ mesh: THREE.Mesh | null }>(() => ({ mesh: null }));


function SunDisc({ dir }: { dir: THREE.Vector3 }) {
  const ref = useRef<THREE.Mesh>(null);
  useEffect(() => {
    useSun.setState({ mesh: ref.current });
    return () => useSun.setState({ mesh: null });
  }, []);
  const p = dir.clone().multiplyScalar(1200);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    // behind the clouds in rain or snow
    if (mat.current) mat.current.opacity = 0.95 * Math.max(0, 1 - WX.grey * 1.4);
  });
  return (
    <mesh ref={ref} position={p} raycast={() => null}>
      <sphereGeometry args={[26, 24, 12]} />
      <meshBasicMaterial ref={mat} color="#ffd9a3" fog={false} toneMapped={false} transparent opacity={0.95} />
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
  const ref = useRef<THREE.DirectionalLight>(null);
  // overcast weather dims the sun and softens its shadows
  useFrame(() => {
    const l = ref.current;
    if (!l) return;
    l.intensity = intensity * (1 - WX.grey * 0.86);
    l.shadow.radius = 4 + WX.grey * 10;
  });
  return (
    <directionalLight
      ref={ref}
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
  // live mode: the real sun for the viewer's place and time; otherwise the presentation daylight
  const real = useCampus((s) => (s.live && s.sun && s.sun.elev > -4 ? s.sun : null));
  const elevKey = real ? Math.round(real.elev) : null;
  const azKey = real ? Math.round(real.az) : null;
  const light = useMemo(() => {
    if (elevKey === null || azKey === null) return { dir: SUN_DIR.clone(), color: '#fff3e3', intensity: 3.3, fog: DAY_FOG, k: 1 };
    const e = elevKey;
    // low sun: warm and a little dimmer; from ~30° up: white, strong, a blue-sky day
    const k = THREE.MathUtils.clamp((e - 2) / 30, 0, 1);
    const color = new THREE.Color('#ffb27a').lerp(new THREE.Color('#fff3e3'), k);
    const fog = new THREE.Color('#e6cdb2').lerp(new THREE.Color(DAY_FOG), k);
    return {
      dir: sunDir(e, azKey),
      color: `#${color.getHexString()}`,
      intensity: 2.1 + k * 1.2,
      fog: `#${fog.getHexString()}`,
      k,
    };
  }, [elevKey, azKey]);

  useEffect(() => {
    const color = new THREE.Color(day ? light.fog : SKY.fog);
    scene.fog = new THREE.FogExp2(color, day ? 0.0006 : 0.0034);
    scene.background = color;
    // ACES filmic with a balanced exposure (the HDRI and sun intensities are set for 1.1)
    gl.toneMappingExposure = 1.1;
  }, [day, scene, gl, light.fog]);

  // weather: grey, denser haze in the rain; a bright, cold haze in the snow
  const base = useMemo(() => new THREE.Color(day ? light.fog : SKY.fog), [day, light.fog]);
  const rainFog = useMemo(() => new THREE.Color(day ? '#8e98a3' : '#151a24'), [day]);
  const snowFog = useMemo(() => new THREE.Color(day ? '#d9dee5' : '#2a3140'), [day]);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const envScene = useThree((s) => s.scene);
  useFrame(() => {
    const f = scene.fog as THREE.FogExp2 | null;
    if (!f) return;
    f.color.copy(base).lerp(rainFog, WX.rain).lerp(snowFog, WX.snow);
    f.density = (day ? 0.0006 : 0.0034) + WX.grey * (day ? 0.0032 : 0.002);
    if (scene.background instanceof THREE.Color) scene.background.copy(f.color);
    envScene.environmentIntensity = (day ? 0.8 : 0.42) * (1 - WX.grey * 0.35);
    if (hemi.current) hemi.current.intensity = (day ? 0.6 : 0.32) * (1 + WX.grey * 0.9);
  });

  return (
    <>
      {day ? (
        <>
          <Sky distance={1500} sunPosition={light.dir.clone().multiplyScalar(100)} turbidity={2.4 + (1 - light.k) * 2} rayleigh={1.1 + (1 - light.k) * 0.4} mieCoefficient={0.0035} mieDirectionalG={0.82} />
          <SunDisc dir={light.dir} />
          {/* sky above, sunlit lawn below: the bounce under eaves and trees is green, not brown */}
          <hemisphereLight ref={hemi} args={['#cfe2ff', '#6f8050', 0.6]} />
          <KeyLight position={light.dir.clone().multiplyScalar(420)} color={light.color} intensity={light.intensity} map={map} extent={190} far={900} />
          {/* cool skylight bounce from the opposite side so shadowed façades keep detail */}
          <directionalLight position={[60, 50, 90]} intensity={0.45} color="#9ec5ff" />
          {/* reflections and soft ambient light come from this same sky, so glass mirrors the day it stands in */}
          <Environment key={`${light.dir.x.toFixed(2)},${light.dir.y.toFixed(2)}`} resolution={256} frames={1} environmentIntensity={0.8}>
            <Sky distance={50} sunPosition={light.dir.clone().multiplyScalar(100)} turbidity={2.4 + (1 - light.k) * 2} rayleigh={1.1 + (1 - light.k) * 0.4} mieCoefficient={0.0035} mieDirectionalG={0.82} />
            {/* the ground half of the reflection: a soft green-grey plane instead of black */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2, 0]}>
              <circleGeometry args={[40, 32]} />
              <meshBasicMaterial color="#6b7a5c" />
            </mesh>
          </Environment>
        </>
      ) : (
        <>
          <NightDome />
          <Stars radius={500} depth={120} count={3500} factor={7} saturation={0.3} fade speed={0.35} />
          <hemisphereLight ref={hemi} args={['#7d9cff', '#0c0f1a', 0.32]} />
          <KeyLight position={new THREE.Vector3(140, 240, 115)} color="#cfdcff" intensity={1.7} map={map} extent={190} far={700} />
          <directionalLight position={[-70, 18, -90]} intensity={1.1} color="#a78bfa" />
          <directionalLight position={[80, 10, -30]} intensity={0.35} color="#38bdf8" />
          <Environment files={asset('/hdr/city.exr')} environmentIntensity={0.42} environmentRotation={[0, Math.PI / 3, 0]} />
        </>
      )}
    </>
  );
}
