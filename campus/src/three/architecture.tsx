'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Instance, Instances } from '@react-three/drei';
import type { PlacedBuilding } from '@/lib/layout';
import type { BuildingKit } from './materials';
import { beamMaterial } from './materials';
import { screenMaterial } from './shared';

/**
 * Exterior architecture. Every design is assembled from the same parts
 * (curtain-wall volumes, slabs, fins, rooftop equipment) so the look is consistent,
 * but each of the 8 archetypes has its own massing and silhouette.
 * Local space: footprint centred on the origin, front = +z, ground (plinth top) = BASE.
 */

const BASE = 0.3;
const noRay = () => null;

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 32),
  cylOpen: new THREE.CylinderGeometry(0.5, 0.5, 1, 64, 1, true),
  oct: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
  octOpen: new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1, true),
  cone: new THREE.CylinderGeometry(0.08, 0.5, 1, 8),
  sphere: new THREE.SphereGeometry(0.5, 24, 16),
  hemi: new THREE.SphereGeometry(0.5, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
  dish: new THREE.SphereGeometry(0.5, 20, 8, 0, Math.PI * 2, 0, Math.PI / 3.2),
  bush: new THREE.IcosahedronGeometry(0.5, 0),
  octa: new THREE.OctahedronGeometry(0.5, 0),
};

type V3 = [number, number, number];

/* ─────────────────────────────── building parts ─────────────────────────────── */

/**
 * A curtain-wall volume: lit interior core, transmissive glass skin, aluminium mullions,
 * a slab edge at every floor and a projecting roof cap.
 */
function GlassVolume({
  kit,
  pos,
  w,
  h,
  d,
  floor = 3.2,
  mull = 1.6,
  cap = 0.3,
  capOverhang = 0.25,
}: {
  kit: BuildingKit;
  pos: V3;
  w: number;
  h: number;
  d: number;
  floor?: number;
  mull?: number;
  cap?: number;
  capOverhang?: number;
}) {
  const mullions = useMemo(() => {
    const out: { p: V3; s: V3 }[] = [];
    const nx = Math.max(1, Math.round(w / mull));
    const nz = Math.max(1, Math.round(d / mull));
    for (let i = 0; i <= nx; i++) {
      const x = -w / 2 + (i * w) / nx;
      out.push({ p: [x, h / 2, d / 2 + 0.03], s: [0.07, h, 0.1] }, { p: [x, h / 2, -d / 2 - 0.03], s: [0.07, h, 0.1] });
    }
    for (let i = 1; i < nz; i++) {
      const z = -d / 2 + (i * d) / nz;
      out.push({ p: [w / 2 + 0.03, h / 2, z], s: [0.1, h, 0.07] }, { p: [-w / 2 - 0.03, h / 2, z], s: [0.1, h, 0.07] });
    }
    return out;
  }, [w, h, d, mull]);
  const floors = Math.max(0, Math.floor((h - 0.5) / floor));

  return (
    <group position={pos}>
      <mesh geometry={G.box} material={kit.interior} position={[0, h / 2, 0]} scale={[w - 0.45, h - 0.05, d - 0.45]} castShadow raycast={noRay} />
      <mesh geometry={G.box} material={kit.glass} position={[0, h / 2, 0]} scale={[w, h, d]} raycast={noRay} />
      {Array.from({ length: floors }, (_, i) => (
        <mesh key={i} geometry={G.box} material={kit.facade} position={[0, (i + 1) * floor, 0]} scale={[w + 0.1, 0.22, d + 0.1]} raycast={noRay} />
      ))}
      {cap > 0 && (
        <mesh geometry={G.box} material={kit.facade} position={[0, h + cap / 2, 0]} scale={[w + capOverhang * 2, cap, d + capOverhang * 2]} castShadow receiveShadow raycast={noRay} />
      )}
      <Instances frames={1} geometry={G.box} material={kit.alu} limit={mullions.length + 1}>
        {mullions.map((m, i) => (
          <Instance key={i} position={m.p} scale={m.s} />
        ))}
      </Instances>
    </group>
  );
}

/** Glowing trim along the four edges of a rectangle (at height y). */
function EdgeTrim({ kit, w, d, y, t = 0.08 }: { kit: BuildingKit; w: number; d: number; y: number; t?: number }) {
  return (
    <group position={[0, y, 0]}>
      <mesh geometry={G.box} material={kit.accent} position={[0, 0, d / 2]} scale={[w, t, t]} raycast={noRay} />
      <mesh geometry={G.box} material={kit.accent} position={[0, 0, -d / 2]} scale={[w, t, t]} raycast={noRay} />
      <mesh geometry={G.box} material={kit.accent} position={[w / 2, 0, 0]} scale={[t, t, d]} raycast={noRay} />
      <mesh geometry={G.box} material={kit.accent} position={[-w / 2, 0, 0]} scale={[t, t, d]} raycast={noRay} />
    </group>
  );
}

function Hvac({ kit, pos }: { kit: BuildingKit; pos: V3 }) {
  return (
    <group position={pos}>
      <mesh geometry={G.box} material={kit.metal} position={[0, 0.45, 0]} scale={[1.7, 0.9, 1.2]} castShadow raycast={noRay} />
      <mesh geometry={G.cyl} material={kit.alu} position={[0.4, 0.93, 0]} scale={[0.75, 0.06, 0.75]} raycast={noRay} />
      <mesh geometry={G.cyl} material={kit.alu} position={[-0.4, 0.93, 0]} scale={[0.75, 0.06, 0.75]} raycast={noRay} />
    </group>
  );
}

function Antenna({ kit, pos, h = 5 }: { kit: BuildingKit; pos: V3; h?: number }) {
  return (
    <group position={pos}>
      <mesh geometry={G.cyl} material={kit.alu} position={[0, h / 2, 0]} scale={[0.12, h, 0.12]} castShadow raycast={noRay} />
      {[0.45, 0.7].map((k) => (
        <mesh key={k} geometry={G.box} material={kit.alu} position={[0, h * k, 0]} scale={[1.1 - k, 0.05, 0.05]} raycast={noRay} />
      ))}
      <mesh geometry={G.sphere} material={kit.accent} position={[0, h + 0.15, 0]} scale={0.3} raycast={noRay} />
    </group>
  );
}

function Dish({ kit, pos, rot = 0 }: { kit: BuildingKit; pos: V3; rot?: number }) {
  return (
    <group position={pos} rotation={[0, rot, 0]}>
      <mesh geometry={G.cyl} material={kit.metal} position={[0, 0.6, 0]} scale={[0.18, 1.2, 0.18]} raycast={noRay} />
      <mesh geometry={G.dish} material={kit.alu} position={[0, 1.5, 0]} rotation={[-0.9, 0, 0]} scale={[2.2, 2.2, 2.2]} castShadow raycast={noRay} />
      <mesh geometry={G.cyl} material={kit.accent} position={[0, 1.75, 0.45]} rotation={[-0.9, 0, 0]} scale={[0.06, 0.9, 0.06]} raycast={noRay} />
    </group>
  );
}

function SolarArray({ kit, pos, w, d, rowGap = 1.9 }: { kit: BuildingKit; pos: V3; w: number; d: number; rowGap?: number }) {
  const rows = Math.max(1, Math.floor(d / rowGap));
  return (
    <group position={pos}>
      <Instances frames={1} geometry={G.box} material={kit.solar} limit={rows} castShadow>
        {Array.from({ length: rows }, (_, i) => (
          <Instance key={i} position={[0, 0.55, -d / 2 + rowGap / 2 + i * rowGap]} rotation={[-0.42, 0, 0]} scale={[w, 0.06, rowGap * 0.82]} />
        ))}
      </Instances>
      <Instances frames={1} geometry={G.box} material={kit.metal} limit={rows * 2}>
        {Array.from({ length: rows }, (_, i) => [
          <Instance key={`a${i}`} position={[w / 2 - 0.3, 0.3, -d / 2 + rowGap / 2 + i * rowGap - 0.35]} scale={[0.1, 0.7, 0.1]} />,
          <Instance key={`b${i}`} position={[-w / 2 + 0.3, 0.3, -d / 2 + rowGap / 2 + i * rowGap - 0.35]} scale={[0.1, 0.7, 0.1]} />,
        ])}
      </Instances>
    </group>
  );
}

function Helipad({ kit, pos }: { kit: BuildingKit; pos: V3 }) {
  return (
    <group position={pos}>
      <mesh geometry={G.cyl} material={kit.metal} position={[0, 0.08, 0]} scale={[4.6, 0.16, 4.6]} receiveShadow raycast={noRay} />
      <mesh material={kit.accent} position={[0, 0.17, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRay}>
        <ringGeometry args={[1.95, 2.08, 48]} />
      </mesh>
      <mesh geometry={G.box} material={kit.facade} position={[-0.5, 0.17, 0]} scale={[0.22, 0.02, 1.6]} raycast={noRay} />
      <mesh geometry={G.box} material={kit.facade} position={[0.5, 0.17, 0]} scale={[0.22, 0.02, 1.6]} raycast={noRay} />
      <mesh geometry={G.box} material={kit.facade} position={[0, 0.17, 0]} scale={[1, 0.02, 0.22]} raycast={noRay} />
    </group>
  );
}

function Bushes({ kit, spots }: { kit: BuildingKit; spots: V3[] }) {
  return (
    <Instances frames={1} geometry={G.bush} material={kit.green} limit={spots.length + 1} castShadow>
      {spots.map((s, i) => (
        <Instance key={i} position={[s[0], s[1] + 0.35, s[2]]} scale={0.7 + ((i * 37) % 10) / 20} rotation={[0, i, 0]} />
      ))}
    </Instances>
  );
}

/** Octagonal curtain-wall tier for the spire. */
function OctTier({ kit, y, r, h }: { kit: BuildingKit; y: number; r: number; h: number }) {
  const floors = Math.floor((h - 0.5) / 3.2);
  return (
    <group position={[0, y, 0]}>
      <mesh geometry={G.oct} material={kit.interior} position={[0, h / 2, 0]} scale={[r * 2 - 0.6, h, r * 2 - 0.6]} rotation={[0, Math.PI / 8, 0]} castShadow raycast={noRay} />
      <mesh geometry={G.octOpen} material={kit.glass} position={[0, h / 2, 0]} scale={[r * 2, h, r * 2]} rotation={[0, Math.PI / 8, 0]} raycast={noRay} />
      {Array.from({ length: floors }, (_, i) => (
        <mesh key={i} geometry={G.oct} material={kit.facade} position={[0, (i + 1) * 3.2, 0]} scale={[r * 2 + 0.16, 0.2, r * 2 + 0.16]} rotation={[0, Math.PI / 8, 0]} raycast={noRay} />
      ))}
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        const rr = r * Math.cos(Math.PI / 8) / Math.cos(0) + 0.02;
        return (
          <mesh
            key={`f${i}`}
            geometry={G.box}
            material={i % 2 ? kit.alu : kit.accent}
            position={[Math.sin(a) * rr, h / 2, Math.cos(a) * rr]}
            rotation={[0, a, 0]}
            scale={i % 2 ? [0.16, h, 0.5] : [0.08, h, 0.1]}
            raycast={noRay}
          />
        );
      })}
    </group>
  );
}

/* ─────────────────────────────── the 8 designs ─────────────────────────────── */

type DesignProps = { p: PlacedBuilding; kit: BuildingKit };

/** SPIDER: glass podium, three octagonal tiers, orbiting rings, crown, mast and a data beam. */
function Spire({ p, kit }: DesignProps) {
  const W = p.width;
  const D = p.depth;
  const podH = 4.8;
  const r0 = Math.min(W, D) * 0.36;
  const tiers = [
    { r: r0, h: 13 },
    { r: r0 * 0.8, h: 10.5 },
    { r: r0 * 0.6, h: 8 },
  ];
  let y = BASE + podH + 0.5;
  const placed = tiers.map((t) => {
    const out = { ...t, y };
    y += t.h + 0.6;
    return out;
  });
  const crownY = y;
  const rings = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const g = rings.current;
    if (!g) return;
    g.children[0].rotation.y += dt * 0.35;
    g.children[1].rotation.y -= dt * 0.22;
    g.children[2].rotation.y += dt * 0.5;
  });

  return (
    <group>
      <GlassVolume kit={kit} pos={[0, BASE, 0]} w={W} h={podH} d={D} floor={10} cap={0} />
      <mesh geometry={G.box} material={kit.facade} position={[0, BASE + podH + 0.25, 0]} scale={[W + 2.6, 0.5, D + 2.6]} castShadow receiveShadow raycast={noRay} />
      <EdgeTrim kit={kit} w={W + 2.6} d={D + 2.6} y={BASE + podH + 0.02} />
      <Helipad kit={kit} pos={[W / 2 - 3.4, BASE + podH + 0.5, D / 2 - 3]} />
      <Hvac kit={kit} pos={[-W / 2 + 2, BASE + podH + 0.5, -D / 2 + 1.8]} />
      <Hvac kit={kit} pos={[-W / 2 + 4.2, BASE + podH + 0.5, -D / 2 + 1.8]} />

      {placed.map((t, i) => (
        <group key={i}>
          <OctTier kit={kit} y={t.y} r={t.r} h={t.h} />
          <mesh geometry={G.oct} material={kit.metal} position={[0, t.y - 0.25, 0]} scale={[t.r * 2 + 0.9, 0.5, t.r * 2 + 0.9]} rotation={[0, Math.PI / 8, 0]} castShadow raycast={noRay} />
          <mesh material={kit.accent} position={[0, t.y - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
            <torusGeometry args={[t.r + 0.47, 0.05, 6, 64]} />
          </mesh>
        </group>
      ))}

      {/* crown, mast, beacon */}
      <mesh geometry={G.cone} material={kit.metal} position={[0, crownY + 2, 0]} scale={[tiers[2].r * 2, 4, tiers[2].r * 2]} castShadow raycast={noRay} />
      <mesh geometry={G.cyl} material={kit.alu} position={[0, crownY + 7, 0]} scale={[0.32, 8, 0.32]} raycast={noRay} />
      <mesh geometry={G.sphere} material={kit.accent} position={[0, crownY + 11.2, 0]} scale={0.9} raycast={noRay} />
      <mesh geometry={G.cylOpen} material={beamMaterial(p.def.color)} position={[0, crownY + 11.2 + 45, 0]} scale={[0.7, 90, 0.7]} raycast={noRay} />

      {/* orbiting rings */}
      <group ref={rings}>
        {[
          { y: placed[0].y + 7, r: r0 + 2.6, tilt: 0.12, tube: 0.16 },
          { y: placed[1].y + 6, r: tiers[1].r + 2.2, tilt: -0.2, tube: 0.12 },
          { y: placed[2].y + 4.5, r: tiers[2].r + 1.6, tilt: 0.26, tube: 0.08 },
        ].map((r, i) => (
          <group key={i} position={[0, r.y, 0]}>
            <group rotation={[r.tilt, 0, r.tilt * 0.6]}>
              <mesh material={kit.accent} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
                <torusGeometry args={[r.r, r.tube, 8, 128]} />
              </mesh>
              <mesh material={kit.alu} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
                <torusGeometry args={[r.r, r.tube * 2.2, 6, 128, 0.5]} />
              </mesh>
              <mesh geometry={G.sphere} material={kit.accent} position={[r.r, 0, 0]} scale={0.55} raycast={noRay} />
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

/** Stepped glass tiers receding to the back, with planted terraces. */
function Terraces({ p, kit }: DesignProps) {
  const W = p.width;
  const D = p.depth;
  const tiers = [
    { w: W, d: D, h: 4 },
    { w: W * 0.86, d: D * 0.68, h: 3.8 },
    { w: W * 0.68, d: D * 0.42, h: 3.6 },
  ];
  let y = BASE;
  const placed = tiers.map((t) => {
    const out = { ...t, y, z: -(D - t.d) / 2 };
    y += t.h + 0.35;
    return out;
  });
  const bushes: V3[] = [];
  placed.slice(0, 2).forEach((t, i) => {
    const next = placed[i + 1];
    const zFront = t.z + t.d / 2 - 0.7;
    const zBack = next.z + next.d / 2 + 0.6;
    const n = Math.floor(t.w / 1.6);
    for (let k = 0; k < n; k++) {
      bushes.push([-t.w / 2 + 0.8 + (k * (t.w - 1.6)) / Math.max(1, n - 1), t.y + t.h + 0.35, (zFront + zBack) / 2]);
    }
  });
  const top = placed[2];

  return (
    <group>
      {placed.map((t, i) => (
        <group key={i}>
          <GlassVolume kit={kit} pos={[0, t.y, t.z]} w={t.w} h={t.h} d={t.d} floor={10} capOverhang={0.45} cap={0.35} />
          <mesh geometry={G.box} material={kit.accent} position={[0, t.y + t.h + 0.02, t.z + t.d / 2 + 0.46]} scale={[t.w + 0.9, 0.06, 0.06]} raycast={noRay} />
          {i < 2 && (
            <mesh geometry={G.box} material={kit.green} position={[0, t.y + t.h + 0.45, (t.z + t.d / 2 - 0.7 + placed[i + 1].z + placed[i + 1].d / 2 + 0.6) / 2]} scale={[t.w - 0.6, 0.2, 1.4]} receiveShadow raycast={noRay} />
          )}
        </group>
      ))}
      <Bushes kit={kit} spots={bushes} />
      <SolarArray kit={kit} pos={[0, top.y + top.h + 0.35, top.z]} w={top.w * 0.7} d={top.d * 0.8} />
      <Hvac kit={kit} pos={[top.w / 2 - 1.4, top.y + top.h + 0.35, top.z - top.d / 2 + 1]} />
    </group>
  );
}

/** Recessed glass ground floor under a floating, cantilevered upper volume on V-columns. */
function Cantilever({ p, kit }: DesignProps) {
  const W = p.width;
  const D = p.depth;
  const gh = 3.8;
  const uy = BASE + gh + 0.3;
  const uw = W + 2.6;
  const ud = D + 1;
  const ox = 0.8;
  const oz = 1.2;
  const uh = 3.9;
  return (
    <group>
      <GlassVolume kit={kit} pos={[0, BASE, -D * 0.06]} w={W * 0.8} h={gh} d={D * 0.8} floor={10} cap={0} />
      <group position={[ox, uy, oz]}>
        <mesh geometry={G.box} material={kit.facade} position={[0, 0.55, 0]} scale={[uw, 1.1, ud]} castShadow receiveShadow raycast={noRay} />
        <GlassVolume kit={kit} pos={[0, 1.1, 0]} w={uw - 0.3} h={1.7} d={ud - 0.3} mull={1.2} floor={10} cap={0} />
        <mesh geometry={G.box} material={kit.facade} position={[0, 2.8 + 0.55, 0]} scale={[uw, 1.1, ud]} castShadow receiveShadow raycast={noRay} />
        <mesh geometry={G.box} material={kit.accent} position={[0, -0.02, ud / 2 - 0.05]} scale={[uw, 0.07, 0.1]} raycast={noRay} />
        <mesh geometry={G.box} material={kit.accent} position={[uw / 2 - 0.05, -0.02, 0]} scale={[0.1, 0.07, ud]} raycast={noRay} />
        <Hvac kit={kit} pos={[-uw / 2 + 2, uh + 0.02, -ud / 2 + 1.5]} />
        <Hvac kit={kit} pos={[-uw / 2 + 4.2, uh + 0.02, -ud / 2 + 1.5]} />
        <Hvac kit={kit} pos={[-uw / 2 + 6.4, uh + 0.02, -ud / 2 + 1.5]} />
        {/* rooftop sign frame */}
        <group position={[uw / 4, uh, ud / 2 - 1]}>
          <mesh geometry={G.box} material={kit.alu} position={[-1.6, 0.9, 0]} scale={[0.12, 1.8, 0.12]} raycast={noRay} />
          <mesh geometry={G.box} material={kit.alu} position={[1.6, 0.9, 0]} scale={[0.12, 1.8, 0.12]} raycast={noRay} />
          <mesh geometry={G.box} material={kit.accent} position={[0, 1.5, 0]} scale={[3.4, 0.5, 0.08]} raycast={noRay} />
        </group>
      </group>
      {/* V-columns carrying the cantilever */}
      {[-1, 1].map((s) => (
        <group key={s} position={[ox + s * (uw / 2 - 2.4), BASE, oz + ud / 2 - 1.2]}>
          <mesh geometry={G.cyl} material={kit.alu} position={[-0.55, gh / 2 + 0.15, 0]} rotation={[0, 0, -0.28]} scale={[0.22, gh + 0.6, 0.22]} castShadow raycast={noRay} />
          <mesh geometry={G.cyl} material={kit.alu} position={[0.55, gh / 2 + 0.15, 0]} rotation={[0, 0, 0.28]} scale={[0.22, gh + 0.6, 0.22]} castShadow raycast={noRay} />
        </group>
      ))}
    </group>
  );
}

/** Low pavilion with vertical sun-shading fins, sawtooth solar roof and EV chargers. */
function Solar({ p, kit }: DesignProps) {
  const W = p.width;
  const D = p.depth;
  const h = 4.2;
  const fins = useMemo(() => {
    const out: V3[] = [];
    const n = Math.floor(W / 0.9);
    for (let i = 0; i <= n; i++) {
      const x = -W / 2 + (i * W) / n;
      out.push([x, BASE + h / 2, D / 2 + 0.38], [x, BASE + h / 2, -D / 2 - 0.38]);
    }
    return out;
  }, [W, D]);
  return (
    <group>
      <GlassVolume kit={kit} pos={[0, BASE, 0]} w={W} h={h} d={D} floor={10} cap={0} />
      <mesh geometry={G.box} material={kit.facade} position={[0, BASE + h + 0.22, 0]} scale={[W + 1.8, 0.44, D + 1.8]} castShadow receiveShadow raycast={noRay} />
      <EdgeTrim kit={kit} w={W + 1.8} d={D + 1.8} y={BASE + h} t={0.06} />
      <Instances frames={1} geometry={G.box} material={kit.alu} limit={fins.length + 1} castShadow>
        {fins.map((f, i) => (
          <Instance key={i} position={f} scale={[0.1, h, 0.7]} />
        ))}
      </Instances>
      <SolarArray kit={kit} pos={[0, BASE + h + 0.44, 0]} w={W - 0.4} d={D} rowGap={2.1} />
      {[-1.5, -0.5, 0.5, 1.5].map((k) => (
        <group key={k} position={[k * 2.6, BASE, D / 2 + 2.4]}>
          <mesh geometry={G.box} material={kit.facade} position={[0, 0.7, 0]} scale={[0.5, 1.4, 0.35]} castShadow raycast={noRay} />
          <mesh geometry={G.box} material={kit.accent} position={[0, 1.05, 0.18]} scale={[0.32, 0.32, 0.02]} raycast={noRay} />
        </group>
      ))}
    </group>
  );
}

/** Stone podium with a ribbon window, a geodesic glass dome, oculus and a compass needle. */
function Dome({ p, kit }: DesignProps) {
  const W = p.width;
  const D = p.depth;
  const ph = 3.4;
  const m = Math.min(W, D);
  const sx = W / m;
  const sz = D / m;
  const r = m * 0.98;
  const needle = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (needle.current) needle.current.rotation.y += dt * 0.5;
  });
  const top = BASE + ph + 0.45;
  return (
    <group>
      <GlassVolume kit={kit} pos={[0, BASE, 0]} w={W} h={ph} d={D} floor={10} cap={0} />
      <mesh geometry={G.box} material={kit.facade} position={[0, top - 0.22, 0]} scale={[W + 1.2, 0.45, D + 1.2]} castShadow receiveShadow raycast={noRay} />
      <EdgeTrim kit={kit} w={W + 1.2} d={D + 1.2} y={top - 0.46} t={0.06} />
      <group position={[0, top, 0]} scale={[sx, 0.82, sz]}>
        <mesh geometry={G.hemi} material={kit.interior} scale={r * 0.92} raycast={noRay} />
        <mesh geometry={G.hemi} material={kit.glass} scale={r} raycast={noRay} />
        <mesh material={kit.wire} scale={r * 1.005} raycast={noRay}>
          <sphereGeometry args={[0.5, 22, 7, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      </group>
      <mesh material={kit.accent} position={[0, top + 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[sx, sz, 1]} raycast={noRay}>
        <torusGeometry args={[r / 2 + 0.05, 0.09, 8, 128]} />
      </mesh>
      {/* oculus + compass needle */}
      <mesh material={kit.accent} position={[0, top + (r / 2) * 0.82 + 0.05, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={noRay}>
        <torusGeometry args={[1.1, 0.12, 8, 48]} />
      </mesh>
      <mesh ref={needle} geometry={G.octa} material={kit.accent} position={[0, top + (r / 2) * 0.82 + 2.4, 0]} scale={[0.5, 2.6, 0.5]} raycast={noRay} />
    </group>
  );
}

function ringShape(rx: number, rz: number, k: number) {
  const s = new THREE.Shape();
  s.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0);
  const hole = new THREE.Path();
  hole.absellipse(0, 0, rx * k, rz * k, 0, Math.PI * 2, true, 0);
  s.holes.push(hole);
  return s;
}

/** Oval ring building around a courtyard pitch (Toto Smart). */
function Ring({ p, kit }: DesignProps) {
  const rx = p.width / 2 + 0.6;
  const rz = p.depth / 2 + 0.6;
  const k = 0.56;
  const fh = 3;
  const geos = useMemo(() => {
    const core = new THREE.ExtrudeGeometry(ringShape(rx - 0.35, rz - 0.35, (rx * k + 0.35) / (rx - 0.35)), { depth: fh * 2, bevelEnabled: false, curveSegments: 64 });
    const slab = new THREE.ExtrudeGeometry(ringShape(rx + 0.15, rz + 0.15, (rx * k - 0.15) / (rx + 0.15)), { depth: 0.22, bevelEnabled: false, curveSegments: 64 });
    const roof = new THREE.ExtrudeGeometry(ringShape(rx + 1.1, rz + 1.1, (rx * k - 0.7) / (rx + 1.1)), { depth: 0.45, bevelEnabled: false, curveSegments: 64 });
    return { core, slab, roof };
  }, [rx, rz]);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  const cols = useMemo(() => {
    const n = 36;
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [Math.cos(a) * (rx + 0.75), Math.sin(a) * (rz + 0.75)] as const;
    });
  }, [rx, rz]);
  const lineMat = kit.accent;
  const lawnR = rx * k - 0.4;
  const lawnZ = rz * k - 0.4;
  return (
    <group>
      <group rotation={[-Math.PI / 2, 0, 0]} position={[0, BASE, 0]}>
        <mesh geometry={geos.core} material={kit.interior} castShadow raycast={noRay} />
        <mesh geometry={geos.slab} material={kit.facade} position={[0, 0, fh]} raycast={noRay} />
        <mesh geometry={geos.roof} material={kit.facade} position={[0, 0, fh * 2]} castShadow receiveShadow raycast={noRay} />
      </group>
      <mesh geometry={G.cylOpen} material={kit.glass} position={[0, BASE + fh, 0]} scale={[rx * 2, fh * 2, rz * 2]} raycast={noRay} />
      <mesh geometry={G.cylOpen} material={kit.glass} position={[0, BASE + fh, 0]} scale={[rx * k * 2, fh * 2, rz * k * 2]} raycast={noRay} />
      <Instances frames={1} geometry={G.cyl} material={kit.alu} limit={cols.length} castShadow>
        {cols.map(([x, z], i) => (
          <Instance key={i} position={[x, BASE + fh, z]} scale={[0.16, fh * 2, 0.16]} />
        ))}
      </Instances>
      <mesh material={kit.accent} position={[0, BASE + fh * 2 + 0.47, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, rz / rx, 1]} raycast={noRay}>
        <torusGeometry args={[rx + 1.1, 0.07, 6, 160]} />
      </mesh>
      {/* courtyard pitch */}
      <mesh material={kit.green} position={[0, BASE + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[lawnR, lawnZ, 1]} receiveShadow raycast={noRay}>
        <circleGeometry args={[1, 64]} />
      </mesh>
      <group position={[0, BASE + 0.05, 0]}>
        <mesh geometry={G.box} material={lineMat} scale={[0.06, 0.02, lawnZ * 1.2]} raycast={noRay} />
        <mesh material={lineMat} rotation={[-Math.PI / 2, 0, 0]} raycast={noRay}>
          <ringGeometry args={[1.1, 1.18, 48]} />
        </mesh>
        <EdgeTrim kit={kit} w={lawnR * 1.25} d={lawnZ * 1.2} y={0} t={0.06} />
      </group>
    </group>
  );
}

/** Metal-clad data centre: light slits, glass lobby corner, dishes, masts and HVAC. */
function DataCenter({ p, kit }: DesignProps) {
  const W = p.width;
  const D = p.depth;
  const h = 7;
  const slits = useMemo(() => {
    const out: { p: V3; s: V3 }[] = [];
    const n = Math.floor(W / 1.3);
    for (let i = 1; i < n; i++) {
      const x = -W / 2 + (i * W) / n;
      if (x > W / 2 - W * 0.34) continue; // lobby corner
      out.push({ p: [x, BASE + h * 0.52, D / 2 + 0.01], s: [0.07, h * 0.72, 0.04] }, { p: [x, BASE + h * 0.52, -D / 2 - 0.01], s: [0.07, h * 0.72, 0.04] });
    }
    const m = Math.floor(D / 1.3);
    for (let i = 1; i < m; i++) {
      const z = -D / 2 + (i * D) / m;
      out.push({ p: [-W / 2 - 0.01, BASE + h * 0.52, z], s: [0.04, h * 0.72, 0.07] });
    }
    return out;
  }, [W, D]);
  const lw = W * 0.32;
  const ld = D * 0.36;
  return (
    <group>
      <mesh geometry={G.box} material={kit.metal} position={[0, BASE + h / 2, 0]} scale={[W, h, D]} castShadow receiveShadow raycast={noRay} />
      <Instances frames={1} geometry={G.box} material={kit.accent} limit={slits.length + 1}>
        {slits.map((s, i) => (
          <Instance key={i} position={s.p} scale={s.s} />
        ))}
      </Instances>
      <GlassVolume kit={kit} pos={[W / 2 - lw / 2 + 0.35, BASE, D / 2 - ld / 2 + 0.35]} w={lw} h={h + 0.6} d={ld} cap={0.3} />
      <mesh geometry={G.box} material={kit.alu} position={[0, BASE + h + 0.3, 0]} scale={[W + 0.2, 0.6, D + 0.2]} raycast={noRay} />
      <EdgeTrim kit={kit} w={W + 0.24} d={D + 0.24} y={BASE + h + 0.6} t={0.06} />
      {[
        [-W / 2 + 2, -D / 2 + 1.8],
        [-W / 2 + 4.2, -D / 2 + 1.8],
        [-W / 2 + 6.4, -D / 2 + 1.8],
        [-W / 2 + 2, -D / 2 + 3.8],
        [-W / 2 + 4.2, -D / 2 + 3.8],
      ].map(([x, z], i) => (
        <Hvac key={i} kit={kit} pos={[x, BASE + h + 0.6, z]} />
      ))}
      <Dish kit={kit} pos={[W / 2 - 3.2, BASE + h + 0.6, -D / 2 + 2.6]} rot={0.6} />
      <Dish kit={kit} pos={[0.5, BASE + h + 0.6, D / 2 - 2.4]} rot={-0.4} />
      <Antenna kit={kit} pos={[W / 2 - 1.2, BASE + h + 0.6, -D / 2 + 1.2]} h={7} />
      <Antenna kit={kit} pos={[-W / 2 + 1.2, BASE + h + 0.6, D / 2 - 1.2]} h={5} />
    </group>
  );
}

/** Rounded arena: stone bands, glass ribbon, neon rings, low metal dome and an LED façade screen. */
function Arena({ p, kit }: DesignProps) {
  const rx = p.width / 2 + 0.3;
  const rz = p.depth / 2 + 0.3;
  const bands = [
    { y: BASE, h: 1.4, m: 'facade' as const, k: 1 },
    { y: BASE + 1.4, h: 2.6, m: 'glass' as const, k: 0.99 },
    { y: BASE + 4, h: 1.8, m: 'facade' as const, k: 1.02 },
  ];
  const top = BASE + 5.8;
  return (
    <group>
      <mesh geometry={G.cyl} material={kit.interior} position={[0, BASE + 2.7, 0]} scale={[rx * 2 - 0.6, 2.6, rz * 2 - 0.6]} castShadow raycast={noRay} />
      {bands.map((b, i) => (
        <mesh
          key={i}
          geometry={b.m === 'glass' ? G.cylOpen : G.cyl}
          material={kit[b.m]}
          position={[0, b.y + b.h / 2, 0]}
          scale={[rx * 2 * b.k, b.h, rz * 2 * b.k]}
          castShadow={b.m !== 'glass'}
          receiveShadow
          raycast={noRay}
        />
      ))}
      {[BASE + 1.4, BASE + 4].map((y) => (
        <mesh key={y} material={kit.accent} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, rz / rx, 1]} raycast={noRay}>
          <torusGeometry args={[rx * 1.005 + 0.04, 0.07, 6, 128]} />
        </mesh>
      ))}
      <mesh geometry={G.hemi} material={kit.alu} position={[0, top, 0]} scale={[rx * 2, 2.4, rz * 2]} castShadow raycast={noRay} />
      {[0.55, 0.8].map((k) => (
        <mesh key={k} material={kit.accent} position={[0, top + 1.2 * Math.sqrt(1 - k * k), 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, rz / rx, 1]} raycast={noRay}>
          <torusGeometry args={[rx * k, 0.05, 6, 96]} />
        </mesh>
      ))}
      <mesh material={kit.accent} position={[0, top + 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, rz / rx, 1]} raycast={noRay}>
        <torusGeometry args={[rx, 0.1, 6, 128]} />
      </mesh>
      {/* LED screen above the entrance */}
      <group position={[0, BASE + 4.9, rz * 1.02 + 0.15]}>
        <mesh geometry={G.box} material={kit.metal} scale={[rx * 0.9 + 0.3, 2, 0.2]} raycast={noRay} />
        <mesh material={screenMaterial(p.def.color)} position={[0, 0, 0.11]} scale={[rx * 0.9, 1.7, 1]} raycast={noRay}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      </group>
      {/* entrance canopy */}
      <mesh geometry={G.box} material={kit.facade} position={[0, BASE + 3.2, rz + 1.6]} scale={[rx * 0.9, 0.3, 3.6]} castShadow raycast={noRay} />
      <mesh geometry={G.box} material={kit.accent} position={[0, BASE + 3.05, rz + 3.4]} scale={[rx * 0.9, 0.06, 0.08]} raycast={noRay} />
    </group>
  );
}

const siteMat = {
  concrete: new THREE.MeshStandardMaterial({ color: '#a9a49b', roughness: 0.92 }),
  steel: new THREE.MeshStandardMaterial({ color: '#c9a227', roughness: 0.55, metalness: 0.5 }),
  scaffold: new THREE.MeshStandardMaterial({ color: '#9aa3ad', roughness: 0.4, metalness: 0.8 }),
  plank: new THREE.MeshStandardMaterial({ color: '#8c6a43', roughness: 0.8 }),
  fence: new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.7 }),
  fenceWhite: new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.7 }),
  cable: new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.6 }),
};

/** A project that is not live yet: concrete frame going up, scaffolding, a tower crane and a site fence. */
function Construction({ p }: DesignProps) {
  const W = p.width;
  const D = p.depth;
  const levels = 3;
  const fh = 3.3;
  const crane = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (crane.current) crane.current.rotation.y = Math.sin(clock.elapsedTime * 0.08 + p.index) * 1.2;
  });
  const columns = useMemo(() => {
    const out: V3[] = [];
    const nx = Math.max(2, Math.round(W / 4));
    const nz = Math.max(2, Math.round(D / 4));
    for (let l = 0; l < levels; l++) {
      for (let i = 0; i <= nx; i++) {
        for (let j = 0; j <= nz; j++) {
          // the top level is still being built: only part of its columns are up
          if (l === levels - 1 && (i + j) % 3 === 0) continue;
          out.push([-W / 2 + (i * W) / nx, BASE + l * fh + fh / 2, -D / 2 + (j * D) / nz]);
        }
      }
    }
    return out;
  }, [W, D]);
  const scaffold = useMemo(() => {
    const posts: { p: V3; s: V3 }[] = [];
    const n = Math.max(3, Math.round(W / 2));
    const h = levels * fh + 1.2;
    for (let i = 0; i <= n; i++) {
      const x = -W / 2 + (i * W) / n;
      posts.push({ p: [x, BASE + h / 2, D / 2 + 0.9], s: [0.07, h, 0.07] }, { p: [x, BASE + h / 2, D / 2 + 1.9], s: [0.07, h, 0.07] });
    }
    for (let l = 1; l <= levels; l++) {
      const y = BASE + l * fh;
      posts.push({ p: [0, y, D / 2 + 0.9], s: [W, 0.06, 0.06] }, { p: [0, y, D / 2 + 1.9], s: [W, 0.06, 0.06] });
    }
    return posts;
  }, [W, D]);
  const mastH = levels * fh + 14;
  return (
    <group>
      {/* finished slabs (the top one is half poured) */}
      {Array.from({ length: levels }, (_, l) => (
        <mesh key={l} geometry={G.box} material={siteMat.concrete} position={[l === levels - 1 ? -W / 4 : 0, BASE + l * fh + 0.12, 0]} scale={[l === levels - 1 ? W / 2 : W, 0.24, D]} castShadow receiveShadow raycast={noRay} />
      ))}
      <mesh geometry={G.box} material={siteMat.concrete} position={[0, BASE + levels * fh - fh + 0.12 + fh, 0]} scale={[W * 0.35, 0.24, D * 0.6]} castShadow raycast={noRay} />
      <Instances frames={1} geometry={G.box} material={siteMat.concrete} limit={columns.length + 1} castShadow>
        {columns.map((c, i) => (
          <Instance key={i} position={c} scale={[0.42, fh, 0.42]} />
        ))}
      </Instances>
      {/* scaffolding with planks on the front */}
      <Instances frames={1} geometry={G.box} material={siteMat.scaffold} limit={scaffold.length + 1}>
        {scaffold.map((x, i) => (
          <Instance key={i} position={x.p} scale={x.s} />
        ))}
      </Instances>
      {Array.from({ length: levels }, (_, l) => (
        <mesh key={`pl${l}`} geometry={G.box} material={siteMat.plank} position={[0, BASE + (l + 1) * fh + 0.05, D / 2 + 1.4]} scale={[W, 0.06, 1]} raycast={noRay} />
      ))}
      {/* tower crane beside the building */}
      <group position={[W / 2 + 3.5, BASE, -D / 4]}>
        <mesh geometry={G.box} material={siteMat.concrete} position={[0, 0.3, 0]} scale={[3, 0.6, 3]} raycast={noRay} />
        <mesh geometry={G.box} material={siteMat.steel} position={[0, mastH / 2, 0]} scale={[1.3, mastH, 1.3]} castShadow raycast={noRay} />
        <mesh geometry={G.box} material={kit_wire} position={[0, mastH / 2, 0]} scale={[1.34, mastH, 1.34]} raycast={noRay} />
        <group ref={crane} position={[0, mastH, 0]}>
          <mesh geometry={G.box} material={siteMat.steel} position={[0, 0.9, 0]} scale={[1.6, 1.8, 1.6]} castShadow raycast={noRay} />
          <mesh geometry={G.box} material={siteMat.steel} position={[0, 2.2, -8]} scale={[0.9, 0.9, 20]} castShadow raycast={noRay} />
          <mesh geometry={G.box} material={siteMat.steel} position={[0, 2.2, 5]} scale={[0.9, 0.7, 8]} castShadow raycast={noRay} />
          <mesh geometry={G.box} material={siteMat.concrete} position={[0, 1.4, 8]} scale={[2.2, 1.6, 2]} castShadow raycast={noRay} />
          <mesh geometry={G.cyl} material={siteMat.cable} position={[0, -3, -13]} scale={[0.05, 10, 0.05]} raycast={noRay} />
          <mesh geometry={G.box} material={siteMat.fence} position={[0, -8.1, -13]} scale={[0.6, 0.4, 0.6]} raycast={noRay} />
          <mesh geometry={G.sphere} material={glowRed} position={[0, 2.9, -17.6]} scale={0.3} raycast={noRay} />
        </group>
      </group>
      {/* site fence (hoarding) with a lit sign */}
      {[
        [0, D / 2 + 3.2, W + 6, 0],
        [0, -D / 2 - 1.8, W + 6, 0],
        [W / 2 + 6.8, 0.7, D + 5, Math.PI / 2],
        [-W / 2 - 2.9, 0.7, D + 5, Math.PI / 2],
      ].map(([x, z, len, r], i) => (
        <mesh key={i} geometry={G.box} material={i % 2 ? siteMat.fenceWhite : siteMat.fence} position={[x, 1.1, z]} rotation={[0, r, 0]} scale={[len, 1.8, 0.08]} castShadow raycast={noRay} />
      ))}
    </group>
  );
}

const kit_wire = new THREE.MeshBasicMaterial({ color: '#3f3a2a', wireframe: true });
const glowRed = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ef4444').multiplyScalar(3), toneMapped: false });

export default function Architecture({ p, kit }: DesignProps) {
  switch (p.def.archetype) {
    case 'construction':
      return <Construction p={p} kit={kit} />;
    case 'spire':
      return <Spire p={p} kit={kit} />;
    case 'terraces':
      return <Terraces p={p} kit={kit} />;
    case 'cantilever':
      return <Cantilever p={p} kit={kit} />;
    case 'solar':
      return <Solar p={p} kit={kit} />;
    case 'dome':
      return <Dome p={p} kit={kit} />;
    case 'ring':
      return <Ring p={p} kit={kit} />;
    case 'datacenter':
      return <DataCenter p={p} kit={kit} />;
    case 'arena':
      return <Arena p={p} kit={kit} />;
  }
}
