# Third-party assets

All assets are self-hosted in this folder; the campus makes no runtime CDN requests.
Regenerate with `node scripts/fetch-assets.mjs && node scripts/generate-trees.cjs`.

| Files | Source | License / terms |
| --- | --- | --- |
| `models/trees.glb` | Generated with **ez-tree** by Daniel Greenheck (github.com/dgreenheck/ez-tree), geometry only | MIT |
| `textures/bark/oak_*` | Poly Haven "bark_brown_02" (via ez-tree) | CC0 |
| `textures/bark/birch_*`, `textures/bark/pine_*` | TextureCan (via ez-tree) | Free for personal and commercial use (TextureCan terms) |
| `textures/leaves/*`, `textures/grass.jpg`, `textures/dirt_normal.jpg`, `models/flower_*.glb`, `models/grass.glb` | ez-tree repository | MIT (package license) |
| `models/xbot.glb`, `models/soldier.glb` | three.js examples (`examples/models/gltf`), originally Mixamo characters/animations; simplified + meshopt-compressed here | Distributed with three.js; Mixamo content is royalty-free to use in projects but Adobe's terms do not allow redistributing the raw files on their own. **Check before commercial use.** |
| `models/stork.glb`, `models/parrot.glb`, `models/flamingo.glb` | three.js examples (from the "ro.me" project) | Distributed with three.js examples; check the original terms before commercial use |
| `textures/waternormals.jpg` | three.js examples | Distributed with three.js (MIT repository) |
| `hdr/city.exr` | @pmndrs/assets (Poly Haven HDRI) | CC0 |

Procedural (no third-party content): paver, concrete, asphalt and hedge PBR textures (`src/three/world/textures.ts`).
