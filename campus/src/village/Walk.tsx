'use client';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { DOOR, HOUSE, LOT_D, LOT_W, MID_Z, ROOMS, toWorld, useVillage, VILLAS, type RoomId } from './layout';
import { FURNITURE, wallBoxes } from './OpenVilla';
import { groundAt, roomIn, SHOW_START, showBlockers } from './showPlan';
import { SHOW_LOT } from './city';
import { PAD, WALK_DRAG, WALKER } from './walkState';

/*
 * Walking through the open villa in first person. Keys: W / ↑ forward, S / ↓ back, A / D a step
 * to the side, ← / → (or Q / E) turn, Shift faster; drag to look around. You bump into the walls
 * and the furniture, and can go out of the front door into the garden. Facing a picture, Enter
 * (or a click) shows it large; the lobby's picture is the door to the site.
 */

const EYE = 1.62;
const R = 0.28; // your width, for bumping into things
const SPEED = 1.5;

/** Everything you cannot walk through, as floor rectangles (x0, x1, z0, z1) in the villa frame. */
function blockers() {
  const out: [number, number, number, number][] = [];
  for (const [x0, x1, y0, , z0, z1] of wallBoxes(true)) if (y0 < 1.5) out.push([x0, x1, z0, z1]);
  out.push(...FURNITURE);
  return out;
}

/** The room a point is in, or null outside the house. */
function roomAt(x: number, z: number): RoomId | null {
  if (x < HOUSE.x0 || x > HOUSE.x1 || z < HOUSE.z0 || z > HOUSE.z1) return null;
  if (z > MID_Z) return x > 0 ? 'lobby' : 'salon';
  return x > 0 ? 'phone' : 'study';
}

function push(p: THREE.Vector2, boxes: [number, number, number, number][], back = HOUSE.z0 + 0.3) {
  for (const [x0, x1, z0, z1] of boxes) {
    // the nearest point of the rectangle to the walker
    const cx = Math.max(x0, Math.min(p.x, x1));
    const cz = Math.max(z0, Math.min(p.y, z1));
    const dx = p.x - cx;
    const dz = p.y - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= R * R) continue;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      p.x += (dx / d) * (R - d);
      p.y += (dz / d) * (R - d);
    } else {
      // inside the box: out by the shortest way
      const opts = [p.x - x0 + R, x1 - p.x + R, p.y - z0 + R, z1 - p.y + R];
      const k = opts.indexOf(Math.min(...opts));
      if (k === 0) p.x = x0 - R;
      else if (k === 1) p.x = x1 + R;
      else if (k === 2) p.y = z0 - R;
      else p.y = z1 + R;
    }
  }
  // stay in the garden
  p.x = Math.max(-LOT_W / 2 + 0.7, Math.min(LOT_W / 2 - 0.7, p.x));
  p.y = Math.max(back, Math.min(LOT_D / 2 - 0.7, p.y));
}

export default function Walk({ reduced }: { reduced: boolean }) {
  const walk = useVillage((s) => s.walk);
  const sel = useVillage((s) => s.selected);
  const show = useVillage((s) => s.place === 'show');
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const controls = useThree((s) => s.controls) as unknown as OrbitImpl | null;
  const boxes = useMemo(blockers, []);
  const me = useRef({ p: new THREE.Vector2(), yaw: 0, pitch: 0, bob: 0, y: 0, eye: 0 });
  const keys = useRef(new Set<string>());
  // tests (?debug): put the walker somewhere (villa frame) and read where they are
  useEffect(() => {
    if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __walk: me.current });
  }, []);

  // start just inside the front door, facing the lobby
  useEffect(() => {
    if (!walk || (sel === null && !show)) return;
    // (the show villa: on the garden path, its door opens as you come near)
    if (show) me.current.p.set(...SHOW_START);
    else me.current.p.set(DOOR.x, HOUSE.z1 - 0.8);
    me.current.y = me.current.eye = 0;
    me.current.yaw = 0;
    me.current.pitch = -0.04;
    if (controls) controls.enabled = false;
    return () => {
      if (controls) controls.enabled = true;
    };
  }, [walk, sel, show, controls]);

  // keys and drag-to-look, only while walking
  useEffect(() => {
    if (!walk) return;
    const held = keys.current;
    const typing = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el.isContentEditable;
    };
    const MOVE = /^(KeyW|KeyA|KeyS|KeyD|KeyQ|KeyE|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|ShiftLeft|ShiftRight)$/;
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      if (MOVE.test(e.code)) {
        held.add(e.code);
        e.preventDefault();
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) {
        const s = useVillage.getState();
        // the same Enter would otherwise press the picture's "close" button, which takes the focus
        if (s.facing) e.preventDefault();
        if (s.facing === 'lobby' && s.selected !== null) window.open(VILLAS[s.selected].site.url, '_blank', 'noopener');
        else if (s.facing) useVillage.setState({ zoom: s.facing });
      }
    };
    const up = (e: KeyboardEvent) => held.delete(e.code);
    const blur = () => held.clear();
    const el = gl.domElement;
    let drag: { x: number; y: number; id: number } | null = null;
    const pd = (e: PointerEvent) => {
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      WALK_DRAG.moved = false;
    };
    const pm = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) WALK_DRAG.moved = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
      me.current.yaw -= dx * 0.005;
      me.current.pitch = Math.max(-1.1, Math.min(1.1, me.current.pitch - dy * 0.004));
    };
    const pu = () => (drag = null);
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    addEventListener('blur', blur);
    el.addEventListener('pointerdown', pd);
    addEventListener('pointermove', pm);
    addEventListener('pointerup', pu);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
      removeEventListener('blur', blur);
      el.removeEventListener('pointerdown', pd);
      removeEventListener('pointermove', pm);
      removeEventListener('pointerup', pu);
      held.clear();
    };
  }, [walk, gl]);

  const fwd = useMemo(() => new THREE.Vector2(), []);
  const was = useMemo(() => new THREE.Vector2(), []);
  useFrame((_, dt) => {
    const s = useVillage.getState();
    const inShow = s.place === 'show';
    if (!s.walk || (s.selected === null && !inShow)) return;
    dt = Math.min(dt, 0.1);
    const v = inShow ? SHOW_LOT : VILLAS[s.selected!];
    const k = keys.current;
    const m = me.current;
    const has = (...c: string[]) => c.some((x) => k.has(x));
    const turn = (has('ArrowLeft', 'KeyQ') || PAD.left ? 1 : 0) - (has('ArrowRight', 'KeyE') || PAD.right ? 1 : 0);
    m.yaw += turn * dt * 1.9;
    const ahead = (has('KeyW', 'ArrowUp') || PAD.fwd ? 1 : 0) - (has('KeyS', 'ArrowDown') || PAD.back ? 1 : 0);
    const side = (has('KeyD') ? 1 : 0) - (has('KeyA') ? 1 : 0);
    const speed = SPEED * (has('ShiftLeft', 'ShiftRight') ? 1.9 : 1);
    // in the villa frame you look down -z when yaw is 0
    fwd.set(-Math.sin(m.yaw), -Math.cos(m.yaw));
    const moving = ahead !== 0 || side !== 0;
    if (moving) {
      const n = Math.hypot(ahead, side);
      const dx = ((fwd.x * ahead - fwd.y * side) / n) * speed * dt;
      const dz = ((fwd.y * ahead + fwd.x * side) / n) * speed * dt;
      if (inShow) {
        // one axis at a time, so that you slide along the stair's open sides instead of falling off
        for (const [ax, az] of [[dx, 0], [0, dz]]) {
          was.copy(m.p);
          m.p.x += ax;
          m.p.y += az;
          push(m.p, showBlockers(m.y), -LOT_D / 2 + 0.6);
          const g = groundAt(m.p.x, m.p.y, m.y);
          if (Math.abs(g - m.y) > 0.45) m.p.copy(was);
          else m.y = g;
        }
      } else {
        m.p.x += dx;
        m.p.y += dz;
        push(m.p, boxes);
      }
      m.bob += dt * speed * 5.5;
    }
    const bob = reduced ? 0 : Math.sin(m.bob) * 0.025;
    m.eye += (m.y - m.eye) * Math.min(1, dt * 10);
    toWorld(v, m.p.x, EYE + bob + m.eye, m.p.y, camera.position);
    camera.rotation.set(m.pitch, m.yaw + v.ry, 0, 'YXZ');

    if (inShow) {
      WALKER.x = m.p.x;
      WALKER.z = m.p.y;
      const name = roomIn(m.p.x, m.p.y, m.y);
      if (name !== s.showRoom) useVillage.setState({ showRoom: name });
      return;
    }

    // which room you are in, and the picture you are looking at (near, in front of you, same room)
    const here = roomAt(m.p.x, m.p.y);
    let facing: RoomId | null = null;
    for (const r of ROOMS) {
      if (r.id !== here) continue;
      const dx = r.pic[0] - m.p.x;
      const dz = r.pic[2] - m.p.y;
      const d = Math.hypot(dx, dz);
      if (d < 4.6 && (dx * fwd.x + dz * fwd.y) / d > 0.8) facing = r.id;
    }
    if (here !== s.here || facing !== s.facing) useVillage.setState({ here, facing });
  });
  return null;
}
