// Reads an apartment floor plan from a photo or scan in the browser, without AI.
// Thick dark lines are walls. Rooms are the open areas between them, split at
// doorways (narrow necks of free space). Each room becomes one or more rectangles;
// doors sit where two rooms meet, windows where a room meets the outside.
// The scale comes from the apartment's area when given, otherwise from door widths.

const MAXDIM = 1400, PAD = 24;

export async function readPlanLocal(dataURL, { areaM2 = 0, onStep = () => {} } = {}) {
  onStep('טוען את התמונה…');
  let cv = await toCanvas(dataURL);
  onStep('מאתר קירות…');
  let det = walls(cv);
  if (!det) throw new Error('לא נמצאו קירות בתמונה. צריך תוכנית שבה הקירות מסומנים בקו כהה ועבה.');
  const ang = skewAngle(det.wall, cv.width, cv.height);
  if (Math.abs(ang) > 0.3) {
    cv = rotateCanvas(cv, -ang);
    det = walls(cv);
    if (!det) throw new Error('לא נמצאו קירות בתמונה אחרי יישור.');
  }
  await tick();
  onStep('מזהה חדרים…');
  const res = analyse(cv, det, areaM2);
  res.imageURL = cv.toDataURL('image/jpeg', 0.85);
  return res;
}

const tick = () => new Promise((r) => setTimeout(r, 0));

function toCanvas(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => {
      // a light margin, so a plan cropped tight to its walls still has an outside around it
      const k = Math.min(1, MAXDIM / Math.max(im.naturalWidth, im.naturalHeight));
      const iw = Math.round(im.naturalWidth * k), ih = Math.round(im.naturalHeight * k), pad = PAD;
      const c = document.createElement('canvas');
      c.width = iw + pad * 2; c.height = ih + pad * 2;
      const g = c.getContext('2d');
      g.drawImage(im, pad, pad, iw, ih);
      const px = g.getImageData(pad, pad, iw, ih).data, lum = [];
      for (let i = 0; i < px.length; i += 4 * 97) lum.push(px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114);
      lum.sort((a, b) => a - b);
      const v = Math.round(lum[(lum.length * 0.7) | 0] || 230);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(0, 0, c.width, pad); g.fillRect(0, ih + pad, c.width, pad); g.fillRect(0, 0, pad, c.height); g.fillRect(iw + pad, 0, pad, c.height);
      res(c);
    };
    im.onerror = () => rej(new Error('לא הצלחתי לפתוח את התמונה'));
    im.src = url;
  });
}
function rotateCanvas(src, deg) {
  const a = (deg * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const w = Math.round(src.width * c + src.height * s), h = Math.round(src.width * s + src.height * c);
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const g = out.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2); g.rotate(a); g.drawImage(src, -src.width / 2, -src.height / 2);
  return out;
}

// ---------------------------------------------------------------- pixels
function gray(cv) {
  const { width: w, height: h } = cv;
  const d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const L = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < L.length; i++, j += 4) L[i] = (d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114) | 0;
  return L;
}
function otsu(L, mask) {
  const hist = new Float64Array(256); let n = 0;
  for (let i = 0; i < L.length; i++) if (!mask || mask[i]) { hist[L[i]]++; n++; }
  let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sB = 0, wB = 0, best = 0, th = 100;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue;
    const wF = n - wB; if (!wF) break;
    sB += t * hist[t];
    const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2;
    if (v > best) { best = v; th = t; }
  }
  return th;
}
/** Euclidean distance to the nearest feature pixel (Felzenszwalb & Huttenlocher). */
function edt(feat, w, h) {
  const INF = 1e20, n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const g = new Float64Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = feat[i] ? 0 : INF;
  const pass = (len) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; pass(h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) f[x] = g[o + x]; pass(w); for (let x = 0; x < w; x++) g[o + x] = d[x]; }
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = Math.sqrt(g[i]);
  return out;
}
/** Connected components (4-neighbour) of pixels where pred(i) is true. */
function components(pred, w, h) {
  const lab = new Int32Array(w * h), comps = [], q = new Int32Array(w * h);
  let id = 0;
  for (let i = 0; i < w * h; i++) {
    if (lab[i] || !pred(i)) continue;
    id++;
    let qh = 0, qt = 0; q[qt++] = i; lab[i] = id;
    let area = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, border = false;
    while (qh < qt) {
      const p = q[qh++], x = p % w, y = (p / w) | 0;
      area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) border = true;
      if (x > 0 && !lab[p - 1] && pred(p - 1)) { lab[p - 1] = id; q[qt++] = p - 1; }
      if (x < w - 1 && !lab[p + 1] && pred(p + 1)) { lab[p + 1] = id; q[qt++] = p + 1; }
      if (y > 0 && !lab[p - w] && pred(p - w)) { lab[p - w] = id; q[qt++] = p - w; }
      if (y < h - 1 && !lab[p + w] && pred(p + w)) { lab[p + w] = id; q[qt++] = p + w; }
    }
    comps.push({ id, area, x0, x1, y0, y1, border });
  }
  return { lab, comps };
}

// ---------------------------------------------------------------- walls
function walls(cv) {
  const w = cv.width, h = cv.height, L = gray(cv);
  // dark compared with the surroundings (photos are unevenly lit), and not light overall
  const th = otsu(L), R = Math.round(Math.max(w, h) / 45);
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += L[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
  const dark = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const ya = Math.max(0, y - R), yb = Math.min(h, y + R + 1);
    for (let x = 0; x < w; x++) {
      const xa = Math.max(0, x - R), xb = Math.min(w, x + R + 1);
      const mean = (I[yb * (w + 1) + xb] - I[ya * (w + 1) + xb] - I[yb * (w + 1) + xa] + I[ya * (w + 1) + xa]) / ((yb - ya) * (xb - xa));
      const v = L[y * w + x];
      dark[y * w + x] = v < Math.min(th + 30, mean * 0.8) ? 1 : 0;
    }
  }
  // the table / bed around a photographed page: dark areas that reach the photo's edge
  const dc = components((i) => dark[i] === 1, w, h);
  const nearEdge = (c) => c.x0 <= PAD + 2 || c.y0 <= PAD + 2 || c.x1 >= w - PAD - 3 || c.y1 >= h - PAD - 3;
  const bg = new Set(dc.comps.filter((c) => nearEdge(c) && c.area > w * h * 0.01 && c.area / ((c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1)) > 0.3).map((c) => c.id));
  for (let i = 0; i < dark.length; i++) if (bg.has(dc.lab[i])) dark[i] = 0;
  // opening: drop text, dimension lines and furniture outlines, keep thick strokes
  const dIn = edt(dark.map((v) => 1 - v), w, h);
  const r = 2.6;
  const core = new Uint8Array(w * h);
  for (let i = 0; i < core.length; i++) core[i] = dIn[i] > r ? 1 : 0;
  const dCore = edt(core, w, h);
  const wall = new Uint8Array(w * h);
  for (let i = 0; i < wall.length; i++) wall[i] = dark[i] && dCore[i] <= r + 0.5 ? 1 : 0;
  // keep the wall network: big pieces, or long thin ones
  const wc = components((i) => wall[i] === 1, w, h);
  if (!wc.comps.length) return null;
  const big = Math.max(...wc.comps.map((c) => c.area));
  const bigC = wc.comps.find((c) => c.area === big);
  const span = Math.max(bigC.x1 - bigC.x0, bigC.y1 - bigC.y0);
  const keep = new Set(wc.comps.filter((c) => {
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1, long = Math.max(bw, bh), fill = c.area / (bw * bh);
    return c.area >= big * 0.04 || (long >= span * 0.12 && (fill < 0.45 || long / Math.min(bw, bh) > 4));
  }).map((c) => c.id));
  for (let i = 0; i < wall.length; i++) wall[i] = keep.has(wc.lab[i]) ? 1 : 0;
  if (big < 200) return null;
  // wall thickness: twice the median ridge distance inside the walls
  const dw = edt(wall.map((v) => 1 - v), w, h), ridge = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = dw[i];
    if (v >= 1.5 && v >= dw[i - 1] && v >= dw[i + 1] && v >= dw[i - w] && v >= dw[i + w]) ridge.push(v);
  }
  ridge.sort((a, b) => a - b);
  const t = Math.max(4, 2 * (ridge[(ridge.length * 0.5) | 0] || 3));
  return { wall, t, w, h, L };
}
function skewAngle(wall, w, h) {
  const pts = [];
  const step = Math.max(1, Math.round(Math.sqrt(wall.reduce((s, v) => s + v, 0) / 40000)));
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (wall[y * w + x]) pts.push(x, y);
  let best = 0, bestS = -1;
  const D = Math.ceil(Math.hypot(w, h)) + 4, hx = new Float64Array(D * 2), hy = new Float64Array(D * 2);
  for (let a = -12; a <= 12; a += 0.25) {
    const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    hx.fill(0); hy.fill(0);
    for (let k = 0; k < pts.length; k += 2) {
      const x = pts[k], y = pts[k + 1];
      hx[(((x * c + y * s) / 2) | 0) + D]++; hy[(((-x * s + y * c) / 2) | 0) + D]++;
    }
    let sc = 0; for (let i = 0; i < hx.length; i++) sc += hx[i] * hx[i] + hy[i] * hy[i];
    if (sc > bestS) { bestS = sc; best = a; }
  }
  return best;
}

// ---------------------------------------------------------------- rooms
function analyse(cv, { wall, t, w, h, L }, areaM2 = 0) {
  const N = w * h;
  // bridge gaps along straight walls (windows, doors, glass) to find the apartment's outline
  const runV = new Uint16Array(N), runH = new Uint16Array(N);
  for (let x = 0; x < w; x++) for (let y = 0; y < h;) { if (!wall[y * w + x]) { y++; continue; } let e = y; while (e < h && wall[e * w + x]) e++; for (let k = y; k < e; k++) runV[k * w + x] = e - y; y = e; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w;) { if (!wall[y * w + x]) { x++; continue; } let e = x; while (e < w && wall[y * w + e]) e++; for (let k = x; k < e; k++) runH[y * w + k] = e - x; x = e; }
  const thin = t * 1.9, Lgap = t * 26;
  const shut = wall.slice();
  for (let y = 0; y < h; y++) { let last = -1; for (let x = 0; x < w; x++) { const i = y * w + x; if (wall[i] && runV[i] <= thin && runH[i] > t) { if (last >= 0 && x - last > 1 && x - last <= Lgap) for (let k = last + 1; k < x; k++) shut[y * w + k] = 1; last = x; } } }
  for (let x = 0; x < w; x++) { let last = -1; for (let y = 0; y < h; y++) { const i = y * w + x; if (wall[i] && runH[i] <= thin && runV[i] > t) { if (last >= 0 && y - last > 1 && y - last <= Lgap) for (let k = last + 1; k < y; k++) shut[k * w + x] = 1; last = y; } } }
  const oc = components((i) => !shut[i], w, h);
  const outsideIds = new Set(oc.comps.filter((c) => c.border).map((c) => c.id));
  // the outline: everything not reachable from the photo's edge; small enclosed holes are columns / shafts
  const inside = new Uint8Array(N);
  let fpArea = 0;
  const maxHole = Math.max(...oc.comps.filter((c) => !c.border).map((c) => c.area), 0);
  for (let i = 0; i < N; i++) {
    const out = !shut[i] && outsideIds.has(oc.lab[i]);
    if (!out) { inside[i] = 1; fpArea++; }
  }
  {
    const ic = components((i) => inside[i] === 1, w, h);
    const main = ic.comps.sort((a, b) => b.area - a.area)[0];
    fpArea = 0;
    for (let i = 0; i < N; i++) { if (inside[i] && ic.lab[i] !== main.id) inside[i] = 0; if (inside[i]) fpArea++; }
  }
  if (maxHole < N * 0.002) throw new Error('לא הצלחתי לזהות את קו המתאר של הדירה. ודאו שכל התוכנית בתמונה, צילום ישר ומואר.');
  // free floor inside the outline
  const free = new Uint8Array(N);
  for (let i = 0; i < N; i++) free[i] = inside[i] && !wall[i] ? 1 : 0;
  // room cores: free space farther than half a doorway from any wall
  const dFree = edt(free.map((v) => 1 - v), w, h);
  const rCore = t * 2.1;
  const cc = components((i) => free[i] && dFree[i] > rCore, w, h);
  const minCore = (t * 3.5) ** 2;
  const seeds = cc.comps.filter((c) => c.area >= minCore);
  if (!seeds.length) throw new Error('לא זוהו חדרים בתוך קירות הדירה.');
  // grow every core over the free floor (multi-source BFS)
  const lab = new Int32Array(N), q = new Int32Array(N);
  let qt = 0, qh = 0;
  const idMap = new Map(seeds.map((c, k) => [c.id, k + 1]));
  for (let i = 0; i < N; i++) { const m = idMap.get(cc.lab[i]); if (m) { lab[i] = m; q[qt++] = i; } }
  while (qh < qt) {
    const p = q[qh++], x = p % w, l = lab[p];
    for (const n of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
      if (n < 0 || n >= N || lab[n] || !free[n]) continue;
      lab[n] = l; q[qt++] = n;
    }
  }
  const R = seeds.length;
  const regions = Array.from({ length: R + 1 }, (_, k) => ({ id: k, area: 0, x0: w, x1: 0, y0: h, y1: 0 }));
  for (let i = 0; i < N; i++) { const l = lab[i]; if (!l) continue; const r = regions[l], x = i % w, y = (i / w) | 0; r.area++; if (x < r.x0) r.x0 = x; if (x > r.x1) r.x1 = x; if (y < r.y0) r.y0 = y; if (y > r.y1) r.y1 = y; }
  // contacts between rooms, and between a room and the outside
  const pairs = new Map(), ext = new Map();
  const addTo = (m, key, x, y) => { let a = m.get(key); if (!a) m.set(key, (a = [])); a.push(x, y); };
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const i = y * w + x, a = lab[i];
    for (const n of [i + 1, i + w]) {
      const b = lab[n];
      if (a && b && a !== b) addTo(pairs, a < b ? a + ',' + b : b + ',' + a, x, y);
      else if ((a && !b && !inside[n]) || (b && !a && !inside[i])) addTo(ext, a || b, x, y);
    }
  }
  // scale: from the apartment's area, else from the doors, else from the wall thickness
  let s = 0, scaleSource = '';
  const segs = [];
  for (const [key, arr] of pairs) for (const seg of clusters(arr, t * 1.5)) segs.push({ key, ...seg });
  // keep the rooms that connect to the biggest one through a doorway (drops the bed sheet, the key plan…)
  {
    const big = regions.slice(1).sort((a, b) => b.area - a.area)[0].id;
    // open-air spaces (service balconies, light wells): a whole side open to the outside, closed only by our bridging.
    // When one shares a window with a room it grows into it, so cut it off at the first wall that crosses the region.
    for (const [k, arr] of ext) {
      const r = regions[k];
      if (k === big || !r.area) continue;
      const bw = r.x1 - r.x0 + 1, bh = r.y1 - r.y0 + 1, near = t * 2;
      const sides = [new Set(), new Set(), new Set(), new Set()];
      for (let j = 0; j < arr.length; j += 2) {
        const x = arr[j], y = arr[j + 1];
        if (y - r.y0 < near) sides[0].add(x); if (r.y1 - y < near) sides[1].add(x);
        if (x - r.x0 < near) sides[2].add(y); if (r.x1 - x < near) sides[3].add(y);
      }
      const cov = sides.map((st, j) => st.size / (j < 2 ? bw : bh));
      const side = cov.indexOf(Math.max(...cov));
      if (cov[side] < 0.84) continue;
      // scan inward from the open side for a wall line across most of the region
      const vert = side < 2, len = vert ? bh : bw, span = vert ? bw : bh;
      let cut = -1;
      for (let d = Math.round(t * 3); d < len - t * 3; d++) {
        const c = side === 0 ? r.y0 + d : side === 1 ? r.y1 - d : side === 2 ? r.x0 + d : r.x1 - d;
        let wl = 0;
        for (let u = 0; u < span; u++) { const x = vert ? r.x0 + u : c, y = vert ? c : r.y0 + u; if (wall[y * w + x]) wl++; }
        if (wl / span > 0.5) { cut = c; break; }
      }
      if (cut < 0 && cov[side] < 0.92) continue;
      const gone = (x, y) => cut < 0 || (side === 0 ? y < cut : side === 1 ? y > cut : side === 2 ? x < cut : x > cut);
      let left = 0;
      for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) {
        const i = y * w + x;
        if (lab[i] !== k) continue;
        if (gone(x, y)) { lab[i] = 0; inside[i] = 0; } else left++;
      }
      // the free floor of the cut part is outside too, so the window between them reads as a window
      if (cut >= 0) for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (gone(x, y) && !wall[y * w + x]) inside[y * w + x] = 0;
      r.area = left; r.x0 = w; r.x1 = 0; r.y0 = h; r.y1 = 0;
      for (let i = 0; i < N; i++) if (lab[i] === k) { const x = i % w, y = (i / w) | 0; if (x < r.x0) r.x0 = x; if (x > r.x1) r.x1 = x; if (y < r.y0) r.y0 = y; if (y > r.y1) r.y1 = y; }
      if (left < (t * 6) ** 2) { for (let i = 0; i < N; i++) if (lab[i] === k) lab[i] = 0; r.area = 0; }
      r.open = true;
    }
    if (regions.some((r) => r.open)) {
      // contacts change where a space was cut off: recount them
      pairs.clear(); ext.clear(); segs.length = 0;
      for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
        const i = y * w + x, a = lab[i];
        for (const n of [i + 1, i + w]) {
          const b = lab[n];
          if (a && b && a !== b) addTo(pairs, a < b ? a + ',' + b : b + ',' + a, x, y);
          else if ((a && !b && !inside[n]) || (b && !a && !inside[i])) addTo(ext, a || b, x, y);
        }
      }
      for (const [key, arr] of pairs) for (const seg of clusters(arr, t * 1.5)) segs.push({ key, ...seg });
    }
    const keep = new Set([big]), links = segs.filter((g) => g.len > t * 2).map((g) => g.key.split(',').map(Number));
    for (let grow = true; grow;) { grow = false; for (const [a, b] of links) if (keep.has(a) !== keep.has(b)) { keep.add(a); keep.add(b); grow = true; } }
    for (let i = 0; i < N; i++) if (lab[i] && !keep.has(lab[i])) lab[i] = 0;
    for (const r of regions) if (r.id && !keep.has(r.id)) r.area = 0;
    for (let i = segs.length - 1; i >= 0; i--) if (!segs[i].key.split(',').map(Number).every((k) => keep.has(k))) segs.splice(i, 1);
    for (const k of [...ext.keys()]) if (!keep.has(k)) ext.delete(k);
    // the apartment's footprint for the area scale: its rooms plus the walls around them
    const dk = edt(lab.map((v) => (v ? 1 : 0)), w, h);
    fpArea = 0;
    for (let i = 0; i < N; i++) if (inside[i] && dk[i] <= t * 4) fpArea++;
  }
  const doorPx = segs.map((g) => g.len).filter((l) => l > t * 2.5 && l < t * 8).sort((a, b) => a - b);
  if (areaM2 > 10) { s = Math.sqrt(fpArea / areaM2); scaleSource = `שטח הדירה ${areaM2} מ״ר`; }
  else if (doorPx.length) { s = doorPx[(doorPx.length / 2) | 0] / 0.85; scaleSource = 'רוחב דלתות פנים (הערכה)'; }
  else { s = t / 0.2; scaleSource = 'עובי קירות (הערכה גסה)'; }
  const m = (px) => +(px / s).toFixed(3);
  // rectangles per room
  const rooms = [], openings = [], pieceOf = new Map();
  const half = t / 2;
  for (let k = 1; k <= R; k++) {
    const reg = regions[k];
    if (!reg.area || reg.area / (s * s) < 1.0) continue;
    const pcs = rectangles(lab, k, reg, w, s, t);
    pieceOf.set(k, []);
    for (const pc of pcs) {
      const id = 'r' + rooms.length;
      rooms.push({ id, region: k, px: pc, areaM: (pc.x1 - pc.x0) * (pc.y1 - pc.y0) / (s * s) });
      pieceOf.get(k).push(rooms.length - 1);
    }
    // pieces of one room open into each other
    for (let a = 0; a < pcs.length; a++) for (let b = a + 1; b < pcs.length; b++) {
      const A = pcs[a], B = pcs[b], g = t * 2.6;
      if (Math.abs(A.x1 - B.x0) < g || Math.abs(B.x1 - A.x0) < g) {
        const lo = Math.max(A.y0, B.y0), hi = Math.min(A.y1, B.y1);
        if (hi - lo > s * 0.6) openings.push({ kind: 'opening', axis: 'z', x: m(Math.abs(A.x1 - B.x0) < g ? (A.x1 + B.x0) / 2 : (B.x1 + A.x0) / 2), z: m((lo + hi) / 2), w: m((hi - lo) * 0.92) });
      } else if (Math.abs(A.y1 - B.y0) < g || Math.abs(B.y1 - A.y0) < g) {
        const lo = Math.max(A.x0, B.x0), hi = Math.min(A.x1, B.x1);
        if (hi - lo > s * 0.6) openings.push({ kind: 'opening', axis: 'x', z: m(Math.abs(A.y1 - B.y0) < g ? (A.y1 + B.y0) / 2 : (B.y1 + A.y0) / 2), x: m((lo + hi) / 2), w: m((hi - lo) * 0.92) });
      }
    }
  }
  if (!rooms.length) throw new Error('לא זוהו חדרים בגודל סביר.');
  // grow each rectangle to the middle of its walls, except where it meets a piece of the same room
  for (const r of rooms) {
    const p = r.px, sib = pieceOf.get(r.region).map((i) => rooms[i].px).filter((o) => o !== p);
    // a sibling piece across this side (overlapping along it): meet it half way, else grow to the wall's middle
    const meet = (side) => {
      const o = sib.find((o) => (side[0] === 'x' ? Math.min(o.y1, p.y1) - Math.max(o.y0, p.y0) : Math.min(o.x1, p.x1) - Math.max(o.x0, p.x0)) > t
        && (side === 'x0' ? Math.abs(o.x1 - p.x0) < t * 2.6 : side === 'x1' ? Math.abs(o.x0 - p.x1) < t * 2.6 : side === 'y0' ? Math.abs(o.y1 - p.y0) < t * 2.6 : Math.abs(o.y0 - p.y1) < t * 2.6));
      if (!o) return side === 'x0' ? p.x0 - half : side === 'x1' ? p.x1 + half : side === 'y0' ? p.y0 - half : p.y1 + half;
      return side === 'x0' ? (p.x0 + o.x1) / 2 : side === 'x1' ? (p.x1 + o.x0) / 2 : side === 'y0' ? (p.y0 + o.y1) / 2 : (p.y1 + o.y0) / 2;
    };
    r.box = { x0: meet('x0'), x1: meet('x1'), y0: meet('y0'), y1: meet('y1') };
  }
  // doors and passages between rooms
  for (const g of segs) {
    const len = g.len / s;
    if (len < 0.4) continue;
    const kind = len <= 1.3 ? 'door' : 'opening';
    openings.push({ kind, axis: g.horiz ? 'x' : 'z', x: m(g.cx), z: m(g.cy), w: kind === 'door' ? Math.min(0.95, Math.max(0.7, +len.toFixed(2))) : +(len * 0.95).toFixed(2) });
  }
  // types: biggest is the living room; then by size and shape
  const regs = [...pieceOf.keys()].map((k) => ({ k, area: regions[k].area / (s * s), pieces: pieceOf.get(k) })).sort((a, b) => b.area - a.area);
  const living = regs[0];
  const typeOf = new Map();
  let bedrooms = 0;
  for (const g of regs) {
    if (g === living) continue;
    const r = rooms[g.pieces[0]], bw = (r.px.x1 - r.px.x0) / s, bh = (r.px.y1 - r.px.y0) / s;
    const short = Math.min(bw, bh), long = Math.max(bw, bh);
    const nbs = new Set(segs.filter((sg) => sg.key.split(',').map(Number).includes(g.k)).map((sg) => sg.key)).size;
    let type;
    if (nbs >= 3 && g.area < 8) type = 'hall';
    else if (g.area < 3.0) type = 'wc';
    else if (short < 1.45 && long / short > 2.2) type = 'hall';
    else if (g.area < 6.5) type = 'bath';
    else type = bedrooms++ === 0 ? 'master' : 'bedroom';
    typeOf.set(g.k, type);
  }
  // the living room's second piece is the kitchen when it is kitchen-sized
  const lp = living.pieces.map((i) => rooms[i]).sort((a, b) => b.areaM - a.areaM);
  rooms.forEach((r) => { r.type = r.region === living.k ? 'living' : typeOf.get(r.region); });
  if (lp[1] && lp[1].areaM >= 4.5 && lp[1].areaM <= 18) lp[1].type = 'kitchen';
  else {
    const kit = regs.find((g) => g !== living && typeOf.get(g.k) !== 'hall' && g.area >= 5 && g.area <= 14 && segs.some((sg) => sg.key.split(',').map(Number).includes(g.k) && sg.key.split(',').map(Number).includes(living.k) && sg.len / s > 1.3));
    if (kit) for (const i of kit.pieces) rooms[i].type = 'kitchen';
  }
  // the outside: entrance on the living room (the doorway closest to door width), windows elsewhere
  const exts = [];
  for (const [k, arr] of ext) for (const seg of clusters(arr, t * 1.5)) exts.push({ k, ...seg, lenM: seg.len / s });
  // a doorway is a clean gap; a window has thin lines drawn across the wall's thickness
  let page = [];
  for (let i = 0; i < N; i += 7) if (inside[i] && !wall[i]) page.push(L[i]);
  page.sort((a, b) => a - b); page = page[(page.length / 2) | 0] || 160;
  for (const e of exts) {
    const hl = (e.len / 2) | 0, ht = Math.round(t * 0.9);
    let n = 0, dk = 0;
    for (let a = -hl; a <= hl; a++) for (let b = -ht; b <= ht; b++) {
      const x = Math.round(e.horiz ? e.cx + a : e.cx + b), y = Math.round(e.horiz ? e.cy + b : e.cy + a);
      if (x < 0 || y < 0 || x >= w || y >= h || wall[y * w + x]) continue;
      n++; if (L[y * w + x] < page * 0.82) dk++;
    }
    e.lines = n ? dk / n : 1;
  }
  const mainPiece = rooms[living.pieces.slice().sort((a, b) => rooms[b].areaM - rooms[a].areaM)[0]].px;
  const onMain = (e) => e.cx >= mainPiece.x0 - t * 2 && e.cx <= mainPiece.x1 + t * 2 && e.cy >= mainPiece.y0 - t * 2 && e.cy <= mainPiece.y1 + t * 2;
  const cand = exts.filter((e) => e.k === living.k && e.lenM >= 0.7 && e.lenM <= 1.3)
    .sort((a, b) => (a.lines - b.lines) * 4 + (onMain(b) - onMain(a)) * 0.5 + Math.abs(a.lenM - 0.95) - Math.abs(b.lenM - 0.95))[0];
  for (const e of exts) {
    if (e.lenM < 0.45) continue;
    const kind = e === cand ? 'entrance' : e.lenM >= 2.0 && e.k === living.k ? 'balcony_door' : 'window';
    const wM = kind === 'entrance' ? 1.0 : kind === 'window' ? Math.min(2.4, +e.lenM.toFixed(2)) : +(e.lenM * 0.95).toFixed(2);
    openings.push({ kind, axis: e.horiz ? 'x' : 'z', x: m(e.cx), z: m(e.cy), w: wM });
  }
  if (!cand) {
    // no clear doorway on the outline: put the front door on the living room's longest outside run
    const lr = rooms[living.pieces[0]].box;
    openings.push({ kind: 'entrance', axis: 'z', x: m(lr.x1), z: m((lr.y0 + lr.y1) / 2), w: 1.0 });
  }
  const names = { living: 'סלון', kitchen: 'מטבח', master: 'חדר שינה הורים', bedroom: 'חדר שינה', hall: 'מסדרון', bath: 'חדר רחצה', wc: 'שירותים' };
  const count = {};
  const outRooms = rooms.map((r) => {
    const n = (count[r.type] = (count[r.type] || 0) + 1);
    const b = r.box;
    return { id: r.id, type: r.type, name: names[r.type] + (r.type === 'bedroom' && n > 1 ? ' ' + n : ''), x: m((b.x0 + b.x1) / 2), z: m((b.y0 + b.y1) / 2), w: m(b.x1 - b.x0), d: m(b.y1 - b.y0) };
  });
  return {
    plan: { h: 2.7, rooms: outRooms, openings },
    image: { w: m(w), h: m(h) },
    scaleSource, px: { s, t, w, h },
    debug: { lab, R, wall, inside },
  };
}

/** Split a list of contact points into straight runs; each run's length, centre and direction. */
function clusters(arr, gap) {
  const pts = [];
  for (let i = 0; i < arr.length; i += 2) pts.push([arr[i], arr[i + 1]]);
  const seen = new Uint8Array(pts.length), out = [];
  const grid = new Map(), cell = Math.max(2, gap);
  pts.forEach((p, i) => { const k = ((p[0] / cell) | 0) + ',' + ((p[1] / cell) | 0); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  for (let i = 0; i < pts.length; i++) {
    if (seen[i]) continue;
    const st = [i]; seen[i] = 1;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, sx = 0, sy = 0, n = 0;
    while (st.length) {
      const j = st.pop(), [x, y] = pts[j];
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sx += x; sy += y; n++;
      const cx = (x / cell) | 0, cy = (y / cell) | 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of grid.get(cx + a + ',' + (cy + b)) || []) {
        if (!seen[o] && Math.abs(pts[o][0] - x) <= gap && Math.abs(pts[o][1] - y) <= gap) { seen[o] = 1; st.push(o); }
      }
    }
    const horiz = x1 - x0 >= y1 - y0;
    out.push({ horiz, len: (horiz ? x1 - x0 : y1 - y0) + 1, cx: horiz ? (x0 + x1) / 2 : sx / n, cy: horiz ? sy / n : (y0 + y1) / 2 });
  }
  return out;
}

/** Cover one room's pixels with a few large rectangles (greedy, largest first). */
function rectangles(lab, k, reg, w, s, t) {
  const c = Math.max(2, Math.round(t / 2));
  const gx0 = reg.x0, gy0 = reg.y0, gw = Math.ceil((reg.x1 - reg.x0 + 1) / c), gh = Math.ceil((reg.y1 - reg.y0 + 1) / c);
  const g = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    let n = 0, tot = 0;
    for (let y = gy0 + gy * c; y < Math.min(gy0 + (gy + 1) * c, reg.y1 + 1); y++) for (let x = gx0 + gx * c; x < Math.min(gx0 + (gx + 1) * c, reg.x1 + 1); x++) { tot++; if (lab[y * w + x] === k) n++; }
    g[gy * gw + gx] = n > tot * 0.5 ? 1 : 0;
  }
  const total = g.reduce((a, v) => a + v, 0);
  const out = [];
  let left = total;
  const minCells = (1.2 * s * s) / (c * c), minSide = (0.75 * s) / c;
  while (out.length < 4) {
    const r = maxRect(g, gw, gh);
    if (!r || r.area < minCells || Math.min(r.w, r.h) < minSide) break;
    if (out.length && r.area < total * 0.1) break;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) g[y * gw + x] = 2;
    left -= r.area;
    out.push({ x0: gx0 + r.x * c, x1: gx0 + (r.x + r.w) * c, y0: gy0 + r.y * c, y1: gy0 + (r.y + r.h) * c });
    if (left < total * 0.12) break;
  }
  return out;
}
function maxRect(g, gw, gh) {
  const hgt = new Int32Array(gw);
  let best = null;
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) hgt[x] = g[y * gw + x] === 1 ? hgt[x] + 1 : 0;
    const st = [];
    for (let x = 0; x <= gw; x++) {
      const hh = x < gw ? hgt[x] : 0;
      let start = x;
      while (st.length && st[st.length - 1][1] >= hh) {
        const [sx, sh] = st.pop();
        const a = sh * (x - sx);
        if (sh && (!best || a > best.area)) best = { x: sx, y: y - sh + 1, w: x - sx, h: sh, area: a };
        start = sx;
      }
      st.push([start, hh]);
    }
  }
  return best;
}

/** Colour picture of what was found, for checking (rooms tinted, walls dark). */
export function debugCanvas(res, src) {
  const { w, h } = res.px, { lab, wall } = res.debug;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (src) g.drawImage(src, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h), d = id.data;
  const col = (k) => [(k * 97) % 255, (k * 57 + 80) % 255, (k * 151 + 40) % 255];
  for (let i = 0; i < w * h; i++) {
    const j = i * 4;
    if (wall[i]) { d[j] = 20; d[j + 1] = 20; d[j + 2] = 20; continue; }
    const k = lab[i]; if (!k) continue;
    const [r, gg, b] = col(k); d[j] = (d[j] + r) / 2; d[j + 1] = (d[j + 1] + gg) / 2; d[j + 2] = (d[j + 2] + b) / 2;
  }
  g.putImageData(id, 0, 0);
  const s = res.px.s;
  g.lineWidth = 2; g.font = '14px sans-serif';
  for (const r of res.plan.rooms) {
    g.strokeStyle = '#e33'; g.strokeRect((r.x - r.w / 2) * s, (r.z - r.d / 2) * s, r.w * s, r.d * s);
    g.fillStyle = '#000'; g.fillText(`${r.type} ${r.w.toFixed(1)}x${r.d.toFixed(1)}`, (r.x - r.w / 2) * s + 4, (r.z - r.d / 2) * s + 16);
  }
  for (const o of res.plan.openings) {
    g.strokeStyle = { door: '#06f', opening: '#0a0', window: '#0cc', entrance: '#f0f', balcony_door: '#fa0' }[o.kind];
    g.lineWidth = 5; g.beginPath();
    if (o.axis === 'x') { g.moveTo((o.x - o.w / 2) * s, o.z * s); g.lineTo((o.x + o.w / 2) * s, o.z * s); } else { g.moveTo(o.x * s, (o.z - o.w / 2) * s); g.lineTo(o.x * s, (o.z + o.w / 2) * s); }
    g.stroke();
  }
  return c;
}
