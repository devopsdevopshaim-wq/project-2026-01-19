// Material library: procedural PBR-ish textures drawn on canvas (no downloads needed).
import * as THREE from 'three';

// ---------- small noise helpers ----------
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function valueNoise(w, h, cell, seed) {
  const r = rng(seed);
  const gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2;
  const g = new Float32Array(gw * gh).map(() => r());
  const out = new Float32Array(w * h);
  const sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < h; y++) {
    const gy = y / cell, y0 = Math.floor(gy), fy = sm(gy - y0);
    for (let x = 0; x < w; x++) {
      const gx = x / cell, x0 = Math.floor(gx), fx = sm(gx - x0);
      const a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1];
      const c = g[(y0 + 1) * gw + x0], d = g[(y0 + 1) * gw + x0 + 1];
      out[y * w + x] = (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
    }
  }
  return out;
}
function fbm(w, h, seed, octaves = 4, base = 64) {
  const out = new Float32Array(w * h);
  let amp = 1, tot = 0;
  for (let o = 0; o < octaves; o++) {
    const n = valueNoise(w, h, Math.max(2, base >> o), seed + o * 97);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    tot += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a, b, t) => a + (b - a) * t;

function canvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}
function fromField(size, field, colA, colB, contrast = 1) {
  const c = canvas(size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const A = hex(colA), B = hex(colB);
  for (let i = 0; i < size * size; i++) {
    const t = Math.min(1, Math.max(0, (field[i] - 0.5) * contrast + 0.5));
    img.data[i * 4] = mix(A[0], B[0], t);
    img.data[i * 4 + 1] = mix(A[1], B[1], t);
    img.data[i * 4 + 2] = mix(A[2], B[2], t);
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// ---------- generators ----------
function woodPlank(ctx, x, y, w, h, base, dark, seed, vertical) {
  const r = rng(seed);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const tone = 0.78 + r() * 0.42;
  const B = hex(base).map((v) => Math.min(255, v * tone));
  ctx.fillStyle = `rgb(${B[0] | 0},${B[1] | 0},${B[2] | 0})`;
  ctx.fillRect(x, y, w, h);
  const D = hex(dark);
  const len = vertical ? h : w, thick = vertical ? w : h;
  for (let i = 0; i < thick * 0.9; i++) {
    const off = i + r() * 2;
    ctx.strokeStyle = `rgba(${D[0]},${D[1]},${D[2]},${0.05 + r() * 0.18})`;
    ctx.lineWidth = 0.6 + r() * 1.2;
    ctx.beginPath();
    const ph = r() * 6, amp = r() * 3;
    for (let s = 0; s <= len; s += 8) {
      const wv = Math.sin(s * 0.02 + ph) * amp;
      const px = vertical ? x + off + wv : x + s, py = vertical ? y + s : y + off + wv;
      s === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.stroke();
    i += r() * 3;
  }
  // knots
  if (r() < 0.35) {
    const kx = x + r() * w, ky = y + r() * h;
    const g = ctx.createRadialGradient(kx, ky, 0, kx, ky, 6 + r() * 6);
    g.addColorStop(0, `rgba(${D[0]},${D[1]},${D[2]},0.6)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(kx - 14, ky - 14, 28, 28);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.restore();
}
function genPlanks(base, dark, seed) {
  const c = canvas(1024), ctx = c.getContext('2d'), r = rng(seed);
  const rows = 8, rh = 1024 / rows;
  for (let j = 0; j < rows; j++) {
    let x = -r() * 400;
    while (x < 1024) {
      const L = 300 + r() * 380;
      woodPlank(ctx, x, j * rh, L, rh, base, dark, (seed * 31 + j * 7 + x) | 0, false);
      x += L;
    }
  }
  return c;
}
// True herringbone: lattice t1=(W,W), t2=(L,-L) with L=4W, period 8W on both axes.
function genHerringbone(base, dark, seed) {
  const S = 1024, W = S / 8, L = 4 * W;
  const c = canvas(S), ctx = c.getContext('2d');
  ctx.fillStyle = dark; ctx.fillRect(0, 0, S, S);
  let n = 0;
  for (let k = -12; k <= 12; k++) for (let m = -4; m <= 4; m++) {
    const ox = (k + m * 4) * W, oy = (k - m * 4) * W;
    if (ox > S + L || oy > S + L || ox < -2 * L || oy < -2 * L) continue;
    woodPlank(ctx, ox, oy, L, W, base, dark, seed + n++ * 13, false);
    woodPlank(ctx, ox + L, oy + W - L, W, L, base, dark, seed + n++ * 13, true);
  }
  return c;
}
function genMarble(bg, vein, seed, veinAmt = 1) {
  const S = 1024, c = canvas(S), ctx = c.getContext('2d');
  const n = fbm(S, S, seed, 5, 256);
  const img = ctx.createImageData(S, S);
  const A = hex(bg), V = hex(vein);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    const t = Math.abs(Math.sin((x * 0.006 + y * 0.004) * 3 + n[i] * 12));
    const v = Math.pow(1 - t, 18) * veinAmt + Math.pow(1 - t, 4) * 0.12 * veinAmt;
    const cloud = (n[i] - 0.5) * 0.12;
    for (let k = 0; k < 3; k++) img.data[i * 4 + k] = Math.max(0, Math.min(255, mix(A[k], V[k], Math.min(1, v)) * (1 + cloud)));
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
function genSpeckle(bg, cols, seed, count, sizeMax) {
  const S = 512, c = fromField(S, fbm(S, S, seed, 3, 128), bg, shade(bg, -0.08), 1.2), ctx = c.getContext('2d');
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = cols[(r() * cols.length) | 0];
    const s = 1 + r() * sizeMax;
    ctx.beginPath();
    ctx.ellipse(r() * S, r() * S, s, s * (0.5 + r() * 0.5), r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}
function genTravertine(seed) {
  const S = 512, c = canvas(S), ctx = c.getContext('2d');
  const n = fbm(S, S, seed, 4, 64);
  const img = ctx.createImageData(S, S);
  const A = hex('#e3d3b8'), B = hex('#c9b494');
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    const band = Math.sin(y * 0.09 + n[i] * 6) * 0.5 + 0.5;
    const t = band * 0.6 + n[i] * 0.4;
    for (let k = 0; k < 3; k++) img.data[i * 4 + k] = mix(A[k], B[k], t);
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const r = rng(seed);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(120,100,70,${0.15 + r() * 0.25})`;
    ctx.fillRect(r() * S, r() * S, 2 + r() * 10, 1 + r() * 1.5);
  }
  return c;
}
function genFabric(col, seed, loop = false) {
  const S = 256, c = fromField(S, fbm(S, S, seed, 3, 16), shade(col, -0.06), shade(col, 0.05), 1.4), ctx = c.getContext('2d');
  const r = rng(seed);
  if (loop) {
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = r() < 0.5 ? shade(col, 0.1) : shade(col, -0.12);
      ctx.beginPath(); ctx.arc(r() * S, r() * S, 0.8 + r() * 1.8, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < S; i += 2) { ctx.fillStyle = '#000'; ctx.fillRect(0, i, S, 1); ctx.fillRect(i, 0, 1, S); }
    ctx.globalAlpha = 1;
  }
  return c;
}
function genTiles(col, grout, n, seed, zellige = false) {
  const S = 512, c = canvas(S), ctx = c.getContext('2d'), r = rng(seed);
  ctx.fillStyle = grout; ctx.fillRect(0, 0, S, S);
  const t = S / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = zellige ? (r() - 0.5) * 0.22 : (r() - 0.5) * 0.04;
    ctx.fillStyle = shade(col, k);
    ctx.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
  }
  return c;
}
function genPanelWall(col) {
  // Haussmann wall moldings
  const S = 512, c = canvas(S), ctx = c.getContext('2d');
  ctx.fillStyle = col; ctx.fillRect(0, 0, S, S);
  const box = (x, y, w, h) => {
    ctx.strokeStyle = shade(col, -0.16); ctx.lineWidth = 5; ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = shade(col, 0.12); ctx.lineWidth = 2; ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  };
  box(40, 30, 432, 300); box(40, 370, 432, 110);
  return c;
}
function genSlats(col, seed) {
  const S = 512, c = canvas(S), ctx = c.getContext('2d');
  ctx.fillStyle = '#1b1712'; ctx.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 32) woodPlank(ctx, x + 4, 0, 24, S, col, shade(col, -0.35), seed + x, true);
  return c;
}
function genPlaster(col, seed) {
  return fromField(512, fbm(512, 512, seed, 5, 128), shade(col, -0.05), shade(col, 0.04), 1.6);
}
function genArt(seed, palette) {
  const S = 512, c = canvas(S), ctx = c.getContext('2d'), r = rng(seed);
  ctx.fillStyle = palette[0]; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = palette[1 + (i % (palette.length - 1))];
    ctx.globalAlpha = 0.75 + r() * 0.25;
    ctx.beginPath();
    if (r() < 0.5) {
      ctx.ellipse(r() * S, r() * S, 40 + r() * 160, 40 + r() * 160, r() * 3, 0, Math.PI * 2);
    } else {
      const x = r() * S, y = r() * S;
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + r() * 300 - 150, y + r() * 300, x + r() * 300, y - r() * 200, x + r() * 260 - 130, y + r() * 260 - 130);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return c;
}
export function shade(c, k) {
  const v = hex(c).map((x) => Math.max(0, Math.min(255, Math.round(x * (1 + k)))));
  return '#' + v.map((x) => x.toString(16).padStart(2, '0')).join('');
}

// ---------- library ----------
// cat: floor | wall | stone | wood | fabric | metal | other
// tile: world size (m) covered by one texture repeat
export const MATERIALS = [
  { id: 'oak', he: 'אלון טבעי', en: 'natural oak wood', cat: 'wood', color: '#c49a6c', rough: 0.55, tile: 2.4, tex: () => genPlanks('#c49a6c', '#7a5634', 11) },
  { id: 'walnut', he: 'אגוז כהה', en: 'dark walnut wood', cat: 'wood', color: '#5e3d26', rough: 0.45, tile: 2.4, tex: () => genPlanks('#5e3d26', '#2a170c', 23) },
  { id: 'herringbone_walnut', he: 'פרקט אגוז - אדרה', en: 'polished walnut herringbone parquet', cat: 'floor', color: '#5a3820', rough: 0.32, tile: 0.8, tex: () => genHerringbone('#6b4428', '#2a170c', 5) },
  { id: 'herringbone_oak', he: 'פרקט אלון - אדרה', en: 'light oak herringbone parquet', cat: 'floor', color: '#c8a074', rough: 0.4, tile: 0.8, tex: () => genHerringbone('#c8a074', '#7a5634', 9) },
  { id: 'wide_oak', he: 'דק אלון רחב', en: 'wide-plank smoked oak floor', cat: 'floor', color: '#8a6a4c', rough: 0.5, tile: 3, tex: () => genPlanks('#8a6a4c', '#4a3422', 41) },
  { id: 'carrara', he: 'שיש קרארה לבן', en: 'white Carrara marble', cat: 'stone', color: '#ecebe8', rough: 0.12, tile: 2, tex: () => genMarble('#efeeeb', '#8e8e93', 3, 0.9) },
  { id: 'calacatta', he: 'שיש קלקטה זהוב', en: 'Calacatta gold marble', cat: 'stone', color: '#f1ede4', rough: 0.1, tile: 2, tex: () => genMarble('#f3efe6', '#a48a5c', 7, 1) },
  { id: 'nero', he: 'שיש שחור נרו מרקינה', en: 'black Nero Marquina marble', cat: 'stone', color: '#1d1d1f', rough: 0.15, tile: 2, tex: () => genMarble('#1a1a1c', '#cfcfcf', 13, 0.8) },
  { id: 'travertine', he: 'טרוורטין', en: 'honed travertine', cat: 'stone', color: '#d9c7a8', rough: 0.6, tile: 1.2, tex: () => genTravertine(17) },
  { id: 'terrazzo', he: 'טרצו', en: 'terrazzo', cat: 'stone', color: '#e4e0d8', rough: 0.35, tile: 1, tex: () => genSpeckle('#e6e2da', ['#9a9a9a', '#c58b66', '#4a4a4a', '#d8c7a8'], 19, 900, 6) },
  { id: 'concrete', he: 'בטון מוחלק', en: 'polished microcement', cat: 'stone', color: '#9a9894', rough: 0.55, tile: 3, tex: () => fromField(512, fbm(512, 512, 29, 5, 128), '#8c8a86', '#adaba7', 1.5) },
  { id: 'porcelain_grey', he: 'פורצלן אפור גדול', en: 'large-format grey porcelain tiles', cat: 'floor', color: '#b7b4ae', rough: 0.3, tile: 2.4, tex: () => genTiles('#b9b6b0', '#a09d97', 2, 31) },
  { id: 'zellige', he: 'זליג׳ ירוק', en: 'green zellige tiles', cat: 'wall', color: '#5f7a63', rough: 0.15, tile: 0.8, tex: () => genTiles('#5f7a63', '#d8d4c8', 8, 37, true) },
  { id: 'paint_white', he: 'צבע לבן חם', en: 'warm white walls', cat: 'wall', color: '#efebe4', rough: 0.9, tile: 3, tex: () => genPlaster('#efebe4', 43) },
  { id: 'paint_greige', he: 'צבע גרייג׳', en: 'greige painted walls', cat: 'wall', color: '#cfc6b9', rough: 0.9, tile: 3, tex: () => genPlaster('#cfc6b9', 47) },
  { id: 'paint_sage', he: 'ירוק מרווה', en: 'sage green walls', cat: 'wall', color: '#a3ad98', rough: 0.9, tile: 3, tex: () => genPlaster('#a3ad98', 53) },
  { id: 'paint_charcoal', he: 'פחם כהה', en: 'charcoal walls', cat: 'wall', color: '#3b3b3d', rough: 0.85, tile: 3, tex: () => genPlaster('#3b3b3d', 59) },
  { id: 'limewash', he: 'סיד (לַיים־ווש)', en: 'warm limewash plaster', cat: 'wall', color: '#d8cbb8', rough: 0.95, tile: 2.5, tex: () => fromField(512, fbm(512, 512, 61, 6, 200), '#cdbda7', '#e6dccd', 2.2) },
  { id: 'moldings', he: 'קירות עם פרופילים (פריזאי)', en: 'Haussmann wall moldings, cream paint', cat: 'wall', color: '#f1ece3', rough: 0.85, tile: 2.2, tex: () => genPanelWall('#f1ece3') },
  { id: 'slats', he: 'חיפוי רפפות עץ', en: 'vertical oak slat paneling', cat: 'wall', color: '#a17a52', rough: 0.6, tile: 1.2, tex: () => genSlats('#a17a52', 67) },
  { id: 'boucle', he: 'בוקלה שמנת', en: 'cream boucle', cat: 'fabric', color: '#ece4d6', rough: 1, tile: 0.4, tex: () => genFabric('#ece4d6', 71, true) },
  { id: 'linen_beige', he: 'פשתן בז׳', en: 'beige linen', cat: 'fabric', color: '#cdbb9f', rough: 1, tile: 0.4, tex: () => genFabric('#cdbb9f', 73) },
  { id: 'velvet_cognac', he: 'קטיפה קוניאק', en: 'cognac velvet', cat: 'fabric', color: '#9a5a2c', rough: 0.75, tile: 0.4, sheen: '#e0a070', tex: () => genFabric('#9a5a2c', 79) },
  { id: 'velvet_green', he: 'קטיפה ירוק בקבוק', en: 'emerald velvet', cat: 'fabric', color: '#2f5844', rough: 0.75, tile: 0.4, sheen: '#6fb08d', tex: () => genFabric('#2f5844', 83) },
  { id: 'leather_black', he: 'עור שחור', en: 'black leather', cat: 'fabric', color: '#1e1c1b', rough: 0.45, tile: 0.5, tex: () => genFabric('#1e1c1b', 89) },
  { id: 'leather_tan', he: 'עור חום־טאן', en: 'tan leather', cat: 'fabric', color: '#8a5a36', rough: 0.45, tile: 0.5, tex: () => genFabric('#8a5a36', 97) },
  { id: 'wool_rug', he: 'שטיח צמר', en: 'textured wool rug', cat: 'fabric', color: '#d9d0c0', rough: 1, tile: 0.6, tex: () => genFabric('#d9d0c0', 101, true) },
  { id: 'brass', he: 'פליז מוברש', en: 'brushed brass', cat: 'metal', color: '#c9a45c', rough: 0.3, metal: 1 },
  { id: 'black_steel', he: 'מתכת שחורה מט', en: 'matte black metal', cat: 'metal', color: '#1c1c1c', rough: 0.5, metal: 0.8 },
  { id: 'chrome', he: 'כרום', en: 'polished chrome', cat: 'metal', color: '#d8d8d8', rough: 0.08, metal: 1 },
  { id: 'bronze', he: 'ברונזה', en: 'dark bronze', cat: 'metal', color: '#6b4f36', rough: 0.35, metal: 1 },
  { id: 'lacquer_white', he: 'לכה לבנה', en: 'white matte lacquer', cat: 'other', color: '#eeece8', rough: 0.5 },
  { id: 'lacquer_taupe', he: 'פורניר טאופ מט', en: 'taupe matte cabinetry', cat: 'other', color: '#8c8377', rough: 0.55 },
  { id: 'lacquer_black', he: 'שחור מט (נגרות)', en: 'black matte cabinetry', cat: 'other', color: '#222222', rough: 0.55 },
  { id: 'ceramic_white', he: 'קרמיקה לבנה', en: 'glazed white ceramic', cat: 'other', color: '#f2f0ec', rough: 0.15 },
  { id: 'glass', he: 'זכוכית', en: 'clear glass', cat: 'other', color: '#e8f2f4', rough: 0.02, glass: true },
  { id: 'glass_smoke', he: 'זכוכית מעושנת', en: 'smoked glass', cat: 'other', color: '#4a4640', rough: 0.05, glass: true },
  { id: 'plant', he: 'עלווה', en: 'lush green foliage', cat: 'other', color: '#3f6b35', rough: 0.7 },
  { id: 'pampas', he: 'פמפס יבש', en: 'dried pampas grass', cat: 'other', color: '#d8c3a0', rough: 1 },
  { id: 'terracotta', he: 'חרס טרקוטה', en: 'unglazed terracotta clay', cat: 'other', color: '#b46a4a', rough: 0.95, tile: 0.6, tex: () => fromField(256, fbm(256, 256, 131, 5, 40), '#a65c3d', '#c27e5c', 1.6) },
  { id: 'stoneware', he: 'קרמיקה מט (סטונוור)', en: 'matte sand stoneware', cat: 'other', color: '#d3c7b6', rough: 0.7, tile: 0.4, tex: () => fromField(256, fbm(256, 256, 137, 5, 30), '#c8bba8', '#ddd3c4', 1.3) },
  { id: 'stoneware_dark', he: 'קרמיקה כהה', en: 'charcoal glazed stoneware', cat: 'other', color: '#3d3935', rough: 0.35 },
  { id: 'knit_oat', he: 'סריג שיבולת שועל', en: 'chunky oat-colored knit', cat: 'fabric', color: '#d8ccb5', rough: 1, tile: 0.18, tex: () => genFabric('#d8ccb5', 139, true) },
  { id: 'linen_rust', he: 'פשתן חלודה', en: 'rust linen', cat: 'fabric', color: '#a85d3c', rough: 1, tile: 0.4, tex: () => genFabric('#a85d3c', 149) },
  { id: 'linen_olive', he: 'פשתן זית', en: 'olive linen', cat: 'fabric', color: '#7c7a55', rough: 1, tile: 0.4, tex: () => genFabric('#7c7a55', 151) },
  { id: 'linen_white', he: 'פשתן לבן', en: 'off-white linen', cat: 'fabric', color: '#ebe5da', rough: 1, tile: 0.4, tex: () => genFabric('#ebe5da', 157) },
  { id: 'paper', he: 'דפי ספר', en: 'book paper', cat: 'other', color: '#efe8d8', rough: 0.9 },
  { id: 'coffee', he: 'קפה', en: 'black coffee', cat: 'other', color: '#2e1b10', rough: 0.08 },
  { id: 'olive_leaf', he: 'עלי זית', en: 'silvery olive leaves', cat: 'other', color: '#7f8c63', rough: 0.75 },
  { id: 'art_terracotta', he: 'ציור אבסטרקטי טרקוטה', en: 'abstract terracotta artwork', cat: 'other', color: '#c98b6a', rough: 0.8, tile: 0, tex: () => genArt(7, ['#efe5d8', '#c4714a', '#e3b48e', '#8a4a2c', '#f6efe6']) },
  { id: 'art_mono', he: 'ציור אבסטרקטי מונוכרום', en: 'large monochrome abstract artwork', cat: 'other', color: '#9a948c', rough: 0.8, tile: 0, tex: () => genArt(17, ['#e9e6e0', '#2b2a28', '#8f8a82', '#c8c2b8']) },
  { id: 'light_warm', he: 'אור LED חם', en: 'warm 2700K LED light', cat: 'other', color: '#ffd9a0', emissive: '#ffcf8a', emi: 3 },
  { id: 'outdoor', he: 'נוף גינה', en: 'lush garden view', cat: 'other', color: '#7da36a', rough: 1, emissive: '#ffffff', emi: 0.9, tile: 0, tex: () => genGarden() },
];

function genGarden() {
  const W = 2048, H = 1024, c = document.createElement('canvas'), r = rng(3);
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, '#7fa9d6'); sky.addColorStop(1, '#e4eef3');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // far tree line
  for (let i = 0; i < 420; i++) {
    const x = r() * W, y = H * 0.5 + r() * H * 0.08, s = 14 + r() * 30;
    ctx.fillStyle = ['#6f8a66', '#7d9874', '#5f7a58', '#879f7c'][(r() * 4) | 0];
    ctx.beginPath(); ctx.ellipse(x, y, s, s * 1.3, 0, 0, Math.PI * 2); ctx.fill();
  }
  // near trees
  for (let i = 0; i < 160; i++) {
    const x = r() * W, y = H * 0.56 + r() * H * 0.06, s = 26 + r() * 50;
    ctx.fillStyle = ['#3e5f2f', '#4d7238', '#5b8443', '#35522a'][(r() * 4) | 0];
    ctx.beginPath(); ctx.ellipse(x, y - s * 0.6, s, s * 1.25, 0, 0, Math.PI * 2); ctx.fill();
  }
  const lawn = ctx.createLinearGradient(0, H * 0.6, 0, H);
  lawn.addColorStop(0, '#7c9f5c'); lawn.addColorStop(1, '#5c7f40');
  ctx.fillStyle = lawn; ctx.fillRect(0, H * 0.6, W, H * 0.4);
  return c;
}

const cache = new Map();
export function getMaterialDef(id) {
  return MATERIALS.find((m) => m.id === id) || MATERIALS[0];
}
// world-scaled UVs are produced by the geometry helpers; a texture repeat of 1/tile maps 1 m.
// ---------- PBR maps derived from the albedo (height -> normal, luminance -> roughness) ----------
// strength: normal-map depth; rvar: how much roughness varies with the texture.
const PBR = { wood: [1.6, 0.35], floor: [2.2, 0.4], stone: [0.7, 0.5], wall: [0.9, 0.15], fabric: [2.6, 0.1], metal: [0, 0], other: [0.6, 0.2] };

function luminance(img) {
  const c = img.getContext ? img : (() => { const k = canvas(img.width); k.getContext('2d').drawImage(img, 0, 0); return k; })();
  const { width: w, height: h } = c;
  const px = c.getContext('2d').getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) L[i] = (px[i * 4] * 0.2126 + px[i * 4 + 1] * 0.7152 + px[i * 4 + 2] * 0.0722) / 255;
  return { L, w, h };
}
function normalFromHeight({ L, w, h }, strength) {
  const c = canvas(w); c.height = h;
  const ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
  const at = (x, y) => L[((y + h) % h) * w + ((x + w) % w)]; // wraps: seamless for tiling textures
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
    const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
    let nx = -dx * strength, ny = dy * strength, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * w + x) * 4;
    img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = (ny * 0.5 + 0.5) * 255; img.data[i + 2] = (nz * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
function roughFromLum({ L, w, h }, rvar) {
  // roughness = material.roughness * G; darker grooves/veins read slightly rougher
  const c = canvas(w); c.height = h;
  const ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
  let mean = 0; for (let i = 0; i < L.length; i++) mean += L[i]; mean /= L.length;
  for (let i = 0; i < w * h; i++) {
    const g = Math.max(0.2, Math.min(1, 1 - rvar * 0.5 + (mean - L[i]) * rvar * 2)) * 255;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = g; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
// brushed-metal micro surface: horizontal streaks for normal + roughness
function brushed(seed) {
  const S = 256, r = rng(seed);
  const n = canvas(S), nc = n.getContext('2d');
  const rc = canvas(S), rcx = rc.getContext('2d');
  nc.fillStyle = 'rgb(128,128,255)'; nc.fillRect(0, 0, S, S);
  rcx.fillStyle = 'rgb(200,200,200)'; rcx.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const y = r() * S, len = 30 + r() * 200, x = r() * S, v = (r() - 0.5) * 40;
    nc.fillStyle = `rgb(128,${128 + v | 0},250)`; nc.fillRect(x, y, len, 1);
    nc.fillRect(x - S, y, len, 1);
    const g = 170 + r() * 85 | 0; rcx.fillStyle = `rgb(${g},${g},${g})`; rcx.fillRect(x, y, len, 1); rcx.fillRect(x - S, y, len, 1);
  }
  return { normal: n, rough: rc };
}
function tex(img, d, srgb) {
  const t = new THREE.CanvasTexture(img);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (d.tile) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / d.tile, 1 / d.tile); }
  else if (d.metal) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); }
  return t;
}

export let pbrEnabled = true;
export function getMaterial(id) {
  if (cache.has(id)) return cache.get(id);
  const d = getMaterialDef(id);
  let mat;
  const params = { color: d.tex ? '#ffffff' : d.color, roughness: d.rough ?? 0.6, metalness: d.metal ?? 0 };
  if (d.glass) {
    mat = new THREE.MeshPhysicalMaterial({ ...params, color: d.color, transparent: true, opacity: d.id === 'glass' ? 0.18 : 0.55, metalness: 0, roughness: d.rough, ior: 1.5, envMapIntensity: 1.5, depthWrite: false });
  } else if (d.sheen) {
    mat = new THREE.MeshPhysicalMaterial({ ...params, sheen: 1, sheenColor: new THREE.Color(d.sheen), sheenRoughness: 0.5 });
  } else if (d.cat === 'stone' && d.rough < 0.2) {
    // polished stone: clear lacquer-like coat over the stone
    mat = new THREE.MeshPhysicalMaterial({ ...params, clearcoat: 0.6, clearcoatRoughness: 0.08 });
  } else {
    mat = new THREE.MeshStandardMaterial(params);
  }
  if (d.emissive) { mat.emissive = new THREE.Color(d.emissive); mat.emissiveIntensity = d.emi; }
  if (d.tex) {
    const img = d.tex();
    mat.map = tex(img, d, true);
    if (d.emissive) mat.emissiveMap = mat.map;
    const [ns, rv] = PBR[d.cat] || PBR.other;
    if (pbrEnabled && d.tile && !d.emissive && ns > 0) {
      const lum = luminance(img);
      mat.normalMap = tex(normalFromHeight(lum, ns * (d.nrm ?? 1)), d, false);
      mat.roughnessMap = tex(roughFromLum(lum, rv), d, false);
    }
  } else if (pbrEnabled && d.metal && d.rough >= 0.1) {
    const b = brushed(d.id.length * 31);
    mat.normalMap = tex(b.normal, d, false); mat.normalScale.set(0.35, 0.35);
    mat.roughnessMap = tex(b.rough, d, false);
  }
  mat.name = d.id;
  mat.userData.matId = d.id;
  cache.set(id, mat);
  return mat;
}

// swatch for the UI (small preview image)
const swatchCache = new Map();
export function swatchURL(id) {
  if (swatchCache.has(id)) return swatchCache.get(id);
  const d = getMaterialDef(id);
  const c = canvas(96), ctx = c.getContext('2d');
  if (d.tex) {
    const src = getMaterial(id).map.image;
    const crop = d.tile ? Math.min(src.width, src.width * Math.min(1, 0.6 / d.tile) + 120) : src.width;
    ctx.drawImage(src, 0, 0, crop, crop, 0, 0, 96, 96);
  } else {
    const g = ctx.createLinearGradient(0, 0, 96, 96);
    g.addColorStop(0, shade(d.color, d.metal ? 0.35 : 0.08));
    g.addColorStop(0.5, d.color);
    g.addColorStop(1, shade(d.color, d.metal ? -0.35 : -0.08));
    ctx.fillStyle = g; ctx.fillRect(0, 0, 96, 96);
  }
  const url = c.toDataURL('image/jpeg', 0.85);
  swatchCache.set(id, url);
  return url;
}

export const MATERIAL_CATS = [
  ['all', 'הכל'], ['floor', 'רצפות'], ['wood', 'עץ'], ['stone', 'אבן ושיש'], ['wall', 'קירות'], ['fabric', 'בדים ועור'], ['metal', 'מתכות'], ['other', 'אחר'],
];
