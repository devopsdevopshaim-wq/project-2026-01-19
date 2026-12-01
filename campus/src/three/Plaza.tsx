'use client';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, Instance, Instances, useTexture } from '@react-three/drei';
import { placedBuildings } from '@/lib/layout';
import { useCampus } from '@/store/useCampus';
import { asset } from '@/lib/utils';
import { PLANE, glow, pathMaterial } from './shared';
import { PLAZA_R, ROAD_R, ROAD_W, districtPavedR, districtSpokes, inPool, polar, sitePaths, type SitePath } from './world/site';
import { districtLayouts } from '@/lib/layout';
import { Text } from '@react-three/drei';
import { FONT_BOLD } from './shared';
import { asphaltSet, concreteSet, macroVariation, paverSet, type PbrSet } from './world/textures';

export { PLAZA_R };
const noRay = () => null;

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
  capsule: new THREE.CapsuleGeometry(0.5, 1, 4, 8),
};
const darkMetal = new THREE.MeshPhysicalMaterial({ color: '#2a303b', roughness: 0.35, metalness: 0.85 });

/** A PBR material from a texture set, repeated `rx × ry` times over the surface. */
function pbr(set: PbrSet, rx: number, ry: number, extra: THREE.MeshStandardMaterialParameters = {}) {
  const map = set.map.clone();
  const normalMap = set.normalMap.clone();
  const roughnessMap = set.roughnessMap.clone();
  for (const t of [map, normalMap, roughnessMap]) {
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
  }
  return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, ...extra });
}

/* ───────────────────────────────── ground ───────────────────────────────── */

function Lawn() {
  const [grass, soilNormal] = useTexture([asset('/textures/grass.jpg'), asset('/textures/dirt_normal.jpg')]);
  const mat = useMemo(() => {
    const map = grass.clone();
    const normalMap = soilNormal.clone();
    map.colorSpace = THREE.SRGBColorSpace;
    for (const t of [map, normalMap]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(330, 330); // ≈ 4.2 m per tile
      t.anisotropy = 8;
      t.needsUpdate = true;
    }
    const macro = macroVariation();
    macro.repeat.set(9, 9); // large light/dark patches hide the tiling
    return new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      aoMap: macro,
      aoMapIntensity: 0.45,
      color: '#a6c478',
      roughness: 0.95,
      envMapIntensity: 0.4,
    });
  }, [grass, soilNormal]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={mat} raycast={noRay}>
      <circleGeometry args={[700, 96]} />
    </mesh>
  );
}

function Hardscape() {
  const pavers = paverSet();
  const concrete = concreteSet();
  const asphalt = asphaltSet();
  const mats = useMemo(() => {
    const plaza = pbr(pavers, PLAZA_R, PLAZA_R, { color: '#f2ece2', roughness: 1 });
    const kerb = pbr(concrete, 40, 1, { color: '#d9d6cf' });
    const road = pbr(asphalt, ROAD_R / 2.5, ROAD_R / 2.5, { roughness: 1 });
    const aprons = placedBuildings.map((b) => pbr(concrete, (b.width + 10) / 3, (b.depth + 10) / 3, { color: '#cfcac2' }));
    const paths = sitePaths.map((p) => pbr(pavers, 2.4, p.len / 2, { color: '#ece4d8' }));
    return { plaza, kerb, road, aprons, paths };
  }, [pavers, concrete, asphalt]);

  return (
    <group>
      {/* plaza: interlocking pavers on a slightly raised disc with a concrete edge */}
      <mesh position={[0, 0.06, 0]} material={mats.kerb} receiveShadow raycast={noRay}>
        <cylinderGeometry args={[PLAZA_R + 0.4, PLAZA_R + 0.6, 0.12, 128]} />
      </mesh>
      <mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.plaza} receiveShadow raycast={noRay}>
        <circleGeometry args={[PLAZA_R, 128]} />
      </mesh>
      <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]} material={glow('#38bdf8', 1.6)} raycast={noRay}>
        <ringGeometry args={[PLAZA_R - 0.1, PLAZA_R, 160]} />
      </mesh>
      {/* brushed-concrete aprons around every building */}
      {placedBuildings.map((b, i) => (
        <mesh
          key={b.def.id}
          material={mats.aprons[i]}
          position={[b.position[0], 0.03, b.position[1]]}
          rotation={[-Math.PI / 2, 0, b.rotationY]}
          receiveShadow
          raycast={noRay}
        >
          <planeGeometry args={[b.width + 7.2, b.depth + 7.2]} />
        </mesh>
      ))}
      {/* shuttle ring road: asphalt, kerbs and dashed centre line */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.road} receiveShadow raycast={noRay}>
        <ringGeometry args={[ROAD_R - ROAD_W / 2, ROAD_R + ROAD_W / 2, 256, 1]} />
      </mesh>
      {[ROAD_R - ROAD_W / 2, ROAD_R + ROAD_W / 2].map((r) => (
        <mesh key={r} material={mats.kerb} position={[0, 0.07, 0]} receiveShadow raycast={noRay}>
          <cylinderGeometry args={[r + 0.15, r + 0.15, 0.14, 256, 1, true]} />
        </mesh>
      ))}
      <LaneDashes />
      <DistrictPlazas />
    </group>
  );
}

/** Paved plaza and a sign pylon at the heart of every district. */
function DistrictPlazas() {
  const pavers = paverSet();
  const concrete = concreteSet();
  const mats = useMemo(
    () => ({
      kerb: pbr(concrete, 30, 1, { color: '#d9d6cf' }),
      plaza: districtLayouts.map((d) => {
        const r = districtPavedR(d.plazaR);
        return pbr(pavers, r, r, { color: '#efe7db', roughness: 1 });
      }),
    }),
    [pavers, concrete],
  );
  return (
    <group>
      {districtLayouts.map((d, i) => {
        const r = districtPavedR(d.plazaR);
        const toCampus = Math.atan2(-d.center[0], -d.center[1]);
        return (
          <group key={d.id} position={[d.center[0], 0, d.center[1]]}>
            <mesh position={[0, 0.05, 0]} material={mats.kerb} receiveShadow raycast={noRay}>
              <cylinderGeometry args={[r + 0.35, r + 0.5, 0.1, 96]} />
            </mesh>
            <mesh position={[0, 0.105, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.plaza[i]} receiveShadow raycast={noRay}>
              <circleGeometry args={[r, 96]} />
            </mesh>
            <mesh position={[0, 0.11, 0]} rotation={[-Math.PI / 2, 0, 0]} material={glow(d.color, 1.6)} raycast={noRay}>
              <ringGeometry args={[r - 0.12, r, 128]} />
            </mesh>
            {/* district sign: a tall pylon facing the path from the campus */}
            <group rotation={[0, toCampus, 0]}>
              <mesh position={[0, 3.2, 0]} material={darkMetal} castShadow raycast={noRay}>
                <boxGeometry args={[5.2, 6.4, 0.5]} />
              </mesh>
              <mesh position={[0, 6.25, 0.26]} raycast={noRay}>
                <boxGeometry args={[5.2, 0.22, 0.02]} />
                <meshBasicMaterial color={new THREE.Color(d.color).multiplyScalar(2)} toneMapped={false} />
              </mesh>
              <Text font={FONT_BOLD} fontSize={0.62} maxWidth={4.6} textAlign="center" direction="rtl" position={[0, 4.6, 0.27]} color="#f8fafc" anchorX="center" anchorY="middle" raycast={noRay}>
                {d.name}
              </Text>
              <Text font={FONT_BOLD} fontSize={0.42} direction="rtl" position={[0, 3.3, 0.27]} color={d.color} anchorX="center" anchorY="middle" raycast={noRay}>
                {`${d.buildingIds.length} אתרים`}
              </Text>
            </group>
          </group>
        );
      })}
    </group>
  );
}

function LaneDashes() {
  const n = Math.floor((2 * Math.PI * ROAD_R) / 6);
  return (
    <Instances frames={1} geometry={G.box} limit={n} receiveShadow>
      <meshStandardMaterial color="#e8e4d8" roughness={0.7} />
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const [x, z] = polar(ROAD_R, a);
        return <Instance key={i} position={[x, 0.035, z]} rotation={[0, a + Math.PI / 2, 0]} scale={[0.14, 0.01, 2.6]} />;
      })}
    </Instances>
  );
}

function Paths() {
  const pavers = paverSet();
  const mats = useMemo(() => sitePaths.map((p) => pbr(pavers, 2.2, p.len / 2, { color: '#ece4d8' })), [pavers]);
  const kerb = useMemo(() => pbr(concreteSet(), 1, 20, { color: '#d9d6cf' }), []);
  const spokeMats = useMemo(() => districtSpokes.map((p) => pbr(pavers, 2.2, p.len / 2, { color: '#ece4d8' })), [pavers]);
  return (
    <group>
      {districtSpokes.map((p, i) => (
        <group key={p.id} rotation={[0, p.angle, 0]}>
          <mesh geometry={G.box} material={spokeMats[i]} position={[0, 0.07, p.start + p.len / 2]} scale={[4.2, 0.14, p.len]} receiveShadow raycast={noRay} />
          <mesh geometry={G.box} material={kerb} position={[2.2, 0.1, p.start + p.len / 2]} scale={[0.25, 0.2, p.len]} receiveShadow raycast={noRay} />
          <mesh geometry={G.box} material={kerb} position={[-2.2, 0.1, p.start + p.len / 2]} scale={[0.25, 0.2, p.len]} receiveShadow raycast={noRay} />
          <mesh geometry={PLANE} material={pathMaterial(p.color, p.len)} position={[0, 0.15, p.start + p.len / 2]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.2, p.len, 1]} raycast={noRay} />
        </group>
      ))}
      {sitePaths.map((p, i) => (
        <group key={p.id} rotation={[0, p.angle, 0]}>
          <mesh geometry={G.box} material={mats[i]} position={[0, 0.07, p.start + p.len / 2]} scale={[4.2, 0.14, p.len]} receiveShadow raycast={noRay} />
          <mesh geometry={G.box} material={kerb} position={[2.2, 0.1, p.start + p.len / 2]} scale={[0.25, 0.2, p.len]} receiveShadow raycast={noRay} />
          <mesh geometry={G.box} material={kerb} position={[-2.2, 0.1, p.start + p.len / 2]} scale={[0.25, 0.2, p.len]} receiveShadow raycast={noRay} />
          <mesh geometry={PLANE} material={pathMaterial(p.color, p.len)} position={[0, 0.15, p.start + p.len / 2]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.2, p.len, 1]} raycast={noRay} />
        </group>
      ))}
    </group>
  );
}

/* ───────────────────────────── light pulses ───────────────────────────── */

/** Light packets travelling from the SPIDER tower out to every building. One draw call. */
function Pulses({ paths }: { paths: SitePath[] }) {
  const per = 4;
  const count = paths.length * per;
  const ref = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.95 }), []);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const c = new THREE.Color();
    paths.forEach((p, i) => {
      for (let k = 0; k < per; k++) m.setColorAt(i * per + k, c.set(p.color).multiplyScalar(3.2));
    });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [paths]);

  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    paths.forEach((p, i) => {
      const start = 8;
      const total = p.end - start;
      for (let k = 0; k < per; k++) {
        const u = (t * (7 / total) + k / per + i * 0.137) % 1;
        const r = start + u * total;
        const fade = Math.min(1, u * 8, (1 - u) * 8);
        tmp.position.set(Math.sin(p.angle) * r, 0.3, Math.cos(p.angle) * r);
        tmp.rotation.set(Math.PI / 2, p.angle, 0, 'YXZ');
        tmp.scale.set(0.12 * fade + 0.001, 1.4 * fade + 0.001, 0.12 * fade + 0.001);
        tmp.updateMatrix();
        m.setMatrixAt(i * per + k, tmp.matrix);
      }
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[G.capsule, mat, count]} frustumCulled={false} raycast={noRay} />;
}

/* ─────────────────────── street lights and bollards ─────────────────────── */

function StreetLights() {
  const night = useCampus((s) => s.timeOfDay === 'night');
  const data = useMemo(() => {
    const lights: { x: number; z: number; a: number }[] = [];
    const bollards: [number, number][] = [];
    for (const p of sitePaths) {
      const sx = Math.sin(p.angle);
      const sz = Math.cos(p.angle);
      const px = Math.cos(p.angle);
      const pz = -Math.sin(p.angle);
      for (let d = p.start + 2; d < p.end - 1; d += 6) {
        const side = Math.round(d / 6) % 2 ? 1 : -1;
        lights.push({ x: sx * d + px * 3.1 * side, z: sz * d + pz * 3.1 * side, a: p.angle + (side > 0 ? Math.PI / 2 : -Math.PI / 2) });
      }
      for (let d = p.start + 0.8; d < p.end; d += 2.2) {
        bollards.push([sx * d + px * 2.55, sz * d + pz * 2.55], [sx * d - px * 2.55, sz * d - pz * 2.55]);
      }
    }
    const n = 28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.05;
      const [x, z] = polar(PLAZA_R + 1.6, a);
      if (sitePaths.some((p) => Math.abs(((a - p.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.17)) continue;
      if (inPool(x, z, 2) || i % 2) continue;
      lights.push({ x, z, a: a + Math.PI });
    }
    for (const p of districtSpokes) {
      const sx = Math.sin(p.angle);
      const sz = Math.cos(p.angle);
      const px = Math.cos(p.angle);
      const pz = -Math.sin(p.angle);
      for (let d = p.start + 3; d < p.end - 1; d += 8) {
        const side = Math.round(d / 8) % 2 ? 1 : -1;
        lights.push({ x: sx * d + px * 3.1 * side, z: sz * d + pz * 3.1 * side, a: p.angle + (side > 0 ? Math.PI / 2 : -Math.PI / 2) });
      }
    }
    // road lighting on the inner kerb
    const m = 36;
    for (let i = 0; i < m; i++) {
      const a = (i / m) * Math.PI * 2 + 0.04;
      const [x, z] = polar(ROAD_R - ROAD_W / 2 - 0.8, a);
      lights.push({ x, z, a: a });
    }
    return { lights, bollards };
  }, []);
  const lampColor = night ? 3.2 : 1.1;

  return (
    <group>
      <Instances frames={1} geometry={G.cyl} material={darkMetal} limit={data.lights.length} castShadow>
        {data.lights.map((l, i) => (
          <Instance key={i} position={[l.x, 2.5, l.z]} scale={[0.14, 5, 0.14]} />
        ))}
      </Instances>
      <Instances frames={1} geometry={G.box} material={darkMetal} limit={data.lights.length} castShadow>
        {data.lights.map((l, i) => (
          <Instance key={i} position={[l.x + Math.sin(l.a) * 0.7, 5, l.z + Math.cos(l.a) * 0.7]} rotation={[0, l.a, 0]} scale={[0.16, 0.12, 1.5]} />
        ))}
      </Instances>
      <Instances key={lampColor} frames={1} geometry={G.box} material={glow('#ffe9c4', lampColor)} limit={data.lights.length}>
        {data.lights.map((l, i) => (
          <Instance key={i} position={[l.x + Math.sin(l.a) * 0.85, 4.92, l.z + Math.cos(l.a) * 0.85]} rotation={[0, l.a, 0]} scale={[0.12, 0.04, 1.1]} />
        ))}
      </Instances>
      <Instances frames={1} geometry={G.cyl} material={darkMetal} limit={data.bollards.length}>
        {data.bollards.map(([x, z], i) => (
          <Instance key={i} position={[x, 0.45, z]} scale={[0.22, 0.9, 0.22]} />
        ))}
      </Instances>
      <Instances key={`b${lampColor}`} frames={1} geometry={G.cyl} material={glow('#fff3d6', night ? 2.4 : 0.9)} limit={data.bollards.length}>
        {data.bollards.map(([x, z], i) => (
          <Instance key={i} position={[x, 0.8, z]} scale={[0.235, 0.12, 0.235]} />
        ))}
      </Instances>
    </group>
  );
}

export default function Plaza() {
  const quality = useCampus((s) => s.quality);
  return (
    <group>
      <Lawn />
      <Hardscape />
      <Paths />
      <Pulses paths={sitePaths} />
      <StreetLights />
      {/*
        Soft contact shadows under buildings and street furniture. The site is static, so
        it is baked during the first frames (people and foliage stream in afterwards).
      */}
      <ContactShadows position={[0, 0.135, 0]} scale={560} resolution={quality === 'high' ? 2048 : 1024} far={14} blur={2.4} opacity={0.6} frames={6} color="#000208" />
    </group>
  );
}

useTexture.preload([asset('/textures/grass.jpg'), asset('/textures/dirt_normal.jpg')]);
