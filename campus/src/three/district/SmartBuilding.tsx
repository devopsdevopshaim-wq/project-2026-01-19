'use client';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { canEmbed, floors } from '@/data/floors';
import { DB, levelY, topY, type District } from '@/data/districts';
import { useCampus } from '@/store/useCampus';
import { BOX, MAT, FONT_BOLD, FONT_MEDIUM } from '../shared';
import { createKit, disposeKit, type BuildingKit } from '../materials';
import { MICHELLE, useAnimSwitch, useCharacter } from '../world/People';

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

function Lobby({ kit, s }: { kit: BuildingKit; s: Section }) {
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
      <mesh geometry={BOX} material={kit.interior} position={[0, DB.base + h / 2, -0.6]} scale={[s.W - 1.6, h, s.D - 2.4]} raycast={noRay} />
      <mesh geometry={BOX} material={kit.glass} position={[0, DB.base + h / 2, -0.6]} scale={[s.W - 1.2, h, s.D - 2]} raycast={noRay} />
      <Batch items={posts} material={kit.metal} cast />
      {/* entrance canopy over the door */}
      <mesh geometry={BOX} material={kit.facade} position={[s.doorX, DB.base + 3.4, s.D / 2 + 1.1]} scale={[4, 0.22, 2.6]} castShadow raycast={noRay} />
      <mesh geometry={BOX} material={kit.accent} position={[s.doorX, DB.base + 3.27, s.D / 2 + 2.4]} scale={[4, 0.05, 0.05]} raycast={noRay} />
    </group>
  );
}

function Body({ kit, s, d }: { kit: BuildingKit; s: Section; d: District }) {
  const bandMat = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  useEffect(() => () => bandMat.dispose(), [bandMat]);
  const { W, D, n, y0, H } = s;

  const slabs = useMemo<Item[]>(
    () => Array.from({ length: n + 1 }, (_, i) => ({ p: [0, y0 + i * DB.floorH, 0], s: [W + 0.3, i === 0 ? 0.5 : 0.24, D + 0.3] })),
    [n, y0, W, D],
  );
  // a light line in the building's colour along every floor (front and sides)
  const bands = useMemo<Item[]>(
    () =>
      d.floors.flatMap((f) => {
        const y = levelY(f.number) + (d.style === 'bands' ? 1.02 : 0.3);
        const c = f.url ? d.color : '#64748b';
        return [
          { p: [0, y, D / 2 + 0.17], s: [W - 0.2, 0.08, 0.04], c },
          { p: [W / 2 + 0.17, y, 0], s: [0.04, 0.08, D - 0.2], c },
          { p: [-W / 2 - 0.17, y, 0], s: [0.04, 0.08, D - 0.2], c },
        ];
      }),
    [d, W, D],
  );
  const parts = useMemo(() => {
    const alu: Item[] = [];
    const concrete: Item[] = [];
    const rail: Item[] = [];
    const planters: Item[] = [];
    if (d.style === 'fins') {
      // deep vertical aluminium fins: shade the glass and give the tower its rhythm
      const nx = Math.round(W / 1.1);
      for (let i = 0; i <= nx; i++) {
        const x = -W / 2 + (i * W) / nx;
        alu.push({ p: [x, y0 + H / 2, D / 2 + 0.25], s: [0.09, H, 0.5] }, { p: [x, y0 + H / 2, -D / 2 - 0.25], s: [0.09, H, 0.5] });
      }
      const nz = Math.round(D / 1.6);
      for (let i = 1; i < nz; i++) {
        const z = -D / 2 + (i * D) / nz;
        alu.push({ p: [W / 2 + 0.2, y0 + H / 2, z], s: [0.4, H, 0.09] }, { p: [-W / 2 - 0.2, y0 + H / 2, z], s: [0.4, H, 0.09] });
      }
    } else if (d.style === 'bands') {
      // horizontal precast spandrels with ribbon windows between them
      for (let i = 0; i < n; i++) {
        concrete.push({ p: [0, y0 + i * DB.floorH + 0.55, 0], s: [W + 0.32, 0.9, D + 0.32] });
      }
      const nx = Math.round(W / 1.8);
      for (let i = 0; i <= nx; i++) {
        const x = -W / 2 + (i * W) / nx;
        alu.push({ p: [x, y0 + H / 2, D / 2 + 0.05], s: [0.06, H, 0.1] }, { p: [x, y0 + H / 2, -D / 2 - 0.05], s: [0.06, H, 0.1] });
      }
    } else {
      // a planted balcony on every floor, with frameless glass balustrades
      const bw = W - 1.2;
      for (let i = 0; i < n; i++) {
        const y = y0 + i * DB.floorH;
        concrete.push({ p: [0, y + 0.1, D / 2 + s.balcony / 2], s: [bw, 0.22, s.balcony] });
        rail.push({ p: [0, y + 0.75, D / 2 + s.balcony - 0.04], s: [bw, 1.05, 0.04] });
        if (i % 2 === 0) planters.push({ p: [-bw / 2 + 1.2, y + 0.5, D / 2 + s.balcony - 0.35], s: [1.8, 0.55, 0.45] }, { p: [bw / 2 - 1.2, y + 0.5, D / 2 + s.balcony - 0.35], s: [1.8, 0.55, 0.45] });
        else planters.push({ p: [0, y + 0.5, D / 2 + s.balcony - 0.35], s: [2.6, 0.55, 0.45] });
      }
      const nx = Math.round(W / 1.6);
      for (let i = 0; i <= nx; i++) {
        const x = -W / 2 + (i * W) / nx;
        alu.push({ p: [x, y0 + H / 2, D / 2 + 0.04], s: [0.07, H, 0.1] });
      }
    }
    return { alu, concrete, rail, planters };
  }, [d.style, W, D, n, y0, H, s.balcony]);

  const railMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#cfe3f2', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false }), []);
  useEffect(() => () => railMat.dispose(), [railMat]);

  return (
    <group>
      <mesh geometry={BOX} material={kit.interior} position={[0, y0 + H / 2, 0]} scale={[W - 0.5, H, D - 0.5]} castShadow raycast={noRay} />
      <mesh geometry={BOX} material={kit.glass} position={[0, y0 + H / 2, 0]} scale={[W, H, D]} raycast={noRay} />
      <Batch items={slabs} material={kit.facade} cast />
      <Batch items={bands} material={bandMat} boost={2.4} />
      <Batch items={parts.alu} material={kit.alu} cast={d.style === 'fins'} />
      <Batch items={parts.concrete} material={kit.facade} cast />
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

/* ─────────────────────────────── lobby door & lift ─────────────────────────────── */

const liftMat = {
  frame: new THREE.MeshStandardMaterial({ color: '#2b3240', roughness: 0.35, metalness: 0.85 }),
  floor: new THREE.MeshStandardMaterial({ color: '#cbd2dc', roughness: 0.4, metalness: 0.3 }),
  door: new THREE.MeshPhysicalMaterial({ color: '#dbeafe', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 }),
  light: new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4dc').multiplyScalar(2.4), toneMapped: false }),
};

interface Rig {
  cab: THREE.Group | null;
  cabDoorL: THREE.Mesh | null;
  cabDoorR: THREE.Mesh | null;
  lobbyL: THREE.Mesh | null;
  lobbyR: THREE.Mesh | null;
}

function Lift({ kit, s, rig }: { kit: BuildingKit; s: Section; rig: React.MutableRefObject<Rig> }) {
  const shaftH = s.top + 1.5;
  return (
    <group>
      <mesh geometry={BOX} material={kit.glass} position={[s.liftX, shaftH / 2, 0]} scale={[2.8, shaftH, 2.8]} raycast={noRay} />
      {[
        [1.4, 1.4],
        [-1.4, 1.4],
        [1.4, -1.4],
        [-1.4, -1.4],
      ].map(([x, z], i) => (
        <mesh key={i} geometry={BOX} material={liftMat.frame} position={[s.liftX + x, shaftH / 2, z]} scale={[0.14, shaftH, 0.14]} castShadow raycast={noRay} />
      ))}
      <mesh geometry={BOX} material={liftMat.frame} position={[s.liftX, shaftH + 0.3, 0]} scale={[3.1, 0.6, 3.1]} castShadow raycast={noRay} />
      <group ref={(g) => void (rig.current.cab = g)} position={[s.liftX, DB.base, 0]}>
        <mesh geometry={BOX} material={liftMat.floor} position={[0, 0.05, 0]} scale={[2.3, 0.1, 2.3]} castShadow raycast={noRay} />
        <mesh geometry={BOX} material={liftMat.frame} position={[0, 2.75, 0]} scale={[2.4, 0.12, 2.4]} raycast={noRay} />
        <mesh geometry={BOX} material={liftMat.light} position={[0, 2.68, 0]} scale={[1.4, 0.03, 1.4]} raycast={noRay} />
        {[
          [1.15, 1.15],
          [-1.15, 1.15],
          [1.15, -1.15],
          [-1.15, -1.15],
        ].map(([x, z], i) => (
          <mesh key={i} geometry={BOX} material={liftMat.frame} position={[x, 1.4, z]} scale={[0.08, 2.7, 0.08]} raycast={noRay} />
        ))}
        <mesh geometry={BOX} material={liftMat.door} position={[1.16, 1.4, 0]} scale={[0.03, 2.6, 2.3]} raycast={noRay} />
        <mesh ref={(m) => void (rig.current.cabDoorL = m)} geometry={BOX} material={liftMat.door} position={[-1.16, 1.4, -0.55]} scale={[0.03, 2.6, 1.1]} raycast={noRay} />
        <mesh ref={(m) => void (rig.current.cabDoorR = m)} geometry={BOX} material={liftMat.door} position={[-1.16, 1.4, 0.55]} scale={[0.03, 2.6, 1.1]} raycast={noRay} />
      </group>
      {/* lobby entrance: frame and two sliding glass panels under the canopy */}
      <group position={[s.doorX, DB.base, s.D / 2 - 0.35]}>
        <mesh geometry={BOX} material={liftMat.frame} position={[0, 2.85, 0]} scale={[2.9, 0.14, 0.14]} raycast={noRay} />
        <mesh geometry={BOX} material={liftMat.frame} position={[1.45, 1.42, 0]} scale={[0.14, 2.85, 0.14]} raycast={noRay} />
        <mesh geometry={BOX} material={liftMat.frame} position={[-1.45, 1.42, 0]} scale={[0.14, 2.85, 0.14]} raycast={noRay} />
        <mesh ref={(m) => void (rig.current.lobbyL = m)} geometry={BOX} material={liftMat.door} position={[-0.68, 1.4, 0.02]} scale={[1.35, 2.75, 0.04]} raycast={noRay} />
        <mesh ref={(m) => void (rig.current.lobbyR = m)} geometry={BOX} material={liftMat.door} position={[0.68, 1.4, 0.02]} scale={[1.35, 2.75, 0.04]} raycast={noRay} />
      </group>
    </group>
  );
}

/* ─────────────────────────────── the visit ─────────────────────────────── */

type Phase = 'approach' | 'lobby' | 'ride' | 'arrive' | 'done';
const WALK = 1.35;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function Visitor({ d, s, rig }: { d: District; s: Section; rig: React.MutableRefObject<Rig> }) {
  const { scene, actions, gait } = useCharacter(MICHELLE, 4242);
  const play = useAnimSwitch(actions);
  const person = useRef<THREE.Group>(null);
  const camera = useThree((st) => st.camera);
  const controls = useThree((st) => st.controls) as OrbitControlsImpl | null;
  const st = useRef({ phase: 'done' as Phase, t: 0, id: 0, rideFrom: 0, rideTo: 0, rideDur: 1 });
  const camPos = useMemo(() => new THREE.Vector3(), []);
  const camTarget = useMemo(() => new THREE.Vector3(), []);
  // building-local → world (the camera lives in world space)
  const toWorld = useMemo(() => new THREE.Matrix4().compose(new THREE.Vector3(d.position[0], 0, d.position[1]), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.rotationY), new THREE.Vector3(1, 1, 1)), [d]);

  const doorZ = s.D / 2 - 0.35;
  // a few steps from the door: the site should open within ~2.5 s of the click
  const spawn = useMemo(() => new THREE.Vector3(s.doorX, DB.base, s.D / 2 + 2.4), [s]);
  const atDoor = doorZ + 0.9;
  const inside = doorZ - 0.6;

  const finish = (floor: number) => {
    const g = useCampus.getState();
    const f = floors[floor];
    g.endVisit();
    g.setFlying(false);
    g.setActiveFloor(floor);
    // open the site at the end of the ride, unless the person already opened something
    if (f.url && canEmbed(f.url) && !g.embed && g.activeFloor === floor) g.openEmbed({ url: f.url, title: `${d.name} · קומה ${f.number} · ${f.title}` });
    if (controls) {
      const y = levelY(f.number) + DB.floorH / 2;
      controls.target.set(0, y, s.front).applyMatrix4(toWorld);
      camera.position.set(9, y + 4, s.front + 27).applyMatrix4(toWorld);
      controls.enabled = true;
      controls.update();
    }
  };

  useFrame((_, rawDt) => {
    // real time, not frame-capped: on a slow device the visit keeps its length (~8 s)
    const dt = Math.min(rawDt, 0.5);
    const v = useCampus.getState().visit;
    const S = st.current;
    const p = person.current;
    const r = rig.current;
    if (!v || !p || floors[v.floor]?.district !== d.id) {
      if (p) p.visible = false;
      return;
    }
    if (v.id !== S.id) {
      S.id = v.id;
      S.phase = 'approach';
      S.t = 0;
      p.visible = true;
      p.position.copy(spawn);
      p.rotation.y = Math.PI; // facing the building (−z)
      if (r.cab) r.cab.position.y = DB.base;
      S.rideFrom = DB.base;
      S.rideTo = levelY(floors[v.floor].number);
      S.rideDur = 1.5 + Math.abs(S.rideTo - S.rideFrom) / 22;
      useCampus.getState().setFlying(true);
      if (controls) controls.enabled = false;
      camTarget.copy(controls?.target ?? new THREE.Vector3());
      camPos.copy(camera.position);
    }
    if (v.skip && S.phase !== 'done') {
      if (r.cab) r.cab.position.y = S.rideTo;
      S.phase = 'done';
      p.visible = false;
      finish(v.floor);
      return;
    }
    S.t += dt;
    const lobbyOpen = (k: number) => {
      if (r.lobbyL) r.lobbyL.position.x = -0.68 - k * 1.25;
      if (r.lobbyR) r.lobbyR.position.x = 0.68 + k * 1.25;
    };
    const cabOpen = (k: number) => {
      if (r.cabDoorL) r.cabDoorL.position.z = -0.55 - k * 1.0;
      if (r.cabDoorR) r.cabDoorR.position.z = 0.55 + k * 1.0;
    };
    const want = new THREE.Vector3();
    const look = new THREE.Vector3();

    switch (S.phase) {
      case 'approach': {
        play('walk', 0.3, WALK / gait.walk);
        p.position.z -= WALK * dt;
        lobbyOpen(Math.min(1, Math.max(0, (doorZ + 3 - p.position.z) / 1.5)));
        if (p.position.z <= atDoor) {
          S.phase = 'lobby';
          S.t = 0;
        }
        look.set(s.doorX, 1.6, p.position.z - 1);
        want.set(s.doorX + 9, 5, p.position.z + 13);
        break;
      }
      case 'lobby': {
        play('walk', 0.3, WALK / gait.walk);
        p.position.z -= WALK * dt;
        if (p.position.z <= inside) {
          // through the doors: open the site now (the lift ride is not worth the wait)
          if (r.cab) r.cab.position.y = S.rideTo;
          S.phase = 'done';
          p.visible = false;
          finish(v.floor);
          return;
        }
        look.set(s.doorX, 1.8, doorZ);
        want.set(s.doorX + 9, 5.5, doorZ + 13);
        break;
      }
      case 'ride': {
        play('idle', 0.4);
        lobbyOpen(Math.max(0, 1 - S.t * 1.5));
        const k = ease(Math.min(1, S.t / S.rideDur));
        const y = S.rideFrom + (S.rideTo - S.rideFrom) * k;
        if (r.cab) r.cab.position.y = y;
        p.position.set(s.liftX + 0.3, y + 0.1, 0);
        if (S.t >= S.rideDur + 0.3) {
          S.phase = 'arrive';
          S.t = 0;
        }
        look.set(s.liftX - 1, y + 1.4, 0);
        want.set(s.liftX + 15, y + 5, 19);
        break;
      }
      case 'arrive': {
        const y = S.rideTo;
        cabOpen(Math.min(1, S.t / 0.6));
        if (S.t > 0.5) {
          play('walk', 0.3, WALK / gait.walk);
          p.position.x -= WALK * dt;
        }
        look.set(s.liftX - 2, y + 1.5, 0);
        want.set(s.liftX + 11, y + 3.5, 15);
        if (p.position.x <= s.W / 2 - 1.4) {
          p.visible = false;
          if (S.t > 2.6) {
            cabOpen(0);
            S.phase = 'done';
            finish(v.floor);
            return;
          }
        }
        break;
      }
      case 'done':
        return;
    }
    look.applyMatrix4(toWorld);
    want.applyMatrix4(toWorld);
    const k = 1 - Math.exp(-dt * 2.6);
    camTarget.lerp(look, k);
    camPos.lerp(want, k);
    camera.position.copy(camPos);
    if (controls) {
      controls.target.copy(camTarget);
      controls.update();
    } else {
      camera.lookAt(camTarget);
    }
  });

  return (
    <group ref={person} visible={false}>
      <primitive object={scene} />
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
  const rig = useRef<Rig>({ cab: null, cabDoorL: null, cabDoorR: null, lobbyL: null, lobbyR: null });

  return (
    <group position={[d.position[0], 0, d.position[1]]} rotation={[0, d.rotationY, 0]}>
      <Lot kit={kit} s={s} />
      <Lobby kit={kit} s={s} />
      <Body kit={kit} s={s} d={d} />
      <Roof kit={kit} s={s} d={d} />
      <Labels s={s} d={d} />
      <FloorInteraction s={s} d={d} />
      <Lift kit={kit} s={s} rig={rig} />
      {visiting && (
        <Suspense fallback={null}>
          <Visitor d={d} s={s} rig={rig} />
        </Suspense>
      )}
    </group>
  );
}
