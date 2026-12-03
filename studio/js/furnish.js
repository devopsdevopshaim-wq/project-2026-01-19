// Recommended furniture for every room of an apartment plan. Rule-based layout
// the way an interior designer would start: sofa on the longest solid wall facing
// a media wall, bed headboard on a solid wall with nightstands, kitchen run on the
// longest wall, wet rooms fitted, door swings and walkways kept clear, nothing tall
// in front of a window. Every piece is a normal catalog item the user can move.
import * as THREE from 'three';
import { buildItem } from './catalog.js';
import { roomRect, roomGraph } from './apartment.js';

// ---------------- style palettes (material per item slot) ----------------
export const FURNISH_STYLES = {
  warm: {
    he: 'מינימליזם חם', en: 'warm minimalism',
    mats: {
      sofa: { main: 'linen_beige' }, armchair: { main: 'boucle', legs: 'oak' }, coffee_table: { main: 'travertine', legs: 'travertine' },
      dining_table: { main: 'oak', legs: 'oak' }, dining_chair: { main: 'linen_beige', legs: 'oak' }, console: { main: 'oak' }, tv_wall: { main: 'slats' },
      bed: { main: 'linen_beige', bedding: 'linen_white', legs: 'oak' }, bed_single: { main: 'linen_beige' }, nightstand: { main: 'oak', metal: 'brass' },
      wardrobe: { main: 'lacquer_white', metal: 'brass' }, base_cabinets: { main: 'lacquer_taupe', top: 'carrara' }, tall_cabinets: { main: 'lacquer_taupe' },
      island: { main: 'carrara', body: 'oak' }, backsplash: { main: 'calacatta' }, desk: { main: 'oak' }, bookcase: { main: 'oak' }, vanity: { main: 'oak', top: 'travertine' },
      rug: { main: 'wool_rug' },
    },
  },
  japandi: {
    he: "ג׳פנדי (עץ ופשתן)", en: 'japandi, pale oak and natural linen',
    mats: {
      sofa: { main: 'linen_white', legs: 'oak' }, armchair: { main: 'linen_olive', legs: 'oak' }, coffee_table: { main: 'oak', legs: 'oak' },
      dining_table: { main: 'oak', legs: 'oak' }, dining_chair: { main: 'linen_white', legs: 'oak' }, console: { main: 'oak', legs: 'oak' }, tv_wall: { main: 'slats' },
      bed: { main: 'linen_white', bedding: 'linen_white', legs: 'oak' }, bed_single: { main: 'linen_white', legs: 'oak' }, nightstand: { main: 'oak', metal: 'oak' },
      wardrobe: { main: 'oak', metal: 'black_steel' }, base_cabinets: { main: 'oak', top: 'terrazzo' }, tall_cabinets: { main: 'oak' },
      island: { main: 'terrazzo', body: 'oak' }, backsplash: { main: 'zellige' }, desk: { main: 'oak' }, bookcase: { main: 'oak' }, vanity: { main: 'oak', top: 'terrazzo' },
      rug: { main: 'wool_rug' },
    },
  },
  luxe: {
    he: 'יוקרה מודרנית', en: 'modern luxury with walnut, marble and brass',
    mats: {
      sofa: { main: 'boucle', legs: 'brass' }, armchair: { main: 'velvet_cognac', legs: 'brass' }, coffee_table: { main: 'nero', legs: 'brass' },
      dining_table: { main: 'walnut', legs: 'brass' }, dining_chair: { main: 'velvet_green', legs: 'brass' }, console: { main: 'walnut', legs: 'brass' }, tv_wall: { main: 'walnut' },
      bed: { main: 'velvet_cognac', bedding: 'linen_white', legs: 'walnut' }, bed_single: { main: 'velvet_green' }, nightstand: { main: 'walnut', metal: 'brass' },
      wardrobe: { main: 'walnut', metal: 'brass' }, base_cabinets: { main: 'lacquer_black', top: 'calacatta' }, tall_cabinets: { main: 'walnut' },
      island: { main: 'calacatta', body: 'walnut', metal: 'brass' }, backsplash: { main: 'calacatta' }, desk: { main: 'walnut', legs: 'brass' }, bookcase: { main: 'walnut' }, vanity: { main: 'walnut', top: 'nero', metal: 'brass' },
      rug: { main: 'wool_rug' },
    },
  },
  scandi: {
    he: 'סקנדינבי בהיר', en: 'bright scandinavian',
    mats: {
      sofa: { main: 'linen_white', legs: 'oak' }, armchair: { main: 'leather_tan', legs: 'oak' }, coffee_table: { main: 'oak', legs: 'oak' },
      dining_table: { main: 'oak', legs: 'oak' }, dining_chair: { main: 'oak', legs: 'oak' }, console: { main: 'lacquer_white', legs: 'oak' }, tv_wall: { main: 'paint_white' },
      bed: { main: 'linen_beige', bedding: 'linen_white', legs: 'oak' }, bed_single: { main: 'linen_beige' }, nightstand: { main: 'lacquer_white', metal: 'oak' },
      wardrobe: { main: 'lacquer_white', metal: 'oak' }, base_cabinets: { main: 'lacquer_white', top: 'oak' }, tall_cabinets: { main: 'lacquer_white' },
      island: { main: 'oak', body: 'lacquer_white' }, backsplash: { main: 'zellige' }, desk: { main: 'oak' }, bookcase: { main: 'lacquer_white' }, vanity: { main: 'lacquer_white', top: 'oak' },
      rug: { main: 'wool_rug' },
    },
  },
};
// floors and walls that go with each style (applied with "furnish all")
export const STYLE_SHELL = {
  warm: { floor: 'wide_oak', wet: 'porcelain_grey', wall: 'paint_white' },
  japandi: { floor: 'herringbone_oak', wet: 'terrazzo', wall: 'limewash' },
  luxe: { floor: 'herringbone_walnut', wet: 'carrara', wall: 'paint_greige' },
  scandi: { floor: 'wide_oak', wet: 'porcelain_grey', wall: 'paint_white' },
};

const WET = new Set(['bath', 'wc', 'laundry', 'kitchen', 'storage']);
const PASSIVE = new Set(['rug', 'rug_round', 'backsplash', 'throw_pillows', 'throw_blanket', 'books_stack', 'book_open', 'tray_coffee', 'ceramic_vases', 'curtains']);
const ROT = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 };

// local footprint of an item type at rotation 0
const dimCache = new Map();
function dims(type, h) {
  const k = type + '@' + h;
  if (dimCache.has(k)) return dimCache.get(k);
  const g = buildItem({ type, x: 0, z: 0, ry: 0, mats: {} }, { h, w: 5, d: 5 });
  g.updateMatrixWorld(true);
  const b = new THREE.Box3();
  g.traverse((o) => { if (o.isMesh) b.expandByObject(o); });
  g.traverse((o) => { o.geometry?.dispose(); });
  const d = { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z, y0: b.min.y, y1: b.max.y };
  dimCache.set(k, d);
  return d;
}
// world-space extents relative to the item origin for a quarter-turn rotation
function extents(d, ry) {
  const q = ((Math.round(ry / (Math.PI / 2)) % 4) + 4) % 4;
  if (q === 0) return { x0: d.minX, x1: d.maxX, z0: d.minZ, z1: d.maxZ };
  if (q === 2) return { x0: -d.maxX, x1: -d.minX, z0: -d.maxZ, z1: -d.minZ };
  if (q === 1) return { x0: d.minZ, x1: d.maxZ, z0: -d.maxX, z1: -d.minX };
  return { x0: -d.maxZ, x1: -d.minZ, z0: d.minX, z1: d.maxX };
}

/**
 * Layout context for one room: inner rectangle, openings per side, keep-clear zones
 * and the pieces placed so far.
 */
export class RoomLayout {
  constructor(plan, room, R, style) {
    this.plan = plan; this.room = room; this.R = R; this.h = plan.h;
    this.style = FURNISH_STYLES[style] || FURNISH_STYLES.warm;
    this.out = [];       // {type, x, z, ry, mats}
    this.boxes = [];     // occupied {x0,x1,z0,z1,y0,y1}
    this.keep = [];      // keep-clear rectangles (door swings, passages)
    const b = roomRect(room);
    this.sides = { n: [], s: [], w: [], e: [] };
    for (const o of plan.openings) {
      const on = (axis, c, a0, a1) => o.axis === axis && Math.abs((axis === 'x' ? o.z : o.x) - c) < 0.05 && (axis === 'x' ? o.x : o.z) > a0 - 0.05 && (axis === 'x' ? o.x : o.z) < a1 + 0.05;
      let side = null;
      if (on('x', b.z0, b.x0, b.x1)) side = 'n'; else if (on('x', b.z1, b.x0, b.x1)) side = 's';
      else if (on('z', b.x0, b.z0, b.z1)) side = 'w'; else if (on('z', b.x1, b.z0, b.z1)) side = 'e';
      if (!side) continue;
      const a = o.axis === 'x' ? o.x : o.z;
      this.sides[side].push({ o, a0: a - o.w / 2, a1: a + o.w / 2 });
      if (o.kind !== 'window') {
        // a walkway in front of every door and passage
        // wide passages in open-plan spaces only need a walkway strip; doors need their swing and a step
        const deep = o.w > 1.5 ? 0.75 : Math.min(1.0, (side === 'n' || side === 's' ? R.z1 - R.z0 : R.x1 - R.x0) * 0.45);
        const m = o.w > 1.5 ? 0 : 0.12;
        if (side === 'n') this.keep.push({ x0: a - o.w / 2 - m, x1: a + o.w / 2 + m, z0: R.z0 - 0.2, z1: R.z0 + deep });
        if (side === 's') this.keep.push({ x0: a - o.w / 2 - m, x1: a + o.w / 2 + m, z0: R.z1 - deep, z1: R.z1 + 0.2 });
        if (side === 'w') this.keep.push({ z0: a - o.w / 2 - m, z1: a + o.w / 2 + m, x0: R.x0 - 0.2, x1: R.x0 + deep });
        if (side === 'e') this.keep.push({ z0: a - o.w / 2 - m, z1: a + o.w / 2 + m, x0: R.x1 - deep, x1: R.x1 + 0.2 });
      }
    }
  }
  sideLen(s) { return s === 'n' || s === 's' ? this.R.x1 - this.R.x0 : this.R.z1 - this.R.z0; }
  depthFrom(s) { return s === 'n' || s === 's' ? this.R.z1 - this.R.z0 : this.R.x1 - this.R.x0; }
  opposite(s) { return { n: 's', s: 'n', w: 'e', e: 'w' }[s]; }
  hasDoor(s) { return this.sides[s].some((q) => q.o.kind !== 'window'); }
  hasWindow(s) { return this.sides[s].some((q) => q.o.kind === 'window' || q.o.kind === 'balcony_door'); }
  /** Longest stretch of a side with no openings (or no doors only, when windows are fine). */
  solidSpans(s, allowWindows = false) {
    const along = s === 'n' || s === 's' ? [this.R.x0, this.R.x1] : [this.R.z0, this.R.z1];
    const cuts = this.sides[s].filter((q) => !(allowWindows && q.o.kind === 'window')).map((q) => [q.a0 - 0.1, q.a1 + 0.1]).sort((a, b) => a[0] - b[0]);
    const spans = [];
    let a = along[0];
    for (const [c0, c1] of cuts) { if (c0 > a) spans.push([a, Math.min(c0, along[1])]); a = Math.max(a, c1); }
    if (a < along[1]) spans.push([a, along[1]]);
    return spans.filter(([x, y]) => y - x > 0.3).map(([x, y]) => ({ a0: x, a1: y, len: y - x }));
  }
  longestSolid(s, allowWindows) { return this.solidSpans(s, allowWindows).reduce((m, q) => Math.max(m, q.len), 0); }

  fits(type, x, z, ry, { ignoreKeep = false } = {}) {
    const d = dims(type, this.h), e = extents(d, ry);
    const box = { x0: x + e.x0, x1: x + e.x1, z0: z + e.z0, z1: z + e.z1, y0: d.y0, y1: d.y1 };
    let r = box;
    const R = this.R, t = 0.005;
    if (r.x0 < R.x0 - t || r.x1 > R.x1 + t || r.z0 < R.z0 - t || r.z1 > R.z1 + t) return null;
    if (PASSIVE.has(type)) return r;
    const ov = (a, b) => a.x0 < b.x1 - 0.01 && a.x1 > b.x0 + 0.01 && a.z0 < b.z1 - 0.01 && a.z1 > b.z0 + 0.01;
    if (!ignoreKeep && r.y0 < 1.9 && this.keep.some((k) => ov(r, k))) return null;
    if (this.boxes.some((b) => ov(r, b) && r.y0 < b.y1 && r.y1 > b.y0 && !(b.tuck && type.includes('chair')))) return null;
    // nothing tall in front of a window: check the wall the piece backs onto
    if (d.y1 > 1.05 && d.y0 < 0.9) {
      // a bed's headboard may sit under a window, as it often does; the bedroom recipe ranks that lower
      // (an island is counter height; only its faucet rises above the sill)
      if (type === 'bed' || type === 'bed_single' || type === 'island') r = null;
      if (r) for (const [s, list] of Object.entries(this.sides)) for (const q of list) {
        if (q.o.kind !== 'window' && q.o.kind !== 'balcony_door') continue;
        const near = s === 'n' ? r.z0 - R.z0 < 0.5 : s === 's' ? R.z1 - r.z1 < 0.5 : s === 'w' ? r.x0 - R.x0 < 0.5 : R.x1 - r.x1 < 0.5;
        const [a0, a1] = s === 'n' || s === 's' ? [r.x0, r.x1] : [r.z0, r.z1];
        if (near && a0 < q.a1 && a1 > q.a0) return null;
      }
    }
    return box;
  }
  put(type, x, z, ry = 0, extra = {}) {
    const r = this.fits(type, x, z, ry, extra);
    if (!r) return null;
    const mats = { ...(this.style.mats[type] || {}), ...(extra.mats || {}) };
    const it = { type, x: +x.toFixed(3), z: +z.toFixed(3), ry: +ry.toFixed(4), mats };
    this.out.push(it);
    if (!PASSIVE.has(type)) this.boxes.push({ ...r, tuck: ['dining_table', 'round_table', 'island', 'desk'].includes(type) });
    return { ...it, r };
  }
  /** Stand a piece with its back to side s, as near `pref` along the wall as it fits. */
  againstWall(type, s, { pref = 'center', gap = 0, step = 0.05, range } = {}) {
    const d = dims(type, this.h), ry = ROT[s], e = extents(d, ry), R = this.R;
    const horiz = s === 'n' || s === 's';
    const [lo, hi] = range || (horiz ? [R.x0, R.x1] : [R.z0, R.z1]);
    const minA = lo - (horiz ? e.x0 : e.z0), maxA = hi - (horiz ? e.x1 : e.z1);
    if (minA > maxA + 1e-6) return null;
    const across = s === 'n' ? R.z0 - e.z0 + gap : s === 's' ? R.z1 - e.z1 - gap : s === 'w' ? R.x0 - e.x0 + gap : R.x1 - e.x1 - gap;
    const start = pref === 'start' ? minA : pref === 'end' ? maxA : typeof pref === 'number' ? Math.min(maxA, Math.max(minA, pref)) : (minA + maxA) / 2;
    for (let k = 0; k <= Math.ceil((maxA - minA) / step) * 2 + 1; k++) {
      const off = pref === 'start' ? k * step : pref === 'end' ? -k * step : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step;
      const a = start + off;
      if (a < minA - 1e-6 || a > maxA + 1e-6) { if (pref === 'start' || pref === 'end') break; continue; }
      const x = horiz ? a : across, z = horiz ? across : a;
      const got = this.put(type, x, z, ry);
      if (got) return { ...got, side: s, along: a };
    }
    return null;
  }
  /** Pick the best wall for a piece: longest solid stretch, optionally avoiding door walls. */
  bestSide(minLen, { avoid = [], allowWindows = false, noDoor = true } = {}) {
    const cands = ['n', 's', 'w', 'e'].filter((s) => !avoid.includes(s)).map((s) => ({ s, len: this.longestSolid(s, allowWindows), door: this.hasDoor(s), win: this.hasWindow(s) }))
      .filter((c) => c.len >= minLen);
    cands.sort((a, b) => (noDoor ? (a.door - b.door) : 0) || (a.win - b.win) * 0.5 || b.len - a.len);
    return cands[0]?.s || null;
  }
  /** Offset a point from side s into the room. */
  inward(s, along, dist) {
    const R = this.R;
    if (s === 'n') return [along, R.z0 + dist]; if (s === 's') return [along, R.z1 - dist];
    if (s === 'w') return [R.x0 + dist, along]; return [R.x1 - dist, along];
  }
  center() { return [(this.R.x0 + this.R.x1) / 2, (this.R.z0 + this.R.z1) / 2]; }
  /** The end of side s farther from the room's doors ('start' = low coordinate). */
  farEnd(s) {
    const R = this.R, doors = this.keep.map((k) => [(k.x0 + k.x1) / 2, (k.z0 + k.z1) / 2]);
    if (!doors.length) return 'start';
    const ends = s === 'n' ? [[R.x0, R.z0], [R.x1, R.z0]] : s === 's' ? [[R.x0, R.z1], [R.x1, R.z1]] : s === 'w' ? [[R.x0, R.z0], [R.x0, R.z1]] : [[R.x1, R.z0], [R.x1, R.z1]];
    const near = (pnt) => Math.min(...doors.map(([x, z]) => Math.hypot(x - pnt[0], z - pnt[1])));
    return near(ends[0]) >= near(ends[1]) ? 'start' : 'end';
  }
  corner(type, prefer = []) {
    const R = this.R, d = dims(type, this.h);
    const hw = Math.max(d.maxX - d.minX, d.maxZ - d.minZ) / 2 + 0.05;
    const corners = [['n', 'w', R.x0 + hw, R.z0 + hw], ['n', 'e', R.x1 - hw, R.z0 + hw], ['s', 'w', R.x0 + hw, R.z1 - hw], ['s', 'e', R.x1 - hw, R.z1 - hw]];
    corners.sort((a, b) => (prefer.includes(b[0]) + prefer.includes(b[1])) - (prefer.includes(a[0]) + prefer.includes(a[1])));
    for (const [, , x, z] of corners) { const got = this.put(type, x, z, 0); if (got) return got; }
    return null;
  }
  surface(type, x, z, ry = 0) { this.out.push({ type, x: +x.toFixed(3), z: +z.toFixed(3), ry, mats: { ...(this.style.mats[type] || {}) }, surface: true }); }
}

// ---------------- room recipes ----------------
const living = (L, opts) => {
  const R = L.R, horiz = R.x1 - R.x0 >= R.z1 - R.z0;
  const longLen = horiz ? R.x1 - R.x0 : R.z1 - R.z0;
  // the lounge zone, and a dining zone toward the kitchen when the room is long enough
  let Z = { ...R }, diningRange = null;
  if (opts.withDining && longLen >= 6.2) {
    const lo = horiz ? R.x0 : R.z0, hi = horiz ? R.x1 : R.z1, mid = (lo + hi) / 2;
    const diningHigh = opts.kitchenDir ? opts.kitchenDir > 0 : true;
    const lz = diningHigh ? [lo, mid + 0.15] : [mid - 0.15, hi];
    diningRange = diningHigh ? [mid + 0.15, hi] : [lo, mid - 0.15];
    if (horiz) { Z.x0 = lz[0]; Z.x1 = lz[1]; } else { Z.z0 = lz[0]; Z.z1 = lz[1]; }
  }
  const zRange = (s) => (s === 'n' || s === 's' ? [Z.x0, Z.x1] : [Z.z0, Z.z1]);
  const isWall = (s) => (s === 'n' ? Math.abs(Z.z0 - R.z0) < 0.01 : s === 's' ? Math.abs(Z.z1 - R.z1) < 0.01 : s === 'w' ? Math.abs(Z.x0 - R.x0) < 0.01 : Math.abs(Z.x1 - R.x1) < 0.01);
  const zDepth = (s) => (s === 'n' || s === 's' ? Z.z1 - Z.z0 : Z.x1 - Z.x0);
  const bestSpan = (s, win) => {
    const [a, b] = zRange(s);
    return L.solidSpans(s, win).map((q) => ({ a0: Math.max(q.a0, a), a1: Math.min(q.a1, b) })).map((q) => ({ ...q, len: q.a1 - q.a0 })).sort((p, q) => q.len - p.len)[0] || { len: 0 };
  };
  // media wall: the longest solid wall of the zone with room for a sofa across from it
  const cands = ['n', 's', 'w', 'e'].filter((s) => isWall(s) && zDepth(s) >= 3.3).map((s) => ({ s, sp: bestSpan(s, false) }))
    .filter((c) => c.sp.len >= 1.9).sort((a, b) => (L.hasDoor(a.s) - L.hasDoor(b.s)) * 0.5 + (b.sp.len - a.sp.len));
  if (!cands.length) {
    // small lounge: a sofa on the best wall and a coffee table
    const s0 = ['n', 's', 'w', 'e'].filter(isWall).sort((a, b) => bestSpan(b, true).len - bestSpan(a, true).len)[0];
    const sp = bestSpan(s0, true);
    const so = sp.len > 2.4 && L.againstWall('sofa', s0, { pref: (sp.a0 + sp.a1) / 2, range: [sp.a0, sp.a1] });
    if (so) L.put('coffee_table', ...L.inward(s0, so.along, 1.55), 0);
    if (diningRange) dining(L, diningRange, horiz);
    return !!so;
  }
  let tv = null, t = null;
  for (const c of cands) {
    const mid = (c.sp.a0 + c.sp.a1) / 2;
    tv = (c.sp.len >= 3.0 && L.againstWall('tv_wall', c.s, { pref: mid, range: [c.sp.a0, c.sp.a1], gap: 0.02 })) || L.againstWall('console', c.s, { pref: mid, range: [c.sp.a0, c.sp.a1], gap: 0.02 });
    if (tv) { t = c.s; break; }
  }
  if (!tv) return diningRange ? dining(L, diningRange, horiz) : false;
  if (tv.type === 'console') L.out.push({ type: 'artwork', ...pt(L.inward(t, tv.along, 0.0)), ry: ROT[t], mats: {} });
  // sofa facing the media wall at a comfortable 3 m viewing distance (or against the far wall)
  const a = tv.along, back = L.opposite(t), depth = zDepth(t);
  const sofaD = 0.95;
  const far = depth - sofaD / 2 - 0.04;
  let sofa = null, sDist = 0;
  for (const dist of [Math.min(far, 3.45), Math.min(far, 3.2), Math.min(far, 3.0), Math.min(far, 3.7)]) {
    for (const da of [0, 0.15, -0.15, 0.3, -0.3]) {
      const [x, z] = L.inward(t, a + da, dist);
      sofa = L.put('sofa', x, z, ROT[back]);
      if (sofa) { sDist = dist; break; }
    }
    if (sofa) break;
  }
  if (!sofa) { const [x, z] = L.inward(t, a, Math.min(far, 3.0)); sofa = L.put('armchair', x, z, ROT[back]); sDist = Math.min(far, 3.0); }
  if (sofa) L.surface('throw_pillows', ...L.inward(t, sofa.along ?? a, sDist - 0.05), ROT[back]);
  // coffee table, rug and lounge chair between sofa and screen
  const ctD = sDist - sofaD / 2 - 0.42 - 0.5;
  // slide a little along the wall when a door walkway clips it
  const SLIDE = [0, -0.2, 0.2, -0.4, 0.4, -0.6, 0.6];
  let ct = null, ca = a;
  for (const da of SLIDE) {
    const [x, z] = L.inward(t, a + da, ctD);
    ct = L.put('coffee_table', x, z, 0) || L.put('coffee_rect', x, z, t === 'n' || t === 's' ? 0 : Math.PI / 2);
    if (ct) { ca = a + da; break; }
  }
  const [cx, cz] = L.inward(t, ca, ctD);
  if (ct) { L.surface('tray_coffee', cx + 0.12, cz - 0.05, 0.3); L.surface('books_stack', cx - 0.22, cz + 0.12, -0.4); }
  for (const da of SLIDE) { if (L.put('rug', ...L.inward(t, ca + da, ctD + 0.15), t === 'n' || t === 's' ? 0 : Math.PI / 2)) break; }
  for (const sg of [1, -1]) {
    const [ax, az] = L.inward(t, a + sg * 1.75, ctD + 0.1);
    if (L.put('armchair', ax, az, Math.atan2(cx - ax, cz - az))) break;
  }
  if (sofa) {
    const ends = [a - 1.42, a + 1.42];
    if (!L.put('floor_lamp', ...L.inward(t, ends[0], sDist + 0.2), 0)) L.put('floor_lamp', ...L.inward(t, ends[1], sDist + 0.2), 0);
    const [tx, tz] = L.inward(t, ends[1], sDist);
    if (L.put('side_table', tx, tz, 0)) L.surface('ceramic_vases', tx, tz, 0.4);
  }
  L.corner('plant_fiddle', [t]);
  L.out.push({ type: 'ring_pendant', x: +cx.toFixed(3), z: +cz.toFixed(3), ry: 0, mats: {}, hang: true });
  if (diningRange) dining(L, diningRange, horiz);
  return true;
};
function dining(L, range, horiz) {
  const R = L.R;
  const mid = (range[0] + range[1]) / 2;
  const [x, z] = horiz ? [mid, (R.z0 + R.z1) / 2] : [(R.x0 + R.x1) / 2, mid];
  const ry = horiz ? 0 : Math.PI / 2;
  let t = null, kind = 'dining_table';
  for (const [dx, dz] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.6, 0], [-0.6, 0]]) {
    const px = x + (horiz ? dx : dz), pz = z + (horiz ? dz : dx);
    t = L.put('dining_table', px, pz, ry) || L.put('round_table', px, pz, 0);
    if (t) { kind = t.type; break; }
  }
  if (!t) return false;
  const chairs = kind === 'round_table' ? [[0, -0.78, 0], [0, 0.78, Math.PI], [-0.78, 0, Math.PI / 2], [0.78, 0, -Math.PI / 2]]
    : [[-0.6, -0.72, 0], [0, -0.72, 0], [0.6, -0.72, 0], [-0.6, 0.72, Math.PI], [0, 0.72, Math.PI], [0.6, 0.72, Math.PI]];
  const c = Math.cos(t.ry), s = Math.sin(t.ry);
  for (const [lx, lz, lr] of chairs) L.put('dining_chair', t.x + lx * c + lz * s, t.z - lx * s + lz * c, lr + t.ry, { ignoreKeep: true });
  L.surface('ceramic_vases', t.x, t.z, 0.2);
  L.out.push({ type: kind === 'round_table' ? 'ring_pendant' : 'linear_pendant', x: t.x, z: t.z, ry: t.ry, mats: {}, hang: true });
  return true;
}
const kitchen = (L) => {
  const side = L.bestSide(2.4, { noDoor: true, allowWindows: false }) || L.bestSide(1.6, { noDoor: false, allowWindows: false }) || L.bestSide(1.2, { noDoor: false, allowWindows: true });
  if (!side) return false;
  const span = L.solidSpans(side).sort((a, b) => b.len - a.len)[0];
  const rng = [span.a0, span.a1];
  let used = false;
  if (span.len >= 4.6) { L.againstWall('tall_cabinets', side, { pref: 'end', range: rng }); }
  if (span.len >= 3.9 && L.againstWall('fridge', side, { pref: 'start', range: rng })) used = true;
  const base = L.againstWall('base_cabinets', side, { pref: 'center', range: rng });
  if (base) {
    L.againstWall('backsplash', side, { pref: base.along, range: rng });
    L.againstWall('upper_shelf', side, { pref: base.along, range: rng });
    L.surface('ceramic_vases', ...L.inward(side, base.along + 1.0, 0.3), 0);
  } else if (!used) return false;
  // fridge (and a tall oven column) on another wall when the main run had no room for them
  if (!used) for (const s2 of ['n', 's', 'w', 'e'].filter((x) => x !== side).sort((a, b) => L.longestSolid(b) - L.longestSolid(a))) {
    const f = L.againstWall('fridge', s2, { pref: 'start' }) || L.againstWall('fridge', s2, { pref: 'end' });
    if (f) { used = true; break; }
  }
  // an L: a second, low run on a door-free neighbouring wall (a sink under the window is fine)
  const depth = L.depthFrom(side);
  if (base && depth >= 2.4) {
    const adj = side === 'n' || side === 's' ? ['w', 'e'] : ['n', 's'];
    adj.sort((p, q) => L.hasDoor(p) - L.hasDoor(q) || L.longestSolid(q, true) - L.longestSolid(p, true));
    for (const s2 of adj) {
      if (L.hasDoor(s2) || L.longestSolid(s2, true) < 1.8) continue;
      const lr = L.againstWall('base_cabinets', s2, { pref: L.farEnd(s2) === 'start' ? 'end' : 'start', step: 0.03 });
      if (lr) { L.surface('ceramic_vases', ...L.inward(s2, lr.along, 0.3), 0.5); break; }
    }
  }
  // an island when there is room for walkways on both sides
  if (depth >= 3.4) {
    const a0 = base ? base.along : (rng[0] + rng[1]) / 2;
    let isl = null, iAlong = a0;
    for (const dIn of [2.19, 2.12, 2.05]) {
      for (const da of [0, 0.2, -0.2, 0.4, -0.4]) {
        const [ix, iz] = L.inward(side, a0 + da, dIn);
        isl = L.put('island', ix, iz, ROT[side]);
        if (isl) { iAlong = a0 + da; break; }
      }
      if (isl) break;
    }
    if (!isl) {
      // no room for an island: a small breakfast table instead
      const [tx, tz] = L.inward(side, base ? base.along : (rng[0] + rng[1]) / 2, 0.64 + 1.0 + 0.6);
      for (const d of [0, 0.3, -0.3, 0.6, -0.6]) {
        const tb = L.put('round_table', tx + (side === 'n' || side === 's' ? d : 0), tz + (side === 'n' || side === 's' ? 0 : d), 0);
        if (tb) { for (const [lx, lz, lr] of [[0, -0.78, 0], [0, 0.78, Math.PI], [-0.78, 0, Math.PI / 2], [0.78, 0, -Math.PI / 2]]) L.put('dining_chair', tb.x + lx, tb.z + lz, lr, { ignoreKeep: true }); L.surface('tray_coffee', tb.x, tb.z, 0.3); break; }
      }
    }
    if (isl) {
      for (const k of [-0.6, 0, 0.6]) {
        const [sx, sz] = L.inward(side, iAlong + k, 0.64 + 1.0 + 1.1 + 0.3);
        L.put('bar_stool', sx, sz, ROT[side] + Math.PI, { ignoreKeep: true });
      }
    }
  } else if (depth >= 2.6 && L.depthFrom(L.opposite(side)) > 0) {
    // galley: a second run opposite when the room is narrow but long enough
    L.againstWall('base_cabinets', L.opposite(side), { pref: 'center' });
  }
  return true;
};
const bedroom = (L, kind) => {
  const room = L.room;
  const double = kind !== 'kids' && Math.min(room.w, room.d) >= 2.75;
  const bedType = double ? 'bed' : 'bed_single';
  const bw = double ? 2.05 : 1.0, need = double ? 2.2 + 0.05 : 1.0 + 0.6;
  // headboard on a solid wall, ideally not the door wall, with enough depth for the bed and a walkway
  const cands = ['n', 's', 'w', 'e'].filter((s) => L.longestSolid(s, true) >= need && L.depthFrom(s) >= (double ? 2.75 : 2.4))
    .sort((a, b) => (L.hasDoor(a) - L.hasDoor(b)) || (L.hasWindow(a) - L.hasWindow(b)) || (L.longestSolid(b) >= bw + 1.1) - (L.longestSolid(a) >= bw + 1.1) || L.longestSolid(b) - L.longestSolid(a));
  // try each wall; keep the one where the bed sits with a nightstand on both sides (door wall and window wall cost a little)
  let bed = null, best = -Infinity;
  for (const s of cands) {
    const sp = L.solidSpans(s, true).sort((a, b) => b.len - a.len)[0];
    const b = L.againstWall(bedType, s, { pref: (sp.a0 + sp.a1) / 2, range: [sp.a0, sp.a1] });
    if (!b) continue;
    L.out.pop(); L.boxes.pop();
    const half = (bedType === 'bed' ? 2.05 : 1.0) / 2;
    const ns = [-1, 1].filter((sg) => { const [x, z] = L.inward(s, b.along + sg * (half + 0.3), 0.2); return !!L.fits('nightstand', x, z, ROT[s]); }).length;
    const score = ns - (L.hasDoor(s) ? 1 : 0) - (L.hasWindow(s) ? 0.6 : 0);
    if (score > best) { best = score; bed = { s, along: b.along, x: b.x, z: b.z, ry: b.ry }; }
  }
  if (bed) bed = L.againstWall(bedType, bed.s, { pref: bed.along, range: [bed.along - 0.01, bed.along + 0.01] }) || L.againstWall(bedType, bed.s, { pref: bed.along });
  if (!bed && double) { for (const s of ['n', 's', 'w', 'e']) { bed = L.againstWall('bed_single', s); if (bed) break; } }
  if (!bed) return false;
  const s = bed.side, a = bed.along, half = (bed.type === 'bed' ? 2.05 : 1.0) / 2;
  if (bed.type === 'bed') {
    for (const sg of [-1, 1]) {
      const ns = L.againstWall('nightstand', s, { pref: a + sg * (half + 0.3), step: 0.02 });
      if (ns && Math.abs(ns.along - (a + sg * (half + 0.3))) < 0.25) { const [lx, lz] = L.inward(s, ns.along, 0.2); L.out.push({ type: 'table_lamp', x: +lx.toFixed(3), z: +lz.toFixed(3), ry: 0, mats: {}, surface: true }); }
      else if (ns) L.out.splice(L.out.indexOf(L.out.find((o) => o.x === ns.x && o.z === ns.z && o.type === 'nightstand')), 1) && L.boxes.pop();
    }
  } else {
    const ns = L.againstWall('nightstand', s, { pref: a + half + 0.3, step: 0.02 }) || L.againstWall('nightstand', s, { pref: a - half - 0.3, step: 0.02 });
    if (ns) L.out.push({ type: 'table_lamp', ...pt(L.inward(s, ns.along, 0.2)), ry: 0, mats: {}, surface: true });
  }
  const [bx, bz] = L.inward(s, a, bed.type === 'bed' ? 1.5 : 1.25);
  L.put('rug', bx, bz, s === 'n' || s === 's' ? 0 : Math.PI / 2);
  L.surface('throw_blanket', ...L.inward(s, a, bed.type === 'bed' ? 1.75 : 1.55), ROT[s]);
  if (bed.type === 'bed') L.againstWall('artwork', s, { pref: a, gap: 0.01 });
  // wardrobe on another solid wall, never in front of a window
  const wSide = ['n', 's', 'w', 'e'].filter((x) => x !== s).sort((p, q) => L.longestSolid(q) - L.longestSolid(p));
  for (const ws of wSide) { const e = L.farEnd(ws); if (L.againstWall('wardrobe', ws, { pref: e }) || L.againstWall('wardrobe', ws, { pref: e === 'start' ? 'end' : 'start' })) break; }
  if (kind === 'kids') {
    for (const ds of ['n', 's', 'w', 'e'].filter((x) => x !== s)) {
      const desk = L.againstWall('desk', ds, { pref: 'center' });
      if (desk) { const [cx, cz] = L.inward(ds, desk.along, 0.75); L.put('dining_chair', cx, cz, ROT[ds] + Math.PI, { ignoreKeep: true }); L.surface('books_stack', ...L.inward(ds, desk.along + 0.45, 0.25), 0.2); break; }
    }
    L.put('rug_round', ...L.center(), 0);
  } else {
    L.corner('plant_fiddle', []);
  }
  return true;
};
const pt = ([x, z]) => ({ x: +x.toFixed(3), z: +z.toFixed(3) });
const study = (L) => {
  let done = false;
  for (const s of ['n', 's', 'w', 'e'].sort((a, b) => L.hasDoor(a) - L.hasDoor(b) || L.longestSolid(b) - L.longestSolid(a))) {
    const desk = L.againstWall('desk', s, { pref: 'center' });
    if (desk) {
      const [cx, cz] = L.inward(s, desk.along, 0.75);
      L.put('dining_chair', cx, cz, ROT[s] + Math.PI, { ignoreKeep: true });
      L.surface('book_open', ...L.inward(s, desk.along - 0.3, 0.3), 0.3);
      L.surface('table_lamp', ...L.inward(s, desk.along + 0.55, 0.2), 0);
      for (const bs of ['n', 's', 'w', 'e'].filter((x) => x !== s)) if (L.againstWall('bookcase', bs, { pref: 'center' })) break;
      done = true; break;
    }
  }
  if (Math.min(L.room.w, L.room.d) >= 2.4) { const [x, z] = L.center(); L.put('armchair', x, z, 0) || L.corner('armchair', []); }
  L.corner('plant', []);
  return done;
};
const bath = (L) => {
  const room = L.room, long = Math.max(room.w, room.d);
  let ok = false;
  // bathtub along a short end wall when the room is long enough, otherwise a shower in a corner
  if (long >= 2.6 && Math.min(room.w, room.d) >= 1.6) {
    const shortSides = room.w < room.d ? ['n', 's'] : ['w', 'e'];
    for (const s of shortSides.sort((a, b) => L.hasDoor(a) - L.hasDoor(b))) {
      const tubSide = s === 'n' || s === 's' ? (room.w >= 1.7 ? s : null) : (room.d >= 1.7 ? s : null);
      if (tubSide && L.againstWall('bathtub', tubSide, { pref: 'start' })) { ok = true; break; }
    }
  }
  if (!ok) {
    for (const s of ['n', 's', 'w', 'e'].sort((a, b) => L.hasDoor(a) - L.hasDoor(b))) {
      if (L.againstWall('shower', s, { pref: 'start' }) || L.againstWall('shower', s, { pref: 'end' })) { ok = true; break; }
    }
  }
  for (const s of ['n', 's', 'w', 'e'].sort((a, b) => L.hasDoor(a) - L.hasDoor(b) || L.longestSolid(b) - L.longestSolid(a))) if (L.againstWall('vanity', s, { pref: 'center' })) { ok = true; break; }
  for (const s of ['n', 's', 'w', 'e'].sort((a, b) => L.hasDoor(a) - L.hasDoor(b))) if (L.againstWall('toilet', s, { pref: 'end' }) || L.againstWall('toilet', s, { pref: 'start' })) break;
  return ok;
};
const wc = (L) => {
  for (const s of ['n', 's', 'w', 'e'].sort((a, b) => L.hasDoor(a) - L.hasDoor(b))) if (L.againstWall('toilet', s, { pref: 'center' })) break;
  for (const s of ['n', 's', 'w', 'e'].sort((a, b) => L.hasDoor(a) - L.hasDoor(b))) if (L.longestSolid(s) >= 1.05 && L.againstWall('vanity', s, { pref: 'center' })) break;
  return true;
};
const laundry = (L) => {
  for (const s of ['n', 's', 'w', 'e'].sort((a, b) => L.hasDoor(a) - L.hasDoor(b) || L.longestSolid(b) - L.longestSolid(a))) {
    const w1 = L.againstWall('washer', s, { pref: 'start' });
    if (w1) { L.againstWall('washer', s, { pref: 'start' }); break; }
  }
  return true;
};
const entry = (L) => {
  for (const s of ['n', 's', 'w', 'e'].sort((a, b) => L.hasDoor(a) - L.hasDoor(b) || L.longestSolid(b) - L.longestSolid(a))) {
    if (L.depthFrom(s) < 1.4) continue;
    const c = L.againstWall('console', s, { pref: 'center' }) || L.againstWall('nightstand', s, { pref: 'center' });
    if (c) {
      L.againstWall('artwork', s, { pref: c.along, gap: 0.01 });
      L.surface('vase_pampas', ...L.inward(s, c.along - 0.6, 0.22), 0);
      L.surface('books_stack', ...L.inward(s, c.along + 0.5, 0.22), 0.3);
      break;
    }
  }
  L.corner('plant_olive', []);
  return true;
};
const hall = (L) => {
  const horiz = L.room.w >= L.room.d;
  for (const s of horiz ? ['n', 's'] : ['w', 'e']) if (L.depthFrom(s) >= 0.95 && L.againstWall('artwork', s, { pref: 'center', gap: 0.01 })) break;
  return true;
};
const balcony = (L) => {
  const R = L.R, horiz = R.x1 - R.x0 >= R.z1 - R.z0;
  if (L.room.w * L.room.d < 3.5) { L.corner('plant_olive', []); return true; }
  const lo = horiz ? R.x0 : R.z0, hi = horiz ? R.x1 : R.z1, mid = horiz ? (R.z0 + R.z1) / 2 : (R.x0 + R.x1) / 2;
  const at = (u, v) => (horiz ? [u, v] : [v, u]);
  const linen = { mats: { main: 'linen_white', legs: 'oak' } };
  // two lounge chairs and a side table, at whichever end of the balcony is clear of the door
  let ok = false;
  for (let k = 0; k <= 40 && !ok; k++) {
    for (const c of [lo + 1.0 + k * 0.15, hi - 1.0 - k * 0.15]) {
      if (c < lo + 0.9 || c > hi - 0.9) continue;
      const a1 = at(c - 0.72, mid), a2 = at(c + 0.72, mid), tb = at(c, mid);
      const f1 = L.fits('armchair', ...a1, Math.atan2(a2[0] - a1[0], a2[1] - a1[1])), f2 = L.fits('armchair', ...a2, Math.atan2(a1[0] - a2[0], a1[1] - a2[1]));
      const f3 = L.fits('side_table', ...tb, 0);
      if (f1 && f2 && f3) {
        L.put('armchair', ...a1, Math.atan2(a2[0] - a1[0], a2[1] - a1[1]), linen);
        L.put('armchair', ...a2, Math.atan2(a1[0] - a2[0], a1[1] - a2[1]), linen);
        L.put('side_table', ...tb, 0, { mats: { main: 'oak', legs: 'oak' } });
        L.surface('tray_coffee', ...tb, 0.2);
        ok = true; break;
      }
    }
  }
  L.corner('plant_olive', []);
  L.corner('plant_fiddle', []);
  return ok;
};

const RECIPES = {
  living: (L, o) => living(L, o), dining: (L) => dining(L, L.room.w >= L.room.d ? [L.R.x0, L.R.x1] : [L.R.z0, L.R.z1], L.room.w >= L.room.d),
  kitchen, master: (L) => bedroom(L, 'master'), bedroom: (L) => bedroom(L, 'bedroom'), kids: (L) => bedroom(L, 'kids'),
  safe: study, office: study, bath, wc, laundry, entry, hall, balcony, storage: () => true,
};

/**
 * Furnish rooms of the studio's apartment. ids: rooms to furnish (default all).
 * Existing items in those rooms are replaced. Returns { placed, rooms: [{id, ok, count}] }.
 */
export function furnishApartment(studio, { ids, style = 'warm', shell = false } = {}) {
  const plan = studio.apartment;
  if (!plan) throw new Error('אין דירה פעילה');
  const rooms = plan.rooms.filter((r) => !ids || ids.includes(r.id));
  if (shell) {
    const S = STYLE_SHELL[style] || STYLE_SHELL.warm;
    studio.updatePlan((p) => {
      p.wallMat = S.wall;
      for (const r of p.rooms) if (!ids || ids.includes(r.id)) r.floor = r.type === 'balcony' ? 'concrete' : WET.has(r.type) && r.type !== 'kitchen' ? S.wet : r.type === 'kitchen' ? S.floor : S.floor;
    });
  }
  const p = studio.apartment;
  const links = roomGraph(p);
  const hasDining = p.rooms.some((r) => r.type === 'dining');
  // remove what stands in the rooms being furnished
  for (const r of p.rooms.filter((q) => !ids || ids.includes(q.id))) {
    const b = roomRect(r);
    for (const [id, g] of [...studio.items]) {
      const it = g.userData.item;
      if (it.x > b.x0 && it.x < b.x1 && it.z > b.z0 && it.z < b.z1) studio.removeItem(id);
    }
  }
  const report = [];
  let placed = 0;
  for (const room of p.rooms.filter((q) => rooms.some((r) => r.id === q.id))) {
    const R = studio._limitRect(room.x, room.z);
    const L = new RoomLayout(p, room, R, style);
    // where the kitchen is, so the dining zone sits next to it
    const kl = links.find((l) => (l.a === room.id || l.b === room.id) && p.rooms.find((q) => q.id === (l.a === room.id ? l.b : l.a))?.type === 'kitchen');
    const kr = kl && p.rooms.find((q) => q.id === (kl.a === room.id ? kl.b : kl.a));
    const horiz = room.w >= room.d;
    const kitchenDir = kr ? Math.sign(horiz ? kr.x - room.x : kr.z - room.z) : 0;
    let ok = false;
    try { ok = !!(RECIPES[room.type] || (() => true))(L, { withDining: !hasDining, kitchenDir }); } catch (e) { console.warn('furnish', room.name, e); }
    for (const it of L.out) {
      const { surface, hang, ...inst } = it;
      studio.addItem(inst.type, { x: inst.x, z: inst.z, ry: inst.ry, mats: inst.mats });
      placed++;
    }
    report.push({ id: room.id, name: room.name, ok, count: L.out.length });
  }
  // surface props must rest on what was placed under them
  for (const [id, g] of studio.items) if (g.userData.def.surface) studio.updateItem(id, { y: studio._surfaceY(id, g.userData.item.x, g.userData.item.z) }, true);
  studio.select(null);
  studio.emit('change');
  return { placed, rooms: report };
}
