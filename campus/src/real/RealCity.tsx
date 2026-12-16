'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Html, MapControls, useTexture } from '@react-three/drei';
import type { MapControls as MapControlsImpl } from 'three-stdlib';
import { ArrowRight, Building2 } from 'lucide-react';
import { asset, cn } from '@/lib/utils';
import { SUN_DIR } from '@/three/world/Atmosphere';
import { AREAS, assignHosts, isArea, selectSite, siteByKey, useNav, type AreaId, type Host } from './sites';
import { NavPanel, SiteCard } from './NavPanel';

/**
 * Real buildings, free: Silicon Valley (Cupertino, around Apple Park) from OpenStreetMap.
 * Every footprint is a real building, extruded to its mapped height (or its number of floors,
 * or a typical height for its type), with photographed façades on the walls. Roads, parks and
 * water come from the same data. No key, no payment; the data is fetched monthly by a GitHub
 * workflow (.github/scripts/osm-city.mjs) into the 'city-data' branch.
 */

type Ring = number[]; // x0, z0, x1, z1, … (metres; x east, z south)
interface CityBuilding {
  o: Ring;
  i?: Ring[];
  h: number;
  m?: number;
  k: 'house' | 'apt' | 'office';
  n?: string;
}
interface CityData {
  updated: string;
  place: string;
  buildings: CityBuilding[];
  roads: { p: number[]; w: number }[];
  green: { o: Ring }[];
  water: { o: Ring }[];
}

const DATA_BASE = 'https://raw.githubusercontent.com/devopsdevopshaim-wq/project-2026-01-19/city-data/';
/** One photo tile = 6 bays × 3.3 m wide, 6 floors × 3.2 m high. */
const TILE_U = 19.8;
const TILE_V = 19.2;

/** ?cityBase= points at another copy of the data (tests). */
function dataUrl(area: AreaId) {
  const base = new URLSearchParams(window.location.search).get('cityBase') || DATA_BASE;
  return base + AREAS[area].file;
}

const signedArea = (r: Ring) => {
  let a = 0;
  for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length;
    a += r[i] * r[j + 1] - r[j] * r[i + 1];
  }
  return a / 2;
};
const rand = (seed: number) => {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/** Walls of one ring: quads from y0 to y1, u = metres along the wall, v = metres up. */
function pushWalls(r: Ring, y0: number, y1: number, hole: boolean, tint: THREE.Color, pos: number[], nor: number[], uv: number[], col: number[]) {
  const outwardSign = (signedArea(r) > 0 ? 1 : -1) * (hole ? -1 : 1);
  let u = 0;
  const n = r.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = r[i * 2];
    const az = r[i * 2 + 1];
    const bx = r[j * 2];
    const bz = r[j * 2 + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const nx = (dz / len) * outwardSign;
    const nz = (-dx / len) * outwardSign;
    const u0 = u / TILE_U;
    const u1 = (u + len) / TILE_U;
    const v0 = y0 / TILE_V;
    const v1 = y1 / TILE_V;
    const quad = [
      [ax, y0, az, u0, v0],
      [bx, y0, bz, u1, v0],
      [bx, y1, bz, u1, v1],
      [ax, y0, az, u0, v0],
      [bx, y1, bz, u1, v1],
      [ax, y1, az, u0, v1],
    ];
    // (b−a)×(c−a) for the triangle a, b, c above has horizontal part (−dz, dx)·h:
    // if that points inward, reverse the winding so the front face looks out
    const face = -dz * nx + dx * nz;
    const order = face < 0 ? [0, 2, 1, 3, 5, 4] : [0, 1, 2, 3, 4, 5];
    for (const k of order) {
      const q = quad[k];
      pos.push(q[0], q[1], q[2]);
      nor.push(nx, 0, nz);
      uv.push(q[3], q[4]);
      col.push(tint.r, tint.g, tint.b);
    }
    u += len;
  }
}

function toV2(r: Ring) {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < r.length; i += 2) out.push(new THREE.Vector2(r[i], r[i + 1]));
  return out;
}

/** A flat polygon (with holes) at height y, facing up. */
function pushFlat(r: Ring, holes: Ring[] | undefined, y: number, tint: THREE.Color, pos: number[], nor: number[], col: number[], uv?: number[], uvScale = 1) {
  const contour = toV2(r);
  const hs = (holes || []).map(toV2);
  let tris: number[][];
  try {
    tris = THREE.ShapeUtils.triangulateShape(contour, hs);
  } catch {
    return;
  }
  const all = contour.concat(...hs);
  for (const t of tris) {
    const [a, b, c] = t.map((k) => all[k]);
    if (!a || !b || !c) continue;
    // facing up (+y): (b−a)×(c−a) has y = (c−a).x·(b−a).z − (b−a).x·(c−a).z > 0
    const up = (c.x - a.x) * (b.y - a.y) - (b.x - a.x) * (c.y - a.y);
    const tri = up > 0 ? [a, b, c] : [a, c, b];
    for (const p of tri) {
      pos.push(p.x, y, p.y);
      nor.push(0, 1, 0);
      col.push(tint.r, tint.g, tint.b);
      uv?.push(p.x * uvScale, p.y * uvScale);
    }
  }
}

function geometry(pos: number[], nor: number[], col: number[], uv?: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}

type Buf = { pos: number[]; nor: number[]; col: number[]; uv: number[] };
const buf = (): Buf => ({ pos: [], nor: [], col: [], uv: [] });

function buildCity(d: CityData) {
  const walls: Record<CityBuilding['k'], Buf> = { house: buf(), apt: buf(), office: buf() };
  const roof = buf();
  const tint = new THREE.Color();
  const roofTint = new THREE.Color();
  for (const b of d.buildings) if (b.k === 'office' && b.h <= 9 && Math.abs(signedArea(b.o)) < 450) b.k = 'house';
  d.buildings.forEach((b, i) => {
    const r = rand(i + 1);
    const y0 = b.m ?? 0;
    const y1 = Math.max(b.h, y0 + 2.5);
    if (b.k === 'house') tint.setHSL(0.09 + r * 0.05, 0.25 + r * 0.2, 0.78 + r * 0.12);
    else tint.setHSL(0.58, 0.04, 0.85 + r * 0.15);
    const w = walls[b.k];
    pushWalls(b.o, y0, y1, false, tint, w.pos, w.nor, w.uv, w.col);
    for (const h of b.i || []) pushWalls(h, y0, y1, true, tint, w.pos, w.nor, w.uv, w.col);
    // houses: brown-grey shingles; larger buildings: pale grey membrane
    if (b.k === 'house') roofTint.setHSL(0.05 + r * 0.04, 0.14, 0.17 + r * 0.1);
    else roofTint.setHSL(0.6, 0.03, 0.26 + r * 0.12);
    pushFlat(b.o, b.i, y1, roofTint, roof.pos, roof.nor, roof.col);
  });

  // roads: a ribbon per segment, stretched half a width at each end so the joints close
  const road = buf();
  for (const rd of d.roads) {
    const p = rd.p;
    const hw = rd.w / 2;
    const y = rd.w >= 11 ? 0.16 : 0.12;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i];
      const az = p[i + 1];
      const bx = p[i + 2];
      const bz = p[i + 3];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.05) continue;
      const ox = (-(bz - az) / len) * hw;
      const oz = ((bx - ax) / len) * hw;
      const ext = Math.min(hw, len / 2);
      const ex = ((bx - ax) / len) * ext;
      const ez = ((bz - az) / len) * ext;
      const q = [
        [ax - ex + ox, az - ez + oz],
        [ax - ex - ox, az - ez - oz],
        [bx + ex - ox, bz + ez - oz],
        [bx + ex + ox, bz + ez + oz],
      ];
      const up = (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]) - (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]);
      const order = up > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const k of order) {
        road.pos.push(q[k][0], y, q[k][1]);
        road.nor.push(0, 1, 0);
        road.col.push(1, 1, 1);
      }
    }
  }

  const green = buf();
  const g = new THREE.Color();
  d.green.forEach((a, i) => {
    g.setHSL(0.26 + rand(i + 7) * 0.04, 0.35, 0.75 + rand(i + 3) * 0.2);
    pushFlat(a.o, undefined, 0.06, g, green.pos, green.nor, green.col, green.uv, 1 / 6);
  });
  const water = buf();
  const wc = new THREE.Color('#ffffff');
  for (const a of d.water) pushFlat(a.o, undefined, 0.09, wc, water.pos, water.nor, water.col);

  // the biggest unnamed non-house buildings carry the site pins; the biggest named ones show their real name
  const area = (b: CityBuilding) => Math.abs(signedArea(b.o));
  const centroid = (b: CityBuilding): [number, number] => {
    let x = 0;
    let z = 0;
    const n = b.o.length / 2;
    for (let i = 0; i < b.o.length; i += 2) {
      x += b.o[i];
      z += b.o[i + 1];
    }
    return [x / n, z / n];
  };
  const big = d.buildings.filter((b) => b.k !== 'house').sort((a, b) => area(b) - area(a));
  // sites go on the larger real buildings within 1.3 km of the centre; the biggest named ones show their real name
  const candidates: Host[] = big
    .map((b) => ({ at: centroid(b), h: b.h, area: area(b) }))
    .filter((b) => b.area > 350 && Math.hypot(b.at[0], b.at[1]) < 1300);
  const named = big.filter((b) => b.n && b.n.length >= 4).slice(0, 14).map((b) => ({ name: b.n!, at: centroid(b), h: b.h }));

  // street trees: front yards along the residential streets, and scattered over the parks
  const trees: number[] = [];
  d.roads.forEach((rd, ri) => {
    if (rd.w > 9 || rd.w < 6) return;
    const p = rd.p;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i];
      const dz = p[i + 3] - p[i + 1];
      const len = Math.hypot(dx, dz);
      for (let t = 6; t < len; t += 13) {
        for (const side of [-1, 1]) {
          const k = rand(ri * 131 + i * 7 + t + side);
          if (k < 0.35) continue;
          const off = rd.w / 2 + 2.2 + k * 1.5;
          trees.push(p[i] + (dx / len) * t + (-dz / len) * off * side, p[i + 1] + (dz / len) * t + (dx / len) * off * side, 0.7 + k * 0.7);
        }
      }
    }
  });
  d.green.forEach((a, gi) => {
    const o = a.o;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < o.length; i += 2) {
      minX = Math.min(minX, o[i]); maxX = Math.max(maxX, o[i]);
      minZ = Math.min(minZ, o[i + 1]); maxZ = Math.max(maxZ, o[i + 1]);
    }
    const n = Math.min(400, Math.floor(((maxX - minX) * (maxZ - minZ)) / 700));
    for (let j = 0; j < n; j++) {
      const x = minX + rand(gi * 977 + j) * (maxX - minX);
      const z = minZ + rand(gi * 577 + j * 3 + 1) * (maxZ - minZ);
      if (inside(o, x, z)) trees.push(x, z, 0.8 + rand(j + gi) * 0.8);
    }
  });

  return {
    walls: {
      house: geometry(walls.house.pos, walls.house.nor, walls.house.col, walls.house.uv),
      apt: geometry(walls.apt.pos, walls.apt.nor, walls.apt.col, walls.apt.uv),
      office: geometry(walls.office.pos, walls.office.nor, walls.office.col, walls.office.uv),
    },
    roof: geometry(roof.pos, roof.nor, roof.col),
    road: geometry(road.pos, road.nor, road.col),
    green: geometry(green.pos, green.nor, green.col, green.uv),
    water: geometry(water.pos, water.nor, water.col),
    named,
    candidates,
    trees,
  };
}

function inside(r: Ring, x: number, z: number) {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  }
  return c;
}

/** Instanced street and park trees: a trunk and a two-lobed crown, varied in size and green. */
function Trees({ trees, low }: { trees: number[]; low: boolean }) {
  const count = Math.floor(trees.length / 3 / (low ? 2 : 1));
  const { crown, trunk } = useMemo(() => {
    const cg = new THREE.IcosahedronGeometry(1, 1);
    const tg = new THREE.CylinderGeometry(0.18, 0.25, 1, 5);
    const crown = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), count);
    const trunk = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: '#5a4632', roughness: 1 }), count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    const step = low ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const k = i * step * 3;
      const x = trees[k];
      const z = trees[k + 1];
      const s = trees[k + 2];
      const r = rand(i + 3);
      const h = 3.2 * s;
      m.compose(new THREE.Vector3(x, h / 2, z), q, new THREE.Vector3(s, h, s));
      trunk.setMatrixAt(i, m);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r * 6.28);
      m.compose(new THREE.Vector3(x, h + 2.2 * s, z), q, new THREE.Vector3(3.4 * s, 3 * s * (0.85 + r * 0.3), 3.4 * s));
      crown.setMatrixAt(i, m);
      q.identity();
      c.setHSL(0.23 + r * 0.07, 0.45 + r * 0.15, 0.1 + r * 0.07);
      crown.setColorAt(i, c);
    }
    crown.castShadow = trunk.castShadow = !low;
    crown.receiveShadow = !low;
    return { crown, trunk };
  }, [trees, count, low]);
  useEffect(
    () => () => {
      for (const im of [crown, trunk]) {
        im.geometry.dispose();
        (im.material as THREE.Material).dispose();
        im.dispose();
      }
    },
    [crown, trunk],
  );
  return (
    <>
      <primitive object={crown} />
      <primitive object={trunk} />
    </>
  );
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
    return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 1, metalness: 0.05, vertexColors: true });
  }, [map, normalMap, roughnessMap]);
}

function Sky() {
  const tex = useTexture(asset('/hdr/sky_day.jpg'));
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    scene.background = tex;
    scene.fog = new THREE.FogExp2('#c5ccd6', 0.00028);
    return () => {
      scene.background = null;
      scene.fog = null;
    };
  }, [tex, scene]);
  return <Environment files={asset('/hdr/sky_day_1k.hdr')} environmentIntensity={0.75} />;
}

function useGrass(repeat: number) {
  const src = useTexture(asset('/textures/grass_cc0.jpg'));
  return useMemo(() => {
    const t = src.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }, [src, repeat]);
}

function Ground() {
  const grass = useGrass(900);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[9000, 9000]} />
      {/* suburban lots: dry grass and paving, lighter than the parks */}
      <meshStandardMaterial map={grass} color="#c8c3a4" roughness={1} />
    </mesh>
  );
}

type City = ReturnType<typeof buildCity>;

function City({ city, hosts, low }: { city: City; hosts: Map<string, Host>; low: boolean }) {
  useEffect(
    () => () => {
      for (const g of [...Object.values(city.walls), city.roof, city.road, city.green, city.water]) g.dispose();
    },
    [city],
  );
  const house = useFacade('stone');
  const apt = useFacade('brick');
  const office = useFacade('modern');
  const parkGrass = useGrass(1);
  const shadow = !low;
  // real names, but not on a building that carries a site pin
  const named = useMemo(() => {
    const used = [...hosts.values()];
    return city.named.filter((n) => !used.some((h) => Math.hypot(h.at[0] - n.at[0], h.at[1] - n.at[1]) < 25));
  }, [city, hosts]);
  return (
    <>
      <mesh geometry={city.walls.house} material={house} castShadow={shadow} receiveShadow={shadow} />
      <mesh geometry={city.walls.apt} material={apt} castShadow={shadow} receiveShadow={shadow} />
      <mesh geometry={city.walls.office} material={office} castShadow={shadow} receiveShadow={shadow} />
      <mesh geometry={city.roof} castShadow={shadow} receiveShadow={shadow}>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </mesh>
      <mesh geometry={city.road} receiveShadow={shadow}>
        <meshStandardMaterial color="#3b3e44" roughness={0.92} vertexColors />
      </mesh>
      <mesh geometry={city.green} receiveShadow={shadow}>
        <meshStandardMaterial map={parkGrass} color="#7fa45c" vertexColors roughness={1} />
      </mesh>
      <Trees trees={city.trees} low={low} />
      <mesh geometry={city.water}>
        <meshStandardMaterial color="#3d7896" roughness={0.08} metalness={0.3} vertexColors />
      </mesh>
      {named.map((b) => (
        <Html key={b.name + b.at.join()} position={[b.at[0], b.h + 10, b.at[1]]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div className="whitespace-nowrap rounded bg-black/45 px-1.5 py-0.5 text-[10px] text-white/90" dir="ltr">
            {b.name}
          </div>
        </Html>
      ))}
    </>
  );
}

const PIN_H = 34;

/** One pin per site of the area: a coloured mast over its real building; labels when close, hovered or chosen. */
function SitePins({ hosts }: { hosts: Map<string, Host> }) {
  const selected = useNav((s) => s.selected);
  const hovered = useNav((s) => s.hovered);
  const close = useNav((s) => s.close);
  return (
    <>
      {[...hosts].map(([key, h]) => {
        const s = siteByKey.get(key)!;
        const on = selected === key;
        const hot = on || hovered === key;
        return (
          <group key={key} position={[h.at[0], h.h, h.at[1]]}>
            <mesh
              position={[0, PIN_H / 2, 0]}
              onClick={(e) => {
                e.stopPropagation();
                selectSite(key);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                useNav.setState({ hovered: key });
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                useNav.setState({ hovered: null });
                document.body.style.cursor = '';
              }}
            >
              {/* fat invisible hit area around the thin mast */}
              <cylinderGeometry args={[6, 6, PIN_H, 8]} />
              <meshBasicMaterial visible={false} />
            </mesh>
            <mesh position={[0, PIN_H / 2, 0]} raycast={() => null}>
              <cylinderGeometry args={[on ? 1.1 : 0.6, on ? 1.1 : 0.6, PIN_H, 6]} />
              <meshBasicMaterial color={s.color} toneMapped={false} />
            </mesh>
            <mesh position={[0, PIN_H + 2.5, 0]} scale={hot ? 2 : 1.2} raycast={() => null}>
              <sphereGeometry args={[2.4, 16, 10]} />
              <meshBasicMaterial color={s.color} toneMapped={false} />
            </mesh>
            {(close || hot) && (
              <Html position={[0, PIN_H + 9, 0]} center zIndexRange={on ? [40, 30] : [25, 11]}>
                <button
                  onClick={() => selectSite(key)}
                  dir="rtl"
                  className={cn('block whitespace-nowrap rounded-lg border px-2 py-0.5 font-bold text-white shadow-lg', on ? 'text-sm' : 'text-xs')}
                  style={{ background: on ? s.color : 'rgba(8,12,24,0.85)', borderColor: s.color, color: on ? '#020617' : '#fff' }}
                >
                  {s.name}
                </button>
              </Html>
            )}
          </group>
        );
      })}
    </>
  );
}

const OVERVIEW = { pos: new THREE.Vector3(-650, 520, 760), target: new THREE.Vector3(0, 0, 0) };

/**
 * Flies the camera: to the chosen site (looking at its building from the current side, ~260 m
 * away) or back to the area overview. Any drag or zoom by the viewer takes over at once.
 */
function CameraFly({ hosts }: { hosts: Map<string, Host> }) {
  const controls = useThree((s) => s.controls) as unknown as MapControlsImpl | null;
  const camera = useThree((s) => s.camera);
  const selected = useNav((s) => s.selected);
  const home = useNav((s) => s.home);
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  useEffect(() => {
    if (!controls) return;
    const stop = () => (goal.current = null);
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  useEffect(() => {
    const h = selected ? hosts.get(selected) : null;
    if (h && controls) {
      const target = new THREE.Vector3(h.at[0], h.h * 0.6, h.at[1]);
      const dir = camera.position.clone().sub(controls.target).setY(0);
      if (dir.lengthSq() < 1) dir.set(-0.6, 0, 0.8);
      dir.normalize().multiplyScalar(210).setY(170);
      goal.current = { pos: target.clone().add(dir), target };
    } else if (!selected) {
      goal.current = { pos: OVERVIEW.pos.clone(), target: OVERVIEW.target.clone() };
    }
  }, [selected, home, hosts, controls, camera]);

  useFrame((_, dt) => {
    const g = goal.current;
    if (!g || !controls) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 2.6);
    camera.position.lerp(g.pos, k);
    controls.target.lerp(g.target, k);
    controls.update();
    if (camera.position.distanceTo(g.pos) < 0.5 && controls.target.distanceTo(g.target) < 0.5) goal.current = null;
  });

  // labels on every pin once the camera is within ~1 km
  useFrame(() => {
    if (!controls) return;
    const close = camera.position.distanceTo(controls.target) < 950;
    if (close !== useNav.getState().close) useNav.setState({ close });
  });
  return null;
}

function Scene({ data, area, low }: { data: CityData; area: AreaId; low: boolean }) {
  const sun = useMemo(() => SUN_DIR.clone().multiplyScalar(1500), []);
  const city = useMemo(() => buildCity(data), [data]);
  const hosts = useMemo(() => assignHosts(area, city.candidates), [area, city]);
  return (
    <Canvas
      shadows={!low}
      dpr={[1, low ? 1.5 : 2]}
      camera={{ position: OVERVIEW.pos.toArray(), fov: 42, near: 2, far: 20000 }}
      gl={{ antialias: true }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        if (new URLSearchParams(window.location.search).has('debug')) Object.assign(window as object, { __scene: scene, __nav: useNav });
      }}
      onPointerMissed={() => useNav.setState({ hovered: null })}
    >
      <Suspense fallback={null}>
        <Sky />
        <Ground />
        <City key={area} city={city} hosts={hosts} low={low} />
      </Suspense>
      <SitePins hosts={hosts} />
      <hemisphereLight args={['#dbe8ff', '#8a8a66', 0.55]} />
      <directionalLight
        position={sun}
        intensity={2.8}
        color="#fff3e2"
        castShadow={!low}
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.6}
        shadow-camera-left={-1700}
        shadow-camera-right={1700}
        shadow-camera-top={1700}
        shadow-camera-bottom={-1700}
        shadow-camera-near={100}
        shadow-camera-far={4000}
      />
      <MapControls makeDefault enableDamping maxPolarAngle={1.45} minDistance={40} maxDistance={5000} />
      <CameraFly hosts={hosts} />
    </Canvas>
  );
}

export default function RealCity() {
  const area = useNav((s) => s.area);
  const [data, setData] = useState<Partial<Record<AreaId, CityData>>>({});
  const [error, setError] = useState('');
  const [low, setLow] = useState(false);

  // deep links: ?site=<key> flies straight to a site, ?area=googleplex opens that area
  useEffect(() => {
    setLow(window.matchMedia('(max-width: 768px) and (pointer: coarse)').matches);
    const q = new URLSearchParams(window.location.search);
    const site = q.get('site');
    const a = q.get('area');
    if (site && siteByKey.has(site)) selectSite(site);
    else if (isArea(a)) useNav.setState({ area: a });
  }, []);

  useEffect(() => {
    if (data[area]) return;
    setError('');
    let live = true;
    fetch(dataUrl(area), { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d: CityData) => live && setData((x) => ({ ...x, [area]: d })))
      .catch((e) => live && setError(String(e?.message || e)));
    return () => {
      live = false;
    };
  }, [area, data]);

  const d = data[area];
  // keep showing the last loaded area while the next one loads (no canvas teardown mid-switch)
  const [view, setView] = useState<{ area: AreaId; data: CityData } | null>(null);
  useEffect(() => {
    if (d) setView({ area, data: d });
  }, [area, d]);
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-slate-900">
      {/* drei's Html labels position themselves with left/top: an RTL parent shifts them off their pins */}
      <div dir="ltr" className="absolute inset-0">
        {view && <Scene data={view.data} area={view.area} low={low} />}
      </div>
      {!d && !error && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-slate-200">
          <div className="flex items-center gap-2 rounded-xl bg-slate-900/80 px-4 py-2">
            <Building2 className="size-5 animate-pulse text-sky-300" /> טוען את הבניינים של {AREAS[area].name}…
          </div>
        </div>
      )}
      {error && (
        <div role="alert" className="absolute inset-x-3 top-24 z-30 mx-auto max-w-md rounded-xl border border-rose-400/40 bg-rose-950/90 p-3 text-sm text-rose-100">
          לא הצלחתי לטעון את נתוני העיר ({error}). נסה לרענן בעוד רגע.
        </div>
      )}
      <NavPanel />
      <SiteCard />
      <div className="absolute end-3 top-3 z-30">
        <a href={asset('/')} className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/85 px-3 py-2 text-sm font-bold text-white">
          <ArrowRight className="size-4" /> חזרה לקמפוס
        </a>
      </div>
      <div className="absolute bottom-1 end-2 z-30 text-[10px] text-white/90 [text-shadow:0_1px_2px_#000]" dir="ltr">
        © OpenStreetMap contributors (ODbL)
      </div>
    </main>
  );
}
