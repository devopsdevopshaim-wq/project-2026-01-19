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
| `models/people/*.glb`, `models/people/anim/*.glb` | **Microsoft Rocketbox** (github.com/microsoft/Microsoft-Rocketbox): 24 avatars and 6 of its Biped clips (female/male walk, idle, run), converted with FBX2glTF, maps resized to WebP, meshopt-compressed (`scripts/prepare-rocketbox.mjs`) | MIT |
| `models/robot.glb` | three.js examples "RobotExpressive" by Tomás Laulhé (Quaternius style), meshopt-compressed with gltf-transform | CC0 |
| `models/stork.glb`, `models/parrot.glb`, `models/flamingo.glb` | three.js examples (from the "ro.me" project) | Distributed with three.js examples; check the original terms before commercial use |
| `textures/waternormals.jpg` | three.js examples | Distributed with three.js (MIT repository) |
| `hdr/city.exr` | @pmndrs/assets (Poly Haven HDRI) | CC0 |
| `hdr/sky_day.jpg`, `hdr/sky_day_1k.hdr` | Poly Haven "Kloofendal 48d Partly Cloudy (Pure Sky)" by Greg Zaal, 2K HDR downsampled to a 1K HDR (lighting) and a tone-mapped 2K JPG (background) | CC0 |
| `textures/grass_cc0*.jpg` | ambientCG "Grass001" (Color, NormalGL), resized | CC0 |
| `textures/city/office.jpg` | ambientCG "Facade006" (Color), resized | CC0 |
| `textures/city/curtain_wall.jpg` | ambientCG "Facade002" (Color), resized | CC0 |
| `textures/facade/{brick,stone,modern}_{color,normal,rough}.jpg` | ambientCG "Facade018A", "Facade019A", "Facade020A" (Color, NormalGL, Roughness), resized | CC0 |
| `textures/city/night_windows.jpg` | ambientCG "Facade009" (Color, lit windows at night), resized | CC0 |

Procedural (no third-party content): paver, concrete, asphalt and hedge PBR textures (`src/three/world/textures.ts`).
