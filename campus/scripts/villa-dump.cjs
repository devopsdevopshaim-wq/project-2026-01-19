/**
 * Step 1 of the show villa: opens the concept-design skill's 3D page (design/villa/output/model/
 * index.html) and writes its geometry, materials and textures to a scratch folder.
 * Usage: node scripts/villa-dump.cjs <scratch>
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const OUT = path.resolve(process.argv[2]);
const PAGE = path.resolve(__dirname, '../design/villa/output/model/index.html');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let html = fs.readFileSync(PAGE, 'utf8');
  // what the page's own first-floor cutaway draws of the stair below: here the ground floor is there itself
  html = html.replace('var S = window.SCENE;', `var S = window.SCENE;
    S.boxes = S.boxes.filter(function (b) { return !(b[7] === 'F.cut' && b[5] < 3.21); });
    S.boxes.forEach(function (b) { if (b[7] === 'F.cut' && b[2] < 3.2) b[2] = 3.2; });
    // a room's floor finish comes in pieces that overlap by a few centimetres: trim them, or they shade each other
    S.quads.forEach(function (q, i) {
      S.quads.slice(0, i).forEach(function (p) {
        if (p[4] !== q[4] || p[5] !== q[5] || p[6] !== q[6]) return;
        var ox = Math.min(p[2], q[2]) - Math.max(p[0], q[0]), oy = Math.min(p[3], q[3]) - Math.max(p[1], q[1]);
        if (ox <= 0 || oy <= 0 || Math.min(ox, oy) > 0.2) return;
        if (ox < oy) { if (q[0] < p[0]) q[2] = p[0]; else q[0] = p[2]; }
        else if (q[1] < p[1]) q[3] = p[1]; else q[1] = p[3];
      });
    });
    // the floors' slabs come in pieces with a gap between them, seen from below: close it, except at the facades
    S.boxes.forEach(function (b) {
      if (b[6] !== 'slab' || b[7] === 'R') return;
      if (b[0] > S.house[0] + 0.1) b[0] -= 0.03;
      if (b[1] > S.house[1] + 0.1) b[1] -= 0.03;
      if (b[3] < S.house[2] - 0.1) b[3] += 0.03;
      if (b[4] < S.house[3] - 0.1) b[4] += 0.03;
    });`);
  html = html.replace('window.APP_READY = true;', 'window.APP_READY = true; window.__X = { groups: groups, M: M, S: S };');
  const file = path.join(OUT, 'page.html');
  fs.writeFileSync(file, html);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  await p.goto('file://' + file);
  await p.waitForFunction(() => !!window.__X, null, { timeout: 60000 });
  const data = await p.evaluate(() => {
    const { groups, M, S } = window.__X;
    const b64 = (a) => {
      const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
      let s = '';
      for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
      return btoa(s);
    };
    const name = new Map(Object.keys(M).map((k) => [M[k], k]));
    const meshes = [];
    const used = new Set();
    for (const g of Object.keys(groups)) {
      if (g === 'S') continue;
      for (const o of groups[g].children) {
        const m = name.get(o.material);
        if (!o.isMesh || !m || /^(ao|blob|blobLight)$/.test(m)) continue;
        used.add(m);
        const a = o.geometry.attributes;
        meshes.push({ g, m, p: b64(a.position.array), n: b64(a.normal.array), u: b64(a.uv.array) });
      }
    }
    const mats = {};
    for (const k of used) {
      const m = M[k];
      mats[k] = { color: m.color.toArray(), rough: m.roughness, metal: m.metalness, opacity: m.transparent ? m.opacity : 1, flat: !!m.flatShading, map: m.map ? m.map.image.toDataURL('image/png') : null };
    }
    return { meshes, mats, scene: { boxes: S.boxes, items: S.items, labels: S.labels, center: S.center } };
  });
  for (const [k, m] of Object.entries(data.mats))
    if (m.map) {
      fs.writeFileSync(path.join(OUT, `tex-${k}.png`), Buffer.from(m.map.split(',')[1], 'base64'));
      m.map = `tex-${k}.png`;
    }
  fs.writeFileSync(path.join(OUT, 'dump.json'), JSON.stringify(data));
  const tris = {};
  for (const m of data.meshes) tris[m.g] = (tris[m.g] || 0) + Buffer.from(m.p, 'base64').length / 36;
  console.log(data.meshes.length, 'meshes', tris, Object.keys(data.mats).join(' '));
  await b.close();
})();
