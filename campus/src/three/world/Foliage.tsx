'use client';
import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useTexture } from '@react-three/drei';
import { WX, addSnow } from './weather';
import { useCampus } from '@/store/useCampus';
import { districts, districtToWorld, planterSpots } from '@/data/districts';
import { OUTER, SHORE, SHORE_T, shorePoint } from './plan';
import { asset } from '@/lib/utils';
import { TIME } from '../shared';
import { PLANTER_R, PLAZA_R, ROAD_R, ROAD_W, inBuilding, inPool, occupied, onPath, polar, rng, sitePaths } from './site';
import { concreteSet, hedgeSet } from './textures';

/* ───────────────────────────── wind ───────────────────────────── */

/**
 * Cut-out leaves thin out with distance: smaller mipmaps average the leaf with the empty space around it, so
 * most pixels fall under alphaTest and far trees look bare. Raising alpha with the mip level keeps the crown full.
 */
const KEEP_COVERAGE = `
#if defined(USE_MAP) && defined(USE_ALPHATEST)
  {
    vec2 leafTexel = vMapUv * vec2(textureSize(map, 0));
    vec2 leafDx = dFdx(leafTexel);
    vec2 leafDy = dFdy(leafTexel);
    float leafMip = max(0.0, 0.5 * log2(max(dot(leafDx, leafDx), dot(leafDy, leafDy)) + 1e-6));
    diffuseColor.a *= 1.0 + leafMip * 0.25;
  }
#endif
`;

/**
 * Adds wind sway to any lit or depth material. Displacement grows with height²,
 * so trunks stay planted while canopies and flower heads move; each instance gets
 * its own phase from its world position. `flutter` adds small high-frequency leaf motion.
 */
export function applyWind(mat: THREE.Material, strength: number, flutter = 0) {
  // depth materials (shadows) have no normals: they get the sway but not the flutter
  const hasNormals = !(mat as THREE.MeshDepthMaterial).isMeshDepthMaterial;
  const cutout = mat.alphaTest > 0;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = TIME;
    shader.uniforms.uWind = { value: strength };
    shader.uniforms.uFlutter = { value: flutter };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWind;\nuniform float uFlutter;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 wPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 wPos = vec3(0.0);
        #endif
        float wPhase = dot(wPos.xz, vec2(0.071, 0.113));
        float wH = max(position.y, 0.0);
        float gust = 0.65 + 0.35 * sin(uTime * 0.23 + wPos.x * 0.01);
        float sway = (sin(uTime * 1.25 + wPhase) * 0.65 + sin(uTime * 2.6 + wPhase * 1.7) * 0.25) * uWind * wH * wH * gust;
        transformed.x += sway;
        transformed.z += sway * 0.55;
        ${hasNormals ? 'transformed += objectNormal * sin(uTime * 7.0 + position.x * 37.0 + position.z * 29.0 + wPhase) * uFlutter * wH;' : ''}`,
      );
    if (cutout) shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', KEEP_COVERAGE + '#include <alphatest_fragment>');
  };
  mat.customProgramCacheKey = () => `wind-${strength}-${flutter}-${hasNormals}-${cutout}`;
  return mat;
}

function depthFor(map: THREE.Texture | null, alphaTest: number, strength: number, flutter: number) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest });
  return applyWind(d, strength, flutter);
}

/* ─────────────────────────── instancing ─────────────────────────── */

export interface Part {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  depth?: THREE.Material;
  castShadow?: boolean;
}

export function Instanced({ part, matrices, shadow = true }: { part: Part; matrices: THREE.Matrix4[]; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    matrices.forEach((mat, i) => m.setMatrixAt(i, mat));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    m.computeBoundingBox();
  }, [matrices, part]);
  if (!matrices.length) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[part.geometry, part.material, matrices.length]}
      castShadow={shadow && part.castShadow !== false}
      receiveShadow
      customDepthMaterial={part.depth}
      raycast={() => null}
    />
  );
}

/**
 * Copies a glTF node's geometry to plain float attributes with the node transform baked in.
 * Needed for meshopt files: positions are quantized (int16) and their real scale/offset
 * lives in the node transform, which is lost when the geometry is used on its own.
 */
export function bakedGeometry(node: THREE.Mesh) {
  node.updateWorldMatrix(true, false);
  const src = node.geometry;
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) {
    const a = attr as THREE.BufferAttribute;
    const arr = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) arr[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  if (src.index) g.setIndex(src.index.clone());
  g.applyMatrix4(node.matrixWorld);
  g.computeBoundingSphere();
  return g;
}

/** Bark V coordinates are stored divided by this (see scripts/generate-trees.cjs). */
const UV_V_SCALE = 64;

const tmpObj = new THREE.Object3D();
export function mat4(x: number, y: number, z: number, s: number | [number, number, number], ry = 0, tilt = 0) {
  tmpObj.position.set(x, y, z);
  tmpObj.rotation.set(tilt, ry, tilt * 0.6);
  if (Array.isArray(s)) tmpObj.scale.set(...s);
  else tmpObj.scale.setScalar(s);
  tmpObj.updateMatrix();
  return tmpObj.matrix.clone();
}

/* ─────────────────────────────── trees ─────────────────────────────── */

export type Variant = 'oak_a' | 'oak_b' | 'ash' | 'aspen' | 'pine' | 'bush_a' | 'bush_b';
const VARIANTS: Record<Variant, { bark: 'oak' | 'birch' | 'pine'; repeat: [number, number]; leaf: 'oak' | 'ash' | 'aspen' | 'pine'; tint: string; alphaTest: number }> = {
  oak_a: { bark: 'oak', repeat: [1, 0.1], leaf: 'oak', tint: '#e2f0cf', alphaTest: 0.5 },
  oak_b: { bark: 'oak', repeat: [1, 0.1], leaf: 'oak', tint: '#d4ecbc', alphaTest: 0.5 },
  ash: { bark: 'oak', repeat: [0.5, 0.2], leaf: 'ash', tint: '#ffffff', alphaTest: 0.5 },
  aspen: { bark: 'birch', repeat: [1, 1], leaf: 'aspen', tint: '#e8f7b0', alphaTest: 0.5 },
  pine: { bark: 'pine', repeat: [1, 1], leaf: 'pine', tint: '#ffffff', alphaTest: 0.3 },
  bush_a: { bark: 'oak', repeat: [0.5, 0.2], leaf: 'ash', tint: '#e0ffd5', alphaTest: 0.5 },
  bush_b: { bark: 'oak', repeat: [0.5, 0.2], leaf: 'aspen', tint: '#e0ffd5', alphaTest: 0.5 },
};

const TREE_TEXTURES = [
  ...['oak', 'birch', 'pine'].flatMap((b) => ['color', 'normal', 'roughness'].map((k) => asset(`/textures/bark/${b}_${k}.jpg`))),
  ...['oak', 'ash', 'aspen', 'pine'].map((l) => asset(`/textures/leaves/${l}.png`)),
];

/** Leaf and bark materials with their dry-weather colours, tinted towards snow in the winter. */
const TINTED: { mat: THREE.MeshStandardMaterial; base: THREE.Color; snow: number }[] = [];
const WET = new THREE.Color('#5a6650');
export function useSnowTint() {
  useFrame(() => {
    const { snow, rain } = WX;
    for (const t of TINTED) t.mat.color.copy(t.base).lerp(WET, rain * 0.18);
    void snow;
  });
}

export function useTreeParts() {
  const { nodes } = useGLTF(asset('/models/trees.glb'), false, true);
  // array form: drei returns the same cached array every render (the object form does not)
  const tex = useTexture(TREE_TEXTURES);
  return useMemo(() => {
    const [oakC, oakN, oakR, birchC, birchN, birchR, pineC, pineN, pineR, lOak, lAsh, lAspen, lPine] = tex;
    const leafTex = { oak: lOak, ash: lAsh, aspen: lAspen, pine: lPine };
    for (const t of Object.values(leafTex)) t.colorSpace = THREE.SRGBColorSpace;
    const barkTex = {
      oak: [oakC, oakN, oakR],
      birch: [birchC, birchN, birchR],
      pine: [pineC, pineN, pineR],
    } as const;
    const out = {} as Record<Variant, { branches: Part; leaves: Part }>;
    (Object.keys(VARIANTS) as Variant[]).forEach((v) => {
      const cfg = VARIANTS[v];
      const [c, n, r] = barkTex[cfg.bark].map((t) => {
        const k = t.clone();
        k.wrapS = k.wrapT = THREE.RepeatWrapping;
        k.repeat.set(cfg.repeat[0], cfg.repeat[1] * UV_V_SCALE);
        k.needsUpdate = true;
        return k;
      });
      c.colorSpace = THREE.SRGBColorSpace;
      const small = v.startsWith('bush');
      const wind = small ? 0.05 : 0.022;
      const bark = applyWind(new THREE.MeshStandardMaterial({ map: c, normalMap: n, roughnessMap: r, roughness: 1, color: '#d9cfc2' }), wind * 0.6);
      const leaves = applyWind(
        new THREE.MeshStandardMaterial({
          map: leafTex[cfg.leaf],
          color: cfg.tint,
          alphaTest: cfg.alphaTest,
          side: THREE.DoubleSide,
          roughness: 0.75,
          // a little emissive lift fakes sunlight passing through the leaves
          emissive: new THREE.Color('#253f14'),
          emissiveMap: leafTex[cfg.leaf],
          emissiveIntensity: 0.35,
        }),
        wind,
        small ? 0.004 : 0.0025,
      );
      TINTED.push({ mat: leaves as THREE.MeshStandardMaterial, base: (leaves as THREE.MeshStandardMaterial).color.clone(), snow: 0 });
      TINTED.push({ mat: bark as THREE.MeshStandardMaterial, base: (bark as THREE.MeshStandardMaterial).color.clone(), snow: 0 });
      addSnow(leaves, v === 'pine' ? 0.6 : 0.75);
      addSnow(bark, 0.5);
      const bNode = nodes[`${v}_branches`] as THREE.Mesh;
      const lNode = nodes[`${v}_leaves`] as THREE.Mesh;
      out[v] = {
        branches: { geometry: bakedGeometry(bNode), material: bark, depth: depthFor(null, 0, wind * 0.6, 0) },
        leaves: { geometry: bakedGeometry(lNode), material: leaves, depth: depthFor(leafTex[cfg.leaf], cfg.alphaTest, wind, 0) },
      };
    });
    return out;
  }, [nodes, tex]);
}

interface Plant {
  v: Variant;
  m: THREE.Matrix4;
  /** Neighbourhood dressing far from the campus: dropped in the light (low quality) profile. */
  extra?: boolean;
}

function plan(): Plant[] {
  const r = rng(2024);
  const out: Plant[] = [];
  const taken: [number, number, number][] = [];
  let extra = false;
  const free = (x: number, z: number, rad: number) => taken.every(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) > (tr + rad) * 0.8);
  const add = (v: Variant, x: number, z: number, height: number, rad: number) => {
    out.push({ v, m: mat4(x, 0, z, height, r() * Math.PI * 2), extra });
    taken.push([x, z, rad]);
  };

  // 1. Avenue of street trees along both sides of the shuttle ring road.
  for (const side of [-1, 1]) {
    const rr = ROAD_R + side * (ROAD_W / 2 + 3.2);
    const n = Math.floor((2 * Math.PI * rr) / 13);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (side > 0 ? 0.05 : 0);
      const [x, z] = polar(rr, a);
      if (inBuilding(x, z, 1)) continue;
      if (Math.abs(a) < 0.12 || Math.abs(a - Math.PI * 2) < 0.12) continue; // shuttle stop
      if (onPath(x, z, 1.5)) continue;
      add(i % 2 ? 'oak_a' : 'ash', x, z, 9.5 + r() * 2.5, 3.2);
    }
  }
  // 2. Groups of trees on the lawns between the buildings.
  let guard = 0;
  let placed = 0;
  while (placed < 95 && guard++ < 7000) {
    const a = r() * Math.PI * 2;
    const rad = PLAZA_R + 6 + r() * 40;
    const [x, z] = polar(rad, a);
    if (occupied(x, z, 2.5) || !free(x, z, 3)) continue;
    const pick = r();
    const v: Variant = pick < 0.12 ? 'aspen' : pick < 0.55 ? 'oak_b' : pick < 0.8 ? 'oak_a' : pick < 0.95 ? 'ash' : 'pine';
    add(v, x, z, v === 'aspen' ? 11 + r() * 4 : v === 'pine' ? 12 + r() * 5 : 9 + r() * 4, 3);
    placed++;
  }
  // 3. Outer groves (mostly broadleaf) between the ring road and the outer street.
  guard = 0;
  placed = 0;
  while (placed < 110 && guard++ < 8000) {
    const a = r() * Math.PI * 2;
    const rad = ROAD_R + ROAD_W / 2 + 9 + Math.pow(r(), 0.8) * 60;
    const [x, z] = polar(rad, a);
    if (occupied(x, z, 2) || !free(x, z, 3.4)) continue;
    const pick = r();
    const v: Variant = pick < 0.15 ? 'pine' : pick < 0.55 ? 'oak_a' : pick < 0.85 ? 'oak_b' : 'aspen';
    add(v, x, z, v === 'pine' ? 13 + r() * 7 : 10 + r() * 5, 3.4);
    placed++;
  }
  // 5. Avenues of the SPIDER district: trees in every second planter along each entrance walk.
  for (const d of districts) {
    planterSpots(d).forEach(([lx, lz], i) => {
      if (Math.floor(i / 2) % 2) return;
      const [x, , z] = districtToWorld(d, lx, 0, lz);
      add(i % 4 ? 'oak_b' : 'ash', x, z, 8 + r() * 2, 2.6);
    });
  }
  // 6. Shade trees along the lakeside promenade (land side), every ~18 m.
  {
    let acc = 0;
    let prev = shorePoint(-SHORE_T, SHORE.promOut + 3.5);
    for (let i = 1; i <= 700; i++) {
      const t = -SHORE_T + (2 * SHORE_T * i) / 700;
      const p = shorePoint(t, SHORE.promOut + 3.5);
      acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      prev = p;
      if (acc < 18) continue;
      acc = 0;
      if (occupied(p[0], p[1], 0.5) || !free(p[0], p[1], 3)) continue;
      add(r() < 0.5 ? 'oak_a' : 'aspen', p[0], p[1], 9 + r() * 3, 3);
    }
  }
  // 7. Street trees on the outer street's verges.
  extra = true;
  for (const side of [-1, 1]) {
    const rr = OUTER.r + side * (OUTER.w / 2 + 2.6);
    const n = Math.floor((2 * Math.PI * rr) / 22);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (side > 0 ? 0.04 : 0);
      const [x, z] = polar(rr, a);
      if (occupied(x, z, 0.4) || !free(x, z, 3)) continue;
      add(i % 2 ? 'oak_a' : 'oak_b', x, z, 9 + r() * 2.5, 3);
    }
  }
  // 8. Groves between the residential blocks and on the far edge of the neighbourhood.
  guard = 0;
  placed = 0;
  while (placed < 40 && guard++ < 6000) {
    const a = r() * Math.PI * 2;
    const rad = OUTER.r + 8 + r() * 70;
    const [x, z] = polar(rad, a);
    if (occupied(x, z, 2) || !free(x, z, 3.6)) continue;
    const pick = r();
    const v: Variant = pick < 0.2 ? 'pine' : pick < 0.6 ? 'oak_a' : pick < 0.85 ? 'oak_b' : 'aspen';
    add(v, x, z, v === 'pine' ? 13 + r() * 7 : 11 + r() * 4, 3.6);
    placed++;
  }
  extra = false;
  // 4. Shrubs: along building aprons and on the plaza edge.
  guard = 0;
  placed = 0;
  while (placed < 110 && guard++ < 8000) {
    const a = r() * Math.PI * 2;
    const rad = PLAZA_R + 2.8 + r() * 46;
    const [x, z] = polar(rad, a);
    if (occupied(x, z, 0.2) || !free(x, z, 1.1)) continue;
    add(r() < 0.5 ? 'bush_a' : 'bush_b', x, z, 1.3 + r() * 1.1, 1.1);
    placed++;
  }
  return out;
}

function Trees() {
  useSnowTint();
  const parts = useTreeParts();
  const plants = useMemo(plan, []);
  const light = useCampus((s) => s.quality === 'low');
  // Without a GPU every canopy costs ~15k vertices per tree on the CPU, twice with shadows:
  // keep one tree in three and let them receive (not cast) shadows.
  const software = useCampus((s) => s.software);
  const byVariant = useMemo(() => {
    const g = {} as Record<Variant, THREE.Matrix4[]>;
    (Object.keys(VARIANTS) as Variant[]).forEach((v) => (g[v] = []));
    plants.forEach((p, i) => (!light || !p.extra) && (!software || i % 3 === 0) && g[p.v].push(p.m));
    return g;
  }, [plants, light, software]);
  return (
    <group>
      {(Object.keys(VARIANTS) as Variant[]).map((v) => (
        <group key={v}>
          <Instanced part={parts[v].branches} matrices={byVariant[v]} shadow={!software} />
          <Instanced part={parts[v].leaves} matrices={byVariant[v]} shadow={!software} />
        </group>
      ))}
    </group>
  );
}

/* ─────────────────────── hedges, beds, flowers, grass ─────────────────────── */

interface Bed {
  x: number;
  z: number;
  w: number;
  d: number;
  ry: number;
}

/** Hedge runs and flower beds flanking each path, plus beds in the plaza edge between paths. */
function useBeds() {
  return useMemo(() => {
    const hedges: THREE.Matrix4[] = [];
    const beds: Bed[] = [];
    for (const p of sitePaths) {
      const sx = Math.sin(p.angle);
      const sz = Math.cos(p.angle);
      const px = Math.cos(p.angle);
      const pz = -Math.sin(p.angle);
      for (let d = p.start + 3; d < p.end - 2; d += 4.2) {
        for (const side of [-1, 1]) {
          const off = 4.6 * side;
          hedges.push(mat4(sx * d + px * off, 0.48, sz * d + pz * off, [0.8, 0.95, 3.4], p.angle));
        }
      }
      // flower beds at the building end of the path, both sides
      for (const side of [-1, 1]) {
        const d = p.end - 1.2;
        beds.push({ x: sx * d + px * 6.2 * side, z: sz * d + pz * 6.2 * side, w: 2.2, d: 5, ry: p.angle });
      }
    }
    // beds on the plaza edge, between the path mouths
    const angles = [...sitePaths.map((p) => p.angle)].sort((a, b) => a - b);
    for (let i = 0; i < angles.length; i++) {
      const a0 = angles[i];
      const a1 = i + 1 < angles.length ? angles[i + 1] : angles[0] + Math.PI * 2;
      const mid = (a0 + a1) / 2;
      for (const k of [-0.18, 0.18]) {
        const [x, z] = polar(PLAZA_R + 3.6, mid + k);
        beds.push({ x, z, w: 5.5, d: 1.8, ry: mid + k });
      }
    }
    return { hedges, beds };
  }, []);
}

function Hedges({ matrices }: { matrices: THREE.Matrix4[] }) {
  const part = useMemo<Part>(() => {
    const h = hedgeSet();
    const map = h.map.clone();
    const normalMap = h.normalMap.clone();
    for (const t of [map, normalMap]) {
      t.repeat.set(2.5, 1);
      t.needsUpdate = true;
    }
    const geo = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
    const material = new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.9 });
    return { geometry: geo, material };
  }, []);
  return <Instanced part={part} matrices={matrices} />;
}

function FlowerBeds({ beds }: { beds: Bed[] }) {
  const fBlue = useGLTF(asset('/models/flower_blue.glb'), false, true);
  const fWhite = useGLTF(asset('/models/flower_white.glb'), false, true);
  const fYellow = useGLTF(asset('/models/flower_yellow.glb'), false, true);
  const soilNormal = useTexture(asset('/textures/dirt_normal.jpg'));

  const { soil, flowerParts, flowerMatrices } = useMemo(() => {
    const r = rng(99);
    const soilMats: THREE.Matrix4[] = [];
    const fm: THREE.Matrix4[][] = [[], [], []];
    for (const b of beds) {
      soilMats.push(mat4(b.x, 0.1, b.z, [b.w, 0.2, b.d], b.ry));
      const n = Math.round(b.w * b.d * 6.5);
      const c = Math.cos(b.ry);
      const s = Math.sin(b.ry);
      for (let i = 0; i < n; i++) {
        const lx = (r() - 0.5) * (b.w - 0.25);
        const lz = (r() - 0.5) * (b.d - 0.25);
        const x = b.x + lx * c + lz * s;
        const z = b.z - lx * s + lz * c;
        if (inPool(x, z) || onPath(x, z, -0.5)) continue;
        fm[Math.floor(r() * 3)].push(mat4(x, 0.18, z, 0.16 + r() * 0.1, r() * Math.PI * 2));
      }
    }
    // bake each flower model's node transforms into its geometry, one instanced mesh per material
    const parts = [fBlue, fWhite, fYellow].map((gltf) => {
      const list: Part[] = [];
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const g = m.geometry.clone();
        g.applyMatrix4(m.matrixWorld);
        const src = m.material as THREE.MeshStandardMaterial;
        const mat = applyWind(src.clone(), 0.06, 0);
        list.push({ geometry: g, material: mat, castShadow: false });
      });
      return list;
    });
    const sn = soilNormal.clone();
    sn.wrapS = sn.wrapT = THREE.RepeatWrapping;
    sn.repeat.set(2, 2);
    sn.needsUpdate = true;
    const soilPart: Part = {
      geometry: new THREE.BoxGeometry(1, 1, 1),
      material: new THREE.MeshStandardMaterial({ color: '#3a2a1f', normalMap: sn, roughness: 1 }),
      castShadow: false,
    };
    return { soil: { part: soilPart, matrices: soilMats }, flowerParts: parts, flowerMatrices: fm };
  }, [beds, fBlue, fWhite, fYellow, soilNormal]);

  return (
    <group>
      <Instanced part={soil.part} matrices={soil.matrices} />
      {flowerParts.map((parts, i) => parts.map((p, j) => <Instanced key={`${i}-${j}`} part={p} matrices={flowerMatrices[i]} />))}
    </group>
  );
}

/** Tall grass tufts along lawn edges: thousands of instances, one draw call, wind-blown. */
function GrassTufts() {
  const gltf = useGLTF(asset('/models/grass.glb'), false, true);
  const part = useMemo<Part>(() => {
    let mesh: THREE.Mesh | null = null;
    gltf.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !mesh) mesh = o as THREE.Mesh;
    });
    const m = mesh as unknown as THREE.Mesh;
    const src = m.material as THREE.MeshStandardMaterial;
    const mat = applyWind(
      new THREE.MeshStandardMaterial({ map: src.map, color: '#8fb05a', alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }),
      0.12,
    );
    return { geometry: m.geometry, material: mat, castShadow: false };
  }, [gltf]);
  const matrices = useMemo(() => {
    const r = rng(314);
    const out: THREE.Matrix4[] = [];
    let guard = 0;
    while (out.length < 2600 && guard++ < 40000) {
      const a = r() * Math.PI * 2;
      const rad = PLAZA_R + 2 + r() * 60;
      const [x, z] = polar(rad, a);
      // only at lawn edges: near (but not on) paths, aprons, the road or the plaza
      if (occupied(x, z, 0)) continue;
      if (!occupied(x, z, 1.4)) {
        if (r() > 0.08) continue;
      }
      out.push(mat4(x, 0, z, 0.22 + r() * 0.2, r() * Math.PI * 2));
    }
    return out;
  }, []);
  return <Instanced part={part} matrices={matrices} />;
}


/** Board-formed concrete planters with shrubs, on the plaza walk ring. */
function Planters() {
  const c = concreteSet();
  const part = useMemo<Part>(
    () => ({ geometry: new THREE.CylinderGeometry(1, 0.9, 1, 32), material: new THREE.MeshStandardMaterial({ map: c.map, normalMap: c.normalMap, roughnessMap: c.roughnessMap, color: '#d2cfc8' }) }),
    [c],
  );
  const { pots, soil } = useMemo(() => {
    const pots: THREE.Matrix4[] = [];
    const soil: THREE.Matrix4[] = [];
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2;
      const [x, z] = polar(PLANTER_R, a);
      if (onPath(x, z, 1) || inPool(x, z, 1.2)) continue;
      if (sitePaths.some((p) => Math.abs(((a - p.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.22)) continue;
      pots.push(mat4(x, 0.55, z, [1.05, 0.9, 1.05]));
      soil.push(mat4(x, 1.0, z, [0.95, 0.02, 0.95]));
    }
    return { pots, soil };
  }, []);
  const soilPart = useMemo<Part>(() => ({ geometry: new THREE.CylinderGeometry(1, 1, 1, 24), material: new THREE.MeshStandardMaterial({ color: '#3a2a1f', roughness: 1 }), castShadow: false }), []);
  return (
    <group>
      <Instanced part={part} matrices={pots} />
      <Instanced part={soilPart} matrices={soil} />
      <PlanterShrubs spots={pots} />
    </group>
  );
}

function PlanterShrubs({ spots }: { spots: THREE.Matrix4[] }) {
  const parts = useTreeParts();
  const matrices = useMemo(() => {
    const p = new THREE.Vector3();
    return spots.map((m, i) => {
      p.setFromMatrixPosition(m);
      return mat4(p.x, 1.0, p.z, 1.6 + (i % 3) * 0.2, i);
    });
  }, [spots]);
  return (
    <group>
      <Instanced part={parts.bush_b.branches} matrices={matrices} />
      <Instanced part={parts.bush_b.leaves} matrices={matrices} />
    </group>
  );
}

export default function Foliage() {
  const { hedges, beds } = useBeds();
  // separate boundaries: one slow asset never holds back the rest of the planting
  return (
    <group>
      <Suspense fallback={null}>
        <Trees />
        <Planters />
      </Suspense>
      <Hedges matrices={hedges} />
      <Suspense fallback={null}>
        <FlowerBeds beds={beds} />
      </Suspense>
      <Suspense fallback={null}>
        <GrassTufts />
      </Suspense>
    </group>
  );
}

// Start every download at import time, before the render loop gets busy.
useGLTF.preload(asset('/models/trees.glb'), false, true);
for (const f of ['flower_blue', 'flower_white', 'flower_yellow', 'grass']) useGLTF.preload(asset(`/models/${f}.glb`), false, true);
useTexture.preload(TREE_TEXTURES);
useTexture.preload(asset('/textures/dirt_normal.jpg'));
