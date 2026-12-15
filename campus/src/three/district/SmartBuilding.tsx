'use client';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { floors } from '@/data/floors';
import { DB, levelY, topY, type District } from '@/data/districts';
import { useCampus } from '@/store/useCampus';
import { BOX, MAT, FONT_BOLD, FONT_MEDIUM } from '../shared';
import { createKit, disposeKit, type BuildingKit } from '../materials';
import { facadeGeometry, useFacadeMaterial, type FacadeKind } from './facade';
import Walkthrough from './Walkthrough';

/**
 * A smart office building of the SPIDER neighbourhood: one per SPIDER category, one floor
 * per project. Double-height glass lobby, a façade in one of three styles, an external
 * glass lift, a roof with PV panels and a lit name sign. Hover a floor to highlight it;
 * click it and a person walks in, rides the lift and the site opens.
 * Local space: footprint centred on the origin, front (+z) faces the campus.
 */

const noRay = () => null;
const tmp = new THREE.Object3D();
type Item = { p: [number, number, number]; s: [number, number, number]; c?: string; ry?: number; rx?: number };

function useInstances(ref: React.RefObject<THREE.InstancedMesh | null>, items: Item[], colorBoost = 2.2) {
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const col = new THREE.Color();
    items.forEach((it, i) => {
      tmp.position.set(...it.p);
      tmp.rotation.set(it.rx ?? 0, it.ry ?? 0, 0);
      tmp.scale.set(...it.s);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
      if (it.c) m.setColorAt(i, col.set(it.c).multiplyScalar(colorBoost));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [ref, items, colorBoost]);
}

function Batch({ items, material, cast = false, boost }: { items: Item[]; material: THREE.Material; cast?: boolean; boost?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useInstances(ref, items, boost);
  if (!items.length) return null;
  return <instancedMesh ref={ref} args={[BOX, material, items.length]} castShadow={cast} receiveShadow raycast={noRay} />;
}

/** Geometry of one building, derived once from its district. */
function useSection(d: District) {
  return useMemo(() => {
    const W = d.width;
    const D = d.depth;
    const n = d.floors.length;
    const y0 = levelY(1);
    const H = n * DB.floorH;
    const top = topY(d);
    const balcony = d.style === 'balconies' ? 1.7 : 0;
    return {
      W,
      D,
      n,
      y0,
      H,
      top,
      balcony,
      front: D / 2 + balcony,
      liftX: W / 2 + 1.75,
      doorX: W / 2 - 2.4,
    };
  }, [d]);
}
type Section = ReturnType<typeof useSection>;

/* ─────────────────────────────── shell ─────────────────────────────── */

function Lobby({ kit, s, visiting }: { kit: BuildingKit; s: Section; visiting: boolean }) {
  const h = DB.lobbyH - 0.25;
  const posts = useMemo<Item[]>(() => {
    const out: Item[] = [];
    const nx = Math.round(s.W / 2.4);
    for (let i = 0; i <= nx; i++) {
      const x = -s.W / 2 + (i * s.W) / nx;
      out.push({ p: [x, DB.base + h / 2, s.D / 2 - 0.3], s: [0.22, h, 0.22] });
    }
    return out;
  }, [s, h]);
  return (
    <group>
      {/* recessed glass lobby behind a colonnade, under the first floor's slab */}
      {/* while someone walks in, the real lobby (Walkthrough) takes the place of the lit box */}
      <mesh geometry={BOX} material={kit.interior} position={[0, DB.base + h / 2, -0.6]} scale={[s.W - 1.6, h, s.D - 2.4]} visible={!visiting} raycast={noRay} />
      <mesh geometry={BOX} material={kit.glass} position={[0, DB.base + h / 2, -0.6]} scale={[s.W - 1.2, h, s.D - 2]} visible={!visiting} raycast={noRay} />
      {!visiting && (
        <group position={[s.doorX, DB.base, s.D / 2 - 0.35]}>
          <mesh geometry={BOX} material={kit.metal} position={[0, 2.92, 0]} scale={[2.9, 0.14, 0.14]} raycast={noRay} />
          <mesh geometry={BOX} material={kit.metal} position={[1.42, 1.45, 0]} scale={[0.1, 2.9, 0.14]} raycast={noRay} />
          <mesh geometry={BOX} material={kit.metal} position={[-1.42, 1.45, 0]} scale={[0.1, 2.9, 0.14]} raycast={noRay} />
          <mesh geometry={BOX} material={kit.glass} position={[0, 1.42, 0.04]} scale={[2.7, 2.8, 0.04]} raycast={noRay} />
        </group>
      )}
      <Batch items={posts} material={kit.metal} cast />
      {/* entrance canopy over the door */}
      <mesh geometry={BOX} material={kit.facade} position={[s.doorX, DB.base + 3.4, s.D / 2 + 1.1]} scale={[4, 0.22, 2.6]} castShadow raycast={noRay} />
      <mesh geometry={BOX} material={kit.accent} position={[s.doorX, DB.base + 3.27, s.D / 2 + 2.4]} scale={[4, 0.05, 0.05]} raycast={noRay} />
    </group>
  );
}

const FACADE_OF: Record<District['style'], FacadeKind> = { fins: 'modern', bands: 'stone', balconies: 'brick' };

/**
 * The tower body: a photographed façade (real windows, piers and spandrels, one window row per
 * floor) instead of a glass box; the balcony style adds real concrete balconies with glass rails.
 */
function Body({ kit, s, d }: { kit: BuildingKit; s: Section; d: District }) {
  const { W, D, n, y0, H } = s;
  const mat = useFacadeMaterial(FACADE_OF[d.style]);
  const geo = useMemo(() => facadeGeometry(W, D, y0, H, DB.floorH), [W, D, y0, H]);
  useEffect(() => () => geo.dispose(), [geo]);

  const parts = useMemo(() => {
    const concrete: Item[] = [];
    const rail: Item[] = [];
    const planters: Item[] = [];
    // a cornice where the lobby meets the tower and a thin string course every floor
    concrete.push({ p: [0, y0 + 0.1, 0], s: [W + 0.36, 0.3, D + 0.36] });
    if (d.style === 'balconies') {
      const bw = W - 1.2;
      for (let i = 0; i < n; i++) {
        const y = y0 + i * DB.floorH;
        concrete.push({ p: [0, y + 0.1, D / 2 + s.balcony / 2], s: [bw, 0.22, s.balcony] });
        rail.push({ p: [0, y + 0.75, D / 2 + s.balcony - 0.04], s: [bw, 1.05, 0.04] });
        if (i % 2 === 0) planters.push({ p: [-bw / 2 + 1.2, y + 0.5, D / 2 + s.balcony - 0.35], s: [1.8, 0.55, 0.45] }, { p: [bw / 2 - 1.2, y + 0.5, D / 2 + s.balcony - 0.35], s: [1.8, 0.55, 0.45] });
        else planters.push({ p: [0, y + 0.5, D / 2 + s.balcony - 0.35], s: [2.6, 0.55, 0.45] });
      }
    }
    return { concrete, rail, planters };
  }, [d.style, W, D, n, y0, s.balcony]);

  const railMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#cfe3f2', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false }), []);
  const stone = useMemo(() => new THREE.MeshStandardMaterial({ color: '#a39d93', roughness: 0.85 }), []);
  useEffect(
    () => () => {
      railMat.dispose();
      stone.dispose();
    },
    [railMat, stone],
  );

  return (
    <group>
      <mesh geometry={geo} material={mat} castShadow receiveShadow raycast={noRay} />
      <Batch items={parts.concrete} material={stone} cast />
      <Batch items={parts.rail} material={railMat} />
      <Batch items={parts.planters} material={kit.green} />
    </group>
  );
}

/** Roof: parapet, PV array, plant room, a lit crown in the building colour and the name sign. */
function Roof({ kit, s, d }: { kit: BuildingKit; s: Section; d: District }) {
  const { W, D, top } = s;
  const pv = useMemo<Item[]>(() => {
    const out: Item[] = [];
    const cols = Math.floor((W - 4) / 2.2);
    for (let r = 0; r < 3; r++) for (let c = 0; c < cols; c++) out.push({ p: [-W / 2 + 2.6 + c * 2.2, top + 0.75, -D / 2 + 1.8 + r * 1.9], s: [1.9, 0.06, 1.2], rx: -0.32 });
    return out;
  }, [W, D, top]);
  return (
    <group>
      <mesh geometry={BOX} material={kit.facade} position={[0, top + 0.45, 0]} scale={[W + 0.4, 0.9, D + 0.4]} castShadow receiveShadow raycast={noRay} />
      <mesh geometry={BOX} material={kit.accent} position={[0, top + 0.93, 0]} scale={[W + 0.45, 0.07, D + 0.45]} raycast={noRay} />
      {/* PV panels tilted to the sun on the back half */}
      <Batch items={pv} material={kit.solar} cast />
      {/* plant room with louvres */}
      <mesh geometry={BOX} material={kit.metal} position={[W / 2 - 2.6, top + 2.1, 1]} scale={[3.6, 2.4, 3.2]} castShadow raycast={noRay} />
      {/* name sign on the roof edge, facing the campus */}
      <group position={[0, top + 1.05, D / 2 + 0.2]}>
        <mesh geometry={BOX} material={kit.metal} position={[0, 1.25, -0.1]} scale={[Math.min(W - 1, 1.15 * d.name.length + 3), 2.4, 0.18]} castShadow raycast={noRay} />
        <Text font={FONT_BOLD} fontSize={1.25} direction="rtl" anchorX="center" anchorY="middle" position={[0, 1.3, 0.02]} color={d.color} outlineWidth={0.02} outlineColor="#020617" raycast={noRay}>
          {d.name}
        </Text>
      </group>
    </group>
  );
}

/** Floor number + project name on the façade. */
function Labels({ s, d }: { s: Section; d: District }) {
  return (
    <group>
      {d.floors.map((f) => (
        <Text
          key={f.id}
          font={FONT_MEDIUM}
          fontSize={0.6}
          direction="rtl"
          anchorX="right"
          anchorY="middle"
          maxWidth={s.W * 0.8}
          whiteSpace="nowrap"
          clipRect={[-s.W * 0.8, -1, 0, 1]}
          position={[s.W / 2 - 0.7, levelY(f.number) + DB.floorH / 2 + 0.05, s.front + 0.08]}
          color={f.url ? '#f8fafc' : '#94a3b8'}
          outlineWidth={0.035}
          outlineColor="#020617"
          raycast={noRay}
        >
          {`${f.number}  ${f.title}`}
        </Text>
      ))}
    </group>
  );
}

/* ─────────────────────────────── interaction ─────────────────────────────── */

function FloorInteraction({ s, d }: { s: Section; d: District }) {
  const hit = useRef<THREE.InstancedMesh>(null);
  const hl = useRef<THREE.Mesh>(null);
  const hlMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false }), []);
  useEffect(() => () => hlMat.dispose(), [hlMat]);
  const items = useMemo<Item[]>(
    () => d.floors.map((f) => ({ p: [0, levelY(f.number) + DB.floorH / 2, s.balcony / 2], s: [s.W + 1, DB.floorH, s.D + s.balcony + 1] })),
    [d, s],
  );
  useInstances(hit, items);
  const col = useMemo(() => new THREE.Color(), []);
  const first = d.floors[0].index;

  useFrame(({ clock }) => {
    const st = useCampus.getState();
    const i = st.visit ? st.visit.floor : (st.hoveredFloor ?? st.activeFloor);
    const m = hl.current;
    if (!m) return;
    const mine = i !== null && floors[i]?.district === d.id;
    m.visible = mine && !st.buildingId;
    if (!mine) return;
    m.position.y = levelY(floors[i!].number) + DB.floorH / 2;
    col.set(d.color).multiplyScalar(st.visit ? 1.6 + Math.sin(clock.elapsedTime * 6) * 0.6 : 1.4);
    hlMat.color.copy(col);
    hlMat.opacity = st.hoveredFloor === i ? 0.3 : 0.2;
  });

  const blocked = () => {
    const st = useCampus.getState();
    return !!st.buildingId || !!st.visit || st.flying;
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (blocked() || e.instanceId === undefined) return;
    const idx = first + e.instanceId;
    if (useCampus.getState().hoveredFloor !== idx) useCampus.getState().setHoveredFloor(idx);
    document.body.style.cursor = 'pointer';
  };
  const onOut = () => {
    const st = useCampus.getState();
    if (st.hoveredFloor !== null && floors[st.hoveredFloor]?.district === d.id) st.setHoveredFloor(null);
    document.body.style.cursor = '';
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (blocked() || e.instanceId === undefined) return;
    document.body.style.cursor = '';
    useCampus.getState().startVisit(first + e.instanceId);
  };

  return (
    <group>
      <instancedMesh ref={hit} args={[BOX, undefined, items.length]} visible={false} onPointerMove={onMove} onPointerOut={onOut} onClick={onClick} />
      <mesh ref={hl} geometry={BOX} material={hlMat} position={[0, 0, s.balcony / 2]} scale={[s.W + 0.6, DB.floorH - 0.25, s.D + s.balcony + 0.6]} visible={false} raycast={noRay} />
    </group>
  );
}

/* ─────────────────────────────── site ─────────────────────────────── */

/** Plinth, forecourt and the walk to the ring road's sidewalk. */
function Lot({ kit, s }: { kit: BuildingKit; s: Section }) {
  const pw = s.W + 6;
  const pd = s.D + s.balcony + 5;
  return (
    <group>
      <mesh geometry={BOX} material={MAT.plinth} position={[0, 0.09, s.balcony / 2]} scale={[pw + 1.2, 0.18, pd + 1.2]} receiveShadow raycast={noRay} />
      <mesh geometry={BOX} material={MAT.plinth} position={[0, 0.2, s.balcony / 2]} scale={[pw, 0.2, pd]} receiveShadow castShadow raycast={noRay} />
      <mesh geometry={BOX} material={kit.accent} position={[0, 0.31, s.balcony / 2 + pd / 2]} scale={[pw, 0.03, 0.06]} raycast={noRay} />
    </group>
  );
}

export default function SmartBuilding({ d }: { d: District }) {
  const quality = useCampus((st) => st.quality);
  const visiting = useCampus((st) => (st.visit ? floors[st.visit.floor]?.district === d.id : false));
  const kit = useMemo(() => {
    const k = createKit(d.color, quality === 'high');
    // the lit interiors follow this building's floor grid
    k.interior.uniforms.uFloor.value = DB.floorH;
    k.interior.uniforms.uFloorOffset.value = levelY(1);
    return k;
  }, [d.color, quality]);
  useEffect(() => () => disposeKit(kit), [kit]);
  const s = useSection(d);

  return (
    <group position={[d.position[0], 0, d.position[1]]} rotation={[0, d.rotationY, 0]}>
      <Lot kit={kit} s={s} />
      <Lobby kit={kit} s={s} visiting={visiting} />
      <Suspense fallback={null}>
        <Body kit={kit} s={s} d={d} />
      </Suspense>
      <Roof kit={kit} s={s} d={d} />
      <Labels s={s} d={d} />
      <FloorInteraction s={s} d={d} />
      {visiting && (
        <Suspense fallback={null}>
          <Walkthrough d={d} layout={s} />
        </Suspense>
      )}
    </group>
  );
}
