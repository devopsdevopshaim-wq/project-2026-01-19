/**
 * Step 3 of the show villa: packs the dump and the baked light into public/models/villa/
 *   villa.glb     one mesh per group and kind of surface, second UV for the light
 *   light.webp    the lamps' light (sRGB, divided by RANGE)
 *   *.webp        the floors' textures
 *   plan.json     what a walker bumps into, the stair, the rooms' names
 * Usage: node scripts/villa-pack.mjs <scratch of villa-dump.cjs>
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const IN = path.resolve(process.argv[2]);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'public/models/villa');
fs.mkdirSync(OUT, { recursive: true });
const d = JSON.parse(fs.readFileSync(path.join(IN, 'dump.json')));
const f32 = (s) => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const uv1File = fs.readFileSync(path.join(IN, 'uv1.bin'));
const uv1 = new Float32Array(uv1File.buffer.slice(uv1File.byteOffset, uv1File.byteOffset + uv1File.length));

/* the villa's own frame: origin at the lot's centre, +z to the street, floor at y = 0 */
const [CX, CY] = d.scene.center;
const LOT = [7.5, 9];
const DX = CX - LOT[0];
const DZ = LOT[1] - CY;
const lx = (x) => +(x - LOT[0]).toFixed(3);
const lz = (y) => +(LOT[1] - y).toFixed(3);

const BAKED = new Set(['G.full', 'F.full', 'G', 'F']);
const kindOf = (m) => {
  const x = d.mats[m];
  if (m === 'doorext') return 'front';
  if (m === 'mirror') return 'mirror';
  if (x.opacity < 1) return 'glass';
  if (x.map) return m;
  if (x.metal >= 0.3) return 'metal';
  return x.rough < 0.66 ? 'satin' : 'matte';
};

const parts = new Map();
let at = 0;
for (const m of d.meshes) {
  const p = f32(m.p);
  const n = f32(m.n);
  const u = f32(m.u);
  const count = p.length / 3;
  let light = null;
  if (BAKED.has(m.g) && m.m !== 'doorext') {
    light = uv1.subarray(at * 2, (at + count) * 2);
    at += count;
  }
  if (d.mats[m.m].flat)
    for (let i = 0; i < p.length; i += 9) {
      const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]];
      const b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
      const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const l = Math.hypot(...c) || 1;
      for (let k = 0; k < 9; k++) n[i + k] = c[k % 3] / l;
    }
  const kind = kindOf(m.m);
  if (kind === 'front' && m.g !== 'G.full') continue; // the cutaways leave the doorway open
  const key = kind === 'front' ? 'door|front' : `${m.g}|${kind}`;
  if (!parts.has(key)) parts.set(key, { p: [], n: [], u: [], l: [], c: [] });
  const o = parts.get(key);
  const col = d.mats[m.m].color;
  // the floor finishes lie a millimetre over the slab: more, so that no screen mixes them up
  const up = kind === 'wood' ? 0.003 : kind === 'tile' || kind === 'stonefloor' ? 0.006 : 0;
  for (let i = 0; i < count; i++) {
    // the upper walls reach a little into the lower ones, or dots of the slab show along the seam
    const seam = m.g === 'F.full' && Math.abs(p[i * 3 + 1] - 3.2) < 1e-4 ? 0.01 : 0;
    o.p.push(p[i * 3] + DX, p[i * 3 + 1] + up - seam, p[i * 3 + 2] + DZ);
    o.n.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
    o.u.push(u[i * 2], u[i * 2 + 1]);
    o.l.push(light ? light[i * 2] : 0, light ? 1 - light[i * 2 + 1] : 0);
    o.c.push(...col);
  }
}
if (at * 2 !== uv1.length) throw new Error(`uv1.bin does not fit the dump: ${at * 2} / ${uv1.length}`);

const doc = new Document();
const buf = doc.createBuffer();
const scene = doc.createScene('villa');
for (const [key, o] of [...parts].sort((a, b) => a[0].localeCompare(b[0]))) {
  const [g, kind] = key.split('|');
  const acc = (type, a) => doc.createAccessor().setType(type).setArray(new Float32Array(a)).setBuffer(buf);
  const pr = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', o.p)).setAttribute('NORMAL', acc('VEC3', o.n));
  if (d.mats[kind]?.map) pr.setAttribute('TEXCOORD_0', acc('VEC2', o.u));
  else if (kind === 'matte' || kind === 'satin' || kind === 'metal' || kind === 'front') pr.setAttribute('COLOR_0', acc('VEC3', o.c));
  if (BAKED.has(g) && kind !== 'glass') pr.setAttribute('TEXCOORD_1', acc('VEC2', o.l));
  scene.addChild(doc.createNode(`${g}_${kind}`).setExtras({ part: key }).setMesh(doc.createMesh(`${g}_${kind}`).setExtras({ part: key }).addPrimitive(pr)));
}
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
// texture coordinates run past 1 on the floors, so they stay floats; the light's need 14 bits
await doc.transform(weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeTexcoord: 14, quantizeColor: 12 }));
await io.write(path.join(OUT, 'villa.glb'), doc);

const webp = (src, out, q, size) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, ...(size ? ['-vf', `scale=${size}:${size}`] : []), '-c:v', 'libwebp', '-quality', String(q), path.join(OUT, out)]);
for (const [k, m] of Object.entries(d.mats)) if (m.map) webp(path.join(IN, m.map), `${k}.webp`, 82);
webp(path.join(IN, 'light.png'), 'light.webp', 88);
webp(path.join(IN, 'light.png'), 'light-s.webp', 84, 1024);

/* the walker's map: boxes as [x0, x1, y0, y1, z0, z1] */
const r3 = (v) => +v.toFixed(2);
const solid = [];
for (const [x0, y0, z0, x1, y1, z1, m, g] of d.scene.boxes) {
  if (!['G.full', 'F.full', 'G', 'F'].includes(g) || m === 'oak' || m === 'slabedge' || m === 'slab' || m === 'doorext') continue;
  if (m === 'frame' && z1 - z0 < 0.2) continue;
  solid.push([lx(x0), lx(x1), r3(z0), r3(z1), lz(y1), lz(y0)]);
}
for (const i of d.scene.items) {
  if (i.k === 'rug') continue;
  if (i.r) solid.push([lx(i.r[0]), lx(i.r[2]), i.z, i.z + 1, lz(i.r[3]), lz(i.r[1])]);
  if (i.p) {
    // a plant's pot, or a toilet standing out from its wall
    const [px, py] = i.p;
    const [a, b] = i.k === 'plant' ? [[px - 0.2, py - 0.2], [px + 0.2, py + 0.2]] : i.d === 'E' ? [[px, py - 0.2], [px + 0.65, py + 0.2]] : [[px - 0.65, py - 0.2], [px, py + 0.2]];
    solid.push([lx(a[0]), lx(b[0]), i.z, i.z + 1, lz(b[1]), lz(a[1])]);
  }
  for (const [cx, cy] of i.chairs ?? []) solid.push([lx(cx - 0.22), lx(cx + 0.22), i.z, i.z + 1, lz(cy + 0.22), lz(cy - 0.22)]);
}
const design = JSON.parse(fs.readFileSync(path.join(ROOT, 'design/villa/design.json')));
const rooms = design.levels.flatMap((l, f) =>
  l.rooms.map((r) => {
    const cut = r.cutouts ?? [];
    return { name: r.alt_name, floor: f, rect: [lx(r.rect[0]), lx(r.rect[2]), lz(r.rect[3]), lz(r.rect[1])], cut: cut.map((c) => [lx(c[0]), lx(c[2]), lz(c[3]), lz(c[1])]), at: cut.length ? [lx(r.label_at[0]), lz(r.label_at[1])] : [lx((r.rect[0] + r.rect[2]) / 2), lz((r.rect[1] + r.rect[3]) / 2)] };
  }),
);
const lamps = JSON.parse(fs.readFileSync(path.join(ROOT, 'design/villa/lamps.json'))).map(([x, y, f]) => [lx(x), f, lz(y)]);
const st = design.levels[0].stairs[0].rect;
fs.writeFileSync(path.join(ROOT, 'src/village/showVilla.json'), JSON.stringify({ solid, rooms, lamps, stair: [lx(st[0]), lx(st[2]), lz(st[3]), lz(st[1])] }) + '\n');
for (const f of fs.readdirSync(OUT)) console.log(f, (fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0), 'KB');
console.log(parts.size, 'meshes', solid.length, 'solids', rooms.length, 'rooms');
