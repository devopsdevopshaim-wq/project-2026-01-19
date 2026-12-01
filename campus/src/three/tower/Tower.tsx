'use client';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { TOWER, TOWER_TOP, canEmbed, floorY, floors } from '@/data/floors';
import { useCampus } from '@/store/useCampus';
import type { BuildingKit } from '../materials';
import { beamMaterial } from '../materials';
import { FONT_BOLD, FONT_MEDIUM } from '../shared';
import { MICHELLE, useAnimSwitch, useCharacter } from '../world/People';

/**
 * The SPIDER tower: one floor per project in SPIDER, grouped by category.
 * Hover a floor to highlight it, click to send a person in: they walk from the plaza
 * through the lobby door, ride the external glass lift to the floor, walk in, and the
 * site opens. Everything is in the SPIDER building's local space (front = +z).
 */

const noRay = () => null;
const N = floors.length;
const H = N * TOWER.floorH;
const Y0 = TOWER.baseY;
const TW = TOWER.width;
const TD = TOWER.depth;
const Z0 = TOWER.z;
const FRONT_Z = Z0 + TD / 2;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPHERE = new THREE.SphereGeometry(0.5, 20, 12);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
const CONE = new THREE.CylinderGeometry(0.08, 0.5, 1, 8);
const OPEN_CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 32, 1, true);
const tmp = new THREE.Object3D();

function useInstances(ref: React.RefObject<THREE.InstancedMesh | null>, items: { p: [number, number, number]; s: [number, number, number]; c?: string }[]) {
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const col = new THREE.Color();
    items.forEach((it, i) => {
      tmp.position.set(...it.p);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.set(...it.s);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
      if (it.c) m.setColorAt(i, col.set(it.c).multiplyScalar(2.2));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [ref, items]);
}

/* ─────────────────────────────── the building ─────────────────────────────── */

function Floors({ kit }: { kit: BuildingKit }) {
  const slabs = useRef<THREE.InstancedMesh>(null);
  const bands = useRef<THREE.InstancedMesh>(null);
  const mullions = useRef<THREE.InstancedMesh>(null);
  const bandMat = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true }), []);
  useEffect(() => () => bandMat.dispose(), [bandMat]);

  const slabItems = useMemo(
    () => Array.from({ length: N + 1 }, (_, i) => ({ p: [0, Y0 + i * TOWER.floorH, Z0] as [number, number, number], s: [TW + 0.14, 0.22, TD + 0.14] as [number, number, number] })),
    [],
  );
  // a band in the category colour along the front and both sides of every floor
  const bandItems = useMemo(
    () =>
      floors.flatMap((f) => {
        const y = floorY(f.index) + 0.32;
        return [
          { p: [0, y, FRONT_Z + 0.06] as [number, number, number], s: [TW - 0.4, 0.1, 0.04] as [number, number, number], c: f.color },
          { p: [TW / 2 + 0.06, y, Z0] as [number, number, number], s: [0.04, 0.1, TD - 0.4] as [number, number, number], c: f.color },
          { p: [-TW / 2 - 0.06, y, Z0] as [number, number, number], s: [0.04, 0.1, TD - 0.4] as [number, number, number], c: f.color },
        ];
      }),
    [],
  );
  const mullionItems = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number] }[] = [];
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const x = -TW / 2 + (i * TW) / n;
      out.push({ p: [x, Y0 + H / 2, FRONT_Z + 0.03], s: [0.08, H, 0.12] }, { p: [x, Y0 + H / 2, Z0 - TD / 2 - 0.03], s: [0.08, H, 0.12] });
    }
    for (let i = 1; i < 6; i++) {
      const z = Z0 - TD / 2 + (i * TD) / 6;
      out.push({ p: [TW / 2 + 0.03, Y0 + H / 2, z], s: [0.12, H, 0.08] }, { p: [-TW / 2 - 0.03, Y0 + H / 2, z], s: [0.12, H, 0.08] });
    }
    return out;
  }, []);
  useInstances(slabs, slabItems);
  useInstances(bands, bandItems);
  useInstances(mullions, mullionItems);

  useFrame(() => {
    // follow the building's fade (cutaway / dimming) like the rest of the shell
    bandMat.opacity = kit.accent.opacity;
  });

  return (
    <group>
      <mesh geometry={BOX} material={kit.interior} position={[0, Y0 + H / 2, Z0]} scale={[TW - 0.5, H, TD - 0.5]} castShadow raycast={noRay} />
      <mesh geometry={BOX} material={kit.glass} position={[0, Y0 + H / 2, Z0]} scale={[TW, H, TD]} raycast={noRay} />
      <instancedMesh ref={slabs} args={[BOX, kit.facade, slabItems.length]} castShadow receiveShadow raycast={noRay} />
      <instancedMesh ref={bands} args={[BOX, bandMat, bandItems.length]} raycast={noRay} />
      <instancedMesh ref={mullions} args={[BOX, kit.alu, mullionItems.length]} raycast={noRay} />
    </group>
  );
}

/** Floor number + project name on the façade, and the category name where each group starts. */
function Labels({ kit }: { kit: BuildingKit }) {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    if (group.current) group.current.visible = kit.facade.opacity > 0.6;
  });
  const starts = useMemo(() => floors.filter((f, i) => i === 0 || floors[i - 1].category !== f.category), []);
  return (
    <group ref={group}>
      {floors.map((f) => (
        <Text
          key={f.id}
          font={FONT_BOLD}
          fontSize={0.62}
          direction="rtl"
          anchorX="right"
          anchorY="middle"
          maxWidth={TW * 0.62}
          whiteSpace="nowrap"
          clipRect={[-TW * 0.62, -1, 0, 1]}
          position={[TW / 2 - 0.6, floorY(f.index) + TOWER.floorH / 2 + 0.1, FRONT_Z + 0.1]}
          color={f.url ? '#f8fafc' : '#94a3b8'}
          outlineWidth={0.03}
          outlineColor="#020617"
          raycast={noRay}
        >
          {`${f.number}  ${f.title}`}
        </Text>
      ))}
      {starts.map((f) => (
        <Text
          key={`c-${f.category}`}
          font={FONT_MEDIUM}
          fontSize={0.5}
          direction="rtl"
          anchorX="left"
          anchorY="middle"
          position={[-TW / 2 + 0.6, floorY(f.index) + TOWER.floorH / 2 + 0.1, FRONT_Z + 0.1]}
          color={f.color}
          outlineWidth={0.025}
          outlineColor="#020617"
          raycast={noRay}
        >
          {f.categoryName}
        </Text>
      ))}
    </group>
  );
}

/** Invisible per-floor hit volumes (one instanced mesh) + the hover/active highlight. */
function FloorInteraction() {
  const hit = useRef<THREE.InstancedMesh>(null);
  const hl = useRef<THREE.Mesh>(null);
  const hlMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false }), []);
  const items = useMemo(
    () => floors.map((f) => ({ p: [0, floorY(f.index) + TOWER.floorH / 2, Z0] as [number, number, number], s: [TW + 0.8, TOWER.floorH, TD + 0.8] as [number, number, number] })),
    [],
  );
  useInstances(hit, items);
  const col = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }) => {
    const s = useCampus.getState();
    const i = s.visit ? s.visit.floor : (s.hoveredFloor ?? s.activeFloor);
    const m = hl.current;
    if (!m) return;
    m.visible = i !== null && !s.buildingId;
    if (i === null) return;
    m.position.y = floorY(i) + TOWER.floorH / 2;
    col.set(floors[i].color).multiplyScalar(s.visit ? 1.6 + Math.sin(clock.elapsedTime * 6) * 0.6 : 1.4);
    hlMat.color.copy(col);
    hlMat.opacity = s.hoveredFloor === i ? 0.28 : 0.2;
  });

  const blocked = () => {
    const s = useCampus.getState();
    return !!s.buildingId || !!s.visit || s.flying;
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (blocked() || e.instanceId === undefined) return;
    if (useCampus.getState().hoveredFloor !== e.instanceId) useCampus.getState().setHoveredFloor(e.instanceId);
    document.body.style.cursor = 'pointer';
  };
  const onOut = () => {
    useCampus.getState().setHoveredFloor(null);
    document.body.style.cursor = '';
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (blocked() || e.instanceId === undefined) return;
    document.body.style.cursor = '';
    useCampus.getState().startVisit(e.instanceId);
  };

  return (
    <group>
      <instancedMesh ref={hit} args={[BOX, undefined, items.length]} visible={false} onPointerMove={onMove} onPointerOut={onOut} onClick={onClick} />
      <mesh ref={hl} geometry={BOX} material={hlMat} position={[0, 0, Z0]} scale={[TW + 0.5, TOWER.floorH - 0.25, TD + 0.5]} visible={false} raycast={noRay} />
    </group>
  );
}

/** Crown, helipad, orbiting rings and the data beam. */
function Crown({ kit, color }: { kit: BuildingKit; color: string }) {
  const rings = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const g = rings.current;
    if (!g) return;
    g.children.forEach((c, i) => (c.children[0].rotation.y += dt * (i % 2 ? -0.2 : 0.3)));
  });
  const top = TOWER_TOP;
  return (
    <group>
      <mesh geometry={BOX} material={kit.metal} position={[0, top + 0.5, Z0]} scale={[TW + 0.8, 1, TD + 0.8]} castShadow raycast={noRay} />
      <mesh geometry={BOX} material={kit.accent} position={[0, top + 1.02, Z0]} scale={[TW + 0.85, 0.08, TD + 0.85]} raycast={noRay} />
      {/* rooftop helipad */}
      <mesh geometry={CYL} material={kit.metal} position={[-2.5, top + 1.1, Z0]} scale={[6, 0.16, 6]} raycast={noRay} />
      <mesh material={kit.accent} position={[-2.5, top + 1.2, Z0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRay}>
        <ringGeometry args={[2.55, 2.7, 48]} />
      </mesh>
      <mesh geometry={CONE} material={kit.metal} position={[3.6, top + 4, Z0]} scale={[4, 6, 4]} castShadow raycast={noRay} />
      <mesh geometry={CYL} material={kit.alu} position={[3.6, top + 11, Z0]} scale={[0.3, 9, 0.3]} raycast={noRay} />
      <mesh geometry={SPHERE} material={kit.accent} position={[3.6, top + 15.8, Z0]} scale={1} raycast={noRay} />
      <mesh geometry={OPEN_CYL} material={beamMaterial(color)} position={[3.6, top + 15.8 + 45, Z0]} scale={[0.7, 90, 0.7]} raycast={noRay} />
      <group ref={rings}>
        {[0.22, 0.5, 0.78].map((k, i) => (
          <group key={k} position={[0, Y0 + H * k, Z0]}>
            <group rotation={[i === 1 ? -0.12 : 0.1, 0, 0]}>
              <mesh material={kit.accent} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
                <torusGeometry args={[TW * 0.82, 0.14, 8, 160]} />
              </mesh>
            </group>
          </group>
        ))}
      </group>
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

function Lift({ kit, rig, podiumDepth }: { kit: BuildingKit; rig: React.MutableRefObject<Rig>; podiumDepth: number }) {
  const shaftH = TOWER_TOP - Y0 + 3;
  const doorZ = podiumDepth / 2 + 0.06;
  return (
    <group>
      {/* glass shaft on the tower's side, with four steel corner posts */}
      <mesh geometry={BOX} material={kit.glass} position={[TOWER.liftX, Y0 + shaftH / 2, TOWER.liftZ]} scale={[2.8, shaftH, 2.8]} raycast={noRay} />
      {[
        [1.4, 1.4],
        [-1.4, 1.4],
        [1.4, -1.4],
        [-1.4, -1.4],
      ].map(([x, z], i) => (
        <mesh key={i} geometry={BOX} material={liftMat.frame} position={[TOWER.liftX + x, Y0 + shaftH / 2, TOWER.liftZ + z]} scale={[0.14, shaftH, 0.14]} castShadow raycast={noRay} />
      ))}
      {/* the cab (its floor is at the group's origin), doors facing the tower (−x) */}
      <group ref={(g) => void (rig.current.cab = g)} position={[TOWER.liftX, Y0, TOWER.liftZ]}>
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
      {/* lobby entrance in the podium façade: canopy, frame and two sliding glass panels */}
      <group position={[TOWER.doorX, 0.3, doorZ]}>
        <mesh geometry={BOX} material={kit.facade} position={[0, 3.2, 0.9]} scale={[3.6, 0.2, 2]} castShadow raycast={noRay} />
        <mesh geometry={BOX} material={kit.accent} position={[0, 3.08, 1.88]} scale={[3.6, 0.05, 0.05]} raycast={noRay} />
        <mesh geometry={BOX} material={liftMat.frame} position={[0, 2.75, 0.02]} scale={[2.8, 0.12, 0.12]} raycast={noRay} />
        <mesh geometry={BOX} material={liftMat.frame} position={[1.4, 1.4, 0.02]} scale={[0.12, 2.8, 0.12]} raycast={noRay} />
        <mesh geometry={BOX} material={liftMat.frame} position={[-1.4, 1.4, 0.02]} scale={[0.12, 2.8, 0.12]} raycast={noRay} />
        <mesh ref={(m) => void (rig.current.lobbyL = m)} geometry={BOX} material={liftMat.door} position={[-0.65, 1.35, 0.05]} scale={[1.3, 2.7, 0.04]} raycast={noRay} />
        <mesh ref={(m) => void (rig.current.lobbyR = m)} geometry={BOX} material={liftMat.door} position={[0.65, 1.35, 0.05]} scale={[1.3, 2.7, 0.04]} raycast={noRay} />
      </group>
    </group>
  );
}

/* ─────────────────────────────── the visit ─────────────────────────────── */

type Phase = 'approach' | 'lobby' | 'ride' | 'arrive' | 'done';
const WALK = 1.35;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function Visitor({ rig, podiumDepth }: { rig: React.MutableRefObject<Rig>; podiumDepth: number }) {
  const { scene, actions } = useCharacter(MICHELLE, 4242);
  const play = useAnimSwitch(actions);
  const person = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const st = useRef({ phase: 'done' as Phase, t: 0, id: 0, rideFrom: 0, rideTo: 0, rideDur: 1 });
  const camPos = useMemo(() => new THREE.Vector3(), []);
  const camTarget = useMemo(() => new THREE.Vector3(), []);

  const doorZ = podiumDepth / 2;
  const spawn = useMemo(() => new THREE.Vector3(TOWER.doorX, 0.14, doorZ + 3.4), [doorZ]);
  const atDoor = doorZ + 0.9;
  const inside = doorZ - 1.4;

  const finish = (floor: number) => {
    const s = useCampus.getState();
    const f = floors[floor];
    s.endVisit();
    s.setFlying(false);
    s.setActiveFloor(floor);
    // open the site at the end of the ride, unless the person already opened something
    if (f.url && canEmbed(f.url) && !s.embed && s.activeFloor === floor) s.openEmbed({ url: f.url, title: `קומה ${f.number} · ${f.title}` });
    if (controls) {
      // leave the camera facing the floor the person went into
      const y = floorY(floor) + TOWER.floorH / 2;
      controls.target.set(0, y, FRONT_Z);
      camera.position.set(9, y + 4, FRONT_Z + 27);
      controls.enabled = true;
      controls.update();
    }
  };

  useFrame((_, rawDt) => {
    // real time, not frame-capped: on a slow device the visit keeps its length (~8 s)
    const dt = Math.min(rawDt, 0.5);
    const v = useCampus.getState().visit;
    const s = st.current;
    const p = person.current;
    const r = rig.current;
    if (!v || !p) {
      if (p) p.visible = false;
      return;
    }
    // a new visit: reset the choreography
    if (v.id !== s.id) {
      s.id = v.id;
      s.phase = 'approach';
      s.t = 0;
      p.visible = true;
      p.position.copy(spawn);
      p.rotation.y = Math.PI; // facing the tower (−z)
      if (r.cab) r.cab.position.y = 0.3;
      s.rideFrom = 0.3;
      s.rideTo = floorY(v.floor);
      s.rideDur = 1.5 + Math.abs(s.rideTo - s.rideFrom) / 45;
      useCampus.getState().setFlying(true);
      if (controls) controls.enabled = false;
      camTarget.copy(controls?.target ?? new THREE.Vector3());
      camPos.copy(camera.position);
    }
    if (v.skip && s.phase !== 'done') {
      if (r.cab) r.cab.position.y = s.rideTo;
      s.phase = 'done';
      p.visible = false;
      finish(v.floor);
      return;
    }
    s.t += dt;
    const lobbyOpen = (k: number) => {
      if (r.lobbyL) r.lobbyL.position.x = -0.65 - k * 1.2;
      if (r.lobbyR) r.lobbyR.position.x = 0.65 + k * 1.2;
    };
    const cabOpen = (k: number) => {
      if (r.cabDoorL) r.cabDoorL.position.z = -0.55 - k * 1.0;
      if (r.cabDoorR) r.cabDoorR.position.z = 0.55 + k * 1.0;
    };
    const want = new THREE.Vector3();
    const look = new THREE.Vector3();

    switch (s.phase) {
      case 'approach': {
        play('walk', 0.3, 1);
        p.position.z -= WALK * dt;
        lobbyOpen(Math.min(1, Math.max(0, (doorZ + 3 - p.position.z) / 1.5)));
        if (p.position.z <= atDoor) {
          s.phase = 'lobby';
          s.t = 0;
        }
        look.set(TOWER.doorX, 1.4, p.position.z - 1);
        want.set(TOWER.doorX + 9, 4.5, p.position.z + 12);
        break;
      }
      case 'lobby': {
        play('walk', 0.3, 1);
        p.position.z -= WALK * dt;
        if (p.position.z <= inside) {
          // inside the podium: out of sight, step into the cab
          lobbyOpen(Math.max(0, 1 - s.t));
          s.phase = 'ride';
          s.t = 0;
          p.rotation.y = -Math.PI / 2; // face the cab doors (−x, towards the tower)
        }
        look.set(TOWER.doorX, 1.6, doorZ);
        want.set(TOWER.doorX + 9, 5, doorZ + 12);
        break;
      }
      case 'ride': {
        play('idle', 0.4);
        lobbyOpen(Math.max(0, 1 - s.t * 1.5));
        const k = ease(Math.min(1, s.t / s.rideDur));
        const y = s.rideFrom + (s.rideTo - s.rideFrom) * k;
        if (r.cab) r.cab.position.y = y;
        p.position.set(TOWER.liftX + 0.3, y + 0.1, TOWER.liftZ);
        if (s.t >= s.rideDur + 0.3) {
          s.phase = 'arrive';
          s.t = 0;
        }
        look.set(TOWER.liftX - 1, y + 1.4, TOWER.liftZ);
        want.set(TOWER.liftX + 15, y + 5, TOWER.liftZ + 19);
        break;
      }
      case 'arrive': {
        const y = s.rideTo;
        cabOpen(Math.min(1, s.t / 0.6));
        if (s.t > 0.5) {
          play('walk', 0.3, 1);
          p.position.x -= WALK * dt;
        }
        look.set(TOWER.liftX - 2, y + 1.5, TOWER.liftZ);
        want.set(TOWER.liftX + 11, y + 3.5, TOWER.liftZ + 15);
        // the person has walked through the glass into the floor
        if (p.position.x <= TW / 2 - 1.4) {
          p.visible = false;
          if (s.t > 2.6) {
            cabOpen(0);
            s.phase = 'done';
            finish(v.floor);
            return;
          }
        }
        break;
      }
      case 'done':
        return;
    }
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

export default function Tower({ kit, color, podiumDepth }: { kit: BuildingKit; color: string; podiumDepth: number }) {
  const rig = useRef<Rig>({ cab: null, cabDoorL: null, cabDoorR: null, lobbyL: null, lobbyR: null });
  return (
    <group>
      <Floors kit={kit} />
      <Labels kit={kit} />
      <FloorInteraction />
      <Crown kit={kit} color={color} />
      <Lift kit={kit} rig={rig} podiumDepth={podiumDepth} />
      <Suspense fallback={null}>
        <Visitor rig={rig} podiumDepth={podiumDepth} />
      </Suspense>
    </group>
  );
}
