/**
 * Packs what Blender made for the neighbourhood pool into public/models/pool/:
 *   clips.glb   the pool motions (blender/pool_clips.py), limbs only
 *   pool.glb    the pool (blender/pool_scene.py): arch, furniture, bulbs
 * The baked light goes to WebP with blender/pool_textures.py.
 * Usage: node scripts/prepare-pool.mjs <scratch with node_modules, as in prepare-rocketbox> <pool_raw.glb> <pool_raw_scene.glb>
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const [, , SCRATCH, CLIPS, SCENE] = process.argv;
const require = createRequire(path.join(SCRATCH, 'package.json'));
const { NodeIO } = require('@gltf-transform/core');
const { ALL_EXTENSIONS } = require('@gltf-transform/extensions');
const { meshopt, prune, resample, weld } = require('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder } = require('meshoptimizer');
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../public/models/pool');
fs.mkdirSync(OUT, { recursive: true });

const save = async (doc, name, level) => {
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level }));
  await io.write(path.join(OUT, name), doc);
  console.log(name, (fs.statSync(path.join(OUT, name)).size / 1024).toFixed(0), 'KB');
};

const clips = await io.read(CLIPS);
// bones the clips do not move (fingers, face) keep the avatar's own pose; the page moves the whole body
const MOVED = /^Bip01 (Spine\d?|Neck|Head|[LR] (Clavicle|UpperArm|Forearm|Hand|Thigh|Calf|Foot))$/;
for (const a of clips.getRoot().listAnimations())
  for (const c of a.listChannels()) if (c.getTargetPath() !== 'rotation' || !MOVED.test(c.getTargetNode()?.getName() ?? '')) c.dispose();
await clips.transform(resample(), prune({ keepLeaves: true }));
await save(clips, 'clips.glb', 'medium');

const scene = await io.read(SCENE);
for (const m of scene.getRoot().listMeshes()) for (const p of m.listPrimitives()) if (m.getName() !== 'bulbs') p.setAttribute('NORMAL', null);
await scene.transform(weld(), prune({ keepAttributes: true }));
await save(scene, 'pool.glb', 'medium');
