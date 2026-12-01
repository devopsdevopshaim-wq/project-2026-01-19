'use client';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { buildingById, districtById, findRoom } from '@/lib/layout';
import { useCampus, useCameraHud } from '@/store/useCampus';

// Camera flights take the same wall-clock time on slow devices instead of crawling.
gsap.ticker.lagSmoothing(0);

interface View {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  minDist: number;
  maxDist: number;
  /** Max distance the target may wander from its anchor while panning. */
  panRadius: number;
}

/**
 * Distance at which a sphere of radius r fits the narrower side of the view.
 * Portrait phones are limited by the horizontal FOV, so they automatically get a wider shot.
 */
function fitDistance(r: number, fovDeg: number, aspect: number) {
  const v = THREE.MathUtils.degToRad(fovDeg) / 2;
  const h = Math.atan(Math.tan(v) * aspect);
  return (r / Math.tan(Math.min(v, h))) * 0.78;
}

function computeView(buildingId: string | null, roomId: string | null, aspect: number, fov: number, districtId: string | null = null): View {
  // On wide screens the side panel covers the right edge: shift the focus so the subject sits left of it.
  const side = aspect > 1.2 ? 1 : 0;
  const b = buildingId ? buildingById.get(buildingId) : undefined;
  const cell = findRoom(buildingId, roomId);

  const place = (target: THREE.Vector3, dir: THREE.Vector3, dist: number) => target.clone().add(dir.normalize().multiplyScalar(dist));

  if (b && cell) {
    const [fx, fz] = b.front;
    const rx = fz * 2.2 * side;
    const rz = -fx * 2.2 * side;
    const target = new THREE.Vector3(cell.world[0] + rx, 1.3, cell.world[1] + rz);
    const dist = fitDistance(6.8, fov, aspect);
    return { target, pos: place(target, new THREE.Vector3(fx, 0.9, fz), dist), minDist: 3.5, maxDist: Math.max(24, dist * 1.6), panRadius: 4 };
  }
  if (b) {
    const [fx, fz] = b.front;
    const s = Math.max(b.width, b.depth);
    const rx = fz * s * 0.22 * side;
    const rz = -fx * s * 0.22 * side;
    const target = new THREE.Vector3(b.position[0] + rx, 1, b.position[1] + rz);
    const dist = fitDistance(s * 0.62, fov, aspect);
    return { target, pos: place(target, new THREE.Vector3(fx, 1.05, fz), dist), minDist: s * 0.45, maxDist: Math.max(s * 3, dist * 1.6), panRadius: s * 0.7 };
  }
  const district = districtId ? districtById.get(districtId) : undefined;
  if (district) {
    // seen from the campus side, looking out over the district
    const [cx, cz] = district.center;
    const len = Math.hypot(cx, cz) || 1;
    const target = new THREE.Vector3(cx, 2, cz);
    const dist = fitDistance(district.outerR, fov, aspect);
    return { target, pos: place(target, new THREE.Vector3(-cx / len, 0.75, -cz / len), dist), minDist: 20, maxDist: dist * 2.2, panRadius: district.outerR };
  }
  // Low enough to catch the horizon glow above the campus, high enough to read the layout.
  const target = new THREE.Vector3(0, 7, -6);
  const dist = fitDistance(74, fov, aspect);
  return { target, pos: place(target, new THREE.Vector3(0, 0.5, 1), dist), minDist: 25, maxDist: Math.max(560, dist * 3), panRadius: 230 };
}

export default function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const buildingId = useCampus((s) => s.buildingId);
  const districtId = useCampus((s) => s.districtId);
  const roomId = useCampus((s) => s.roomId);
  const resetTick = useCampus((s) => s.resetTick);
  const setFlying = useCampus((s) => s.setFlying);
  const anchor = useRef(new THREE.Vector3());
  const panRadius = useRef(60);
  const first = useRef(true);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 42;
    const view = computeView(buildingId, roomId, size.width / Math.max(1, size.height), fov, districtId);
    anchor.current.copy(view.target);
    panRadius.current = view.panRadius;

    // First load: a short establishing move from far away instead of a hard cut.
    if (first.current) {
      first.current = false;
      camera.position.set(view.pos.x * 1.5 + 60, view.pos.y * 1.8, view.pos.z * 1.5);
      c.target.copy(view.target);
    }

    setFlying(true);
    c.enabled = false;
    c.minDistance = 0;
    c.maxDistance = Infinity;
    const tl = gsap.timeline({
      onComplete: () => {
        c.minDistance = view.minDist;
        c.maxDistance = view.maxDist;
        c.enabled = true;
        setFlying(false);
      },
    });
    const dur = 1.5;
    tl.to(camera.position, { x: view.pos.x, y: view.pos.y, z: view.pos.z, duration: dur, ease: 'power3.inOut' }, 0);
    tl.to(c.target, { x: view.target.x, y: view.target.y, z: view.target.z, duration: dur, ease: 'power3.inOut', onUpdate: () => c.update() }, 0);
    return () => {
      tl.kill();
    };
    // size is read once per navigation on purpose: resizing should not re-fly the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildingId, roomId, districtId, resetTick, camera, setFlying]);

  // ?debug: window.__cam([x,y,z],[tx,ty,tz]) places the camera (used for verification screenshots)
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('debug')) return;
    (window as unknown as { __cam: (p: number[], t: number[]) => void }).__cam = (p, t) => {
      const c = controls.current;
      if (!c) return;
      c.minDistance = 0;
      c.maxDistance = Infinity;
      panRadius.current = 1e6;
      camera.position.set(p[0], p[1], p[2]);
      c.target.set(t[0], t[1], t[2]);
      anchor.current.set(t[0], t[1], t[2]);
      c.update();
    };
  }, [camera]);

  const hudAcc = useRef(0);
  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    // Keep panning near the current focus so the user cannot get lost.
    if (c.enabled) {
      const off = c.target.clone().sub(anchor.current);
      off.y = 0;
      if (off.length() > panRadius.current) {
        off.setLength(panRadius.current);
        const fixed = anchor.current.clone().add(off);
        const delta = new THREE.Vector3(fixed.x - c.target.x, 0, fixed.z - c.target.z);
        c.target.add(delta);
        camera.position.add(delta);
      }
      c.target.y = Math.max(0.2, c.target.y);
    }
    hudAcc.current += dt;
    if (hudAcc.current > 0.15) {
      hudAcc.current = 0;
      useCameraHud.setState({ x: camera.position.x, z: camera.position.z, tx: c.target.x, tz: c.target.z });
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.6}
      zoomSpeed={0.8}
      panSpeed={0.7}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI / 2 - 0.12}
      screenSpacePanning={false}
    />
  );
}
