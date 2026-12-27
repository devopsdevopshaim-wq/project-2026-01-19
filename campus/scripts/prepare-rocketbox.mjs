/**
 * Turns Microsoft Rocketbox avatars (github.com/microsoft/Microsoft-Rocketbox, MIT) into the
 * small GLBs the campus loads from public/models/people/:
 *   <slug>.glb       the character: mesh, skeleton (3ds Max Biped, "Bip01 …"), colour + normal maps
 *   anim/<name>.glb  a clip on that skeleton (walk / idle / run, female and male)
 *
 * Steps per file: FBX2glTF (FBX → GLB; the FBX's own texture paths are Windows paths, so the
 * maps are attached here by material name: <material>_color.tga, <material>_normal.tga), maps
 * resized and turned into WebP, geometry meshopt-compressed.
 *
 * Needs, in a scratch folder: npm i fbx2gltf@0.9.7-p1 @gltf-transform/core@4 @gltf-transform/functions@4
 * @gltf-transform/extensions@4 meshoptimizer sharp. And a checkout of the Rocketbox repository (a sparse
 * one is enough: Assets/Avatars/<kind>/<name>/{Export,Textures} and the animation files below).
 *
 * Usage: NODE_PATH=<scratch>/node_modules node scripts/prepare-rocketbox.mjs <rocketbox checkout> <scratch>
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const [, , RB, SCRATCH] = process.argv;
const require = createRequire(path.join(SCRATCH, 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
const { meshopt, prune, dedup, textureCompress, resample } = require('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder } = require('meshoptimizer');
const sharp = require('sharp');

const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../public/models/people');
const FBX2GLTF = path.join(SCRATCH, 'node_modules/fbx2gltf/bin/Linux/FBX2glTF');
const TMP = path.join(SCRATCH, 'rbtmp');
fs.mkdirSync(path.join(OUT, 'anim'), { recursive: true });
fs.mkdirSync(TMP, { recursive: true });

/** The people: everyday clothes, work clothes, children; women and men of many backgrounds. */
export const AVATARS = [
  'Adults/Female_Adult_01', 'Adults/Female_Adult_03', 'Adults/Female_Adult_05', 'Adults/Female_Adult_06', 'Adults/Female_Adult_08',
  'Adults/Female_Adult_12', 'Adults/Female_Adult_15', 'Adults/Female_Party_02', 'Adults/Male_Adult_01', 'Adults/Male_Adult_06',
  'Adults/Male_Adult_08', 'Adults/Male_Adult_09', 'Adults/Male_Adult_12', 'Adults/Male_Adult_16', 'Adults/Male_Adult_18',
  'Adults/Male_Adult_19', 'Professions/Business_Female_01', 'Professions/Business_Female_03', 'Professions/Business_Male_02',
  'Professions/Business_Male_04', 'Professions/Medical_Female_01', 'Professions/Construction_Male_02', 'Children/Female_Child_01',
  'Children/Male_Child_01',
  // the villa neighbourhood: more passers-by, joggers, and two adults in swimwear for the pool
  'Adults/Female_Adult_17', 'Adults/Female_Adult_13', 'Adults/Male_Adult_04', 'Adults/Male_Adult_13', 'Children/Male_Child_02',
  'Professions/Sports_Female_02', 'Professions/Sports_Male_04', 'Professions/Sports_Female_01', 'Professions/Sports_Male_01',
];
const ANIMS = {
  f_walk: 'all_animations_max_motextr_xy/f_walk_neutral',
  m_walk: 'all_animations_max_motextr_xy/m_walk_neutral',
  f_run: 'all_animations_max_motextr_xy/f_run_neutral',
  m_run: 'all_animations_max_motextr_xy/m_run_neutral',
  f_idle: 'all_animations_max_motextr_static/f_idle_neutral_01',
  m_idle: 'all_animations_max_motextr_static/m_idle_neutral_01',
  f_sit: 'all_animations_max_motextr_static/f_sit_chair_idle_relaxed_01',
  m_sit: 'all_animations_max_motextr_static/m_sit_chair_idle_relaxed_01',
  f_talk: 'all_animations_max_motextr_static/f_gestic_talk_relaxed_01',
  m_talk: 'all_animations_max_motextr_static/m_gestic_talk_relaxed_01',
  f_laugh: 'all_animations_max_motextr_static/f_gestic_laugh_loud',
  m_laugh: 'all_animations_max_motextr_static/m_gestic_laugh_loud',
  f_phone: 'all_animations_max_motextr_xyz/f_cell_phone_talk_01',
  m_phone: 'all_animations_max_motextr_static/m_cell_phone_talk_01',
  f_cheer: 'all_animations_max_motextr_static/f_cheer_01',
  m_cheer: 'all_animations_max_motextr_static/m_cheer_01',
};

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const fbx = (input, out) => execFileSync(FBX2GLTF, ['--binary', '--input', input, '--output', out], { stdio: 'pipe' });
const slugOf = (a) => a.split('/')[1].toLowerCase().replace(/_/g, '-');

async function texture(doc, file, size, alpha) {
  if (!fs.existsSync(file)) return null;
  const img = sharp(file);
  const buf = await (alpha ? img.resize(size, size).png() : img.removeAlpha().resize(size, size).png()).toBuffer();
  return doc.createTexture(path.basename(file)).setImage(buf).setMimeType('image/png');
}

for (const a of AVATARS) {
  if (fs.existsSync(path.join(OUT, `${slugOf(a)}.glb`))) continue; // already built
  const name = a.split('/')[1];
  const dir = path.join(RB, 'Assets/Avatars', a);
  const raw = path.join(TMP, name);
  fbx(path.join(dir, 'Export', `${name}.fbx`), raw);
  const doc = await io.read(raw + '.glb');
  for (const m of doc.getRoot().listMaterials()) {
    const base = path.join(dir, 'Textures', m.getName());
    const opacity = /opacity/i.test(m.getName());
    // sharp cannot read TGA: decode it with the TGA reader below first
    const color = await texture(doc, await tgaToPng(base + '_color.tga'), opacity ? 512 : 1024, opacity);
    const normal = opacity ? null : await texture(doc, await tgaToPng(base + '_normal.tga'), 512, false);
    if (color) m.setBaseColorTexture(color);
    if (normal) m.setNormalTexture(normal);
    m.setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.78).setMetallicFactor(0);
    if (opacity) m.setAlphaMode('MASK').setAlphaCutoff(0.45).setDoubleSided(true);
  }
  // FBX2glTF adds an empty animation from the character file
  for (const an of doc.getRoot().listAnimations()) an.dispose();
  await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82 }), meshopt({ encoder: MeshoptEncoder }));
  const out = path.join(OUT, `${slugOf(a)}.glb`);
  await io.write(out, doc);
  console.log(`${slugOf(a)}.glb ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
}

for (const [key, file] of Object.entries(ANIMS)) {
  if (fs.existsSync(path.join(OUT, 'anim', `${key}.glb`))) continue;
  const raw = path.join(TMP, key);
  fbx(path.join(RB, 'Assets/Animations', `${file}.max.fbx`), raw);
  const doc = await io.read(raw + '.glb');
  const [clip] = doc.getRoot().listAnimations();
  clip.setName(key.slice(2));
  await doc.transform(resample(), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder }));
  const out = path.join(OUT, 'anim', `${key}.glb`);
  await io.write(out, doc);
  console.log(`anim/${key}.glb ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
}

/** TGA → PNG next to it (uncompressed and RLE, 24/32-bit, as Rocketbox ships them). */
async function tgaToPng(file) {
  if (!fs.existsSync(file)) return file;
  const png = path.join(TMP, path.basename(file, '.tga') + '.png');
  if (fs.existsSync(png)) return png;
  const b = fs.readFileSync(file);
  const idLen = b[0];
  const type = b[2];
  const w = b.readUInt16LE(12);
  const h = b.readUInt16LE(14);
  const bpp = b[16] / 8;
  const topDown = (b[17] & 0x20) !== 0;
  const px = Buffer.alloc(w * h * 4);
  let o = 18 + idLen;
  let i = 0;
  const put = (s) => {
    px[i * 4] = b[s + 2];
    px[i * 4 + 1] = b[s + 1];
    px[i * 4 + 2] = b[s];
    px[i * 4 + 3] = bpp === 4 ? b[s + 3] : 255;
    i++;
  };
  if (type === 2) for (; i < w * h; o += bpp) put(o);
  else if (type === 10)
    while (i < w * h) {
      const c = b[o++];
      const n = (c & 0x7f) + 1;
      if (c & 0x80) {
        for (let k = 0; k < n; k++) put(o);
        o += bpp;
      } else for (let k = 0; k < n; k++, o += bpp) put(o);
    }
  else throw new Error(`${file}: TGA type ${type} not handled`);
  let img = sharp(px, { raw: { width: w, height: h, channels: 4 } });
  if (!topDown) img = img.flip();
  await img.png().toFile(png);
  return png;
}
