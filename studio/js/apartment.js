// Multi-room apartment: a plan of axis-aligned room rectangles plus openings
// (doors, passages, windows, balcony doors) becomes floors, walls with real
// openings, ceilings, a 2D plan overlay and a room graph for walk-through tours.
//
// Plan format (meters, x to the right, z toward the viewer, rooms by center):
// { h, wallMat, ceilingMat, rooms: [{ id, type, name, x, z, w, d, floor }],
//   openings: [{ id, kind: 'door'|'entrance'|'opening'|'window'|'balcony_door', axis: 'x'|'z', x, z, w }] }
// axis is the direction the wall runs: 'x' = a wall along x (constant z).
import * as THREE from 'three';
import { worldUV } from './catalog.js';

export const ROOM_TYPES = {
  living: { he: 'סלון', en: 'living room', floor: 'wide_oak' },
  kitchen: { he: 'מטבח', en: 'kitchen', floor: 'porcelain_grey' },
  dining: { he: 'פינת אוכל', en: 'dining room', floor: 'wide_oak' },
  master: { he: 'חדר שינה הורים', en: 'master bedroom', floor: 'wide_oak' },
  bedroom: { he: 'חדר שינה', en: 'bedroom', floor: 'wide_oak' },
  kids: { he: 'חדר ילדים', en: 'kids bedroom', floor: 'wide_oak' },
  safe: { he: 'ממ״ד', en: 'safe room used as a study', floor: 'wide_oak' },
  office: { he: 'חדר עבודה', en: 'home office', floor: 'wide_oak' },
  bath: { he: 'חדר רחצה', en: 'bathroom', floor: 'porcelain_grey' },
  wc: { he: 'שירותים', en: 'guest toilet', floor: 'porcelain_grey' },
  laundry: { he: 'חדר שירות', en: 'laundry room', floor: 'porcelain_grey' },
  entry: { he: 'כניסה', en: 'entrance hall', floor: 'wide_oak' },
  hall: { he: 'מסדרון', en: 'hallway', floor: 'wide_oak' },
  balcony: { he: 'מרפסת', en: 'balcony', floor: 'concrete' },
  storage: { he: 'מחסן', en: 'storage room', floor: 'porcelain_grey' },
};
export const OPENING_KINDS = { door: 'דלת', entrance: 'דלת כניסה', opening: 'מעבר פתוח', window: 'חלון', balcony_door: 'דלת מרפסת', removed: 'קיר שהוסר' };

const SNAP = 0.18;       // edges closer than this are the same wall line
const T_IN = 0.12, T_EX = 0.2;
let oid = 1;
const nid = (p) => p + Date.now().toString(36) + (oid++);

export const roomRect = (r) => ({ x0: r.x - r.w / 2, x1: r.x + r.w / 2, z0: r.z - r.d / 2, z1: r.z + r.d / 2 });
export function roomAt(plan, x, z, pad = 0.001) {
  return plan.rooms.find((r) => { const b = roomRect(r); return x >= b.x0 - pad && x <= b.x1 + pad && z >= b.z0 - pad && z <= b.z1 + pad; }) || null;
}
export const roomArea = (r) => r.w * r.d;

// cluster nearly equal coordinates to one value, so rooms share exact wall lines
function snapValues(vals, tol) {
  const s = [...new Set(vals)].sort((a, b) => a - b);
  const map = new Map();
  let group = [s[0]];
  const flush = () => { const m = group.reduce((a, b) => a + b, 0) / group.length; group.forEach((v) => map.set(v, Math.round(m * 100) / 100)); };
  for (let i = 1; i < s.length; i++) { if (s[i] - group[group.length - 1] <= tol) group.push(s[i]); else { flush(); group = [s[i]]; } }
  if (s.length) flush();
  return map;
}

/**
 * Clean a plan: snap room edges together, center it on the origin, attach openings to
 * wall lines, and make sure every room can be reached (adds a door where one is missing).
 */
export function normalizePlan(plan) {
  const p = JSON.parse(JSON.stringify(plan));
  p.h = +p.h || 2.7;
  p.wallMat ||= 'paint_white';
  p.ceilingMat ||= 'paint_white';
  p.rooms = (p.rooms || []).filter((r) => r.w > 0.5 && r.d > 0.5).map((r) => ({ id: r.id || nid('r'), type: ROOM_TYPES[r.type] ? r.type : 'living', name: r.name || ROOM_TYPES[r.type]?.he || 'חדר', x: +r.x, z: +r.z, w: +r.w, d: +r.d, floor: r.floor }));
  if (!p.rooms.length) throw new Error('בתוכנית אין חדרים');
  const xs = snapValues(p.rooms.flatMap((r) => [r.x - r.w / 2, r.x + r.w / 2]), SNAP);
  const zs = snapValues(p.rooms.flatMap((r) => [r.z - r.d / 2, r.z + r.d / 2]), SNAP);
  for (const r of p.rooms) {
    const x0 = xs.get(r.x - r.w / 2), x1 = xs.get(r.x + r.w / 2), z0 = zs.get(r.z - r.d / 2), z1 = zs.get(r.z + r.d / 2);
    Object.assign(r, { x: round((x0 + x1) / 2), w: round(x1 - x0), z: round((z0 + z1) / 2), d: round(z1 - z0) });
  }
  // center on the origin
  const b = bounds(p);
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  for (const r of p.rooms) { r.x = round(r.x - cx); r.z = round(r.z - cz); }
  p.openings = (p.openings || []).map((o) => ({ id: o.id || nid('o'), kind: OPENING_KINDS[o.kind] ? o.kind : 'door', axis: o.axis === 'z' ? 'z' : 'x', x: round(+o.x - (o.centered ? 0 : cx)), z: round(+o.z - (o.centered ? 0 : cz)), w: clamp(+o.w || 0.9, 0.5, o.kind === 'removed' ? 20 : 6) }));
  p.openings.forEach((o) => delete o.centered);
  // attach each opening to the nearest wall line of its orientation
  const lines = wallLines(p);
  p.openings = p.openings.filter((o) => {
    let best = null, bd = 0.6;
    for (const l of lines) {
      if (l.axis !== o.axis) continue;
      const along = o.axis === 'x' ? o.x : o.z, across = o.axis === 'x' ? o.z : o.x;
      if (along < l.a0 - 0.2 || along > l.a1 + 0.2) continue;
      const dd = Math.abs(across - l.c);
      if (dd < bd) { bd = dd; best = l; }
    }
    if (!best) return false;
    if (o.axis === 'x') o.z = best.c; else o.x = best.c;
    return true;
  });
  ensureConnected(p);
  const nb = bounds(p);
  p.w = round(nb.x1 - nb.x0); p.d = round(nb.z1 - nb.z0);
  // how far everything moved to center it (callers move furniture and the underlay with it)
  p.shift = { x: cx, z: cz };
  return p;
}
const round = (v) => Math.round(v * 1000) / 1000;
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function bounds(p) {
  const b = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const r of p.rooms) { const q = roomRect(r); b.x0 = Math.min(b.x0, q.x0); b.x1 = Math.max(b.x1, q.x1); b.z0 = Math.min(b.z0, q.z0); b.z1 = Math.max(b.z1, q.z1); }
  return b;
}

// every distinct wall line with its extent
function wallLines(p) {
  const m = new Map();
  const add = (axis, c, a0, a1) => {
    const k = axis + ':' + c.toFixed(2);
    const l = m.get(k) || { axis, c, a0, a1 };
    l.a0 = Math.min(l.a0, a0); l.a1 = Math.max(l.a1, a1);
    m.set(k, l);
  };
  for (const r of p.rooms) { const b = roomRect(r); add('x', b.z0, b.x0, b.x1); add('x', b.z1, b.x0, b.x1); add('z', b.x0, b.z0, b.z1); add('z', b.x1, b.z0, b.z1); }
  return [...m.values()];
}

/**
 * Wall pieces: every stretch of wall line with the same room on each side.
 * neg / pos: room on the -z/-x side and on the +z/+x side (null = outside).
 */
export function wallPieces(p) {
  // edges on (almost) the same line form one wall line: cluster by distance, not by a rounded key
  const all = [];
  for (const r of p.rooms) {
    const b = roomRect(r);
    const edges = [['x', b.z0, b.x0, b.x1, 'pos'], ['x', b.z1, b.x0, b.x1, 'neg'], ['z', b.x0, b.z0, b.z1, 'pos'], ['z', b.x1, b.z0, b.z1, 'neg']];
    for (const [axis, c, a0, a1, side] of edges) all.push({ axis, c, a0, a1, side, room: r });
  }
  all.sort((a, b) => (a.axis === b.axis ? a.c - b.c : a.axis < b.axis ? -1 : 1));
  const groups = new Map();
  let g0 = null;
  for (const e of all) {
    if (!g0 || g0.axis !== e.axis || e.c - g0.last > 0.03) { g0 = { axis: e.axis, c: e.c, last: e.c, sum: 0, n: 0, edges: [] }; groups.set(groups.size, g0); }
    g0.edges.push({ a0: e.a0, a1: e.a1, side: e.side, room: e.room });
    g0.last = e.c; g0.sum += e.c; g0.n++;
  }
  for (const g of groups.values()) g.c = round(g.sum / g.n);
  const pieces = [];
  for (const g of groups.values()) {
    const pts = [...new Set(g.edges.flatMap((e) => [round(e.a0), round(e.a1)]))].sort((a, b) => a - b);
    let cur = null;
    for (let i = 0; i < pts.length - 1; i++) {
      const a0 = pts[i], a1 = pts[i + 1], m = (a0 + a1) / 2;
      if (a1 - a0 < 0.01) continue;
      const neg = g.edges.find((e) => e.side === 'neg' && e.a0 <= m && e.a1 >= m)?.room || null;
      const pos = g.edges.find((e) => e.side === 'pos' && e.a0 <= m && e.a1 >= m)?.room || null;
      if (!neg && !pos) { cur = null; continue; }
      if (cur && cur.neg === neg && cur.pos === pos && Math.abs(cur.a1 - a0) < 0.01) cur.a1 = a1;
      else { cur = { axis: g.axis, c: g.c, a0, a1, neg, pos }; pieces.push(cur); }
    }
  }
  for (const w of pieces) {
    w.exterior = !w.neg || !w.pos;
    const one = w.neg || w.pos;
    w.railing = w.exterior && one.type === 'balcony';
    w.none = !!(w.neg && w.pos && w.neg.type === 'balcony' && w.pos.type === 'balcony');
    // outward normal for exterior walls (points away from the room)
    w.out = !w.exterior ? null : w.axis === 'x' ? new THREE.Vector3(0, 0, w.pos ? -1 : 1) : new THREE.Vector3(w.pos ? -1 : 1, 0, 0);
    w.openings = p.openings.filter((o) => o.axis === w.axis && Math.abs((w.axis === 'x' ? o.z : o.x) - w.c) < 0.05 && (w.axis === 'x' ? o.x : o.z) > w.a0 - 0.05 && (w.axis === 'x' ? o.x : o.z) < w.a1 + 0.05)
      .map((o) => { const a = w.axis === 'x' ? o.x : o.z, e = o.kind === 'removed' ? 0 : 0.04; return { o, r0: Math.max(w.a0 + e, a - o.w / 2), r1: Math.min(w.a1 - e, a + o.w / 2) }; })
      .filter((q) => q.r1 - q.r0 > 0.3).sort((a, b) => a.r0 - b.r0);
  }
  return pieces;
}

// Rooms that can reach each other, through which opening.
export function roomGraph(p) {
  const links = [];
  for (const o of p.openings) {
    if (o.kind === 'window' || o.kind === 'entrance') continue;
    const n = o.axis === 'x' ? [0, 0.25] : [0.25, 0];
    const a = roomAt(p, o.x - n[0], o.z - n[1]), b = roomAt(p, o.x + n[0], o.z + n[1]);
    if (a && b && a !== b) links.push({ a: a.id, b: b.id, o });
  }
  return links;
}

// add a door between any room nobody can get to and its biggest neighbor
function ensureConnected(p) {
  if (p.rooms.length < 2) return;
  const pieces = wallPieces(p);
  const start = (p.rooms.find((r) => r.type === 'entry') || p.rooms.find((r) => r.type === 'hall') || p.rooms.find((r) => r.type === 'living') || p.rooms[0]).id;
  for (let guard = 0; guard < p.rooms.length; guard++) {
    const links = roomGraph(p);
    const seen = new Set([start]), q = [start];
    while (q.length) { const id = q.shift(); for (const l of links) for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) if (x === id && !seen.has(y)) { seen.add(y); q.push(y); } }
    const lost = p.rooms.find((r) => !seen.has(r.id));
    if (!lost) return;
    // longest shared wall with a reached room
    const cand = pieces.filter((w) => w.neg && w.pos && (w.neg === lost || w.pos === lost) && seen.has((w.neg === lost ? w.pos : w.neg).id)).sort((a, b) => (b.a1 - b.a0) - (a.a1 - a.a0))[0]
      || pieces.filter((w) => w.neg && w.pos && (w.neg === lost || w.pos === lost)).sort((a, b) => (b.a1 - b.a0) - (a.a1 - a.a0))[0];
    if (!cand) return;
    const a = (cand.a0 + cand.a1) / 2;
    const kind = lost.type === 'balcony' || (cand.neg.type === 'balcony' || cand.pos.type === 'balcony') ? 'balcony_door' : 'door';
    p.openings.push({ id: nid('o'), kind, axis: cand.axis, x: cand.axis === 'x' ? a : cand.c, z: cand.axis === 'x' ? cand.c : a, w: kind === 'balcony_door' ? Math.min(2.4, cand.a1 - cand.a0 - 0.3) : 0.9 });
    pieces.splice(0, pieces.length, ...wallPieces(p));
  }
}

/**
 * Build all apartment meshes. M(matId) returns a material.
 * Returns { group, walls: [{ group, out, center }], ceilings: [mesh], floors: [mesh] }
 */
export function buildApartment(p, M) {
  const group = new THREE.Group();
  const walls = [], ceilings = [], floors = [];
  const H = p.h;
  const mk = (geo, mat, x, y, z, ud = {}) => {
    const m = new THREE.Mesh(worldUV(geo), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    Object.assign(m.userData, ud);
    return m;
  };
  // a thin base slab hides any gap between room floors
  const b = bounds(p);
  const slab = mk(new THREE.BoxGeometry(b.x1 - b.x0 + 0.4, 0.1, b.z1 - b.z0 + 0.4), M('concrete'), (b.x0 + b.x1) / 2, -0.056, (b.z0 + b.z1) / 2);
  slab.castShadow = false;
  group.add(slab);
  for (const r of p.rooms) {
    const f = mk(new THREE.BoxGeometry(r.w, 0.1, r.d), M(r.floor || ROOM_TYPES[r.type].floor), r.x, -0.05, r.z, { surface: 'floor:' + r.id });
    f.castShadow = false;
    group.add(f); floors.push(f);
    if (r.type !== 'balcony') {
      const c = mk(new THREE.BoxGeometry(r.w + 0.02, 0.12, r.d + 0.02), M(p.ceilingMat), r.x, H + 0.06, r.z, { surface: 'ceiling' });
      group.add(c); ceilings.push(c);
    }
  }
  const wallMat = M(p.wallMat);
  pieces: for (const w of wallPieces(p)) {
    if (w.none) continue pieces;
    const wg = new THREE.Group();
    const T = w.railing ? 0.06 : w.exterior ? T_EX : T_IN;
    const ext = w.railing ? 0 : T / 2;
    // box from a0..a1 along the wall, y0..y1 high, thickness t
    const seg = (a0, a1, y0, y1, mat, t = T, ud = { surface: 'pwall' }) => {
      const len = a1 - a0, h = y1 - y0;
      if (len < 0.005 || h < 0.005) return null;
      const geo = w.axis === 'x' ? new THREE.BoxGeometry(len, h, t) : new THREE.BoxGeometry(t, h, len);
      const m = mk(geo, mat, w.axis === 'x' ? (a0 + a1) / 2 : w.c, (y0 + y1) / 2, w.axis === 'x' ? w.c : (a0 + a1) / 2, ud);
      wg.add(m); return m;
    };
    if (w.railing) {
      const gl = seg(w.a0, w.a1, 0.1, 1.05, M('glass'), 0.02, { surface: 'pwall', isGlass: true });
      if (gl) gl.castShadow = false;
      seg(w.a0, w.a1, 1.05, 1.1, M('black_steel'), 0.06);
      seg(w.a0, w.a1, 0, 0.1, M('concrete'), 0.12);
    } else {
      let a = w.a0 - ext;
      const end = w.a1 + ext;
      for (const q of w.openings) {
        seg(a, q.r0, 0, H, wallMat);
        openingMeshes(q, w, T, H, seg, M, wg, wallMat);
        a = q.r1;
      }
      seg(a, end, 0, H, wallMat);
    }
    group.add(wg);
    const center = new THREE.Vector3(w.axis === 'x' ? (w.a0 + w.a1) / 2 : w.c, H / 2, w.axis === 'x' ? w.c : (w.a0 + w.a1) / 2);
    walls.push({ group: wg, out: w.out, center, piece: w });
  }
  return { group, walls, ceilings, floors };
}

function openingMeshes(q, w, T, H, seg, M, wg, wallMat) {
  const { o, r0, r1 } = q;
  const steel = M('black_steel');
  const frame = (a0, a1, y0, y1) => seg(a0, a1, y0, y1, steel, 0.07, {});
  if (o.kind === 'removed') return;
  if (o.kind === 'opening') {
    if (H > 2.75) seg(r0, r1, 2.6, H, wallMat, T);
    return;
  }
  if (o.kind === 'door' || o.kind === 'entrance') {
    const top = 2.1;
    seg(r0, r1, top, H, wallMat, T);
    // casing
    const cas = M('lacquer_white');
    seg(r0 - 0.04, r0, 0, top + 0.04, cas, T + 0.02, {});
    seg(r1, r1 + 0.04, 0, top + 0.04, cas, T + 0.02, {});
    seg(r0 - 0.04, r1 + 0.04, top, top + 0.04, cas, T + 0.02, {});
    const leafMat = o.kind === 'entrance' ? M('walnut') : M('lacquer_white');
    const lw = r1 - r0 - 0.01;
    if (o.kind === 'entrance') {
      seg(r0 + 0.005, r1 - 0.005, 0, 2.08, leafMat, 0.05, {});
      return;
    }
    // interior door standing open at 90°, hinged at r0, swung into the + side room (or - side)
    const side = w.pos && w.pos.type !== 'balcony' ? 1 : -1;
    const geo = w.axis === 'x' ? new THREE.BoxGeometry(0.04, 2.06, lw) : new THREE.BoxGeometry(lw, 2.06, 0.04);
    const leaf = new THREE.Mesh(worldUV(geo), leafMat);
    leaf.castShadow = leaf.receiveShadow = true;
    if (w.axis === 'x') leaf.position.set(r0 + 0.03, 1.03, w.c + side * (T / 2 + lw / 2));
    else leaf.position.set(w.c + side * (T / 2 + lw / 2), 1.03, r0 + 0.03);
    leaf.userData.doorLeaf = true;
    wg.add(leaf);
    return;
  }
  if (o.kind === 'window') {
    const sill = 0.9, top = 2.2;
    seg(r0, r1, 0, sill, wallMat, T);
    seg(r0, r1, top, H, wallMat, T);
    const g = seg(r0, r1, sill, top, M('glass'), 0.02, { surface: 'pwall', isGlass: true });
    if (g) g.castShadow = false;
    frame(r0, r0 + 0.05, sill, top); frame(r1 - 0.05, r1, sill, top); frame(r0, r1, sill, sill + 0.05); frame(r0, r1, top - 0.05, top);
    if (r1 - r0 > 1.3) frame((r0 + r1) / 2 - 0.025, (r0 + r1) / 2 + 0.025, sill, top);
    return;
  }
  // balcony door: floor-to-2.3 m glass sliders
  const top = Math.min(2.3, H - 0.1);
  seg(r0, r1, top, H, wallMat, T);
  const g = seg(r0, r1, 0.03, top, M('glass'), 0.02, { surface: 'pwall', isGlass: true });
  if (g) g.castShadow = false;
  frame(r0, r0 + 0.06, 0, top); frame(r1 - 0.06, r1, 0, top); frame(r0, r1, 0, 0.05); frame(r0, r1, top - 0.06, top);
  frame((r0 + r1) / 2 - 0.03, (r0 + r1) / 2 + 0.03, 0, top);
}

/** Flat 2D drawing for the plan view: wall poché, windows, door swings, room labels. */
export function planDrawing(p) {
  const g = new THREE.Group();
  const y = p.h + 0.2;
  const black = new THREE.MeshBasicMaterial({ color: '#1d1e22', toneMapped: false });
  const blue = new THREE.MeshBasicMaterial({ color: '#6fbfee', toneMapped: false });
  const grey = new THREE.MeshBasicMaterial({ color: '#8a8f99', toneMapped: false });
  const red = new THREE.MeshBasicMaterial({ color: '#e0705f', toneMapped: false, transparent: true, opacity: 0.55 });
  const lineMat = new THREE.LineBasicMaterial({ color: '#4a4f5a' });
  const rect = (axis, c, a0, a1, t, mat, dy = 0) => {
    if (a1 - a0 < 0.005) return;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(axis === 'x' ? a1 - a0 : t, axis === 'x' ? t : a1 - a0), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(axis === 'x' ? (a0 + a1) / 2 : c, y + dy, axis === 'x' ? c : (a0 + a1) / 2);
    m.raycast = () => {};
    g.add(m);
  };
  for (const w of wallPieces(p)) {
    if (w.none) continue;
    const T = w.railing ? 0.06 : w.exterior ? T_EX : T_IN;
    if (w.railing) { rect(w.axis, w.c, w.a0, w.a1, 0.05, grey); continue; }
    let a = w.a0 - T / 2;
    for (const q of w.openings) {
      rect(w.axis, w.c, a, q.r0, T, black);
      if (q.o.kind === 'window' || q.o.kind === 'balcony_door') rect(w.axis, w.c, q.r0, q.r1, 0.05, blue, 0.001);
      // a knocked-down wall: its old line, faint and red
      if (q.o.kind === 'removed') for (let d = q.r0; d < q.r1; d += 0.3) rect(w.axis, w.c, d, Math.min(q.r1, d + 0.17), 0.04, red, 0.001);
      if (q.o.kind === 'door') {
        // door swing arc
        const side = w.pos && w.pos.type !== 'balcony' ? 1 : -1, R = q.r1 - q.r0;
        const pts = [];
        for (let i = 0; i <= 16; i++) {
          const t = (i / 16) * Math.PI / 2;
          const along = q.r0 + Math.cos(t) * R, across = w.c + side * Math.sin(t) * R;
          pts.push(w.axis === 'x' ? new THREE.Vector3(along, y, across) : new THREE.Vector3(across, y, along));
        }
        pts.push(w.axis === 'x' ? new THREE.Vector3(q.r0, y, w.c) : new THREE.Vector3(w.c, y, q.r0));
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
        l.raycast = () => {};
        g.add(l);
      }
      a = q.r1;
    }
    rect(w.axis, w.c, a, w.a1 + T / 2, T, black);
  }
  return g;
}

/** A few short, human sentences that describe the apartment, for AI prompts. */
export function describePlan(p) {
  const area = p.rooms.reduce((s, r) => s + roomArea(r), 0);
  const names = p.rooms.map((r) => ROOM_TYPES[r.type].en);
  const count = (t) => names.filter((n) => n === t).length;
  const uniq = [...new Set(names)].map((n) => (count(n) > 1 ? `${count(n)} ${n}s` : `a ${n}`));
  return { area: Math.round(area), rooms: uniq, text: `an apartment of about ${Math.round(area)} m² with ${uniq.join(', ')}` };
}

/**
 * A typical Israeli 5-room apartment (about 125 m² plus a 12.6 m² balcony), drawn
 * the way the AI reader returns plans: meters from the top-left corner, rooms by center.
 */
export function samplePlan() {
  const R = (id, type, name, x0, z0, x1, z1) => ({ id, type, name, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 });
  const O = (kind, axis, x, z, w) => ({ kind, axis, x, z, w });
  return {
    h: 2.7, wallMat: 'paint_white', ceilingMat: 'paint_white',
    rooms: [
      R('master', 'master', 'חדר הורים', 0, 0, 4.2, 3.8),
      R('bath', 'bath', 'חדר רחצה', 4.2, 0, 6.2, 3.8),
      R('kids', 'kids', 'חדר ילדים', 6.2, 0, 9.6, 3.8),
      R('safe', 'safe', 'ממ״ד / חדר עבודה', 9.6, 0, 13.0, 3.8),
      R('wc', 'wc', 'שירותי אורחים', 0, 3.8, 1.6, 5.0),
      R('hall', 'hall', 'מסדרון', 1.6, 3.8, 9.6, 5.0),
      R('entry', 'entry', 'כניסה', 9.6, 3.8, 13.0, 5.6),
      R('living', 'living', 'סלון ופינת אוכל', 0, 5.0, 9.6, 10.4),
      R('kitchen', 'kitchen', 'מטבח', 9.6, 5.6, 13.0, 10.4),
      R('balcony', 'balcony', 'מרפסת', 0, 10.4, 7.0, 12.2),
    ],
    openings: [
      O('entrance', 'z', 13.0, 4.7, 1.0),
      O('opening', 'z', 9.6, 4.4, 1.0),
      O('opening', 'x', 10.6, 5.6, 1.2),
      O('opening', 'z', 9.6, 8.0, 3.2),
      O('opening', 'x', 5.6, 5.0, 2.4),
      O('door', 'x', 3.4, 3.8, 0.9),
      O('door', 'x', 5.2, 3.8, 0.8),
      O('door', 'x', 7.2, 3.8, 0.9),
      O('door', 'x', 10.6, 3.8, 0.9),
      O('door', 'z', 1.6, 4.4, 0.7),
      O('balcony_door', 'x', 3.5, 10.4, 2.8),
      O('window', 'x', 2.1, 0, 1.6),
      O('window', 'z', 0, 1.9, 1.4),
      O('window', 'x', 5.2, 0, 0.6),
      O('window', 'x', 7.9, 0, 1.4),
      O('window', 'x', 11.3, 0, 1.0),
      O('window', 'z', 13.0, 8.0, 1.6),
      O('window', 'x', 8.3, 10.4, 1.6),
    ],
  };
}

/**
 * The user's own apartment, read by hand from the plan photo they uploaded
 * (img/plans/home-plan.jpg; wall centrelines, 1.5 px per cm on that image).
 * Interior sizes on the plan: bedroom 3.34×2.90, bathroom 2.25×2.16,
 * safe-room bedroom 4.05×2.84, living 6.46×3.63, kitchen 3.60×3.97, balcony 4.75×2.45.
 */
export function homePlan() {
  const R = (id, type, name, x0, z0, x1, z1) => ({ id, type, name, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 });
  const O = (kind, axis, x, z, w) => ({ kind, axis, x, z, w });
  return {
    h: 2.7, wallMat: 'paint_white', ceilingMat: 'paint_white',
    rooms: [
      R('svc', 'balcony', 'מרפסת שירות', 0.0, 0.0, 3.55, 1.25),
      R('niche', 'laundry', 'מסתור כביסה', 3.55, 0.0, 5.95, 0.95),
      R('bed', 'master', 'חדר שינה', 0.0, 1.25, 3.55, 4.57),
      R('bath', 'bath', 'חדר רחצה', 3.55, 0.95, 5.95, 3.32),
      R('mamad', 'bedroom', 'חדר שינה ממ״ד', 5.95, 0.17, 9.1, 4.57),
      R('hall', 'hall', 'מסדרון', 3.55, 3.32, 5.95, 4.57),
      R('living', 'living', 'סלון ופינת אוכל', 2.39, 4.57, 9.1, 8.43),
      R('kitchen', 'kitchen', 'מטבח', 2.39, 8.43, 6.08, 12.47),
      R('balcony', 'balcony', 'מרפסת', 0.0, 4.57, 2.39, 9.33),
    ],
    openings: [
      O('entrance', 'z', 9.1, 6.9, 1.0),
      O('opening', 'x', 5.41, 4.57, 1.05),
      O('opening', 'x', 4.23, 8.43, 3.4),
      O('door', 'z', 3.55, 3.92, 0.85),
      O('door', 'z', 5.95, 3.93, 0.85),
      O('door', 'x', 4.78, 3.32, 0.7),
      O('balcony_door', 'z', 2.39, 6.67, 3.0),
      O('window', 'z', 0.0, 2.65, 1.1),
      O('balcony_door', 'x', 2.28, 1.25, 0.9),
      O('door', 'z', 3.55, 0.55, 0.6),
      O('window', 'x', 7.63, 0.17, 1.0),
      O('window', 'x', 3.67, 12.47, 1.05),
      O('window', 'z', 2.39, 10.9, 1.1),
    ],
  };
}
/** Where the plan photo sits under homePlan() (same top-left metre frame). */
export const HOME_UNDERLAY = { url: 'img/plans/home-plan.jpg', w: 10.267, aspect: 1980 / 1540, x: 4.667, z: 6.333, opacity: 0.55 };

/**
 * Orlozorov 8, 3 rooms (80 m² + 11 m² balcony), measured off the brochure plan.
 * Coordinates are taken in pixels of the plan image (1080×840 frame) at wall centre lines;
 * one pixel is 1.2706 cm, the scale at which the bedrooms' and living room's labels match the drawing.
 */
const OZ_K = 0.012706;
export function orlozorovPlan() {
  const k = OZ_K, R = (id, type, name, x0, z0, x1, z1) => ({ id, type, name, x: ((x0 + x1) / 2) * k, z: ((z0 + z1) / 2) * k, w: (x1 - x0) * k, d: (z1 - z0) * k });
  const O = (kind, axis, x, z, w) => ({ kind, axis, x: x * k, z: z * k, w });
  return {
    h: 2.7, wallMat: 'paint_white', ceilingMat: 'paint_white',
    rooms: [
      R('svc', 'balcony', 'מרפסת שירות', 30, 232, 252, 500),
      R('bath', 'bath', 'חדר רחצה', 252, 210, 419, 419),
      R('hall', 'hall', 'מסדרון', 252, 419, 419, 506),
      R('mamad', 'bedroom', 'חדר שינה / ממ״ד', 68, 506, 318, 797),
      R('master', 'master', 'חדר שינה הורים', 318, 506, 560, 808),
      R('living', 'living', 'סלון', 419, 210, 815, 506),
      R('dining', 'dining', 'פינת אוכל', 441, 24, 815, 210),
      R('kitchen', 'kitchen', 'מטבח', 815, 10, 1052, 272),
      R('balcony', 'balcony', 'מרפסת', 560, 506, 830, 797),
    ],
    openings: [
      O('entrance', 'x', 713, 24, 0.95),
      O('opening', 'x', 628, 210, 4.5),
      O('opening', 'z', 815, 117, 2.2),
      O('opening', 'z', 815, 241, 0.7),
      O('opening', 'z', 419, 463, 1.0),
      O('door', 'x', 340, 419, 0.75),
      O('door', 'z', 252, 320, 0.7),
      O('door', 'x', 285, 506, 0.75),
      O('door', 'x', 368, 506, 0.8),
      O('balcony_door', 'x', 690, 506, 2.8),
      O('window', 'z', 1052, 142, 1.05),
      O('window', 'x', 920, 272, 1.25),
      O('window', 'z', 815, 360, 1.7),
      O('window', 'x', 152, 797, 1.4),
      O('window', 'x', 445, 808, 1.2),
    ],
  };
}
export const ORLOZOROV_UNDERLAY = { url: 'img/plans/orlozorov-plan.jpg', w: 1080 * OZ_K, aspect: 840 / 1080, x: 540 * OZ_K, z: 420 * OZ_K, opacity: 0.55 };
