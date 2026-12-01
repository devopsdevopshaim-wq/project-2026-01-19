/**
 * Prepares a realistic rigged human (Mixamo skeleton) for the campus:
 * drops its own animations (walk/idle/gestures come from the shared Mixamo clips),
 * resizes textures to 1024 px, simplifies the mesh and meshopt-compresses it.
 *   node scripts/prepare-human.mjs <in.glb> <out.glb>
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, simplify, weld, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { PNG } from 'pngjs';

const [, , input, output] = process.argv;
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);
for (const a of doc.getRoot().listAnimations()) a.dispose();
await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.55, error: 0.002 }), dedup(), prune());
// downsample every PNG texture by 2 (box filter) until it is ≤ 1024 px
for (const t of doc.getRoot().listTextures()) {
  if (t.getMimeType() !== 'image/png') continue;
  let png = PNG.sync.read(Buffer.from(t.getImage()));
  while (png.width > 1024) {
    const w = png.width >> 1, h = png.height >> 1;
    const out = new PNG({ width: w, height: h });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) {
      const i = (sx, sy) => png.data[((sy * png.width + sx) << 2) + c];
      out.data[((y * w + x) << 2) + c] = (i(2 * x, 2 * y) + i(2 * x + 1, 2 * y) + i(2 * x, 2 * y + 1) + i(2 * x + 1, 2 * y + 1)) >> 2;
    }
    png = out;
  }
  t.setImage(new Uint8Array(PNG.sync.write(png)));
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(output, doc);
console.log('done');
