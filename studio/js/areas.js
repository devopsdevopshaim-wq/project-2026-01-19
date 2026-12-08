// Apartment areas from the plan, the way Israeli sale documents measure them:
//  - built (gross, maximum): the floor inside the outer face of the exterior walls, interior walls included
//    (the sale-order rule measures a wall shared with a neighbour or the stairwell only to its middle;
//    the plan does not say which walls those are, so this is the upper bound);
//  - living (net, minimum): the floor between the walls' faces, room by room;
//  - balconies: apart, never part of the apartment's area.
// Rooms in the plan are drawn at wall centre lines, so walls are laid over them at real thicknesses
// and the floor is counted on a 2 cm grid.
import { wallPieces } from './apartment.js';

export const WALL_T = { exterior: 0.25, interior: 0.12, safe: 0.3, railing: 0.06 };
const CELL = 0.02;
let cache = { key: '', v: null };

function wallThickness(w) {
  if (w.railing) return WALL_T.railing;
  const safe = (w.neg && w.neg.type === 'safe') || (w.pos && w.pos.type === 'safe');
  if (safe) return WALL_T.safe;
  // a wall between a room and a balcony is an outside wall of the apartment
  const inner = w.neg && w.pos && w.neg.type !== 'balcony' && w.pos.type !== 'balcony';
  return inner ? WALL_T.interior : WALL_T.exterior;
}

export function planAreas(p) {
  if (!p || !p.rooms || !p.rooms.length) return null;
  const key = JSON.stringify([p.rooms.map((r) => [r.type, r.x, r.z, r.w, r.d]), p.openings.map((o) => [o.kind, o.axis, o.x, o.z, o.w])]);
  if (cache.key === key) return cache.v;
  const pad = 0.4;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const r of p.rooms) { x0 = Math.min(x0, r.x - r.w / 2); x1 = Math.max(x1, r.x + r.w / 2); z0 = Math.min(z0, r.z - r.d / 2); z1 = Math.max(z1, r.z + r.d / 2); }
  x0 -= pad; z0 -= pad;
  const W = Math.ceil((x1 + pad - x0) / CELL), D = Math.ceil((z1 + pad - z0) / CELL);
  const room = new Int16Array(W * D).fill(-1);   // which room a cell belongs to
  const wall = new Uint8Array(W * D);             // 1: wall of the apartment, 2: balcony railing
  const fill = (ax0, az0, ax1, az1, fn) => {
    const i0 = Math.max(0, Math.round((ax0 - x0) / CELL)), i1 = Math.min(W, Math.round((ax1 - x0) / CELL));
    const j0 = Math.max(0, Math.round((az0 - z0) / CELL)), j1 = Math.min(D, Math.round((az1 - z0) / CELL));
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) fn(j * W + i);
  };
  p.rooms.forEach((r, k) => fill(r.x - r.w / 2, r.z - r.d / 2, r.x + r.w / 2, r.z + r.d / 2, (c) => { room[c] = k; }));
  for (const w of wallPieces(p)) {
    if (w.none) continue;
    const t = wallThickness(w), v = w.railing ? 2 : 1;
    // stretches with no wall: a knocked-down wall or a wide open passage between rooms
    const gaps = w.openings.filter((q) => q.o.kind === 'removed' || (q.o.kind === 'opening' && !w.exterior)).map((q) => [q.r0, q.r1]);
    let a = w.a0 - (w.exterior ? t / 2 : 0);
    const end = w.a1 + (w.exterior ? t / 2 : 0);
    for (const [g0, g1] of [...gaps, [end, end]]) {
      if (g0 > a) {
        if (w.axis === 'x') fill(a, w.c - t / 2, g0, w.c + t / 2, (c) => { if (wall[c] !== 1) wall[c] = v; });
        else fill(w.c - t / 2, a, w.c + t / 2, g0, (c) => { if (wall[c] !== 1) wall[c] = v; });
      }
      a = Math.max(a, g1);
    }
  }
  const A = CELL * CELL, isBal = (k) => k >= 0 && p.rooms[k].type === 'balcony';
  // the apartment's walls: those that touch its rooms (a wall between two balconies is not one)
  let built = 0, net = 0;
  const netOf = new Float64Array(p.rooms.length);
  for (let c = 0; c < W * D; c++) {
    const k = room[c];
    if (wall[c] === 1) {
      const i = c % W, j = (c / W) | 0;
      let near = k >= 0 && !isBal(k);
      if (!near) for (const [di, dj] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        // look across the wall's outer half for an apartment room (up to 0.3 m away)
        for (let s = 1; s <= 15 && !near; s++) {
          const ii = i + di * s, jj = j + dj * s;
          if (ii < 0 || jj < 0 || ii >= W || jj >= D) break;
          const cc = jj * W + ii;
          if (wall[cc] !== 1) { near = room[cc] >= 0 && !isBal(room[cc]); break; }
        }
        if (near) break;
      }
      if (near) built += A;
      continue;
    }
    if (k < 0 || isBal(k)) continue;
    built += A; net += A; netOf[k] += A;
  }
  const balconies = [];
  p.rooms.forEach((r, k) => {
    if (r.type !== 'balcony') return;
    let a = 0;
    fill(r.x - r.w / 2, r.z - r.d / 2, r.x + r.w / 2, r.z + r.d / 2, (c) => { if (room[c] === k && wall[c] !== 1) a += A; });
    balconies.push({ id: r.id, name: r.name, area: a });
  });
  const v = {
    built, net, walls: built - net,
    balcony: balconies.reduce((s, b) => s + b.area, 0), balconies,
    rooms: Object.fromEntries(p.rooms.map((r, k) => [r.id, r.type === 'balcony' ? balconies.find((b) => b.id === r.id).area : netOf[k]])),
  };
  cache = { key, v };
  return v;
}
