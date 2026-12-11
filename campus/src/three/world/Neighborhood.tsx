'use client';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { BOULEVARD, DB, districts, forecourtLen, planterSpots, type District } from '@/data/districts';
import { useCampus } from '@/store/useCampus';
import { FONT_BOLD, FONT_MEDIUM, glow } from '../shared';
import SmartBuilding from '../district/SmartBuilding';
import { asphaltSet, normalFromHeight, paverSet } from './textures';
import { BLOCKS, CONNECTORS, CONNECTOR_W, OUTER, PITCH, PLAYGROUND, SHORE, connectorEnd, inLake, type Block } from './plan';
import { rng } from './site';
import { WX, addSnow } from './weather';

/**
 * Everything around the campus that makes it a neighbourhood: the SPIDER district's smart
 * buildings and their entrance plazas, the outer street and side streets, residential
 * blocks (lit windows at night, solar water heaters on the roofs), a football pitch and a
 * playground. Instanced or merged everywhere: a handful of draw calls for hundreds of parts.
 */

const noRay = () => null;
const tmp = new THREE.Object3D();
// yaw last: parts are tilted in their own frame, then turned to face the street
tmp.rotation.order = 'YXZ';
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
type It = { p: [number, number, number]; s: [number, number, number]; r?: number; rx?: number; rz?: number; c?: THREE.Color };

function Batch({ geometry = BOX, material, items, cast = true }: { geometry?: THREE.BufferGeometry; material: THREE.Material; items: It[]; cast?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    items.forEach((it, i) => {
      tmp.position.set(...it.p);
      tmp.rotation.set(it.rx ?? 0, it.r ?? 0, it.rz ?? 0);
      tmp.scale.set(...it.s);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
      if (it.c) m.setColorAt(i, it.c);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  if (!items.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={cast} receiveShadow raycast={noRay} />;
}

const M = {
  metal: new THREE.MeshStandardMaterial({ color: '#2a303b', roughness: 0.4, metalness: 0.8 }),
  white: new THREE.MeshStandardMaterial({ color: '#f1f1ee', roughness: 0.6 }),
  line: new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.7 }),
  kerb: new THREE.MeshStandardMaterial({ color: '#cfcac1', roughness: 0.9 }),
  tank: new THREE.MeshStandardMaterial({ color: '#e7e9ec', roughness: 0.35, metalness: 0.6 }),
  pv: new THREE.MeshPhysicalMaterial({ color: '#0f1e3a', roughness: 0.15, metalness: 0.6, clearcoat: 1 }),
  pitch: addSnow(new THREE.MeshStandardMaterial({ color: '#3f8f3a', roughness: 0.9 }), 0.9),
  rubber: new THREE.MeshStandardMaterial({ color: '#c2553b', roughness: 0.95 }),
  net: new THREE.MeshStandardMaterial({ color: '#dfe5ea', roughness: 0.8, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }),
};

function pbr(make: typeof paverSet, rx: number, ry: number, extra: THREE.MeshStandardMaterialParameters = {}) {
  const set = make();
  const map = set.map.clone();
  const normalMap = set.normalMap.clone();
  const roughnessMap = set.roughnessMap.clone();
  for (const t of [map, normalMap, roughnessMap]) {
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
  }
  return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, ...extra });
}

/* ─────────────────────────── district entrance plazas ─────────────────────────── */

/** One paved boulevard in front of the whole district, from the ring road to the buildings. */
function Boulevard() {
  const span = BOULEVARD.a1 - BOULEVARD.a0;
  const mat = useMemo(() => addSnow(pbr(paverSet, 70, 70, { color: '#ece5d9', roughness: 1 }), 0.8), []);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(() => {
    mat.roughness = 1 - WX.rain * 0.5;
    mat.color.setRGB(0.925 - WX.rain * 0.18, 0.898 - WX.rain * 0.18, 0.851 - WX.rain * 0.16, THREE.SRGBColorSpace);
  });
  return (
    <mesh material={mat} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={noRay}>
      <ringGeometry args={[BOULEVARD.r0, BOULEVARD.r1, Math.round(span * 120), 4, BOULEVARD.a0 - Math.PI / 2, span]} />
    </mesh>
  );
}

/** A district's entrance: a lit line to the door, planters and lamps on both sides, a name totem. */
function Forecourt({ d }: { d: District }) {
  const lit = useMemo(() => glow(d.color, 2.2), [d.color]);
  const live = d.floors.filter((f) => f.url).length;
  const items = useMemo(() => {
    const bollards: It[] = [];
    const planters: It[] = [];
    const lamps: It[] = [];
    const heads: It[] = [];
    planterSpots(d).forEach(([x, z], i) => {
      planters.push({ p: [x, 0.4, z], s: [1.6, 0.8, 1.6] });
      if (i % 4 < 2) {
        const lx = x * 0.8;
        lamps.push({ p: [lx, 2.2, z + 3], s: [0.12, 4.4, 0.12] });
        heads.push({ p: [lx, 4.45, z + 3], s: [0.35, 0.12, 0.35] });
      }
    });
    for (let x = -4; x <= 4; x += 2) bollards.push({ p: [d.width / 2 - 2.4 + x, 0.45, forecourtLen() - 0.8], s: [0.2, 0.9, 0.2] });
    return { bollards, planters, lamps, heads };
  }, [d]);
  const lampMat = useMemo(() => glow('#ffe7c2', 1.6), []);
  const [tx, tz] = planterSpots(d).slice(-2)[0];
  return (
    <group position={[d.position[0], 0, d.position[1]]} rotation={[0, d.rotationY, 0]}>
      {/* a lit line leads from the street to the door */}
      <mesh material={lit} position={[d.width / 2 - 2.4, 0.05, (d.depth / 2 + forecourtLen()) / 2]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRay}>
        <planeGeometry args={[0.18, forecourtLen() - d.depth / 2]} />
      </mesh>
      <Batch material={M.kerb} items={items.planters} />
      <Batch geometry={CYL} material={M.metal} items={items.bollards} />
      <Batch geometry={CYL} material={M.metal} items={items.lamps} />
      <Batch geometry={CYL} material={lampMat} items={items.heads} cast={false} />
      {/* totem at the street: building name, colour and how many sites it holds */}
      <group position={[tx + 0.4, 0, tz + 2.6]}>
        <mesh geometry={BOX} material={M.metal} position={[0, 2.1, 0]} scale={[2.4, 4.2, 0.45]} castShadow raycast={noRay} />
        <mesh geometry={BOX} material={lit} position={[0, 4.05, 0.24]} scale={[2.4, 0.12, 0.02]} raycast={noRay} />
        <Text font={FONT_BOLD} fontSize={0.36} maxWidth={2.1} textAlign="center" direction="rtl" anchorX="center" anchorY="middle" position={[0, 3.3, 0.24]} color="#f8fafc" raycast={noRay}>
          {d.name}
        </Text>
        <Text font={FONT_MEDIUM} fontSize={0.24} direction="rtl" anchorX="center" anchorY="middle" position={[0, 2.5, 0.24]} color={d.color} raycast={noRay}>
          {`${d.floors.length} קומות · ${live} אתרים באוויר`}
        </Text>
      </group>
    </group>
  );
}

/* ─────────────────────────── streets ─────────────────────────── */

function Streets() {
  const mats = useMemo(() => {
    const road = addSnow(pbr(asphaltSet, 60, 4, { roughness: 1 }), 0.4);
    const side = addSnow(pbr(asphaltSet, 2, 18, { roughness: 1 }), 0.4);
    return { road, side };
  }, []);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  // wet asphalt reflects in the rain
  useFrame(() => {
    for (const m of Object.values(mats)) {
      m.roughness = 1 - WX.rain * 0.55;
      m.color.setScalar(1 - WX.rain * 0.25);
    }
  });

  // the outer street, interrupted where the lakeside promenade runs
  const arcs = useMemo(() => {
    const out: [number, number][] = [];
    const n = 720;
    let start: number | null = null;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const ok = !inLake(Math.sin(a) * OUTER.r, Math.cos(a) * OUTER.r, SHORE.promOut + 6) && i < n;
      if (ok && start === null) start = a;
      if (!ok && start !== null) {
        out.push([start, a - start]);
        start = null;
      }
    }
    return out;
  }, []);

  const dashes = useMemo(() => {
    const out: It[] = [];
    for (const [a0, len] of arcs) {
      const n = Math.floor((len * OUTER.r) / 6);
      for (let i = 0; i < n; i++) {
        const a = a0 + (i + 0.5) * (len / n);
        out.push({ p: [Math.sin(a) * OUTER.r, 0.045, Math.cos(a) * OUTER.r], s: [0.14, 0.01, 2.6], r: a + Math.PI / 2 });
      }
    }
    for (const a of CONNECTORS) {
      for (let r = 80; r < connectorEnd(a) - 3; r += 6) out.push({ p: [Math.sin(a) * r, 0.045, Math.cos(a) * r], s: [0.12, 0.01, 2.4], r: a });
    }
    return out;
  }, [arcs]);

  const lights = useMemo(() => {
    const poles: It[] = [];
    const arms: It[] = [];
    const heads: It[] = [];
    const add = (x: number, z: number, face: number) => {
      poles.push({ p: [x, 3, z], s: [0.16, 6, 0.16] });
      arms.push({ p: [x + Math.sin(face) * 0.9, 6, z + Math.cos(face) * 0.9], s: [0.16, 0.12, 1.8], r: face });
      heads.push({ p: [x + Math.sin(face) * 1.4, 5.92, z + Math.cos(face) * 1.4], s: [0.14, 0.05, 1], r: face });
    };
    for (const [a0, len] of arcs) {
      const n = Math.floor((len * OUTER.r) / 24);
      for (let i = 0; i < n; i++) {
        const a = a0 + (i + 0.5) * (len / n);
        const r = OUTER.r + OUTER.w / 2 + 1;
        add(Math.sin(a) * r, Math.cos(a) * r, a + Math.PI);
      }
    }
    for (const a of CONNECTORS) {
      for (let r = 86; r < connectorEnd(a) - 4; r += 20) {
        const px = Math.cos(a) * (CONNECTOR_W / 2 + 0.9);
        const pz = -Math.sin(a) * (CONNECTOR_W / 2 + 0.9);
        add(Math.sin(a) * r + px, Math.cos(a) * r + pz, a - Math.PI / 2);
      }
    }
    return { poles, arms, heads };
  }, [arcs]);
  const night = useCampus((s) => s.timeOfDay === 'night');
  const lamp = useMemo(() => glow('#ffd9a0', night ? 3.4 : 1), [night]);

  return (
    <group>
      {arcs.map(([a0, len], i) => (
        <mesh key={i} material={mats.road} position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={noRay}>
          {/* laid flat, ringGeometry's theta θ maps to our angle a = θ + π/2 */}
          <ringGeometry args={[OUTER.r - OUTER.w / 2, OUTER.r + OUTER.w / 2, Math.max(8, Math.round(len * 90)), 1, a0 - Math.PI / 2, len]} />
        </mesh>
      ))}
      {CONNECTORS.map((a) => {
        const r0 = 77;
        const r1 = connectorEnd(a);
        const mid = (r0 + r1) / 2;
        return (
          <mesh key={a} material={mats.side} position={[Math.sin(a) * mid, 0.03, Math.cos(a) * mid]} rotation={[-Math.PI / 2, 0, a]} receiveShadow raycast={noRay}>
            <planeGeometry args={[CONNECTOR_W, r1 - r0]} />
          </mesh>
        );
      })}
      <Batch material={M.line} items={dashes} cast={false} />
      <Batch geometry={CYL} material={M.metal} items={lights.poles} />
      <Batch material={M.metal} items={lights.arms} />
      <Batch material={lamp} items={lights.heads} cast={false} />
    </group>
  );
}

/* ─────────────────────────── residential blocks ─────────────────────────── */

const FLOOR = 3.1;
const BAY = 3.4;
const TILE = 8;

/**
 * One 8 × 8 tile of windows: façade colour, relief (glass set back, frames and sills proud
 * of the plaster), roughness (glossy glass that reflects the sky, matte plaster) and the
 * same tile's lit windows for the night. Rain streaks under the sills, as on real blocks.
 */
function windowTextures() {
  const size = 512;
  const cell = size / TILE;
  const make = (fill: string) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d')!;
    x.fillStyle = fill;
    x.fillRect(0, 0, size, size);
    return [c, x] as const;
  };
  const [wall, g] = make('#ffffff');
  const [lit, l] = make('#000000');
  // height: 0 = deepest (glass), 1 = most proud (sill); plaster sits at ~0.55
  const [hc, h] = make('rgb(140,140,140)');
  // roughness: white = matte
  const [rc, ro] = make('rgb(232,232,232)');
  const both = (fill: [string, string], x: number, y: number, w: number, hh: number) => {
    h.fillStyle = fill[0];
    h.fillRect(x, y, w, hh);
    ro.fillStyle = fill[1];
    ro.fillRect(x, y, w, hh);
  };
  const r = rng(4242);
  // plaster grain (relief and a little colour)
  // (kept faint: strong grain reads as pitted stucco from a distance)
  for (let i = 0; i < 6000; i++) {
    const v = 137 + Math.floor(r() * 7);
    h.fillStyle = `rgb(${v},${v},${v})`;
    h.fillRect(r() * size, r() * size, 1 + r() * 2, 1 + r() * 2);
    g.fillStyle = `rgba(0,0,0,${r() * 0.035})`;
    g.fillRect(r() * size, r() * size, 1 + r() * 3, 1 + r() * 3);
  }
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const px = x * cell;
      const py = y * cell;
      const ww = cell * 0.56;
      const wh = cell * 0.58;
      const ox = px + (cell - ww) / 2;
      const oy = py + cell * 0.18;
      // subtle plaster variation per bay
      g.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.04})`;
      g.fillRect(px, py, cell, cell);
      // rain streaks: dirt washed down from the sill, fading towards the next floor
      const streak = g.createLinearGradient(0, oy + wh + 8, 0, py + cell + cell * 0.18);
      streak.addColorStop(0, `rgba(40,34,26,${0.1 + r() * 0.1})`);
      streak.addColorStop(1, 'rgba(40,34,26,0)');
      g.fillStyle = streak;
      for (let k = 0; k < 3; k++) g.fillRect(ox + r() * ww, oy + wh + 8, 2 + r() * 5, cell * (0.35 + r() * 0.3));
      // slab line between floors
      g.fillStyle = 'rgba(0,0,0,0.05)';
      g.fillRect(px, py + cell - 2, cell, 2);
      both(['rgb(160,160,160)', 'rgb(220,220,220)'], px, py + cell - 3, cell, 3);
      // frame, glass with a sky gradient, mullion
      g.fillStyle = '#5f6670';
      g.fillRect(ox - 3, oy - 3, ww + 6, wh + 6);
      both(['rgb(185,185,185)', 'rgb(110,110,110)'], ox - 3, oy - 3, ww + 6, wh + 6);
      const grad = g.createLinearGradient(0, oy, 0, oy + wh);
      grad.addColorStop(0, '#9fb3c8');
      grad.addColorStop(1, '#2c3a4b');
      g.fillStyle = grad;
      g.fillRect(ox, oy, ww, wh);
      both(['rgb(40,40,40)', 'rgb(14,14,14)'], ox, oy, ww, wh);
      g.fillStyle = '#5f6670';
      g.fillRect(ox + ww / 2 - 1.5, oy, 3, wh);
      both(['rgb(120,120,120)', 'rgb(110,110,110)'], ox + ww / 2 - 1.5, oy, 3, wh);
      // shutters (תריסים) half down on some windows
      const shut = r();
      if (shut < 0.35) {
        const sh = wh * (0.3 + r() * 0.6);
        g.fillStyle = '#c9c4ba';
        g.fillRect(ox, oy, ww, sh);
        both(['rgb(95,95,95)', 'rgb(150,150,150)'], ox, oy, ww, sh);
        for (let k = oy; k < oy + sh - 2; k += 4) {
          g.fillStyle = 'rgba(0,0,0,0.08)';
          g.fillRect(ox, k, ww, 1);
          h.fillStyle = 'rgb(70,70,70)';
          h.fillRect(ox, k, ww, 1);
        }
      }
      // sill
      g.fillStyle = '#d8d3c9';
      g.fillRect(ox - 6, oy + wh + 3, ww + 12, 5);
      both(['rgb(240,240,240)', 'rgb(190,190,190)'], ox - 6, oy + wh + 3, ww + 12, 5);
      // lit at night (warm or cool)
      if (r() < 0.42 && shut > 0.2) {
        l.fillStyle = r() < 0.7 ? '#ffcf8a' : '#cfe3ff';
        l.fillRect(ox, oy, ww, wh);
      }
    }
  }
  const px = h.getImageData(0, 0, size, size).data;
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; i++) height[i] = px[i * 4] / 255;
  const t = (c: HTMLCanvasElement, srgb: boolean) => {
    const x = new THREE.CanvasTexture(c);
    if (srgb) x.colorSpace = THREE.SRGBColorSpace;
    x.wrapS = x.wrapT = THREE.RepeatWrapping;
    x.anisotropy = 8;
    return x;
  };
  return { map: t(wall, true), emissive: t(lit, true), normal: t(normalFromHeight(height, size, 2.4), false), rough: t(rc, false) };
}

const SKINS = ['#efeae0', '#e2d3b1', '#d6d1c8'].map((c) => new THREE.Color(c));

/** All blocks' walls merged into one geometry, uv in window tiles so windows keep their size. */
function blockGeometry(blocks: Block[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const quad = (p: THREE.Vector3[], n: THREE.Vector3, w: number, h: number, c: THREE.Color, u0: number) => {
    const k = pos.length / 3;
    for (const v of p) pos.push(v.x, v.y, v.z);
    for (let i = 0; i < 4; i++) {
      nor.push(n.x, n.y, n.z);
      col.push(c.r, c.g, c.b);
    }
    uv.push(u0, 0, u0 + w / (BAY * TILE), 0, u0 + w / (BAY * TILE), h / (FLOOR * TILE), u0, h / (FLOOR * TILE));
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  for (const b of blocks) {
    const h = b.floors * FLOOR + 0.6;
    const m = new THREE.Matrix4().makeRotationY(b.rot).setPosition(b.x, 0, b.z);
    const rot = new THREE.Matrix3().setFromMatrix4(m);
    const c = SKINS[b.skin];
    const hw = b.w / 2;
    const hd = b.d / 2;
    const faces: [number, number, number, number, number, number][] = [
      // x0, z0, x1, z1 (counter-clockwise seen from outside), nx, nz
      [-hw, hd, hw, hd, 0, 1],
      [hw, -hd, -hw, -hd, 0, -1],
      [hw, hd, hw, -hd, 1, 0],
      [-hw, -hd, -hw, hd, -1, 0],
    ];
    faces.forEach(([x0, z0, x1, z1, nx, nz], fi) => {
      const w = Math.hypot(x1 - x0, z1 - z0);
      const p = [new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 0, z1), new THREE.Vector3(x1, h, z1), new THREE.Vector3(x0, h, z0)].map((v) => v.applyMatrix4(m));
      const n = new THREE.Vector3(nx, 0, nz).applyMatrix3(rot);
      // shift each façade's tile so neighbouring blocks don't repeat the same windows
      quad(p, n, w, h, c, ((b.x * 0.37 + b.z * 0.11 + fi * 0.29) % 1 + 1) % 1);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function Residential() {
  const light = useCampus((s) => s.quality === 'low');
  const night = useCampus((s) => s.timeOfDay === 'night');
  const tex = useMemo(() => windowTextures(), []);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: tex.map,
        vertexColors: true,
        // relief and glossy glass: windows sit back in the wall and reflect the sky
        normalMap: tex.normal,
        normalScale: new THREE.Vector2(1, 1),
        roughnessMap: tex.rough,
        roughness: 1,
        emissiveMap: tex.emissive,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0,
        envMapIntensity: 0.9,
      }),
    [tex],
  );
  useEffect(() => {
    mat.emissiveIntensity = night ? 1.5 : 0;
  }, [night, mat]);
  useEffect(() => () => mat.dispose(), [mat]);
  const walls = useMemo(() => blockGeometry(BLOCKS), []);
  useEffect(() => () => walls.dispose(), [walls]);
  // snow settles on the flat roofs
  const roofMat = useMemo(() => addSnow(new THREE.MeshStandardMaterial({ color: '#9aa0a6', roughness: 0.9 }), 1), []);

  const parts = useMemo(() => {
    const r = rng(77);
    const roofs: It[] = [];
    const parapets: It[] = [];
    const balconies: It[] = [];
    const rails: It[] = [];
    const tanks: It[] = [];
    const panels: It[] = [];
    const ground: It[] = [];
    for (const b of BLOCKS) {
      const h = b.floors * FLOOR + 0.6;
      const c = Math.cos(b.rot);
      const s = Math.sin(b.rot);
      const at = (lx: number, ly: number, lz: number): [number, number, number] => [b.x + lx * c + lz * s, ly, b.z - lx * s + lz * c];
      roofs.push({ p: at(0, h + 0.05, 0), s: [b.w + 0.3, 0.1, b.d + 0.3], r: b.rot });
      parapets.push({ p: at(0, h + 0.45, b.d / 2 + 0.1), s: [b.w + 0.3, 0.8, 0.2], r: b.rot }, { p: at(0, h + 0.45, -b.d / 2 - 0.1), s: [b.w + 0.3, 0.8, 0.2], r: b.rot });
      // ground-floor shops / lobby band
      ground.push({ p: at(0, 1.6, b.d / 2 + 0.6), s: [b.w, 0.25, 1.2], r: b.rot });
      // balconies on the street front, alternating bays
      const bays = Math.floor(b.w / BAY);
      for (let f = 1; f < b.floors; f++) {
        for (let k = 0; k < bays; k += 2) {
          const lx = -b.w / 2 + BAY * (k + 1);
          balconies.push({ p: at(lx, f * FLOOR + 0.1, b.d / 2 + 0.7), s: [BAY * 1.6, 0.16, 1.4], r: b.rot });
          rails.push({ p: at(lx, f * FLOOR + 0.6, b.d / 2 + 1.38), s: [BAY * 1.6, 0.9, 0.06], r: b.rot });
        }
      }
      // solar water heaters (דודי שמש): a tank + a tilted collector per flat, in rows on the roof
      const n = Math.min(14, b.floors * 2);
      for (let i = 0; i < n; i++) {
        const lx = -b.w / 2 + 1.6 + (i % 7) * ((b.w - 3.2) / 6);
        const lz = -b.d / 2 + 2 + Math.floor(i / 7) * 3.4;
        tanks.push({ p: at(lx, h + 1.2, lz), s: [0.55, 1.3, 0.55], r: b.rot, rz: Math.PI / 2 });
        panels.push({ p: at(lx, h + 0.75, lz + 1.1), s: [1.1, 0.06, 1.6], r: b.rot, rx: -0.6 + r() * 0.05 });
      }
    }
    return { roofs, parapets, balconies, rails, tanks, panels, ground };
  }, []);

  return (
    <group>
      <mesh geometry={walls} material={mat} castShadow receiveShadow raycast={noRay} />
      <Batch material={roofMat} items={parts.roofs} />
      <Batch material={M.white} items={parts.parapets} />
      {!light && <Batch material={M.white} items={parts.balconies} />}
      {!light && <Batch material={M.metal} items={parts.rails} cast={false} />}
      <Batch material={M.metal} items={parts.ground} />
      {!light && <Batch geometry={CYL} material={M.tank} items={parts.tanks} />}
      {!light && <Batch material={M.pv} items={parts.panels} />}
    </group>
  );
}

/* ─────────────────────────── amenities ─────────────────────────── */

function Pitch() {
  const lines = useMemo(() => {
    const out: It[] = [];
    const { w, l } = PITCH;
    const t = 0.12;
    out.push({ p: [0, 0, l / 2], s: [w, 1, t] }, { p: [0, 0, -l / 2], s: [w, 1, t] }, { p: [w / 2, 0, 0], s: [t, 1, l] }, { p: [-w / 2, 0, 0], s: [t, 1, l] }, { p: [0, 0, 0], s: [w, 1, t] });
    for (const side of [-1, 1]) {
      out.push({ p: [0, 0, side * (l / 2 - 8)], s: [16, 1, t] }, { p: [8, 0, side * (l / 2 - 4)], s: [t, 1, 8] }, { p: [-8, 0, side * (l / 2 - 4)], s: [t, 1, 8] });
    }
    return out.map((o) => ({ ...o, p: [o.p[0], 0.06, o.p[2]] as [number, number, number], s: [o.s[0], 0.01, o.s[2]] as [number, number, number] }));
  }, []);
  const masts = useMemo<It[]>(
    () => [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([x, z]) => ({ p: [x * (PITCH.w / 2 + 2.5), 7, z * (PITCH.l / 2 + 2.5)], s: [0.3, 14, 0.3] })),
    [],
  );
  const night = useCampus((s) => s.timeOfDay === 'night');
  return (
    <group position={[PITCH.x, 0, PITCH.z]} rotation={[0, PITCH.rot, 0]}>
      <mesh material={M.pitch} position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={noRay}>
        <planeGeometry args={[PITCH.w + 4, PITCH.l + 4]} />
      </mesh>
      {/* mowing stripes */}
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[0, 0.05, -PITCH.l / 2 + (i + 0.5) * (PITCH.l / 8)]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRay}>
          <planeGeometry args={[PITCH.w, PITCH.l / 16]} />
          <meshStandardMaterial color="#4a9c43" roughness={0.9} />
        </mesh>
      ))}
      <Batch material={M.line} items={lines} cast={false} />
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, side * (PITCH.l / 2)]}>
          <mesh geometry={BOX} material={M.white} position={[-3.66, 1.22, 0]} scale={[0.12, 2.44, 0.12]} castShadow raycast={noRay} />
          <mesh geometry={BOX} material={M.white} position={[3.66, 1.22, 0]} scale={[0.12, 2.44, 0.12]} castShadow raycast={noRay} />
          <mesh geometry={BOX} material={M.white} position={[0, 2.44, 0]} scale={[7.44, 0.12, 0.12]} castShadow raycast={noRay} />
          <mesh geometry={BOX} material={M.net} position={[0, 1.22, side * 1]} scale={[7.3, 2.4, 2]} raycast={noRay} />
        </group>
      ))}
      {/* perimeter fence */}
      <mesh geometry={BOX} material={M.net} position={[0, 2, 0]} scale={[PITCH.w + 6, 4, PITCH.l + 6]} raycast={noRay} />
      <Batch geometry={CYL} material={M.metal} items={masts} />
      <Batch material={glow('#f8fbff', night ? 3 : 0.8)} items={masts.map((m) => ({ p: [m.p[0] * 0.97, 14.2, m.p[2] * 0.97] as [number, number, number], s: [1.8, 0.9, 0.4] as [number, number, number], r: Math.atan2(-m.p[0], -m.p[2]) }))} cast={false} />
    </group>
  );
}

function Playground() {
  const colors = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6'];
  return (
    <group position={[PLAYGROUND.x, 0, PLAYGROUND.z]}>
      <mesh material={M.rubber} position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={noRay}>
        <circleGeometry args={[PLAYGROUND.r, 48]} />
      </mesh>
      {/* slide tower */}
      <group position={[-3, 0, -2]}>
        <mesh geometry={BOX} material={new THREE.MeshStandardMaterial({ color: colors[1], roughness: 0.5 })} position={[0, 1.6, 0]} scale={[2.4, 0.2, 2.4]} castShadow raycast={noRay} />
        {[
          [-1.1, -1.1],
          [1.1, -1.1],
          [-1.1, 1.1],
          [1.1, 1.1],
        ].map(([x, z], i) => (
          <mesh key={i} geometry={CYL} material={M.metal} position={[x, 1.6, z]} scale={[0.12, 3.2, 0.12]} castShadow raycast={noRay} />
        ))}
        <mesh geometry={BOX} material={new THREE.MeshStandardMaterial({ color: colors[0], roughness: 0.4 })} position={[0, 3.3, 0]} rotation={[0, 0, 0]} scale={[2.6, 0.15, 2.6]} castShadow raycast={noRay} />
        <mesh geometry={BOX} material={new THREE.MeshStandardMaterial({ color: colors[3], roughness: 0.3 })} position={[2.6, 0.85, 0]} rotation={[0, 0, -0.62]} scale={[3.6, 0.12, 1]} castShadow raycast={noRay} />
      </group>
      {/* swings */}
      <group position={[4, 0, 3]}>
        <mesh geometry={BOX} material={M.metal} position={[0, 2.6, 0]} scale={[4.4, 0.12, 0.12]} castShadow raycast={noRay} />
        {[-2.1, 2.1].map((x) => (
          <mesh key={x} geometry={BOX} material={M.metal} position={[x, 1.3, 0]} scale={[0.12, 2.6, 0.12]} castShadow raycast={noRay} />
        ))}
        <Swing x={-0.9} phase={0} />
        <Swing x={0.9} phase={1.7} />
      </group>
    </group>
  );
}

function Swing({ x, phase }: { x: number; phase: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.x = Math.sin(clock.elapsedTime * 1.6 + phase) * 0.35;
  });
  return (
    <group ref={ref} position={[x, 2.55, 0]}>
      <mesh geometry={BOX} material={M.metal} position={[-0.3, -0.9, 0]} scale={[0.03, 1.8, 0.03]} raycast={noRay} />
      <mesh geometry={BOX} material={M.metal} position={[0.3, -0.9, 0]} scale={[0.03, 1.8, 0.03]} raycast={noRay} />
      <mesh geometry={BOX} material={M.rubber} position={[0, -1.8, 0]} scale={[0.7, 0.06, 0.3]} castShadow raycast={noRay} />
    </group>
  );
}

export default function Neighborhood() {
  return (
    <group>
      {districts.map((d) => (
        <SmartBuilding key={d.id} d={d} />
      ))}
      <Boulevard />
      {districts.map((d) => (
        <Forecourt key={d.id} d={d} />
      ))}
      <Streets />
      <Residential />
      <Pitch />
      <Playground />
    </group>
  );
}

/** Used by the minimap and the camera. */
export const NEIGHBOURHOOD_R = OUTER.r + 60;
export { DB };
