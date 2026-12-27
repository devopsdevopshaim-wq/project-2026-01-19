'use client';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { asset } from '@/lib/utils';
import { useCampus } from '@/store/useCampus';
import { WX } from '../world/weather';

/**
 * Photographed building façades (ambientCG Facade018A / 019A / 020A, CC0) mapped onto the
 * neighbourhood buildings so every window row is one real floor and every pier sits on a bay line.
 *
 * Each source tile is 6 floors × 6 bays. Measured on the roughness map (glass is smooth):
 * a floor's slab sits 115 px (of a 171 px floor) below the top of the tile's first floor,
 * and the pier between two bays is centred at 90 px.
 */
export type FacadeKind = 'brick' | 'stone' | 'modern';

const TILE = 6;
const V0 = 1 - 115 / 1024;
const U0 = 90 / 1024;
/** Target bay width in metres: the texture's window is ~1.9 m wide inside a ~3.3 m bay. */
const BAY = 3.3;

const files = (k: FacadeKind) => [asset(`/textures/facade/${k}_color.jpg`), asset(`/textures/facade/${k}_normal.jpg`), asset(`/textures/facade/${k}_rough.jpg`)];
export const FACADE_FILES = (['brick', 'stone', 'modern'] as FacadeKind[]).flatMap(files);

/**
 * The four walls of a box (no roof or floor), with UVs in tile units: u along the wall,
 * v up the building, so the photo's window grid lands on the building's floors.
 * Walls span y0…y0+h; floors are `floorH` tall starting at y0.
 */
export function facadeGeometry(w: number, d: number, y0: number, h: number, floorH: number) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const wall = (ax: number, az: number, nx: number, nz: number, len: number) => {
    // a wall centred at (ax, az) facing (nx, nz); "right" is the normal turned clockwise
    const rx = -nz;
    const rz = nx;
    const bays = Math.max(1, Math.round(len / BAY));
    const base = pos.length / 3;
    for (const [s, t] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const x = ax + rx * (s - 0.5) * len;
      const z = az + rz * (s - 0.5) * len;
      const y = y0 + t * h;
      pos.push(x, y, z);
      nor.push(nx, 0, nz);
      uv.push(U0 + (s * bays) / TILE, V0 + (y - y0) / floorH / TILE);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  wall(0, d / 2, 0, 1, w);
  wall(0, -d / 2, 0, -1, w);
  wall(w / 2, 0, 1, 0, d);
  wall(-w / 2, 0, -1, 0, d);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Shared night level for every photo façade (lit windows), driven once per frame. */
const NIGHT = { value: 0 };
/** For pages with their own clock (the villa neighbourhood), which do not mount FacadeNight. */
export const FACADE_NIGHT = NIGHT;

/** Mount once inside the canvas: eases the façades' lit windows with day/night and the weather. */
export function FacadeNight() {
  useFacadeNight();
  return null;
}

function useFacadeNight() {
  const night = useCampus((s) => s.timeOfDay === 'night');
  useFrame((_, dt) => {
    const want = night ? 1 : WX.grey * 0.2;
    NIGHT.value += (want - NIGHT.value) * Math.min(1, dt * 2);
  });
}

/**
 * A photo façade material: colour, normal and roughness from the photo; glass (smooth in the
 * roughness map) turns reflective, and at night a random half of the windows light up warm.
 */
export function useFacadeMaterial(kind: FacadeKind, tint = '#ffffff') {
  const [map, normalMap, roughnessMap] = useTexture(files(kind));
  // no GPU: colour and roughness only (per-pixel normal mapping costs too much on the CPU)
  const software = useCampus((s) => s.software);
  const mat = useMemo(() => {
    for (const t of [map, normalMap, roughnessMap]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = software ? 1 : 8;
      t.needsUpdate = true;
    }
    map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshStandardMaterial({
      map,
      normalMap: software ? null : normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap,
      roughness: 1,
      metalness: 0,
      color: new THREE.Color(tint),
      envMapIntensity: 1,
    });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = NIGHT;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNight;\nfloat fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
        // glass: smooth and a little metallic so it mirrors the sky; masonry stays matte
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
          float glassK = 1.0 - smoothstep(0.25, 0.5, texture2D(roughnessMap, vRoughnessMapUv).g);
          metalnessFactor = mix(0.0, 0.55, glassK);`,
        )
        // night: lit rooms behind about half of the windows, warm white with a little variation
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            vec2 cell = floor(vMapUv * 6.0);
            float on = step(0.48, fh(cell));
            vec3 warm = mix(vec3(1.0, 0.78, 0.5), vec3(0.85, 0.9, 1.0), fh(cell + 7.1));
            float g = 1.0 - smoothstep(0.25, 0.5, texture2D(roughnessMap, vRoughnessMapUv).g);
            totalEmissiveRadiance += warm * g * on * uNight * 1.6;
          }`,
        );
    };
    m.customProgramCacheKey = () => (software ? 'photo-facade-sw' : 'photo-facade');
    return m;
  }, [map, normalMap, roughnessMap, tint, software]);
  useEffect(() => () => mat.dispose(), [mat]);
  return mat;
}
