'use client';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shotUrl, type useShots } from '@/lib/shots';
import { DOOR, DOOR_OPEN, H, HOUSE, NV, rng, selectVilla, streetName, useVillage, VILLAS, type Villa } from './layout';
import { dimmed, glowing, litWindows, numberBoxes } from './night';
import { gateSign, useCanvasTexture, useShotTexture } from './tex';

type Shots = ReturnType<typeof useShots>;

/* ───────────── shared geometry and materials (all in the villa frame) ───────────── */

export function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
const merge = (gs: THREE.BufferGeometry[]) => {
  const m = mergeGeometries(gs)!;
  for (const g of gs) g.dispose();
  m.computeBoundingSphere();
  return m;
};

export const MAT = {
  plaster: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86 }),
  trim: new THREE.MeshStandardMaterial({ color: '#2f343c', roughness: 0.55, metalness: 0.35 }),
  wood: new THREE.MeshStandardMaterial({ color: '#9a6a43', roughness: 0.7 }),
  window: litWindows(new THREE.MeshStandardMaterial({ color: '#1c2a3a', roughness: 0.06, metalness: 0.9, envMapIntensity: 1.6 }), 0.68, 1.25),
  rail: new THREE.MeshStandardMaterial({ color: '#cfe3f0', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.32, depthWrite: false }),
  stone: new THREE.MeshStandardMaterial({ color: '#d6d0c4', roughness: 0.9 }),
  accent: glowing(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, emissive: '#ffffff' }), 0.25, 0.1),
};

/** Where the upper floor sits, by villa style: left, right, or the full width set back. */
const STYLES = [
  { up: [-6, 1, -7, -0.5], panel: [-2.5, -0.5] },
  { up: [-1, 6, -7, -0.5], panel: [2.5, -0.5] },
  { up: [-5, 5, -7, -2.2], panel: [0, -2.2] },
] as const;
export const PANEL = { w: 4.4, h: 2.75, y: H + 1.72 };
export const styleOf = (v: Villa) => v.i % 3;

function shellParts(style: number) {
  const { up } = STYLES[style];
  const [ux0, ux1, uz0, uz1] = up;
  const U0 = H + 0.25;
  const U1 = H + 3.15;
  const [px] = STYLES[style].panel;
  const plaster = merge([box(HOUSE.x0, HOUSE.x1, 0, H, HOUSE.z0, HOUSE.z1), box(ux0, ux1, U0, U1, uz0, uz1)]);
  const trim = merge([
    box(-6.4, 6.4, H, U0, -7.4, 1.9), // ground floor roof, the terrace
    box(ux0 - 0.3, ux1 + 0.3, U1, U1 + 0.22, uz0 - 0.3, uz1 + 0.3),
    box(-6.06, 6.06, 0, 0.22, -7.06, 1.56), // plinth
    box(DOOR.x - DOOR.w / 2, DOOR.x + DOOR.w / 2, 0, DOOR.h, HOUSE.z1, HOUSE.z1 + 0.01), // the dark doorway behind the door
    box(1.9, 4.1, 2.45, 2.6, HOUSE.z1, 2.7), // a canopy over the door
    box(px - 2.35, px + 2.35, U0 + 0.05, U1 - 0.05, uz1, uz1 + 0.07), // the picture's frame
    // window frames: sills
    box(-5.7, -0.3, 0.2, 0.3, HOUSE.z1, HOUSE.z1 + 0.12),
    box(4.1, 5.7, 0.8, 0.9, HOUSE.z1, HOUSE.z1 + 0.12),
  ]);
  const win = numberBoxes(merge([
    box(-5.6, -0.4, 0.3, 2.95, HOUSE.z1, HOUSE.z1 + 0.05), // the living room's glass front
    box(4.2, 5.6, 0.9, 2.6, HOUSE.z1, HOUSE.z1 + 0.05),
    box(6, 6.05, 0.9, 2.6, -5.5, -3.5),
    box(6, 6.05, 0.9, 2.6, -1.5, 0.5),
    box(-6.05, -6, 0.9, 2.6, -5.5, -1),
    box(-4.5, -1.5, 0.9, 2.6, -7.05, -7),
    box(1.5, 4.5, 0.9, 2.6, -7.05, -7),
    box(ux0 - 0.05, ux0, U0 + 0.6, U1 - 0.5, uz0 + 1, uz1 - 1),
    box(ux1, ux1 + 0.05, U0 + 0.6, U1 - 0.5, uz0 + 1, uz1 - 1),
  ]), 24);
  const wood = merge([box(-0.4, 0.4, 0, H, HOUSE.z1, HOUSE.z1 + 0.08), box(ux0 + 0.2, ux1 - 0.2, U1 - 0.45, U1 - 0.05, uz1, uz1 + 0.06)]);
  // glass railing around the roof terrace, and the coloured fascia that tells the tower
  const rail = merge([box(-6.3, 6.3, U0, U0 + 1, 1.83, 1.88), box(6.25, 6.3, U0, U0 + 1, -7.3, 1.88), box(-6.3, -6.25, U0, U0 + 1, -7.3, 1.88)]);
  const accent = merge([box(-6.42, 6.42, H + 0.04, H + 0.2, 1.9, 1.96), box(ux0 - 0.32, ux1 + 0.32, U1 + 0.02, U1 + 0.2, uz1 + 0.3, uz1 + 0.34)]);
  return { plaster, trim, win, wood, rail, accent };
}

const WALL_TINTS = ['#f4f1ea', '#ebe4d6', '#e6e8ea', '#f2ece4', '#dfe3e0'];
const DOOR_GEO = box(0, DOOR.w, 0, DOOR.h, 0, 0.07);

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const yAxis = new THREE.Vector3(0, 1, 0);
const one = new THREE.Vector3(1, 1, 1);
const zero = new THREE.Vector3(0, 0, 0);
export function villaMatrix(v: Villa, out = new THREE.Matrix4()) {
  q.setFromAxisAngle(yAxis, v.ry);
  return out.compose(new THREE.Vector3(v.x, 0, v.z), q, one);
}

/** One style's villas, instanced: six draw calls for all of them. The open villa's shell is hidden. */
function Shells({ style }: { style: number }) {
  const parts = useMemo(() => shellParts(style), [style]);
  const list = useMemo(() => VILLAS.filter((v) => styleOf(v) === style), [style]);
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const selected = useVillage((s) => s.selected);
  useLayoutEffect(() => {
    const r = rng(77);
    refs.current.forEach((m, k) => {
      if (!m) return;
      list.forEach((v, n) => {
        if (v.i === selected) m.setMatrixAt(n, m4.compose(zero, q.identity(), zero));
        else m.setMatrixAt(n, villaMatrix(v, m4));
        if (k === 0) m.setColorAt(n, new THREE.Color(WALL_TINTS[Math.floor(r() * WALL_TINTS.length)]));
        if (k === 5) m.setColorAt(n, new THREE.Color(v.site.color));
      });
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    });
  }, [list, selected]);
  const geos = [parts.plaster, parts.trim, parts.win, parts.wood, parts.rail, parts.accent];
  const mats = [MAT.plaster, MAT.trim, MAT.window, MAT.wood, MAT.rail, MAT.accent];
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.instanceId !== undefined) selectVilla(list[e.instanceId].i);
  };
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId === undefined) return;
    useVillage.setState({ hovered: list[e.instanceId].i });
    document.body.style.cursor = 'pointer';
  };
  const out = () => {
    useVillage.setState({ hovered: null });
    document.body.style.cursor = '';
  };
  return (
    <>
      {geos.map((g, k) => (
        <instancedMesh
          key={k}
          ref={(m) => void (refs.current[k] = m)}
          args={[g, mats[k], list.length]}
          castShadow={k !== 4}
          receiveShadow
          onClick={k === 0 ? click : undefined}
          onPointerMove={k === 0 ? over : undefined}
          onPointerOut={k === 0 ? out : undefined}
          raycast={k === 0 ? undefined : () => null}
        />
      ))}
    </>
  );
}

/** Every front door, instanced; a door swings open while someone goes in or out. */
function Doors() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const open = useMemo(() => new Float32Array(NV), []);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    VILLAS.forEach((v) => m.setColorAt(v.i, new THREE.Color(v.site.color).lerp(new THREE.Color('#3b2a1e'), 0.35)));
    m.instanceColor!.needsUpdate = true;
  }, []);
  const hinge = useMemo(() => new THREE.Matrix4(), []);
  const rot = useMemo(() => new THREE.Matrix4(), []);
  useFrame((st, dt) => {
    const m = ref.current;
    if (!m) return;
    const t = st.clock.elapsedTime;
    const sel = useVillage.getState().selected;
    for (const v of VILLAS) {
      const want = t - DOOR_OPEN[v.i] < 2.6 ? 1 : 0;
      open[v.i] += (want - open[v.i]) * Math.min(1, dt * 4);
      if (v.i === sel) m.setMatrixAt(v.i, m4.compose(zero, q.identity(), zero));
      else {
        villaMatrix(v, m4);
        hinge.makeTranslation(DOOR.x - DOOR.w / 2, 0, HOUSE.z1 + 0.01);
        rot.makeRotationY(-open[v.i] * 1.35);
        m.setMatrixAt(v.i, m4.multiply(hinge).multiply(rot));
      }
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[DOOR_GEO, undefined, NV]} castShadow raycast={() => null}>
      <meshStandardMaterial roughness={0.5} />
    </instancedMesh>
  );
}

/* ───────────── per villa: the picture on the front and the sign at the gate ───────────── */

const panelGeo = new THREE.PlaneGeometry(PANEL.w, PANEL.h);
const signGeo = new THREE.PlaneGeometry(2.3, 0.674);
const roofGeo = new THREE.PlaneGeometry(6.4, 1.875);

function Front({ v, shots }: { v: Villa; shots: Shots }) {
  const tex = useShotTexture(v.site, shotUrl(shots, v.site.key));
  const line = `${streetName(v)} ${v.no}`;
  const sign = useCanvasTexture(() => gateSign(v.site.name, line, v.site.color), [v.site.name, line, v.site.color]);
  const matrix = useMemo(() => villaMatrix(v), [v]);
  const st = STYLES[styleOf(v)];
  const roof = useMemo(() => {
    // the name on the roof, readable from the entrance (the south) whichever way the villa faces
    const c = st.up;
    const p = new THREE.Vector3((c[0] + c[1]) / 2, H + 3.4, (c[2] + c[3]) / 2).applyMatrix4(matrix);
    return p;
  }, [matrix, st]);
  const selected = useVillage((s) => s.selected === v.i);
  if (selected) return null;
  return (
    <>
      <group matrixAutoUpdate={false} matrix={matrix}>
        <mesh geometry={panelGeo} position={[st.panel[0], PANEL.y, st.panel[1] + 0.075]}>
          <meshBasicMaterial key={tex?.uuid ?? 'none'} map={tex} ref={tex ? dimmed(0.7) : undefined} color={tex ? '#ffffff' : '#111827'} toneMapped={false} />
        </mesh>
        {sign && (
          <mesh geometry={signGeo} position={[5.2, 0.62, 8.92]}>
            <meshBasicMaterial ref={dimmed(0.6)} map={sign} toneMapped={false} />
          </mesh>
        )}
      </group>
      {sign && (
        <mesh geometry={roofGeo} position={roof} rotation={[-Math.PI / 2, 0, 0]}>
          <meshBasicMaterial ref={dimmed(0.5)} map={sign} toneMapped={false} />
        </mesh>
      )}
    </>
  );
}

/** A glowing outline around the lot you point at (or have chosen). */
function LotMarks() {
  const hovered = useVillage((s) => s.hovered);
  const selected = useVillage((s) => s.selected);
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-7.6, -9.1);
    s.lineTo(7.6, -9.1);
    s.lineTo(7.6, 9.1);
    s.lineTo(-7.6, 9.1);
    s.lineTo(-7.6, -9.1);
    const hole = new THREE.Path();
    hole.moveTo(-7.2, -8.7);
    hole.lineTo(-7.2, 8.7);
    hole.lineTo(7.2, 8.7);
    hole.lineTo(7.2, -8.7);
    hole.lineTo(-7.2, -8.7);
    s.holes.push(hole);
    const g = new THREE.ShapeGeometry(s);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const ref = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((st) => {
    if (ref.current) ref.current.opacity = 0.65 + Math.sin(st.clock.elapsedTime * 3) * 0.25;
  });
  const tag = hovered !== null && hovered !== selected ? VILLAS[hovered] : null;
  return (
    <>
      {tag && (
        // the name of the villa under the pointer, readable from any height
        <Html position={[tag.x, 9, tag.z]} center zIndexRange={[25, 20]} style={{ pointerEvents: 'none' }}>
          <div dir="rtl" className="whitespace-nowrap rounded-lg border bg-slate-950/90 px-3 py-1.5 text-center text-sm font-bold text-white shadow-xl" style={{ borderColor: tag.site.color }}>
            {tag.site.name}
            <div className="text-xs font-normal text-slate-300">
              {streetName(tag)} {tag.no} · לחץ להיכנס
            </div>
          </div>
        </Html>
      )}
      {[hovered, selected].map((i, k) =>
        i === null || (k === 0 && i === selected) ? null : (
          <mesh key={k} geometry={geo} position={[VILLAS[i].x, 0.06, VILLAS[i].z]} rotation={[0, VILLAS[i].ry, 0]}>
            <meshBasicMaterial ref={k ? ref : undefined} color={k ? [2.2, 1.8, 0.5] : [1.2, 1.6, 2.4]} toneMapped={false} transparent opacity={0.8} />
          </mesh>
        ),
      )}
    </>
  );
}

export default function Villas({ shots }: { shots: Shots }) {
  useEffect(() => () => void (document.body.style.cursor = ''), []);
  return (
    <group>
      {STYLES.map((_, k) => (
        <Shells key={k} style={k} />
      ))}
      <Doors />
      {VILLAS.map((v) => (
        <Front key={v.i} v={v} shots={shots} />
      ))}
      <LotMarks />
    </group>
  );
}
