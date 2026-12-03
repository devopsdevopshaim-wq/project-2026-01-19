// Walk-through tours of an apartment: a viewpoint for every room, routes through
// real doorways (never through walls), and a smooth camera timeline that can be
// played live or recorded to video.
import * as THREE from 'three';
import { roomAt, roomRect, roomGraph, ROOM_TYPES } from './apartment.js';

export const EYE = 1.6;
const SPEED = 1.15;       // m/s walking pace
const TOUR_FOV = 55;

// where an opening sits and which way is "into" a given room
function openingInfo(o, room) {
  const p = new THREE.Vector3(o.x, EYE, o.z);
  const n = o.axis === 'x' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const b = roomRect(room);
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  if (n.x * (cx - o.x) + n.z * (cz - o.z) < 0) n.negate();
  return { p, n };
}
const clampIn = (room, v, m = 0.35) => {
  const b = roomRect(room);
  v.x = Math.min(b.x1 - Math.min(m, room.w / 2 - 0.05), Math.max(b.x0 + Math.min(m, room.w / 2 - 0.05), v.x));
  v.z = Math.min(b.z1 - Math.min(m, room.d / 2 - 0.05), Math.max(b.z0 + Math.min(m, room.d / 2 - 0.05), v.z));
  return v;
};

/**
 * The view of a person who just walked into the room: a step inside the doorway,
 * looking toward the farthest corner (the classic corner-to-corner interior photo).
 * Tiny rooms (a guest toilet, a storage room) are seen from the doorway instead.
 */
// where each room's furniture is (room id -> [x, z]), so a stop looks at the furnished side, not a bare corner
let FOCUS = null;
export function setFocus(map) { FOCUS = map || null; }
export function roomViewpoint(plan, room, entry = null) {
  const links = roomGraph(plan).filter((l) => l.a === room.id || l.b === room.id);
  const o = entry || links.sort((a, b) => b.o.w - a.o.w)[0]?.o;
  const b = roomRect(room);
  const center = new THREE.Vector3((b.x0 + b.x1) / 2, EYE, (b.z0 + b.z1) / 2);
  let pos;
  if (o) {
    const { p, n } = openingInfo(o, room);
    if (room.w * room.d < 3.5) {
      const out = p.clone().addScaledVector(n, -0.55);
      const from = roomAt(plan, out.x, out.z, -0.05);
      if (from) {
        clampIn(from, out, 0.3);
        const look = center.clone(); look.y = 1.0;
        return { pos: out, look, room, outside: true, standIn: from };
      }
    }
    pos = clampIn(room, p.clone().addScaledVector(n, Math.min(0.6, Math.min(room.w, room.d) * 0.3)));
  } else {
    pos = clampIn(room, new THREE.Vector3(b.x1, EYE, b.z1));
  }
  // farthest corner, pulled a little toward the middle so the view is not a wall seam
  const corners = [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]].map(([x, z]) => new THREE.Vector3(x, EYE, z));
  const far = corners.sort((p1, p2) => p2.distanceToSquared(pos) - p1.distanceToSquared(pos))[0];
  const look = far.lerp(center, 0.3);
  const f = FOCUS?.[room.id];
  if (f) {
    const fp = new THREE.Vector3(f[0], EYE, f[1]);
    if (fp.distanceTo(pos) > 0.9) look.lerp(fp, 0.6);
  }
  look.y = Math.max(room.w, room.d) > 4 ? 1.3 : 1.15;
  return { pos, look, room, standIn: room };
}

// shortest door-to-door route between two rooms (BFS over the room graph)
function route(plan, fromId, toId) {
  if (fromId === toId) return [];
  const links = roomGraph(plan);
  const prev = new Map([[fromId, null]]);
  const q = [fromId];
  while (q.length) {
    const id = q.shift();
    if (id === toId) break;
    for (const l of links) {
      const nb = l.a === id ? l.b : l.b === id ? l.a : null;
      if (nb && !prev.has(nb)) { prev.set(nb, { id, l }); q.push(nb); }
    }
  }
  if (!prev.has(toId)) return null;
  const steps = [];
  for (let at = toId; prev.get(at); at = prev.get(at).id) steps.unshift({ from: prev.get(at).id, to: at, o: prev.get(at).l.o });
  return steps;
}

// order of first visits: depth-first from the entrance
function visitOrder(plan, startId) {
  const links = roomGraph(plan);
  const seen = new Set(), order = [];
  const dfs = (id) => {
    seen.add(id); order.push(id);
    const nbs = links.map((l) => (l.a === id ? l.b : l.b === id ? l.a : null)).filter((x) => x && !seen.has(x));
    // smaller side rooms first, the big shared spaces last
    nbs.sort((a, b) => area(plan, a) - area(plan, b));
    for (const nb of nbs) if (!seen.has(nb)) dfs(nb);
  };
  dfs(startId);
  return order;
}
const area = (plan, id) => { const r = plan.rooms.find((x) => x.id === id); return r.w * r.d; };
const byId = (plan, id) => plan.rooms.find((r) => r.id === id);
export function startRoom(plan) {
  const entrance = plan.openings.find((o) => o.kind === 'entrance');
  if (entrance) {
    for (const s of [-0.3, 0.3]) {
      const r = roomAt(plan, entrance.x + (entrance.axis === 'z' ? s : 0), entrance.z + (entrance.axis === 'x' ? s : 0));
      if (r) return r;
    }
  }
  return plan.rooms.find((r) => r.type === 'entry') || plan.rooms.find((r) => r.type === 'hall') || plan.rooms.find((r) => r.type === 'living') || plan.rooms[0];
}

// a walking leg: smooth curve through doorways, looking where you walk, ending on the room view
function moveLeg(plan, fromPos, fromLook, steps, vp) {
  const pts = [fromPos.clone()];
  let last = fromPos;
  for (const s of steps) {
    const { p, n } = openingInfo(s.o, byId(plan, s.to));
    const fromRoom = byId(plan, s.from);
    // cross the room you are in toward the door without cutting corners
    const pre = p.clone().addScaledVector(n, -0.55);
    if (last.distanceTo(pre) > 2.2) {
      const mid = clampIn(fromRoom, last.clone().lerp(pre, 0.5));
      pts.push(mid);
    }
    pts.push(pre, p.clone(), p.clone().addScaledVector(n, 0.55));
    last = pts[pts.length - 1];
  }
  pts.push(vp.pos.clone());
  // drop points that are too close together (CatmullRom dislikes duplicates)
  const clean = pts.filter((q, i) => i === 0 || q.distanceTo(pts[i - 1]) > 0.08);
  if (clean.length < 2) clean.push(vp.pos.clone().add(new THREE.Vector3(0.01, 0, 0)));
  const curve = new THREE.CatmullRomCurve3(clean, false, 'centripetal');
  const len = curve.getLength();
  const dur = Math.max(1.4, len / SPEED);
  return {
    kind: 'move', dur,
    sample(u) {
      const k = ease(u);
      const pos = curve.getPointAt(k);
      const ahead = curve.getPointAt(Math.min(1, k + 0.15));
      ahead.y = 1.45;
      // at the start keep the previous gaze, at the end settle on the room view
      const look = ahead.clone();
      if (u < 0.2) look.lerp(fromLook, 1 - u / 0.2);
      if (u > 0.7) look.lerp(vp.look, (u - 0.7) / 0.3);
      return { pos, look };
    },
  };
}
function holdLeg(vp, secs, sweep = 0.5) {
  const dir = vp.look.clone().sub(vp.pos);
  const yaw0 = Math.atan2(dir.x, dir.z), dist = Math.hypot(dir.x, dir.z);
  return {
    kind: 'hold', dur: secs, room: vp.room,
    sample(u) {
      // a slow look around: sweep from left to right
      const a = yaw0 + (ease(u) - 0.5) * sweep;
      const look = new THREE.Vector3(vp.pos.x + Math.sin(a) * dist, vp.look.y, vp.pos.z + Math.cos(a) * dist);
      return { pos: vp.pos.clone(), look };
    },
  };
}
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function timeline(legs) {
  const duration = legs.reduce((s, l) => s + l.dur, 0);
  return {
    legs, duration,
    sample(t) {
      let acc = 0;
      for (const l of legs) {
        if (t <= acc + l.dur || l === legs[legs.length - 1]) return { ...l.sample(Math.min(1, Math.max(0, (t - acc) / l.dur))), room: l.room };
        acc += l.dur;
      }
      return null;
    },
    /** start time of each room's look-around, for a chapter list */
    chapters() { let acc = 0; const out = []; for (const l of legs) { if (l.kind === 'hold') out.push({ t: acc, room: l.room }); acc += l.dur; } return out; },
  };
}

/** Full walk-through: every room in a natural order, entering through its doors. */
export function apartmentTour(plan, { hold = 2.6 } = {}) {
  const start = startRoom(plan);
  const order = visitOrder(plan, start.id);
  const legs = [];
  let vp = roomViewpoint(plan, start, plan.openings.find((o) => o.kind === 'entrance') || null);
  legs.push(holdLeg(vp, hold + 0.4));
  let cur = start.id, pos = vp.pos, look = vp.look;
  for (const id of order.slice(1)) {
    const steps = route(plan, cur, id);
    if (!steps) continue;
    const room = byId(plan, id);
    const next = roomViewpoint(plan, room, steps[steps.length - 1]?.o);
    // a tiny room is looked into from its doorway, without stepping in
    const walk = next.outside ? steps.slice(0, -1) : steps;
    legs.push(moveLeg(plan, pos, look, walk, next));
    const small = ['bath', 'wc', 'laundry', 'storage', 'hall'].includes(room.type);
    legs.push(holdLeg(next, small ? hold * 0.6 : hold, next.outside ? 0.25 : 0.5));
    cur = next.standIn.id; pos = next.pos; look = next.look;
  }
  return timeline(legs);
}

/** Walk (or fly in from outside) to one room. */
export function walkTo(plan, camera, target, roomId) {
  const room = byId(plan, roomId);
  const from = roomAt(plan, camera.position.x, camera.position.z);
  const inside = from && camera.position.y < plan.h;
  if (inside) {
    const steps = route(plan, from.id, roomId) || [];
    const vp = roomViewpoint(plan, room, steps[steps.length - 1]?.o);
    return timeline([moveLeg(plan, camera.position.clone(), target.clone(), vp.outside ? steps.slice(0, -1) : steps, vp)]);
  }
  // from the overview: glide down into the room
  const vp = roomViewpoint(plan, room);
  const p0 = camera.position.clone(), t0 = target.clone();
  const above = vp.pos.clone(); above.y = plan.h + 1.2;
  const curve = new THREE.CatmullRomCurve3([p0, p0.clone().lerp(above, 0.6).setY(Math.max(above.y, p0.y * 0.7)), above, vp.pos.clone()], false, 'centripetal');
  return timeline([{
    kind: 'move', dur: 2.6,
    sample(u) { const k = ease(u); return { pos: curve.getPointAt(k), look: t0.clone().lerp(vp.look, Math.min(1, k * 1.4)) }; },
  }]);
}

/**
 * Play a timeline on the studio camera. Returns { stop(), done: Promise }.
 * onFrame(sample, t) is called every frame.
 */
export function play(studio, tl, { onFrame } = {}) {
  const cam = studio.camera, ctl = studio.controls;
  const fov0 = cam.fov;
  cam.fov = TOUR_FOV; cam.updateProjectionMatrix();
  ctl.enabled = false;
  let stopped = false, resolve;
  const done = new Promise((r) => (resolve = r));
  const t0 = performance.now();
  const finish = (keepFov) => {
    ctl.enabled = true;
    if (!keepFov) { cam.fov = fov0; cam.updateProjectionMatrix(); }
    studio.emit('change');
    resolve();
  };
  const step = () => {
    if (stopped) return finish(true);
    const t = (performance.now() - t0) / 1000;
    const s = tl.sample(Math.min(t, tl.duration));
    apply(studio, s);
    onFrame?.(s, t);
    if (t < tl.duration) requestAnimationFrame(step); else finish(true);
  };
  requestAnimationFrame(step);
  return { stop() { stopped = true; }, done };
}
export function apply(studio, s) {
  if (!s) return;
  // keep the look point a little way off, so the orbit controls never push the camera back
  const look = s.look.clone(), d = look.clone().sub(s.pos);
  if (d.length() < 1.2) look.copy(s.pos).addScaledVector(d.lengthSq() > 1e-6 ? d.normalize() : new THREE.Vector3(0, -0.2, -1).normalize(), 1.2);
  if (look.y > s.pos.y - 0.02) look.y = s.pos.y - 0.02;
  studio.camera.position.copy(s.pos);
  studio.controls.target.copy(look);
  studio.camera.lookAt(look);
}
export { TOUR_FOV, ROOM_TYPES };
