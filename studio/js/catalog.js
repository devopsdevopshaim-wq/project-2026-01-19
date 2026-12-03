// Furniture & fixtures catalog. Every item is built from primitives in meters,
// origin on the floor at the item's center. Materials come in named slots so
// the user can re-skin any part from the material library.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/jsm/geometries/RoundedBoxGeometry.js';
import { getMaterial } from './materials.js';

// Box-projected UVs in meters so every texture keeps a real-world scale.
export function worldUV(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

function mesh(geo, mat, x = 0, y = 0, z = 0, slot) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  if (slot) m.userData.slot = slot;
  return m;
}
function B(w, h, d, r = 0) {
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
  return worldUV(g);
}
function C(rt, rb, h, seg = 32, open = false, thetaStart = 0, theta = Math.PI * 2) {
  return worldUV(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open, thetaStart, theta));
}

// Helpers that add a part to a group with a slot's material.
function P(g, M, slot) {
  return {
    box: (w, h, d, x, y, z, r = 0) => { const m = mesh(B(w, h, d, r), M(slot), x, y, z, slot); g.add(m); return m; },
    cyl: (rt, rb, h, x, y, z, seg = 32) => { const m = mesh(C(rt, rb, h, seg), M(slot), x, y, z, slot); g.add(m); return m; },
    sph: (r, x, y, z, sy = 1) => { const m = mesh(worldUV(new THREE.SphereGeometry(r, 24, 16)), M(slot), x, y, z, slot); m.scale.y = sy; g.add(m); return m; },
    tor: (R, r, x, y, z, rx = Math.PI / 2) => { const m = mesh(worldUV(new THREE.TorusGeometry(R, r, 12, 64)), M(slot), x, y, z, slot); m.rotation.x = rx; g.add(m); return m; },
  };
}

function legs4(p, w, d, h, inset = 0.06, r = 0.018) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.cyl(r, r * 0.8, h, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset), 12);
}

// A curved sofa: segments along an arc.
// A curved sofa: ring sectors extruded upward. The back sits on the outer arc,
// the seat faces +z (towards the room).
function curvedSofa(g, M, R = 1.7, arc = 1.7, depth = 0.95) {
  const main = M('main');
  const inner = R - depth;
  const a0 = Math.PI / 2 - arc / 2, a1 = Math.PI / 2 + arc / 2;
  const mk = (h, y, r0, r1, bevel, slot = 'main') => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r0, a0, a1, false);
    s.absarc(0, 0, r1, a1, a0, true);
    const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 48 });
    geo.rotateX(-Math.PI / 2);
    geo.computeVertexNormals();
    const m = mesh(worldUV(geo), slot === 'main' ? main : M(slot), 0, y, R - depth / 2, slot);
    g.add(m);
    return m;
  };
  mk(0.06, 0.0, R - 0.08, inner + 0.08, 0.0, 'legs');   // plinth
  mk(0.26, 0.1, R - 0.05, inner + 0.05, 0.05);          // seat
  mk(0.36, 0.42, R - 0.04, R - 0.26, 0.07);             // back
}

export const CATALOG = [
  // ---------------- seating ----------------
  {
    id: 'sofa', he: 'ספה מודרנית', en: 'modern three-seat sofa', cat: 'seating', slots: { main: 'linen_beige', legs: 'black_steel' },
    build(g, M) {
      const p = P(g, M, 'main');
      p.box(2.3, 0.22, 0.95, 0, 0.2, 0, 0.04);
      p.box(0.72, 0.16, 0.7, -0.74, 0.39, 0.08, 0.06); p.box(0.72, 0.16, 0.7, 0, 0.39, 0.08, 0.06); p.box(0.72, 0.16, 0.7, 0.74, 0.39, 0.08, 0.06);
      p.box(2.3, 0.5, 0.2, 0, 0.56, -0.38, 0.06);
      p.box(0.18, 0.32, 0.95, -1.06, 0.46, 0, 0.06); p.box(0.18, 0.32, 0.95, 1.06, 0.46, 0, 0.06);
      p.box(0.5, 0.42, 0.14, -0.7, 0.66, -0.22, 0.07); p.box(0.5, 0.42, 0.14, 0.7, 0.66, -0.22, 0.07);
      legs4(P(g, M, 'legs'), 2.2, 0.85, 0.09, 0.08, 0.02);
    },
  },
  {
    id: 'sofa_curved', he: 'ספה מעוגלת (בוקלה)', en: 'curved boucle sofa', cat: 'seating', slots: { main: 'boucle', legs: 'brass' },
    build(g, M) { curvedSofa(g, M); },
  },
  {
    id: 'sectional', he: 'ספה פינתית', en: 'L-shaped sectional sofa', cat: 'seating', slots: { main: 'linen_beige', legs: 'black_steel' },
    build(g, M) {
      const p = P(g, M, 'main');
      p.box(2.8, 0.4, 0.95, 0, 0.22, 0, 0.05); p.box(0.95, 0.4, 1.0, 0.925, 0.22, 0.975, 0.05);
      p.box(2.8, 0.42, 0.22, 0, 0.6, -0.365, 0.07); p.box(0.22, 0.3, 0.95, -1.29, 0.52, 0, 0.07);
      p.box(0.5, 0.4, 0.14, -0.8, 0.62, -0.2, 0.07); p.box(0.5, 0.4, 0.14, 0, 0.62, -0.2, 0.07);
    },
  },
  {
    id: 'armchair', he: 'כורסה', en: 'sculptural lounge armchair', cat: 'seating', slots: { main: 'velvet_cognac', legs: 'brass' },
    build(g, M) {
      const p = P(g, M, 'main');
      p.box(0.82, 0.3, 0.82, 0, 0.3, 0, 0.12);
      p.box(0.82, 0.5, 0.22, 0, 0.62, -0.3, 0.1);
      p.box(0.2, 0.36, 0.78, -0.36, 0.52, 0.02, 0.09); p.box(0.2, 0.36, 0.78, 0.36, 0.52, 0.02, 0.09);
      P(g, M, 'legs').box(0.7, 0.14, 0.7, 0, 0.07, 0, 0.03);
    },
  },
  {
    id: 'dining_chair', he: 'כיסא אוכל', en: 'upholstered dining chair', cat: 'seating', slots: { main: 'boucle', legs: 'brass' },
    build(g, M) {
      const p = P(g, M, 'main');
      p.box(0.5, 0.1, 0.5, 0, 0.47, 0, 0.04);
      p.box(0.5, 0.42, 0.08, 0, 0.74, -0.22, 0.04);
      const l = P(g, M, 'legs');
      legs4(l, 0.46, 0.46, 0.43, 0.04, 0.012);
      l.tor(0.2, 0.008, 0, 0.2, 0, Math.PI / 2);
    },
  },
  {
    id: 'bar_stool', he: 'כיסא בר', en: 'bar stool', cat: 'seating', slots: { main: 'leather_tan', legs: 'black_steel' },
    build(g, M) {
      P(g, M, 'main').box(0.42, 0.06, 0.4, 0, 0.76, 0, 0.03);
      P(g, M, 'main').box(0.42, 0.18, 0.04, 0, 0.88, -0.18, 0.02);
      const l = P(g, M, 'legs');
      legs4(l, 0.38, 0.36, 0.74, 0.03, 0.011);
      l.tor(0.19, 0.008, 0, 0.3, 0);
    },
  },
  // ---------------- tables ----------------
  {
    id: 'dining_table', he: 'שולחן אוכל', en: 'solid wood dining table', cat: 'tables', slots: { main: 'walnut', legs: 'brass' },
    build(g, M) {
      P(g, M, 'main').box(2.2, 0.05, 1.0, 0, 0.75, 0, 0.01);
      const l = P(g, M, 'legs');
      l.box(0.08, 0.7, 0.8, -0.8, 0.375, 0); l.box(0.08, 0.7, 0.8, 0.8, 0.375, 0);
    },
  },
  {
    id: 'round_table', he: 'שולחן עגול', en: 'round pedestal dining table', cat: 'tables', slots: { main: 'travertine', legs: 'travertine' },
    build(g, M) {
      P(g, M, 'main').cyl(0.65, 0.65, 0.05, 0, 0.75, 0, 48);
      P(g, M, 'legs').cyl(0.2, 0.28, 0.73, 0, 0.365, 0, 32);
    },
  },
  {
    id: 'coffee_table', he: 'שולחן סלון עגול', en: 'round travertine coffee table', cat: 'tables', slots: { main: 'travertine', legs: 'travertine' },
    build(g, M) {
      P(g, M, 'main').cyl(0.5, 0.5, 0.06, 0, 0.36, 0, 48);
      const l = P(g, M, 'legs');
      l.cyl(0.1, 0.1, 0.33, -0.2, 0.165, -0.12); l.cyl(0.1, 0.1, 0.33, 0.22, 0.165, -0.08); l.cyl(0.1, 0.1, 0.33, 0, 0.165, 0.22);
    },
  },
  {
    id: 'coffee_rect', he: 'שולחן סלון מלבני', en: 'low rectangular coffee table', cat: 'tables', slots: { main: 'nero', legs: 'brass' },
    build(g, M) {
      P(g, M, 'main').box(1.3, 0.05, 0.7, 0, 0.36, 0, 0.01);
      const l = P(g, M, 'legs');
      l.box(1.2, 0.02, 0.02, 0, 0.02, -0.3); l.box(1.2, 0.02, 0.02, 0, 0.02, 0.3);
      legs4(l, 1.24, 0.64, 0.34, 0.01, 0.01);
    },
  },
  {
    id: 'side_table', he: 'שולחן צד', en: 'side table', cat: 'tables', slots: { main: 'brass', legs: 'brass' },
    build(g, M) { P(g, M, 'main').cyl(0.24, 0.24, 0.02, 0, 0.55, 0); P(g, M, 'legs').cyl(0.02, 0.02, 0.54, 0, 0.27, 0); P(g, M, 'legs').cyl(0.18, 0.18, 0.015, 0, 0.008, 0); },
  },
  {
    id: 'console', he: 'קונסולה / מזנון', en: 'low media console', cat: 'tables', slots: { main: 'walnut', legs: 'black_steel' },
    build(g, M) {
      P(g, M, 'main').box(2.2, 0.5, 0.45, 0, 0.35, 0, 0.01);
      const l = P(g, M, 'legs');
      for (let i = -1; i <= 1; i += 2) l.box(0.03, 0.1, 0.4, i * 1.0, 0.05, 0);
    },
  },
  {
    id: 'desk', he: 'שולחן עבודה', en: 'minimal oak desk', cat: 'tables', slots: { main: 'oak', legs: 'black_steel' },
    build(g, M) { P(g, M, 'main').box(1.5, 0.04, 0.7, 0, 0.74, 0, 0.005); legs4(P(g, M, 'legs'), 1.44, 0.64, 0.72, 0.03, 0.014); },
  },
  // ---------------- kitchen ----------------
  {
    id: 'island', he: 'אי מטבח (שיש)', en: 'waterfall marble kitchen island with integrated sink and cooktop', cat: 'kitchen', slots: { main: 'nero', body: 'lacquer_taupe', metal: 'black_steel' },
    build(g, M) {
      const top = P(g, M, 'main');
      top.box(2.8, 0.06, 1.1, 0, 0.92, 0);
      top.box(0.06, 0.92, 1.1, -1.37, 0.46, 0); top.box(0.06, 0.92, 1.1, 1.37, 0.46, 0);
      const b = P(g, M, 'body');
      b.box(2.68, 0.86, 0.75, 0, 0.45, -0.16);
      const m = P(g, M, 'metal');
      m.box(0.55, 0.012, 0.4, -0.65, 0.952, -0.05); // sink rim
      m.cyl(0.012, 0.012, 0.32, -0.65, 1.1, -0.35, 10); m.box(0.02, 0.02, 0.2, -0.65, 1.26, -0.26);
      m.box(0.75, 0.008, 0.5, 0.65, 0.954, -0.05); // cooktop
    },
  },
  {
    id: 'base_cabinets', he: 'ארונות תחתונים + משטח', en: 'base cabinets with stone countertop', cat: 'kitchen', slots: { main: 'lacquer_taupe', top: 'carrara', metal: 'black_steel' },
    build(g, M) {
      P(g, M, 'main').box(3, 0.82, 0.6, 0, 0.47, 0);
      P(g, M, 'top').box(3.02, 0.04, 0.64, 0, 0.9, 0.02);
      P(g, M, 'metal').box(3, 0.08, 0.56, 0, 0.04, -0.02);
      for (let i = 0; i < 5; i++) P(g, M, 'metal').box(0.005, 0.8, 0.005, -1.2 + i * 0.6, 0.47, 0.302);
    },
  },
  {
    id: 'tall_cabinets', he: 'ארונות גבוהים + תנורים', en: 'floor-to-ceiling tall cabinets with built-in ovens', cat: 'kitchen', slots: { main: 'lacquer_taupe', oven: 'glass_smoke', metal: 'black_steel' },
    build(g, M) {
      P(g, M, 'main').box(2.4, 2.6, 0.62, 0, 1.3, 0);
      const o = P(g, M, 'oven');
      o.box(0.56, 0.56, 0.02, 0.3, 1.05, 0.315); o.box(0.56, 0.42, 0.02, 0.3, 1.6, 0.315);
      for (let i = 0; i < 4; i++) P(g, M, 'metal').box(0.004, 2.5, 0.004, -1.2 + i * 0.6 + 0.6, 1.3, 0.312);
    },
  },
  {
    id: 'upper_shelf', he: 'מדף פתוח עם תאורה', en: 'floating oak shelf with warm LED strip', cat: 'kitchen', slots: { main: 'oak', light: 'light_warm' },
    light: { y: 1.45, color: '#ffcf8a', intensity: 3, distance: 3 },
    build(g, M) { P(g, M, 'main').box(2.6, 0.05, 0.3, 0, 1.5, 0); P(g, M, 'light').box(2.5, 0.01, 0.02, 0, 1.47, 0.12); },
  },
  {
    id: 'backsplash', he: 'חיפוי קיר (חיפוי מטבח)', en: 'stone backsplash wall', cat: 'kitchen', slots: { main: 'calacatta' },
    build(g, M) { P(g, M, 'main').box(3, 0.65, 0.02, 0, 1.25, 0); },
  },
  {
    id: 'fridge', he: 'מקרר דו־דלתי', en: 'built-in french door refrigerator', cat: 'kitchen', slots: { main: 'chrome', metal: 'black_steel' },
    build(g, M) { P(g, M, 'main').box(0.9, 1.9, 0.68, 0, 0.95, 0, 0.01); P(g, M, 'metal').box(0.004, 1.2, 0.01, 0, 1.25, 0.345); },
  },
  // ---------------- bedroom ----------------
  {
    id: 'bed', he: 'מיטה זוגית', en: 'upholstered king bed with linen bedding', cat: 'bedroom', slots: { main: 'linen_beige', bedding: 'lacquer_white', legs: 'oak' },
    build(g, M) {
      P(g, M, 'legs').box(1.9, 0.3, 2.15, 0, 0.17, 0, 0.02);
      P(g, M, 'bedding').box(1.82, 0.25, 2.0, 0, 0.42, 0.05, 0.08);
      P(g, M, 'main').box(2.05, 1.1, 0.12, 0, 0.6, -1.06, 0.05);
      P(g, M, 'bedding').box(0.6, 0.16, 0.4, -0.45, 0.62, -0.75, 0.07);
      P(g, M, 'bedding').box(0.6, 0.16, 0.4, 0.45, 0.62, -0.75, 0.07);
      P(g, M, 'main').box(1.84, 0.06, 0.65, 0, 0.56, 0.7, 0.03);
    },
  },
  {
    id: 'nightstand', he: 'שידת לילה', en: 'nightstand', cat: 'bedroom', slots: { main: 'walnut', metal: 'brass' },
    build(g, M) { P(g, M, 'main').box(0.5, 0.45, 0.4, 0, 0.3, 0, 0.01); legs4(P(g, M, 'metal'), 0.46, 0.36, 0.08, 0.02, 0.01); },
  },
  {
    id: 'wardrobe', he: 'ארון בגדים', en: 'fitted wardrobe', cat: 'bedroom', slots: { main: 'lacquer_white', metal: 'brass' },
    build(g, M) { P(g, M, 'main').box(2.4, 2.5, 0.6, 0, 1.25, 0); for (let i = -1; i <= 1; i++) P(g, M, 'metal').box(0.01, 0.4, 0.02, i * 0.8 + 0.06, 1.2, 0.31); },
  },
  // ---------------- lighting ----------------
  {
    id: 'ring_pendant', he: 'מנורת טבעות תלויה', en: 'stacked brass ring LED chandelier', cat: 'lighting', slots: { main: 'brass', light: 'light_warm' }, hang: true,
    light: { y: 1.1, color: '#ffcf8a', intensity: 6, distance: 7 },
    build(g, M, room) {
      const H = room.h;
      const p = P(g, M, 'main'), l = P(g, M, 'light');
      const ys = [H - 1.05, H - 0.95, H - 0.85], rs = [0.55, 0.45, 0.35];
      ys.forEach((y, i) => { const t = p.tor(rs[i], 0.02, 0, y, 0); t.rotation.z = (i - 1) * 0.08; const e = l.tor(rs[i] - 0.015, 0.008, 0, y - 0.018, 0); e.rotation.z = t.rotation.z; });
      p.cyl(0.004, 0.004, 0.85, 0, H - 0.43, 0, 6);
      p.cyl(0.12, 0.12, 0.03, 0, H - 0.015, 0);
    },
  },
  {
    id: 'linear_pendant', he: 'גוף תאורה לינארי', en: 'linear black LED pendant', cat: 'lighting', slots: { main: 'black_steel', light: 'light_warm' }, hang: true,
    light: { y: 1.15, color: '#ffd9a8', intensity: 4, distance: 5 },
    build(g, M, room) {
      const H = room.h;
      P(g, M, 'main').box(1.8, 0.04, 0.05, 0, H - 1.0, 0);
      P(g, M, 'light').box(1.76, 0.01, 0.03, 0, H - 1.022, 0);
      P(g, M, 'main').cyl(0.003, 0.003, 1.0, -0.8, H - 0.5, 0, 6); P(g, M, 'main').cyl(0.003, 0.003, 1.0, 0.8, H - 0.5, 0, 6);
    },
  },
  {
    id: 'chandelier', he: 'נברשת קלאסית', en: 'classic brass candle chandelier', cat: 'lighting', slots: { main: 'brass', light: 'light_warm' }, hang: true,
    light: { y: 0.9, color: '#ffcf8a', intensity: 5, distance: 7 },
    build(g, M, room) {
      const H = room.h, p = P(g, M, 'main'), l = P(g, M, 'light');
      const y = H - 0.95;
      p.cyl(0.015, 0.015, 0.95, 0, H - 0.475, 0, 8); p.sph(0.06, 0, y, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42;
        const arm = p.box(0.42, 0.015, 0.015, x / 2, y, z / 2); arm.rotation.y = -a;
        p.cyl(0.025, 0.02, 0.04, x, y + 0.02, z, 12); p.cyl(0.012, 0.012, 0.1, x, y + 0.09, z, 8);
        l.sph(0.018, x, y + 0.16, z, 1.6);
      }
    },
  },
  {
    id: 'floor_lamp', he: 'מנורת רצפה', en: 'linen shade floor lamp', cat: 'lighting', slots: { main: 'brass', shade: 'linen_beige' },
    light: { y: 1.35, color: '#ffd29a', intensity: 2.5, distance: 4 },
    build(g, M) { P(g, M, 'main').cyl(0.15, 0.15, 0.02, 0, 0.01, 0); P(g, M, 'main').cyl(0.012, 0.012, 1.45, 0, 0.73, 0, 8); const s = mesh(C(0.16, 0.22, 0.32, 32, true), M('shade'), 0, 1.45, 0, 'shade'); s.material = M('shade'); g.add(s); },
  },
  {
    id: 'table_lamp', he: 'מנורת שולחן', en: 'ceramic table lamp', cat: 'lighting', surface: true, slots: { main: 'ceramic_white', shade: 'linen_beige' },
    light: { y: 0.5, color: '#ffd29a', intensity: 1.5, distance: 3 },
    build(g, M) { P(g, M, 'main').sph(0.12, 0, 0.13, 0, 1.1); g.add(mesh(C(0.11, 0.16, 0.2, 32, true), M('shade'), 0, 0.38, 0, 'shade')); },
  },
  {
    id: 'cove_light', he: 'תאורת גומחה בתקרה', en: 'recessed ceiling cove LED lighting', cat: 'lighting', slots: { main: 'light_warm' }, hang: true,
    light: { y: 0.35, color: '#ffd29a', intensity: 1.2, distance: 5 },
    build(g, M, room) { P(g, M, 'main').tor(1.6, 0.025, 0, room.h - 0.12, 0); },
  },
  // ---------------- decor ----------------
  {
    id: 'rug', he: 'שטיח מלבני', en: 'large textured wool rug', cat: 'decor', slots: { main: 'wool_rug' },
    build(g, M) { const m = P(g, M, 'main').box(3, 0.012, 2.2, 0, 0.006, 0, 0.004); m.castShadow = false; },
  },
  {
    id: 'rug_round', he: 'שטיח עגול', en: 'round wool rug', cat: 'decor', slots: { main: 'wool_rug' },
    build(g, M) { const m = P(g, M, 'main').cyl(1.3, 1.3, 0.012, 0, 0.006, 0, 64); m.castShadow = false; },
  },
  {
    id: 'plant', he: 'עציץ גדול', en: 'large indoor plant in a ceramic planter', cat: 'decor', slots: { main: 'ceramic_white', leaves: 'plant' },
    build(g, M) {
      P(g, M, 'main').cyl(0.22, 0.17, 0.45, 0, 0.225, 0);
      const l = P(g, M, 'leaves');
      let s = 7;
      const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 16; i++) {
        const a = r() * Math.PI * 2, h = 0.7 + r() * 1.0, rad = 0.12 + r() * 0.3;
        const leaf = l.sph(0.16 + r() * 0.08, Math.cos(a) * rad, h, Math.sin(a) * rad, 0.35);
        leaf.rotation.set(r() - 0.5, a, r() - 0.5);
      }
      P(g, M, 'leaves').cyl(0.015, 0.02, 1.2, 0, 0.9, 0, 6);
    },
  },
  {
    id: 'vase_pampas', he: 'אגרטל עם פמפס', en: 'ceramic vase with dried pampas grass', cat: 'decor', surface: true, slots: { main: 'glass_smoke', leaves: 'pampas' },
    build(g, M) {
      P(g, M, 'main').cyl(0.1, 0.12, 0.4, 0, 0.2, 0);
      for (let i = 0; i < 9; i++) { const a = i * 0.7; const st = P(g, M, 'leaves').cyl(0.03, 0.005, 0.6, Math.cos(a) * 0.12, 0.65, Math.sin(a) * 0.12, 6); st.rotation.set(Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35); }
    },
  },
  {
    id: 'artwork', he: 'תמונה על הקיר', en: 'large framed abstract artwork', cat: 'decor', slots: { main: 'art_terracotta', frame: 'oak' },
    build(g, M) {
      const f = P(g, M, 'frame');
      f.box(1.24, 1.54, 0.04, 0, 1.55, -0.02);
      const art = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.46), M('main'));
      art.position.set(0, 1.55, 0.002); art.userData.slot = 'main'; g.add(art);
    },
  },
  {
    id: 'bookcase', he: 'ספרייה פתוחה', en: 'built-in open bookcase with decor', cat: 'decor', slots: { main: 'walnut', decor: 'ceramic_white' },
    build(g, M) {
      const p = P(g, M, 'main');
      p.box(0.04, 2.5, 0.38, -0.98, 1.25, 0); p.box(0.04, 2.5, 0.38, 0.98, 1.25, 0); p.box(2, 0.04, 0.38, 0, 2.48, 0); p.box(2, 0.02, 0.02, 0, 1.25, -0.18);
      p.box(2, 2.5, 0.02, 0, 1.25, -0.19);
      for (let i = 0; i < 6; i++) p.box(1.94, 0.03, 0.36, 0, 0.1 + i * 0.47, 0);
      const d = P(g, M, 'decor');
      let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 1; i < 6; i++) for (let k = 0; k < 3; k++) {
        if (r() < 0.45) d.sph(0.07 + r() * 0.04, -0.7 + k * 0.7 + r() * 0.2, 0.1 + i * 0.47 - 0.4 + 0.12, 0, 1.3);
        else d.box(0.25 + r() * 0.2, 0.22, 0.2, -0.7 + k * 0.7, 0.1 + i * 0.47 - 0.35, 0);
      }
    },
  },
  {
    id: 'fireplace', he: 'אח מינימליסטית', en: 'minimalist stone fireplace', cat: 'decor', slots: { main: 'travertine', inner: 'black_steel', fire: 'light_warm' },
    light: { y: 0.4, color: '#ff9a4a', intensity: 3, distance: 4 },
    build(g, M) {
      const p = P(g, M, 'main');
      p.box(1.6, 1.1, 0.35, 0, 0.55, 0); p.box(1.8, 0.06, 0.42, 0, 1.13, 0.03);
      P(g, M, 'inner').box(0.9, 0.6, 0.05, 0, 0.45, 0.16);
      P(g, M, 'fire').box(0.6, 0.12, 0.04, 0, 0.25, 0.19);
    },
  },
  {
    id: 'curtains', he: 'וילונות פשתן', en: 'sheer floor-length linen curtains', cat: 'decor', slots: { main: 'linen_beige' },
    build(g, M, room) {
      const H = room.h - 0.05, mat = M('main').clone();
      mat.transparent = true; mat.opacity = 0.55; mat.side = THREE.DoubleSide; mat.userData = { matId: M('main').userData.matId };
      for (const sx of [-1, 1]) {
        const geo = new THREE.PlaneGeometry(0.9, H, 36, 1);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 28) * 0.04);
        geo.computeVertexNormals();
        const m = mesh(worldUV(geo), mat, sx * 1.1, H / 2, 0, 'main'); m.castShadow = false; g.add(m);
      }
    },
  },
  {
    id: 'tv_wall', he: 'קיר טלוויזיה מחופה', en: 'slatted media wall with TV', cat: 'decor', slots: { main: 'slats', tv: 'lacquer_black' },
    build(g, M) { P(g, M, 'main').box(3.2, 2.6, 0.06, 0, 1.3, 0); P(g, M, 'tv').box(1.6, 0.92, 0.04, 0, 1.4, 0.06, 0.005); },
  },
  // ---------------- architecture ----------------
  {
    id: 'column', he: 'עמוד', en: 'round plaster column', cat: 'architecture', slots: { main: 'paint_white' },
    build(g, M, room) { P(g, M, 'main').cyl(0.18, 0.18, room.h, 0, room.h / 2, 0); },
  },
  {
    id: 'partition', he: 'קיר מחיצה', en: 'partition wall', cat: 'architecture', slots: { main: 'paint_white' },
    build(g, M, room) { P(g, M, 'main').box(2, room.h, 0.12, 0, room.h / 2, 0); },
  },
  {
    id: 'glass_partition', he: 'מחיצת זכוכית (פרופיל שחור)', en: 'black steel-framed glass partition', cat: 'architecture', slots: { main: 'glass', frame: 'black_steel' },
    build(g, M, room) {
      const H = room.h;
      const gl = mesh(B(2, H, 0.01), M('main'), 0, H / 2, 0, 'main'); gl.castShadow = false; g.add(gl);
      const f = P(g, M, 'frame');
      for (let i = 0; i <= 4; i++) f.box(0.03, H, 0.04, -1 + i * 0.5, H / 2, 0);
      f.box(2, 0.03, 0.04, 0, 0.015, 0); f.box(2, 0.03, 0.04, 0, H - 0.015, 0); f.box(2, 0.03, 0.04, 0, H * 0.4, 0);
    },
  },
  {
    id: 'island_steps', he: 'מדרגות (3)', en: 'floating stone steps', cat: 'architecture', slots: { main: 'carrara' },
    build(g, M) { for (let i = 0; i < 3; i++) P(g, M, 'main').box(1.6, 0.16, 0.9 - i * 0.3, 0, 0.08 + i * 0.16, i * 0.15); },
  },
  // ---- styling: the props that make a room feel lived-in.
  // surface: true -> the item rests on whatever is under it (sofa seat, table top, bed), not on the floor.
  {
    id: 'plant_fiddle', he: 'פיקוס כינורי בעציץ חרס', en: 'tall fiddle-leaf fig tree in a terracotta pot', cat: 'styling', slots: { pot: 'terracotta', leaves: 'plant', trunk: 'walnut' },
    build(g, M) {
      const pot = P(g, M, 'pot');
      pot.cyl(0.28, 0.28, 0.03, 0, 0.015, 0, 40);
      pot.cyl(0.25, 0.19, 0.48, 0, 0.27, 0, 40);
      pot.tor(0.245, 0.022, 0, 0.5, 0);
      P(g, M, 'trunk').cyl(0.018, 0.03, 1.35, 0.02, 1.1, 0, 8).rotation.z = 0.05;
      const l = P(g, M, 'leaves');
      let sd = 41;
      const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 38; i++) {
        const h = 0.85 + (i / 38) * 1.1, a = i * 2.39996, rad = 0.06 + r() * 0.2 * (1.15 - (h - 0.85) / 1.6);
        const leaf = l.sph(0.13, Math.cos(a) * rad, h, Math.sin(a) * rad);
        leaf.scale.set(0.7 + r() * 0.2, 1.2 + r() * 0.25, 0.13);
        leaf.rotation.set(0.35 + r() * 0.6, Math.PI / 2 - a, (r() - 0.5) * 0.6, 'YXZ');
      }
    },
  },
  {
    id: 'plant_olive', he: 'עץ זית בעציץ חרס', en: 'potted olive tree in a large terracotta pot', cat: 'styling', slots: { pot: 'terracotta', leaves: 'olive_leaf', trunk: 'bronze' },
    build(g, M) {
      const pot = P(g, M, 'pot');
      pot.cyl(0.3, 0.23, 0.55, 0, 0.275, 0, 40);
      pot.tor(0.295, 0.025, 0, 0.55, 0);
      const t = P(g, M, 'trunk');
      t.cyl(0.03, 0.045, 0.75, 0, 0.9, 0, 8).rotation.z = 0.12;
      t.cyl(0.02, 0.03, 0.5, -0.1, 1.35, 0.03, 8).rotation.z = 0.45;
      t.cyl(0.02, 0.03, 0.5, 0.1, 1.38, -0.04, 8).rotation.z = -0.4;
      const l = P(g, M, 'leaves');
      let sd = 59;
      const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 30; i++) {
        const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * 0.42;
        l.sph(0.1 + r() * 0.08, Math.cos(a) * rad, 1.5 + (r() - 0.5) * 0.45, Math.sin(a) * rad, 0.75);
      }
    },
  },
  {
    id: 'books_stack', he: 'ערימת ספרים', en: 'stack of coffee-table books', cat: 'styling', surface: true, slots: { c1: 'linen_rust', c2: 'lacquer_black', c3: 'linen_white', pages: 'paper' },
    build(g, M) {
      let y = 0;
      for (const [w, h, d, slot, rot] of [[0.31, 0.045, 0.24, 'c2', 0], [0.28, 0.035, 0.22, 'c3', 0.12], [0.25, 0.05, 0.19, 'c1', -0.07], [0.2, 0.028, 0.15, 'c2', 0.22]]) {
        const b = new THREE.Group();
        b.position.y = y; b.rotation.y = rot;
        P(b, M, slot).box(w, h, d, 0, h / 2, 0, 0.004);
        P(b, M, 'pages').box(w * 0.98, h * 0.76, d * 0.95, w * 0.02, h / 2, 0);
        g.add(b);
        y += h;
      }
    },
  },
  {
    id: 'book_open', he: 'ספר פתוח', en: 'open book', cat: 'styling', surface: true, slots: { cover: 'linen_olive', pages: 'paper' },
    build(g, M) {
      P(g, M, 'cover').box(0.34, 0.006, 0.24, 0, 0.003, 0);
      const pg = P(g, M, 'pages');
      pg.box(0.16, 0.016, 0.228, -0.084, 0.016, 0).rotation.z = 0.07;
      pg.box(0.16, 0.016, 0.228, 0.084, 0.016, 0).rotation.z = -0.07;
    },
  },
  {
    id: 'tray_coffee', he: 'מגש עם כוס קפה', en: 'wooden tray with a stoneware coffee cup and a small vase', cat: 'styling', surface: true, slots: { tray: 'walnut', cup: 'stoneware', coffee: 'coffee', vase: 'stoneware_dark' },
    build(g, M) {
      const t = P(g, M, 'tray');
      t.cyl(0.21, 0.21, 0.014, 0, 0.007, 0, 48).scale.x = 1.45;
      t.tor(0.21, 0.008, 0, 0.018, 0).scale.x = 1.45;
      const c = P(g, M, 'cup');
      c.cyl(0.07, 0.06, 0.01, -0.12, 0.019, 0.03, 32);
      c.cyl(0.042, 0.034, 0.075, -0.12, 0.062, 0.03, 32);
      c.tor(0.022, 0.006, -0.07, 0.065, 0.03, 0);
      P(g, M, 'coffee').cyl(0.038, 0.038, 0.002, -0.12, 0.094, 0.03, 32);
      const v = P(g, M, 'vase');
      v.sph(0.06, 0.15, 0.075, -0.03, 1.1);
      v.cyl(0.018, 0.024, 0.07, 0.15, 0.16, -0.03, 16);
    },
  },
  {
    id: 'ceramic_vases', he: 'סט כלי קרמיקה', en: 'set of handmade stoneware vessels', cat: 'styling', surface: true, slots: { main: 'stoneware', alt: 'stoneware_dark' },
    build(g, M) {
      const a = P(g, M, 'main'), b = P(g, M, 'alt');
      a.sph(0.075, 0, 0.1, 0, 1.3);
      a.cyl(0.02, 0.028, 0.12, 0, 0.25, 0, 20);
      b.sph(0.085, 0.17, 0.075, 0.04, 0.9);
      a.cyl(0.1, 0.06, 0.06, -0.16, 0.03, 0.05, 32);
    },
  },
  {
    id: 'throw_pillows', he: 'כריות נוי (סט)', en: 'linen throw pillows, casually arranged', cat: 'styling', surface: true, slots: { a: 'linen_rust', b: 'linen_white', c: 'linen_olive' },
    build(g, M) {
      const pillow = (slot, x, z, size, yaw, roll) => {
        const m = mesh(B(size, size, 0.15, 0.065), M(slot), x, size * 0.44, z, slot);
        m.rotation.set(-0.35, yaw, roll, 'YXZ');
        m.scale.set(1, 0.94, 0.85);
        g.add(m);
      };
      pillow('b', -0.62, -0.06, 0.5, 0.18, 0.06);
      pillow('a', -0.36, 0.04, 0.42, -0.12, -0.05);
      pillow('c', 0.66, -0.04, 0.47, -0.1, 0.04);
    },
  },
  {
    id: 'throw_blanket', he: 'שמיכת סריג זרוקה', en: 'chunky knit throw blanket casually draped', cat: 'styling', surface: true, slots: { main: 'knit_oat' },
    build(g, M) {
      const p = P(g, M, 'main');
      p.box(0.62, 0.03, 0.5, 0, 0.015, -0.02, 0.012).rotation.y = 0.12;
      const lump = p.sph(0.13, -0.17, 0.045, -0.1, 0.32); lump.scale.x = 1.6;
      p.box(0.6, 0.42, 0.03, 0.02, -0.19, 0.245, 0.012).rotation.x = 0.1;
      p.cyl(0.03, 0.03, 0.6, 0.02, 0.0, 0.225, 16).rotation.z = Math.PI / 2;
    },
  },
  // ---------------- more bedroom ----------------
  {
    id: 'bed_single', he: 'מיטת יחיד', en: 'single bed with soft linen bedding', cat: 'bedroom', slots: { main: 'linen_beige', bedding: 'linen_white', legs: 'oak' },
    build(g, M) {
      P(g, M, 'legs').box(0.98, 0.28, 2.05, 0, 0.16, 0, 0.02);
      P(g, M, 'bedding').box(0.92, 0.22, 1.95, 0, 0.4, 0.03, 0.07);
      P(g, M, 'main').box(1.0, 0.95, 0.1, 0, 0.5, -1.02, 0.04);
      P(g, M, 'bedding').box(0.6, 0.14, 0.38, 0, 0.58, -0.72, 0.06);
      P(g, M, 'main').box(0.94, 0.05, 0.6, 0, 0.53, 0.62, 0.02);
    },
  },
  // ---------------- bathroom ----------------
  {
    id: 'toilet', he: 'אסלה תלויה', en: 'wall-hung white toilet with concealed cistern', cat: 'bath', slots: { main: 'ceramic_white', metal: 'chrome' },
    build(g, M) {
      const p = P(g, M, 'main');
      p.box(0.38, 0.32, 0.36, 0, 0.42, -0.09, 0.08);
      p.box(0.38, 0.05, 0.42, 0, 0.6, -0.06, 0.03);
      P(g, M, 'metal').box(0.2, 0.13, 0.02, 0, 0.98, -0.27, 0.01);
      P(g, M, 'main').box(0.5, 1.1, 0.1, 0, 0.55, -0.3, 0.01);
    },
  },
  {
    id: 'vanity', he: 'ארון אמבטיה תלוי + כיור ומראה', en: 'floating oak vanity with a stone basin and a round mirror', cat: 'bath', slots: { main: 'oak', top: 'travertine', basin: 'ceramic_white', metal: 'chrome', mirror: 'chrome' },
    build(g, M) {
      P(g, M, 'main').box(1.0, 0.45, 0.46, 0, 0.55, 0, 0.01);
      P(g, M, 'top').box(1.02, 0.04, 0.48, 0, 0.8, 0, 0.005);
      P(g, M, 'basin').cyl(0.2, 0.17, 0.13, 0, 0.885, 0.02, 32);
      P(g, M, 'metal').cyl(0.012, 0.012, 0.2, 0, 0.92, -0.19, 12);
      P(g, M, 'metal').box(0.02, 0.02, 0.13, 0, 1.02, -0.13);
      const m = P(g, M, 'mirror').cyl(0.36, 0.36, 0.02, 0, 1.55, -0.22, 48); m.rotation.x = Math.PI / 2;
    },
  },
  {
    id: 'shower', he: 'מקלחון עם זכוכית', en: 'walk-in shower with a frameless glass screen and a rain shower head', cat: 'bath', slots: { main: 'porcelain_grey', glass: 'glass', metal: 'black_steel' },
    build(g, M) {
      P(g, M, 'main').box(1.0, 0.03, 0.9, 0, 0.015, 0);
      const gl = P(g, M, 'glass').box(0.015, 2.0, 0.9, 0.5, 1.03, 0); gl.castShadow = false;
      P(g, M, 'metal').box(0.025, 0.025, 0.9, 0.5, 2.04, 0);
      P(g, M, 'metal').cyl(0.012, 0.012, 2.05, -0.2, 1.03, -0.43, 12);
      P(g, M, 'metal').cyl(0.15, 0.15, 0.015, -0.2, 2.06, -0.28, 32);
      P(g, M, 'metal').box(0.02, 0.02, 0.16, -0.2, 2.07, -0.36);
    },
  },
  {
    id: 'bathtub', he: 'אמבטיה', en: 'freestanding white bathtub', cat: 'bath', slots: { main: 'ceramic_white', metal: 'chrome' },
    build(g, M) {
      const p = P(g, M, 'main');
      p.box(1.7, 0.55, 0.78, 0, 0.29, 0, 0.18);
      P(g, M, 'metal').cyl(0.015, 0.015, 0.25, 0, 0.67, -0.34, 12);
    },
  },
  {
    id: 'washer', he: 'מכונת כביסה', en: 'front-loading washing machine', cat: 'bath', slots: { main: 'lacquer_white', door: 'glass_smoke', metal: 'chrome' },
    build(g, M) {
      P(g, M, 'main').box(0.6, 0.85, 0.6, 0, 0.425, 0, 0.02);
      const d = P(g, M, 'door').cyl(0.17, 0.17, 0.03, 0, 0.42, 0.3, 32); d.rotation.x = Math.PI / 2;
      const r = P(g, M, 'metal').tor(0.18, 0.015, 0, 0.42, 0.31); r.rotation.x = 0;
    },
  },
];

export const CATALOG_CATS = [
  ['seating', 'ישיבה'], ['tables', 'שולחנות'], ['kitchen', 'מטבח'], ['bedroom', 'חדר שינה'], ['bath', 'רחצה וכביסה'], ['lighting', 'תאורה'], ['decor', 'עיצוב ונוי'], ['styling', 'אביזרים וסטיילינג'], ['architecture', 'אדריכלות'],
];

export function getItemDef(id) { return CATALOG.find((c) => c.id === id); }

// Build a THREE.Group for an item instance.
export function buildItem(inst, room) {
  const def = getItemDef(inst.type);
  const g = new THREE.Group();
  const mats = { ...def.slots, ...(inst.mats || {}) };
  const M = (slot) => getMaterial(mats[slot] || def.slots[slot] || 'oak');
  def.build(g, M, room);
  g.userData = { item: inst, def };
  g.position.set(inst.x || 0, inst.y || 0, inst.z || 0);
  g.rotation.y = inst.ry || 0;
  g.scale.setScalar(inst.s || 1);
  return g;
}
