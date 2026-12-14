'use client';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { asset } from '@/lib/utils';
import { useCampus } from '@/store/useCampus';
import { inLake, SHORE } from './plan';
import { rng } from './site';
import { WX } from './weather';

/**
 * The city around the campus, out to the horizon: an urban ground (streets, roofs, courtyards)
 * and a few thousand instanced buildings with procedural windows, fading into the haze.
 * It starts beyond the residential blocks and never touches the lake, so the campus reads as
 * a district inside a real city on the water.
 */
const INNER = 205;
const OUTER_R = 1900;
const BUILD_R = 1350;
/** City grid: a block every BLOCK metres with STREET-wide streets. */
const BLOCK = 80;
const STREET = 9;

const noRay = () => null;
const keepOffLake = (x: number, z: number, m: number) => inLake(x, z, SHORE.promOut + m);

/* ── ground: streets, pavements, roofs and green courtyards, one tile = one block ── */

function groundTexture(grass: CanvasImageSource) {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const px = S / BLOCK;
  // pavement
  g.fillStyle = '#a39e95';
  g.fillRect(0, 0, S, S);
  // street along two edges (the tile repeats, so every block is ringed by streets)
  g.fillStyle = '#6f7276';
  g.fillRect(0, 0, S, STREET * px);
  g.fillRect(0, 0, STREET * px, S);
  // lane markings
  g.strokeStyle = 'rgba(245,245,235,0.75)';
  g.lineWidth = 2;
  g.setLineDash([14, 12]);
  g.beginPath();
  g.moveTo(0, (STREET / 2) * px);
  g.lineTo(S, (STREET / 2) * px);
  g.moveTo((STREET / 2) * px, 0);
  g.lineTo((STREET / 2) * px, S);
  g.stroke();
  g.setLineDash([]);
  // crossings
  g.fillStyle = 'rgba(240,240,232,0.8)';
  for (let i = 0; i < 6; i++) {
    g.fillRect((STREET + 1) * px, (1 + i * 1.3) * px, 3 * px, 0.6 * px);
    g.fillRect((1 + i * 1.3) * px, (STREET + 1) * px, 0.6 * px, 3 * px);
  }
  // inner block: a green courtyard with lawn variation and tree canopies
  const m = (STREET + 3) * px;
  // courtyard: the photographed lawn, a little muted (seen from far away)
  g.save();
  g.beginPath();
  g.rect(m, m, S - m - 3 * px, S - m - 3 * px);
  g.clip();
  const pat = g.createPattern(grass, 'repeat');
  if (pat) {
    pat.setTransform(new DOMMatrix().scale(0.22));
    g.fillStyle = pat;
  } else g.fillStyle = '#6f8f4e';
  g.fillRect(m, m, S - m - 3 * px, S - m - 3 * px);
  g.fillStyle = 'rgba(120,120,100,0.18)';
  g.fillRect(m, m, S - m - 3 * px, S - m - 3 * px);
  g.restore();
  const r = rng(4242);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${60 + r() * 50},${110 + r() * 50},${40 + r() * 30},0.35)`;
    g.fillRect(m + r() * (S - m - 3 * px), m + r() * (S - m - 3 * px), 3, 3);
  }
  for (let i = 0; i < 40; i++) {
    const x = m + 8 + r() * (S - m - 3 * px - 16);
    const y = m + 8 + r() * (S - m - 3 * px - 16);
    const rad = 6 + r() * 9;
    const grad = g.createRadialGradient(x - rad * 0.3, y - rad * 0.3, 1, x, y, rad);
    grad.addColorStop(0, '#79a650');
    grad.addColorStop(1, '#3d6a2c');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** One merged mesh of 40 m cells, skipping the lake and the campus, UVs in city-block units. */
function groundGeometry() {
  const cell = 40;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let x = -OUTER_R; x < OUTER_R; x += cell) {
    for (let z = -OUTER_R; z < OUTER_R; z += cell) {
      const cx = x + cell / 2;
      const cz = z + cell / 2;
      const r = Math.hypot(cx, cz);
      if (r < INNER + cell * 0.5 || r > OUTER_R) continue;
      if (keepOffLake(cx, cz, 26)) continue;
      const n = pos.length / 3;
      for (const [dx, dz] of [
        [0, 0],
        [cell, 0],
        [cell, cell],
        [0, cell],
      ]) {
        pos.push(x + dx, 0, z + dz);
        uv.push((x + dx) / BLOCK, -(z + dz) / BLOCK);
      }
      idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  return g;
}

/* ── buildings ── */

interface Lot {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rot: number;
  tint: THREE.Color;
}

const TINTS = ['#f1ede4', '#e9e3d6', '#dcdcd8', '#f4f1ea', '#d8d2c4', '#cfd6dc', '#e6dfcf'].map((c) => new THREE.Color(c));

function lots(dense: boolean): Lot[] {
  // the light profile (phones, software rendering) keeps the nearer city and lets the haze do the rest
  const reach = dense ? BUILD_R : 820;
  const r = rng(77031);
  const out: Lot[] = [];
  const keep = dense ? 1 : 0.55;
  for (let bx = -reach; bx < reach; bx += BLOCK) {
    for (let bz = -reach; bz < reach; bz += BLOCK) {
      // lots line the inside of the block, clear of the streets
      const x0 = Math.floor(bx / BLOCK) * BLOCK + STREET + 3;
      const z0 = Math.floor(bz / BLOCK) * BLOCK + STREET + 3;
      const inner = BLOCK - STREET - 6;
      const n = 2 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        if (r() > keep) continue;
        const w = 14 + r() * 14;
        const d = 12 + r() * 10;
        const x = x0 + w / 2 + r() * (inner - w);
        const z = z0 + d / 2 + r() * (inner - d);
        const dist = Math.hypot(x, z);
        if (dist < INNER + 12 || dist > reach) continue;
        if (keepOffLake(x, z, 34)) continue;
        // low near the campus, a skyline of towers further out
        const near = THREE.MathUtils.clamp((dist - INNER) / 260, 0, 1);
        // mostly six- to twelve-storey housing, an occasional residential tower
        const tower = r() < 0.012 + near * 0.03;
        const h = tower ? 50 + r() * 45 : 10 + r() * (10 + near * 16);
        out.push({ x, z, w: tower ? Math.min(w, 22) : w, d: tower ? Math.min(d, 22) : d, h, rot: r() < 0.85 ? 0 : (r() - 0.5) * 0.5, tint: TINTS[Math.floor(r() * TINTS.length)] });
      }
    }
  }
  // drop lots that overlap an earlier one
  const kept: Lot[] = [];
  for (const l of out) {
    if (kept.some((k) => Math.abs(k.x - l.x) < (k.w + l.w) / 2 + 2 && Math.abs(k.z - l.z) < (k.d + l.d) / 2 + 2)) continue;
    kept.push(l);
  }
  return kept;
}

const CITY_TEX = [asset('/textures/city/office.jpg'), asset('/textures/city/night_windows.jpg'), asset('/textures/city/curtain_wall.jpg')];

/**
 * Façades from world position, so every box gets real-scale windows whatever its size:
 * - housing: plaster with a 3 m × 3.2 m window grid (procedural, tinted per building);
 * - offices: a photographed ribbon-window façade (ambientCG Facade006, CC0);
 * - towers: a photographed glass curtain wall (ambientCG Facade002, CC0);
 * - at night: photographed lit windows with people and blinds (ambientCG Facade009, CC0).
 */
function facadeMaterial(night: { value: number }, tex: THREE.Texture[]) {
  const [office, nightWin, curtain] = tex;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, envMapIntensity: 0.7 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = night;
    sh.uniforms.uOffice = { value: office };
    sh.uniforms.uNightWin = { value: nightWin };
    sh.uniforms.uCurtain = { value: curtain };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;\nvarying float vKind;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 wpI = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpI = instanceMatrix * wpI;
        #endif
        vWp = (modelMatrix * wpI).xyz;
        mat3 nm = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          nm = nm * mat3(instanceMatrix);
        #endif
        vWn = normalize(nm * objectNormal);
        // 0 = housing, 1 = office, 2 = glass tower: from the building's height and position
        float kh = 0.0;
        #ifdef USE_INSTANCING
          float bh = length(instanceMatrix[1].xyz);
          float hs = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
          kh = bh > 45.0 ? 2.0 : (hs < 0.34 ? 1.0 : 0.0);
        #endif
        vKind = kh;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;\nvarying float vKind;\nuniform float uNight;\nuniform sampler2D uOffice;\nuniform sampler2D uNightWin;\nuniform sampler2D uCurtain;\nfloat hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float wall = 1.0 - step(0.5, abs(vWn.y));
        vec2 f = vec2(abs(vWn.x) > abs(vWn.z) ? vWp.z : vWp.x, vWp.y);
        vec2 cellId = floor(f / vec2(3.0, 3.2));
        vec2 g = fract(f / vec2(3.0, 3.2));
        float win = step(0.16, g.x) * step(g.x, 0.84) * step(0.3, g.y) * step(g.y, 0.86) * step(3.0, vWp.y) * wall;
        float slab = wall * (1.0 - step(0.07, g.y));
        vec3 glass = mix(vec3(0.22, 0.31, 0.40), vec3(0.42, 0.55, 0.66), hash2(cellId));
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, win * 0.92);
        diffuseColor.rgb *= 1.0 - slab * 0.18;
        // photographed façades for offices (one ribbon-window tile ≈ 20 m × 25.6 m) and towers
        float isOffice = wall * step(0.5, vKind) * (1.0 - step(1.5, vKind));
        float isTower = wall * step(1.5, vKind);
        vec3 officeC = texture2D(uOffice, f / vec2(20.0, 25.6)).rgb;
        vec3 towerC = texture2D(uCurtain, f / vec2(36.0, 36.0)).rgb;
        diffuseColor.rgb = mix(diffuseColor.rgb, officeC * 1.08, isOffice);
        diffuseColor.rgb = mix(diffuseColor.rgb, towerC * 1.15, isTower);
        win = mix(win, 0.0, isOffice + isTower);
        // roofs: light grey membrane
        float roofV = hash2(floor(vWp.xz / 9.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.3, 0.3) + roofV * 0.1, step(0.5, vWn.y));
        // night: photographed lit windows (blinds, people, desk lamps), a different crop per building
        vec2 nuv = f / vec2(30.0, 32.0) + vec2(hash2(floor(vWp.xz / 40.0)), 0.0);
        vec3 lit = texture2D(uNightWin, nuv).rgb * wall * step(3.0, vWp.y);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, win);\nroughnessFactor = mix(roughnessFactor, 0.35, isOffice);\nroughnessFactor = mix(roughnessFactor, 0.08, isTower);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lit * uNight * 2.2;');
  };
  return m;
}

/** A clumpy canopy: a subdivided sphere with its surface pushed in and out (smooth-shaded). */
function treeGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 3);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 1 + 0.16 * Math.sin(v.x * 5.1 + v.y * 3.3) * Math.cos(v.z * 4.7 - v.y * 2.1) + 0.08 * Math.sin(v.x * 11 + v.z * 9);
    v.multiplyScalar(n);
    v.y *= 0.85;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  g.translate(0, 1, 0);
  return g;
}

export default function Skyline() {
  const quality = useCampus((s) => s.quality);
  const night = useCampus((s) => s.timeOfDay === 'night');
  const dense = quality === 'high';

  const grassTex = useTexture(asset('/textures/grass_cc0.jpg'));
  const ground = useMemo(() => {
    const map = groundTexture(grassTex.image as CanvasImageSource);
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.95, envMapIntensity: 0.3 });
    // a ring past the modelled city, with the same city-block UVs (its local y is world −z)
    const ring = new THREE.RingGeometry(OUTER_R - 30, 5600, 96, 1);
    const p = ring.attributes.position;
    const uv = ring.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / BLOCK, p.getY(i) / BLOCK);
    return { geo: groundGeometry(), mat, map, ring };
  }, [grassTex]);
  useEffect(() => () => {
    ground.geo.dispose();
    ground.ring.dispose();
    ground.mat.dispose();
    ground.map.dispose();
  }, [ground]);

  const nightU = useMemo(() => ({ value: 0 }), []);
  const tex = useTexture(CITY_TEX);
  const city = useMemo(() => {
    tex.forEach((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
    });
    const list = lots(dense);
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const mat = facadeMaterial(nightU, tex);
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const o = new THREE.Object3D();
    list.forEach((l, i) => {
      o.position.set(l.x, 0, l.z);
      o.rotation.set(0, l.rot, 0);
      o.scale.set(l.w, l.h, l.d);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, l.tint);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.raycast = noRay;

    // street trees along the block edges and in courtyards
    const r = rng(5150);
    const trees: [number, number, number][] = [];
    const want = dense ? 5200 : 1100;
    const reach = dense ? BUILD_R : 820;
    for (let i = 0; trees.length < want && i < want * 6; i++) {
      const x = (r() * 2 - 1) * reach;
      const z = (r() * 2 - 1) * reach;
      const d = Math.hypot(x, z);
      if (d < INNER + 8 || d > reach) continue;
      if (keepOffLake(x, z, 30)) continue;
      const lx = ((x % BLOCK) + BLOCK) % BLOCK;
      const lz = ((z % BLOCK) + BLOCK) % BLOCK;
      if (lx < STREET + 1 || lz < STREET + 1) continue; // not on the street
      if (list.some((l) => Math.abs(l.x - x) < l.w / 2 + 2 && Math.abs(l.z - z) < l.d / 2 + 2)) continue;
      trees.push([x, z, 2.6 + r() * 2.6]);
    }
    const tgeo = treeGeometry();
    const tmat = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.35 });
    const tm = new THREE.InstancedMesh(tgeo, tmat, trees.length);
    const greens = ['#4a6e32', '#58803a', '#3e6230', '#66884a', '#52743e', '#6f8c4f'].map((c) => new THREE.Color(c));
    trees.forEach(([x, z, s], i) => {
      o.position.set(x, 1.2, z);
      o.rotation.set(0, r() * 6, 0);
      o.scale.set(s, s * 0.9, s);
      o.updateMatrix();
      tm.setMatrixAt(i, o.matrix);
      tm.setColorAt(i, greens[i % greens.length]);
    });
    tm.instanceMatrix.needsUpdate = true;
    if (tm.instanceColor) tm.instanceColor.needsUpdate = true;
    tm.frustumCulled = false;
    tm.raycast = noRay;
    return { mesh, geo, mat, tm, tgeo, tmat };
  }, [dense, nightU, tex]);
  useEffect(() => () => {
    city.geo.dispose();
    city.mat.dispose();
    city.tgeo.dispose();
    city.tmat.dispose();
    city.mesh.dispose();
    city.tm.dispose();
  }, [city]);

  useFrame(() => {
    nightU.value = night ? 1 : WX.grey * 0.25;
  });

  return (
    <group>
      <mesh geometry={ground.geo} material={ground.mat} position={[0, 0.03, 0]} receiveShadow raycast={noRay} />
      {/* beyond the modelled city: the same ground out to where the haze swallows it */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} geometry={ground.ring} material={ground.mat} raycast={noRay} />
      <primitive object={city.mesh} />
      <primitive object={city.tm} />
    </group>
  );
}
