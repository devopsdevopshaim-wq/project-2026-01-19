/**
 * Generates realistic tree geometry with ez-tree (MIT, github.com/dgreenheck/ez-tree)
 * in headless Chromium and exports it to public/models/trees.glb.
 * Only geometry is exported; bark/leaf textures are self-hosted in public/textures
 * and the wind sway is done by our own instancing shader at runtime.
 *   node scripts/generate-trees.cjs   (uses the Playwright installed globally)
 */
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('node:child_process');
const { writeFileSync, unlinkSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const PORT = 4180;
// [export name, preset, seed, leaf-count factor]
const VARIANTS = [
  ['oak_a', 'Oak Medium', 35729, 0.7],
  ['oak_b', 'Oak Medium', 9182, 0.7],
  ['ash', 'Ash Medium', 4411, 0.7],
  ['aspen', 'Aspen Medium', 2290, 0.7],
  ['pine', 'Pine Medium', 7731, 0.8],
  ['bush_a', 'Bush 1', 512, 1],
  ['bush_b', 'Bush 2', 8128, 1],
];

const html = `<!doctype html><html><head><script type="importmap">{"imports":{
  "three":"/node_modules/three/build/three.module.js",
  "three/addons/":"/node_modules/three/examples/jsm/"}}</script></head><body>
<script type="module">
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { Tree } from '/node_modules/@dgreenheck/ez-tree/build/ez-tree.es.js';
window.generate = async (variants) => {
  const scene = new THREE.Scene();
  const stats = [];
  for (const [name, preset, seed, leafFactor] of variants) {
    const t = new Tree();
    t.loadPreset(preset);
    t.options.seed = seed;
    t.options.leaves.count = Math.max(1, Math.round(t.options.leaves.count * leafFactor));
    // Thinner branch levels need far less tessellation than the trunk at campus scale.
    for (const lvl of Object.keys(t.options.branch.segments)) {
      const k = Number(lvl);
      if (k === 0) continue;
      t.options.branch.segments[lvl] = Math.max(3, Math.round(t.options.branch.segments[lvl] * 0.6));
      t.options.branch.sections[lvl] = Math.max(1, Math.round(t.options.branch.sections[lvl] * (k >= 2 ? 0.5 : 0.7)));
    }
    t.generate();
    const box = new THREE.Box3().setFromObject(t);
    const h = box.max.y - box.min.y;
    const cx = (box.max.x + box.min.x) / 2, cz = (box.max.z + box.min.z) / 2;
    for (const [part, mesh] of [['branches', t.branchesMesh], ['leaves', t.leavesMesh]]) {
      const g = mesh.geometry.clone();
      g.translate(-cx, -box.min.y, -cz);
      g.scale(1 / h, 1 / h, 1 / h);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      // Bark UVs tile far beyond [0,1]. Quantization (meshopt) needs [0,1] without a texture
      // transform, so V is divided by UV_V_SCALE here and the runtime multiplies the repeat back.
      const uv = g.attributes.uv;
      if (part === 'branches') for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / 64);
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < uv.count; i++) { lo = Math.min(lo, uv.getX(i), uv.getY(i)); hi = Math.max(hi, uv.getX(i), uv.getY(i)); }
      stats.push(name + '_' + part + ' uv range ' + lo.toFixed(3) + '..' + hi.toFixed(3));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ name: part }));
      m.name = name + '_' + part;
      scene.add(m);
      stats.push(m.name + ': ' + (g.index ? g.index.count / 3 : g.attributes.position.count / 3) + ' tris');
    }
    stats.push(name + ' width/height ' + ((box.max.x - box.min.x) / h).toFixed(2));
  }
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
  const bytes = new Uint8Array(glb);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { b64: btoa(s), stats };
};
window.ready = true;
</script></body></html>`;

(async () => {
  const page_ = join(root, '.tree-gen.html');
  writeFileSync(page_, html);
  const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: root, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('page error:', e.message));
    await page.goto(`http://localhost:${PORT}/.tree-gen.html`);
    await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
    const { b64, stats } = await page.evaluate((v) => window.generate(v), VARIANTS);
    const out = join(root, 'public/models/trees.glb');
    writeFileSync(out, Buffer.from(b64, 'base64'));
    console.log(stats.join('\n'));
    execFileSync(join(root, 'node_modules/.bin/gltf-transform'), ['meshopt', out, out], { stdio: 'inherit' });
  } finally {
    await browser.close();
    server.kill();
    unlinkSync(page_);
  }
})();
