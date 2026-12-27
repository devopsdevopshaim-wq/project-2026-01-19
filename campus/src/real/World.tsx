'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Html, useTexture } from '@react-three/drei';
import { EffectComposer, N8AO, SMAA, ToneMapping, Bloom } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { asset } from '@/lib/utils';
import { TIME } from '@/three/shared';
import { Instanced, mat4, useTreeParts, type Variant } from '@/three/world/Foliage';
import { rand, type City } from './geometry';
import { addGroundVariation, glassTextures, houseWallTexture, shingleTexture } from './textures';
import type { Host } from './sites';

/** Advances the shared shader clock (wind in the trees). */
export function Clock() {
  useFrame((_, dt) => {
    TIME.value += Math.min(dt, 0.1);
  });
  return null;
}

function useFacade(kind: 'stone' | 'brick' | 'modern') {
  const [map, normalMap, roughnessMap] = useTexture([
    asset(`/textures/facade/${kind}_color.jpg`),
    asset(`/textures/facade/${kind}_normal.jpg`),
    asset(`/textures/facade/${kind}_rough.jpg`),
  ]);
  return useMemo(() => {
    for (const t of [map, normalMap, roughnessMap]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      t.needsUpdate = true;
    }
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 1, metalness: 0.08, vertexColors: true, envMapIntensity: 1.1 });
  }, [map, normalMap, roughnessMap]);
}

export function Sky() {
  const tex = useTexture(asset('/hdr/sky_day.jpg'));
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    scene.background = tex;
    // a light blue-grey haze: distance reads as depth, like a real summer afternoon
    scene.fog = new THREE.FogExp2('#c9d3df', 0.00042);
    return () => {
      scene.background = null;
      scene.fog = null;
    };
  }, [tex, scene]);
  return <Environment files={asset('/hdr/sky_day_1k.hdr')} environmentIntensity={0.8} />;
}

function useGrass(repeat: number) {
  const [src, nrm] = useTexture([asset('/textures/grass_cc0.jpg'), asset('/textures/grass_cc0_normal.jpg')]);
  return useMemo(() => {
    const out = [src, nrm].map((s) => {
      const t = s.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat, repeat);
      t.anisotropy = 8;
      t.needsUpdate = true;
      return t;
    });
    out[0].colorSpace = THREE.SRGBColorSpace;
    return out as [THREE.Texture, THREE.Texture];
  }, [src, nrm, repeat]);
}

/** The grass to the horizon; `hole` (x0, x1, z0, z1) leaves out a rectangle, for something dug into it. */
export function Ground({ hole }: { hole?: [number, number, number, number] } = {}) {
  const [map, normalMap] = useGrass(1500);
  const mat = useMemo(
    () => addGroundVariation(new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(0.6, 0.6), color: '#a9b47e', roughness: 1 }), 0.45),
    [map, normalMap],
  );
  const geo = useMemo(() => {
    if (!hole) return new THREE.PlaneGeometry(9000, 9000);
    const [x0, x1, z0, z1] = hole;
    // a grid with lines on the hole's edges, finer near the middle (huge triangles lose depth precision)
    const base = [-4500, -2000, -900, -450, -220, -110, 0, 110, 220, 450, 900, 2000, 4500];
    const lines = (a: number, b: number) => [...base.filter((v) => v < a - 1 || v > b + 1), a, b].sort((m, n) => m - n);
    const xs = lines(x0, x1);
    const zs = lines(z0, z1);
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (const z of zs)
      for (const x of xs) {
        pos.push(x, -z, 0);
        uv.push((x + 4500) / 9000, (4500 - z) / 9000);
      }
    for (let j = 0; j + 1 < zs.length; j++)
      for (let i = 0; i + 1 < xs.length; i++) {
        if (xs[i] === x0 && zs[j] === z0) continue;
        const a = j * xs.length + i;
        const b = a + xs.length;
        idx.push(b, b + 1, a + 1, b, a + 1, a);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 2 ? 1 : 0)), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a fixed place
  }, []);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={mat} geometry={geo} />;
}

/** Street lights: a galvanised pole with an arm and a lamp head, instanced. */
function StreetLights({ lights, shadow }: { lights: number[]; shadow: boolean }) {
  const meshes = useMemo(() => {
    const n = lights.length / 3;
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 8, 8), new THREE.MeshStandardMaterial({ color: '#8d9399', metalness: 0.7, roughness: 0.45 }), n);
    const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.08, 2.2), pole.material as THREE.Material, n);
    const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.14, 0.8), new THREE.MeshStandardMaterial({ color: '#d8d8d2', emissive: '#fff3d6', emissiveIntensity: 0.15, roughness: 0.5 }), n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const x = lights[i * 3];
      const z = lights[i * 3 + 1];
      const h = lights[i * 3 + 2];
      q.setFromAxisAngle(up, h + Math.PI / 2);
      m.compose(new THREE.Vector3(x, 4, z), q, new THREE.Vector3(1, 1, 1));
      pole.setMatrixAt(i, m);
      const fx = Math.sin(h + Math.PI / 2);
      const fz = Math.cos(h + Math.PI / 2);
      q.setFromAxisAngle(up, h + Math.PI / 2);
      m.compose(new THREE.Vector3(x + fx * 1.1, 7.9, z + fz * 1.1), q, new THREE.Vector3(1, 1, 1));
      arm.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x + fx * 2.2, 7.82, z + fz * 2.2), q, new THREE.Vector3(1, 1, 1));
      head.setMatrixAt(i, m);
    }
    for (const im of [pole, arm, head]) {
      im.castShadow = shadow;
      im.computeBoundingSphere();
    }
    return [pole, arm, head];
  }, [lights, shadow]);
  useEffect(() => () => meshes.forEach((m) => (m.geometry.dispose(), m.dispose())), [meshes]);
  return (
    <>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </>
  );
}

const CAR_COLOURS = ['#f4f4f2', '#1b1d21', '#8f959c', '#c8ccd1', '#2d4a73', '#7a1f24', '#4a5560', '#e8e2d4', '#30343a', '#1e5a4a'];

/** Parked cars: a lower body, a glass cabin and four wheels, instanced per part. */
function Cars({ cars, shadow }: { cars: number[]; shadow: boolean }) {
  const meshes = useMemo(() => {
    const n = cars.length / 4;
    const bodyG = new THREE.BoxGeometry(1.82, 0.72, 4.6);
    bodyG.translate(0, 0.62, 0);
    const cabG = new THREE.BoxGeometry(1.62, 0.6, 2.5);
    cabG.translate(0, 1.27, -0.2);
    const wheelG = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14);
    wheelG.rotateZ(Math.PI / 2);
    const body = new THREE.InstancedMesh(bodyG, new THREE.MeshPhysicalMaterial({ roughness: 0.28, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.08 }), n);
    const cab = new THREE.InstancedMesh(cabG, new THREE.MeshPhysicalMaterial({ color: '#141a22', roughness: 0.05, metalness: 0.4, clearcoat: 1 }), n);
    const wheels = new THREE.InstancedMesh(wheelG, new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.9 }), n * 4);
    const m = new THREE.Matrix4();
    const w = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = cars[i * 4];
      const z = cars[i * 4 + 1];
      const h = cars[i * 4 + 2];
      const seed = cars[i * 4 + 3];
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), h);
      m.compose(new THREE.Vector3(x, 0, z), q, one);
      body.setMatrixAt(i, m);
      cab.setMatrixAt(i, m);
      c.set(CAR_COLOURS[Math.floor(rand(seed) * CAR_COLOURS.length)]);
      body.setColorAt(i, c);
      let k = 0;
      for (const sx of [-0.86, 0.86])
        for (const sz of [-1.45, 1.45]) {
          w.makeTranslation(sx, 0.34, sz);
          wheels.setMatrixAt(i * 4 + k++, m.clone().multiply(w));
        }
    }
    for (const im of [body, cab, wheels]) {
      im.castShadow = shadow;
      im.receiveShadow = shadow;
      im.computeBoundingSphere();
    }
    return [body, cab, wheels];
  }, [cars, shadow]);
  useEffect(() => () => meshes.forEach((m) => (m.geometry.dispose(), m.dispose())), [meshes]);
  return (
    <>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </>
  );
}

/** Rooftop air-handling units on the larger flat roofs. */
function RooftopPlant({ plant, shadow }: { plant: number[]; shadow: boolean }) {
  const mesh = useMemo(() => {
    const n = plant.length / 5;
    const g = new THREE.BoxGeometry(1, 1.3, 1);
    g.translate(0, 0.65, 0);
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#a7abb0', metalness: 0.5, roughness: 0.5 }), n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      m.compose(new THREE.Vector3(plant[i * 5], plant[i * 5 + 1], plant[i * 5 + 2]), q, new THREE.Vector3(plant[i * 5 + 3], 1, plant[i * 5 + 4]));
      im.setMatrixAt(i, m);
    }
    im.castShadow = shadow;
    im.computeBoundingSphere();
    return im;
  }, [plant, shadow]);
  useEffect(() => () => (mesh.geometry.dispose(), mesh.dispose()), [mesh]);
  return <primitive object={mesh} />;
}

const VARS: Variant[] = ['oak_a', 'oak_b', 'ash', 'aspen', 'oak_a', 'oak_b', 'pine'];

/**
 * Trees: the real (ez-tree) models with bark and leaf textures within ~450 m of what the camera
 * looks at, simple crowns beyond. The near set is re-chosen when the view moves ~120 m.
 */
function Trees({ trees, low }: { trees: number[]; low: boolean }) {
  const parts = useTreeParts();
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null;
  const [focus, setFocus] = useState<[number, number]>([0, 0]);
  useFrame(() => {
    const t = controls?.target;
    if (t && Math.hypot(t.x - focus[0], t.z - focus[1]) > 120) setFocus([t.x, t.z]);
  });
  const near = low ? 260 : 450;
  const cap = low ? 500 : 1600;
  const { real, far } = useMemo(() => {
    const byVar = {} as Record<Variant, THREE.Matrix4[]>;
    for (const v of VARS) byVar[v] = [];
    const farIdx: number[] = [];
    let n = 0;
    for (let i = 0; i < trees.length; i += 3) {
      const x = trees[i];
      const z = trees[i + 1];
      const s = trees[i + 2];
      if (n < cap && Math.hypot(x - focus[0], z - focus[1]) < near) {
        const v = VARS[Math.floor(rand(i + 1) * VARS.length)];
        byVar[v].push(mat4(x, 0, z, (v === 'pine' ? 12 : 9.5) * s, rand(i) * Math.PI * 2));
        n++;
      } else farIdx.push(i);
    }
    return { real: byVar, far: farIdx };
  }, [trees, focus, near, cap]);

  const farMesh = useMemo(() => {
    const crownG = new THREE.IcosahedronGeometry(1, 2);
    const im = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ roughness: 0.95 }), Math.max(1, far.length));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    far.forEach((i, k) => {
      const s = trees[i + 2];
      const r = rand(i + 3);
      m.compose(new THREE.Vector3(trees[i], 5.5 * s, trees[i + 1]), q, new THREE.Vector3(3.6 * s, 3.3 * s, 3.6 * s));
      im.setMatrixAt(k, m);
      c.setHSL(0.23 + r * 0.06, 0.42, 0.13 + r * 0.06);
      im.setColorAt(k, c);
    });
    im.count = far.length;
    im.castShadow = !low;
    im.computeBoundingSphere();
    return im;
  }, [far, trees, low]);
  useEffect(() => () => (farMesh.geometry.dispose(), farMesh.dispose()), [farMesh]);

  return (
    <>
      {VARS.filter((v, i) => VARS.indexOf(v) === i).map((v) => (
        <group key={v}>
          <Instanced part={parts[v].branches} matrices={real[v]} shadow={!low} />
          <Instanced part={parts[v].leaves} matrices={real[v]} shadow={!low} />
        </group>
      ))}
      <primitive object={farMesh} />
    </>
  );
}

export function CityMeshes({ city, hosts, low }: { city: City; hosts: Map<string, Host>; low: boolean }) {
  useEffect(
    () => () => {
      for (const g of [...Object.values(city.walls), city.roofFlat, city.roofTiles, city.road, city.walk, city.marks, city.green, city.water]) g.dispose();
    },
    [city],
  );
  const apt = useFacade('brick');
  const office = useFacade('modern');
  const house = useMemo(() => new THREE.MeshStandardMaterial({ map: houseWallTexture(), vertexColors: true, roughness: 0.92 }), []);
  // real glass: mirror-smooth panes that reflect the sky, white slabs between the floors
  const glass = useMemo(() => {
    const { map, orm } = glassTextures();
    return new THREE.MeshPhysicalMaterial({ map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, envMapIntensity: 1.6, clearcoat: 1, clearcoatRoughness: 0.03, vertexColors: true });
  }, []);
  const tiles = useMemo(() => new THREE.MeshStandardMaterial({ map: shingleTexture(), vertexColors: true, roughness: 0.95 }), []);
  const [parkMap, parkNormal] = useGrass(1);
  const park = useMemo(
    () => addGroundVariation(new THREE.MeshStandardMaterial({ map: parkMap, normalMap: parkNormal, normalScale: new THREE.Vector2(0.6, 0.6), color: '#8bab62', vertexColors: true, roughness: 1 }), 0.25),
    [parkMap, parkNormal],
  );
  const shadow = !low;
  const named = useMemo(() => {
    const used = [...hosts.values()];
    return city.named.filter((n) => !used.some((h) => Math.hypot(h.at[0] - n.at[0], h.at[1] - n.at[1]) < 25));
  }, [city, hosts]);
  return (
    <>
      <mesh geometry={city.walls.house} material={house} castShadow={shadow} receiveShadow={shadow} />
      <mesh geometry={city.walls.apt} material={apt} castShadow={shadow} receiveShadow={shadow} />
      <mesh geometry={city.walls.office} material={office} castShadow={shadow} receiveShadow={shadow} />
      <mesh geometry={city.walls.glass} material={glass} castShadow={shadow} receiveShadow={shadow} />
      <mesh geometry={city.roofTiles} material={tiles} castShadow={shadow} receiveShadow={shadow} />
      <mesh geometry={city.roofFlat} castShadow={shadow} receiveShadow={shadow}>
        <meshStandardMaterial vertexColors roughness={0.85} />
      </mesh>
      <mesh geometry={city.walk} receiveShadow={shadow}>
        <meshStandardMaterial color="#b9b6ae" roughness={0.95} />
      </mesh>
      <mesh geometry={city.road} receiveShadow={shadow}>
        <meshStandardMaterial color="#45484d" roughness={0.9} />
      </mesh>
      <mesh geometry={city.marks}>
        <meshStandardMaterial vertexColors roughness={0.7} />
      </mesh>
      <mesh geometry={city.green} material={park} receiveShadow={shadow} />
      <mesh geometry={city.water}>
        <meshStandardMaterial color="#3a6f8c" roughness={0.06} metalness={0.35} envMapIntensity={1.4} />
      </mesh>
      <Trees trees={city.trees} low={low} />
      <StreetLights lights={city.lights} shadow={shadow} />
      <Cars cars={city.cars} shadow={shadow} />
      <RooftopPlant plant={city.plant} shadow={shadow} />
      {named.map((b) => (
        <Html key={b.name + b.at.join()} position={[b.at[0], b.h + 8, b.at[1]]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div className="whitespace-nowrap rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-white/90" dir="ltr">
            {b.name}
          </div>
        </Html>
      ))}
    </>
  );
}

/** Sun, sky light and a soft fill; shadows cover ~3.4 km around the focus. */
export function Lights({ low }: { low: boolean }) {
  const ref = useRef<THREE.DirectionalLight>(null);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null;
  const dir = useMemo(() => new THREE.Vector3(0.55, 0.62, 0.56).normalize(), []);
  // the shadow box follows the view, so the close-up always has sharp shadows
  useFrame(() => {
    const l = ref.current;
    const t = controls?.target;
    if (!l || !t) return;
    l.target.position.set(t.x, 0, t.z);
    l.position.set(t.x + dir.x * 1500, dir.y * 1500, t.z + dir.z * 1500);
    l.target.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight args={['#dfe9ff', '#7d8a5a', 0.5]} />
      <directionalLight
        ref={ref}
        intensity={3}
        color="#fff1dc"
        castShadow={!low}
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.3}
        shadow-camera-left={-700}
        shadow-camera-right={700}
        shadow-camera-top={700}
        shadow-camera-bottom={-700}
        shadow-camera-near={200}
        shadow-camera-far={3200}
      />
    </>
  );
}

/** Ambient occlusion (contact shadows in every corner), gentle bloom on the site signs, ACES tone mapping. */
export function Effects({ low }: { low: boolean }) {
  if (low)
    return (
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={1.1} intensity={0.5} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <SMAA />
      </EffectComposer>
    );
  return (
    <EffectComposer multisampling={0}>
      <N8AO halfRes aoRadius={6} distanceFalloff={1.4} intensity={2.2} quality="medium" />
      <Bloom mipmapBlur luminanceThreshold={1.1} intensity={0.6} radius={0.6} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  );
}
