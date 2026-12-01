/**
 * One-time asset setup. Everything ends up in public/ and is committed, so the
 * campus has zero runtime CDN dependencies. Re-run only to refresh assets:
 *   node scripts/fetch-assets.mjs && node scripts/generate-trees.cjs
 *
 * Sources and licenses are listed in public/ASSETS.md.
 */
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = (p) => join(root, 'public', p);
const THREE_EX = 'https://raw.githubusercontent.com/mrdoob/three.js/r170/examples';
const EZ = join(root, 'node_modules/@dgreenheck/ez-tree/src');

async function download(url, dest) {
  mkdirSync(dirname(dest), { recursive: true });
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  console.log('↓', url.replace(THREE_EX, 'three.js/examples'));
}
function copy(src, dest) {
  mkdirSync(dirname(pub(dest)), { recursive: true });
  copyFileSync(join(EZ, src), pub(dest));
  console.log('⧉', src);
}
/** Meshopt-compress geometry (decoder ships with three-stdlib, no CDN). Textures are kept. */
function optimize(file) {
  const bin = join(root, 'node_modules/.bin/gltf-transform');
  execFileSync(bin, ['meshopt', file, file, '--level', 'medium'], { stdio: 'inherit' });
}

const models = {
  'models/xbot.glb': `${THREE_EX}/models/gltf/Xbot.glb`,
  'models/soldier.glb': `${THREE_EX}/models/gltf/Soldier.glb`,
  'models/michelle.glb': `${THREE_EX}/models/gltf/Michelle.glb`,
  'models/stork.glb': `${THREE_EX}/models/gltf/Stork.glb`,
  'models/parrot.glb': `${THREE_EX}/models/gltf/Parrot.glb`,
  'models/flamingo.glb': `${THREE_EX}/models/gltf/Flamingo.glb`,
};
for (const [dest, url] of Object.entries(models)) {
  if (!existsSync(pub(dest))) {
    await download(url, pub(dest));
    if (dest.includes('xbot')) {
      // ~49k → ~22k triangles: plenty for people seen at campus distance.
      execFileSync(join(root, 'node_modules/.bin/gltf-transform'), ['simplify', pub(dest), pub(dest), '--ratio', '0.45', '--error', '0.002'], { stdio: 'inherit' });
    }
    if (dest.includes('xbot') || dest.includes('soldier')) optimize(pub(dest));
    if (dest.includes('michelle')) execFileSync('node', [join(root, 'scripts/prepare-human.mjs'), pub(dest), pub(dest)], { stdio: 'inherit' });
  }
}
if (!existsSync(pub('textures/waternormals.jpg'))) await download(`${THREE_EX}/textures/waternormals.jpg`, pub('textures/waternormals.jpg'));

for (const t of ['oak', 'birch', 'pine']) {
  for (const k of ['color', 'normal', 'roughness']) copy(`lib/assets/bark/${t}_${k}_1k.jpg`, `textures/bark/${t}_${k}.jpg`);
}
for (const l of ['oak', 'ash', 'aspen', 'pine']) copy(`lib/assets/leaves/${l}_color.png`, `textures/leaves/${l}.png`);
copy('app/public/grass.jpg', 'textures/grass.jpg');
copy('app/public/dirt_normal.jpg', 'textures/dirt_normal.jpg');
for (const f of ['flower_blue', 'flower_white', 'flower_yellow', 'grass']) copy(`app/public/${f}.glb`, `models/${f}.glb`);
console.log('done');
