# Graph Report - project-2026-01-19  (2026-12-15)

## Corpus Check
- 179 files · ~306,341 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 95 file(s) not represented in the graph (top: .glb 76, .exr 10, (none) 5)
- WARNING: 95 of 279 files seen (34%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 2374 nodes · 5713 edges · 119 communities (94 shown, 25 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 147 edges (avg confidence: 0.84)
- Token cost: 167,653 input · 0 output

## Graph Freshness
- Built from commit: `9d028117`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Toto App Main
- Studio 3D Tour
- Toto Python Tools
- Design App Core
- Studio App Core
- Design Photo Editor
- Campus Neighborhood
- Campus Buildings
- Toto Prediction Engine
- Game UI
- Campus Data Validation
- Campus Health Board
- Studio Furnishing
- Campus Encrypted Digest
- Spec Kit Scripts
- Spec Kit Workflow
- Campus UI Components
- Studio Materials
- Game Audio
- Studio Apartment UI
- Studio 3D Scene Class
- Campus Plaza
- Campus Minimap
- Campus People Agents
- Campus Canvas & Camera
- Campus Page Shell
- Campus Foliage
- Game 3D Assets
- Design Editor
- Campus Dev Dependencies
- Campus Deploy Workflow
- Studio AI (Gemini)
- Studio Room Graph
- Campus Smart Buildings
- Studio Docs & Features
- Toto Check Workflow
- Studio Apartment Model
- Campus Dependencies
- Campus Architecture
- Campus Routes & Lanes
- Game 3D Renderer
- Studio Scene Builder
- Studio Measure & Pointer
- Campus Districts
- Campus Waterfront
- Campus Skyline
- Game Core Logic
- Design Room Planner
- Toto Honest Numbers Spec
- Toto Pages
- Campus TS Config
- Studio Renovation Costs
- Campus Mail Panel
- Game 2D Renderer
- Control Center Spec
- Studio Plan Vision
- Constitution & Campus Docs
- Campus Garden
- Studio Video Export
- Campus Asset Fetch
- Toto Backtest
- Studio Catalog
- Studio Wall Renovation
- Toto Live Scores
- Campus Actions Panel
- Campus Materials
- Campus Birds & Drones
- Game Unit Meshes
- Digest Workflow
- Studio Item Editing
- Toto Basketball
- Game World Builders
- Studio Local Storage
- Campus Next Config
- Campus Digest Publish
- Toto Data Workflow
- Design Print Export
- Toto Team Names
- Campus Visitors
- Workflow Secrets Env
- Workflow Deploy Steps
- Toto E2E Test
- Campus NPM Scripts
- Campus Human Model Prep
- Campus E2E Tests
- Campus Health E2E
- Campus Tree Generator
- Root Page Video Tools
- Studio Inspector
- Campus Animation Retarget
- Toto Smart page (toto/index.html)
- Game Battle 3D
- Campus ESLint Config
- Game Title Screen
- Design 2D Plan
- Toto Model Training
- Campus Floor Interaction
- Game Textures
- Toto Basketball Backtest
- Workflow Schedules
- Design-Studio Bridge
- Campus PostCSS
- Game Service Worker
- Toto Weekly Update
- Graphify Rules
- RTK Rules
- Campus README (קמפוס דיגיטלי)

## God Nodes (most connected - your core abstractions)
1. `Studio` - 72 edges
2. `useCampus` - 70 edges
3. `Tour` - 56 edges
4. `Renderer3D` - 43 edges
5. `react` - 35 edges
6. `three` - 34 edges
7. `Button` - 33 edges
8. `rng()` - 30 edges
9. `esc()` - 28 edges
10. `cn()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` --conceptually_related_to--> `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  studio/design/index.html → .specify/memory/constitution.md
- `Google Fonts runtime stylesheet (Heebo, Playfair Display)` --conceptually_related_to--> `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  studio/index.html → .specify/memory/constitution.md
- `AI rendering with Gemini / Nano Banana (strict mode)` --semantically_similar_to--> `AI render view`  [INFERRED] [semantically similar]
  README.md → studio/index.html
- `Blender 4.x GLB + Cycles script export` --semantically_similar_to--> `Blender export + BlenderMCP view`  [INFERRED] [semantically similar]
  README.md → studio/index.html
- `Floor plan to 3D apartment (browser reading or Gemini)` --semantically_similar_to--> `Plan → apartment view`  [INFERRED] [semantically similar]
  README.md → studio/index.html

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Constitution principles I–V checked by every plan** — _specify_memory_constitution_truth_in_data, _specify_memory_constitution_hebrew_first_accessible_ui, _specify_memory_constitution_static_and_public, _specify_memory_constitution_performance_budget, _specify_memory_constitution_verified_changes [EXTRACTED 1.00]
- **Pages still loading fonts from Google Fonts CDN (vs. principle III)** — game_index_google_fonts_link, studio_design_index_google_fonts_link, studio_index_google_fonts_link, _specify_memory_constitution_static_and_public [INFERRED 0.75]
- **Toto honest-numbers spec to implementation flow** — specs_002_toto_honest_numbers_spec_toto_honest_numbers, specs_002_toto_honest_numbers_plan_plan, specs_002_toto_honest_numbers_tasks_tasks, specs_002_toto_honest_numbers_plan_renderhome, specs_002_toto_honest_numbers_plan_setstatus, specs_002_toto_honest_numbers_plan_toto_e2e, toto_index_toto_smart_page [INFERRED 0.85]

## Communities (119 total, 25 thin omitted)

### Community 0 - "Toto App Main"
Cohesion: 0.07
Nodes (112): accOf(), addEntry(), analysis(), autofill(), autoSaveForm(), badge(), bestPick(), bind() (+104 more)

### Community 1 - "Studio 3D Tour"
Cohesion: 0.06
Nodes (15): alphaBox(), canvasTex(), FINISH, FINISH_HEX, hsl(), modelFor(), MODELS, productOf() (+7 more)

### Community 2 - "Toto Python Tools"
Cohesion: 0.05
Nodes (24): _anchor(), _link_labels(), _main(), replace_section(), SectionCandidate, SectionDiagnostic, SectionReplacementError, validate_section_selector() (+16 more)

### Community 3 - "Design App Core"
Cohesion: 0.09
Nodes (62): applyHero(), bindEvents(), buildForm(), defaultRoomList(), dims(), enterImmersive(), estimate(), exitImmersive() (+54 more)

### Community 4 - "Studio App Core"
Cohesion: 0.06
Nodes (58): availableModels(), ago(), buildPromptForm(), buildRoomUI(), debounce(), download(), downscale(), el() (+50 more)

### Community 5 - "Design Photo Editor"
Cohesion: 0.10
Nodes (51): applyFilter(), assignSelect(), bindStage(), cloneDab(), closeEditor(), composite(), dab(), db() (+43 more)

### Community 6 - "Campus Neighborhood"
Cohesion: 0.08
Nodes (44): forecourtLen(), planterSpots(), Batch(), blockGeometry(), Boulevard(), BOX, CYL, Forecourt() (+36 more)

### Community 7 - "Campus Buildings"
Cohesion: 0.08
Nodes (35): PlacedBuilding, Building(), BuildingInterior(), Room(), HoloSign(), panelMat, setKitOpacity(), Bench() (+27 more)

### Community 8 - "Toto Prediction Engine"
Cohesion: 0.09
Nodes (42): addDays(), addTeam(), DATA, daysBetween(), DB, emptyLeague(), ESPN_DOWN, espnMonth() (+34 more)

### Community 9 - "Game UI"
Cohesion: 0.13
Nodes (42): afterCombat(), attackDialog(), back(), bindInput(), briefing(), buildDialog(), closeModal(), deselect() (+34 more)

### Community 10 - "Campus Data Validation"
Cohesion: 0.09
Nodes (27): errors, ids, warnings, buildings, campusLayout, districtById, floors, ActionDef (+19 more)

### Community 11 - "Campus Health Board"
Cohesion: 0.10
Nodes (34): @radix-ui/react-dialog@^1.3.1, DockItem(), Group, groupOf(), GROUPS, HealthBoard(), ORDER, Row() (+26 more)

### Community 12 - "Studio Furnishing"
Cohesion: 0.07
Nodes (15): buildItem(), bedroom(), dimCache, dims(), dining(), extents(), FURNISH_STYLES, living() (+7 more)

### Community 13 - "Campus Encrypted Digest"
Cohesion: 0.07
Nodes (35): zustand@^5.1.0, copy(), decrypt(), Digest, DigestItem, DigestState, Encrypted, fromGmail() (+27 more)

### Community 14 - "Spec Kit Scripts"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 15 - "Spec Kit Workflow"
Cohesion: 0.05
Nodes (37): args, inputs, integration, spec, speckit_review_plan_verdict, speckit_review_spec_verdict, default, prompt (+29 more)

### Community 16 - "Campus UI Components"
Cohesion: 0.15
Nodes (29): Button, ButtonProps, buttonVariants, Tip(), Card(), Days(), DigestPanel(), Gate() (+21 more)

### Community 17 - "Studio Materials"
Cohesion: 0.15
Nodes (35): brushed(), cache, canvas(), fbm(), fromField(), genArt(), genFabric(), genGarden() (+27 more)

### Community 18 - "Game Audio"
Cohesion: 0.13
Nodes (33): _arp(), battleEnd(), boom(), buy(), capture(), click(), duck(), engine() (+25 more)

### Community 19 - "Studio Apartment UI"
Cohesion: 0.15
Nodes (35): aptStyle(), areaCard(), autosave, buildAptUI(), buildFromRaw(), buildItemList(), buildLightUI(), calibrate() (+27 more)

### Community 21 - "Campus Plaza"
Cohesion: 0.15
Nodes (26): darkMetal, G, Hardscape(), Lawn(), Paths(), pbr(), Plaza(), Pulses() (+18 more)

### Community 22 - "Campus Minimap"
Cohesion: 0.10
Nodes (25): districts, Minimap(), tx(), tz(), buildingById, describe(), FALLBACK, geolocate() (+17 more)

### Community 23 - "Campus People Agents"
Cohesion: 0.08
Nodes (30): districtToWorld(), additiveCache, Agent, angleLerp(), Anim, boulevardRoute(), CLOTHES, CROWD (+22 more)

### Community 24 - "Campus Canvas & Camera"
Cohesion: 0.13
Nodes (25): @react-three/postprocessing@^3.2.2, asset(), CameraRig(), CampusCanvas(), Clock(), RailOffset(), Effects(), skyMaterial() (+17 more)

### Community 25 - "Campus Page Shell"
Cohesion: 0.18
Nodes (22): Page(), TooltipProvider, isSleepyHost(), BuildingPanel(), CampusApp(), CampusCanvas, useKeyboard(), WebGLCheck() (+14 more)

### Community 26 - "Campus Foliage"
Cohesion: 0.14
Nodes (28): applyWind(), bakedGeometry(), Bed, depthFor(), FlowerBeds(), Foliage(), GrassTufts(), Hedges() (+20 more)

### Community 27 - "Game 3D Assets"
Cohesion: 0.07
Nodes (13): ASSETS, BUILD, BUILDINGS, GEO, MATS, poseArms(), prepUnit(), PROTO (+5 more)

### Community 28 - "Design Editor"
Cohesion: 0.16
Nodes (29): actionsHtml(), add(), apply(), bounds(), briefKey(), chaise(), choose(), commit() (+21 more)

### Community 29 - "Campus Dev Dependencies"
Cohesion: 0.10
Nodes (28): devDependencies, @dgreenheck/ez-tree@^1.1.0, esbuild@^0.25.12, eslint@^9.39.5, eslint-config-next@^15.5.29, @gltf-transform/cli@^4.5.1, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5 (+20 more)

### Community 30 - "Campus Deploy Workflow"
Cohesion: 0.07
Nodes (27): concurrency, cancel-in-progress, group, runs-on, steps, timeout-minutes, BASE_PATH, NEXT_TELEMETRY_DISABLED (+19 more)

### Community 31 - "Studio AI (Gemini)"
Cohesion: 0.18
Nodes (24): AIError, analyzePlan(), BLOCKED, call(), dataURLtoPart(), discoverModels(), fallbackModel(), generateImage() (+16 more)

### Community 32 - "Studio Room Graph"
Cohesion: 0.18
Nodes (21): roomAt(), roomGraph(), roomRect(), furnishApartment(), apartmentTour(), apply(), area(), byId() (+13 more)

### Community 33 - "Campus Smart Buildings"
Cohesion: 0.14
Nodes (22): levelY(), topY(), canEmbed(), Batch(), Body(), Item, Labels(), Lift() (+14 more)

### Community 34 - "Studio Docs & Features"
Cohesion: 0.11
Nodes (25): ARCHI Studio – interior design, 3D and AI renders, Blender 4.x GLB + Cycles script export, Floor plan to 3D apartment (browser reading or Gemini), AI rendering with Gemini / Nano Banana (strict mode), Render file naming <style>-<room>.jpg, 'לסטודיו ולשיפוץ' open-in-ARCHI button (bridge.js), Furniture catalog dialog, Google Fonts runtime stylesheet (IBM Plex Sans Hebrew) (+17 more)

### Community 35 - "Toto Check Workflow"
Cohesion: 0.08
Nodes (23): runs-on, steps, timeout-minutes, jobs, e2e, name, on, pull_request (+15 more)

### Community 36 - "Studio Apartment Model"
Cohesion: 0.13
Nodes (21): clamp(), describePlan(), ensureConnected(), HOME_UNDERLAY, homePlan(), nid(), normalizePlan(), OPENING_KINDS (+13 more)

### Community 37 - "Campus Dependencies"
Cohesion: 0.09
Nodes (23): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, cmdk@^1.1.1, framer-motion@^14.14.0, gsap@^3.15.1, lucide-react@^1.85.0, postprocessing@^6.39.6 (+15 more)

### Community 38 - "Campus Architecture"
Cohesion: 0.21
Nodes (21): Antenna(), Architecture(), Arena(), Bushes(), Cantilever(), DataCenter(), DesignProps, Dish() (+13 more)

### Community 39 - "Campus Routes & Lanes"
Cohesion: 0.13
Nodes (21): LaneDashes(), campusRoute(), pt(), People(), useGroups(), Batch(), Benches(), BOX (+13 more)

### Community 41 - "Studio Scene Builder"
Cohesion: 0.09
Nodes (6): bounds(), buildApartment(), openingMeshes(), NO_COLLIDE, QUALITY, TUCK()

### Community 43 - "Campus Districts"
Cohesion: 0.12
Nodes (18): angleOf(), BOULEVARD, DB, District, FacadeStyle, inDistrict(), names, onBoulevard() (+10 more)

### Community 44 - "Campus Waterfront"
Cohesion: 0.15
Nodes (20): PIER, shorePoint(), Batch(), Boat(), boatMat, fadeRing(), Flag(), Furniture() (+12 more)

### Community 45 - "Campus Skyline"
Cohesion: 0.16
Nodes (19): rng(), CITY_TEX, facadeMaterial(), groundGeometry(), groundTexture(), keepOffLake(), Lot, lots() (+11 more)

### Community 46 - "Game Core Logic"
Cohesion: 0.13
Nodes (14): ach(), addXP(), allUnlocked(), cd(), countryUnlocked(), has(), level(), levelProgress() (+6 more)

### Community 47 - "Design Room Planner"
Cohesion: 0.18
Nodes (17): cleanRooms(), footprint(), normalize(), overlap(), planHome(), add(), addC(), check() (+9 more)

### Community 48 - "Toto Honest Numbers Spec"
Cohesion: 0.20
Nodes (13): Constitution Check requirement for every plan, Status states: תקין / תקלה / השרת ענה / לא זמין / לא מחובר, Time-weighted Poisson (Dixon-Coles) model with H2H correction, US1: Honest status for every site, Requirements checklist 002, Implementation plan 002: Toto honest numbers, app.js renderHome() real-log KPIs, app.js setStatus() stale/bundled-copy warning (+5 more)

### Community 49 - "Toto Pages"
Cohesion: 0.21
Nodes (18): bindPages(), BSK_ORDER, bskCard(), bskEntryProbs(), bskEntryResolve(), bskOutcome(), bskTeam(), bskUpcoming() (+10 more)

### Community 50 - "Campus TS Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 51 - "Studio Renovation Costs"
Cohesion: 0.19
Nodes (18): costOpts(), nis(), nisR(), renderCosts(), renoNow(), checkedDates(), dataReady(), entryFor() (+10 more)

### Community 52 - "Campus Mail Panel"
Cohesion: 0.30
Nodes (16): Bars(), CalendarView(), Card(), day(), DriveView(), FileList(), hour(), MailPanel() (+8 more)

### Community 53 - "Game 2D Renderer"
Cohesion: 0.20
Nodes (15): addFx(), boom(), clampCam(), constructor(), drawBadges(), drawBorders(), drawFx(), frame() (+7 more)

### Community 54 - "Control Center Spec"
Cohesion: 0.20
Nodes (13): Systems status board (#/health), Spec quality checklist 001, CameraRig.tsx reduced-motion duration, HealthBoard.tsx Radix dialog, Implementation plan 001: Systems Control Center, campus/src/lib/status.ts (rewrite with real codes, queue), useStatusStore zustand store (60 s reuse, 6-check queue), Check result entity (+5 more)

### Community 55 - "Studio Plan Vision"
Cohesion: 0.24
Nodes (14): buildLocal(), analyse(), clusters(), components(), edt(), gray(), maxRect(), otsu() (+6 more)

### Community 56 - "Constitution & Campus Docs"
Cohesion: 0.22
Nodes (7): Project Constitution v1.0.0, Spec Kit workflow (specify, plan, tasks, implement), Campus Playwright e2e (scripts/e2e.cjs, e2e-health.cjs), campusData.ts building/room config, Quality tiers and PerformanceMonitor (economy on phones), toto/tools/e2e.cjs Playwright check with routed hosts, US5: Playwright change gate on toto/

### Community 57 - "Campus Garden"
Cohesion: 0.17
Nodes (12): Batch(), BLOOM, BLOOM_COLORS, Board(), BOX, CYL, Garden(), M (+4 more)

### Community 58 - "Studio Video Export"
Cohesion: 0.23
Nodes (15): nearestRatio(), busy(), ease(), kenBurns(), pickMime(), recordCanvas(), recordTour(), retryNote() (+7 more)

### Community 59 - "Campus Asset Fetch"
Cohesion: 0.18
Nodes (6): copy(), EZ, models, pub(), root, out

### Community 60 - "Toto Backtest"
Cohesion: 0.16
Nodes (9): ctx, fs, vm, ctx, fs, vm, ctx, fs (+1 more)

### Community 61 - "Studio Catalog"
Cohesion: 0.24
Nodes (8): B(), C(), CATALOG, CATALOG_CATS, curvedSofa(), mesh(), P(), worldUV()

### Community 62 - "Studio Wall Renovation"
Cohesion: 0.21
Nodes (13): breakWall(), canBreak(), isSafeRoom(), near(), onSeg(), onSegRemoved(), RENO_DEFAULTS, renoEstimate() (+5 more)

### Community 63 - "Toto Live Scores"
Cohesion: 0.27
Nodes (13): bindLiveDock(), feedLiveIntoLeagues(), fetchLive(), formPicksFor(), groupBy(), LIVE, LIVE_SOURCES, liveLeagueOf() (+5 more)

### Community 64 - "Campus Actions Panel"
Cohesion: 0.35
Nodes (11): ActionView(), Card(), Embed(), JsonMetrics(), NotConfigured(), OpenUrl(), Phase, Status() (+3 more)

### Community 65 - "Campus Materials"
Cohesion: 0.26
Nodes (12): beamCache, BuildingKit, canvas(), concreteMaps(), createKit(), groundTextures(), interiorMaterial(), plazaTextures() (+4 more)

### Community 66 - "Campus Birds & Drones"
Cohesion: 0.21
Nodes (11): Bird(), BIRDS, Drone(), droneMat, Life(), Pod(), podMat, Shelter() (+3 more)

### Community 67 - "Game Unit Meshes"
Cohesion: 0.27
Nodes (6): fromAsset(), geo(), makeUnit(), mats(), mesh(), soldier()

### Community 68 - "Digest Workflow"
Cohesion: 0.15
Nodes (12): concurrency, cancel-in-progress, group, jobs, publish, name, on, workflow_dispatch (+4 more)

### Community 69 - "Studio Item Editing"
Cohesion: 0.38
Nodes (3): clamp(), newId(), passive()

### Community 70 - "Toto Basketball"
Cohesion: 0.24
Nodes (11): BSK, BSK_HE, BSK_LEAGUES, BSK_STOP, bskFit(), bskHe(), bskKey(), bskPredict() (+3 more)

### Community 72 - "Studio Local Storage"
Cohesion: 0.29
Nodes (11): db(), galleryDelete(), galleryList(), kvGet(), kvSet(), migrate(), persistStorage(), projectDelete() (+3 more)

### Community 73 - "Campus Next Config"
Cohesion: 0.18
Nodes (7): nextConfig, @fontsource/heebo@^5.3.0, next@^15.5.29, metadata, viewport, @fontsource/heebo, next

### Community 74 - "Campus Digest Publish"
Cohesion: 0.20
Nodes (7): b64url(), cipher, enc, htmlOf(), iv, q, salt

### Community 75 - "Toto Data Workflow"
Cohesion: 0.18
Nodes (10): concurrency, cancel-in-progress, group, jobs, update, name, permissions, contents (+2 more)

### Community 76 - "Design Print Export"
Cohesion: 0.35
Nodes (9): blobToData(), budgetTable(), build(), doFile(), doPrint(), planSvg(), selection(), siteHost() (+1 more)

### Community 77 - "Toto Team Names"
Cohesion: 0.24
Nodes (10): ALIAS, DISC, GENERIC, HE, HE_KEYS, heName(), keySimilarity(), STOP (+2 more)

### Community 78 - "Campus Visitors"
Cohesion: 0.29
Nodes (9): ease(), Visitor(), humanFor(), measureGait(), Sitter(), Strider(), Talker(), useAnimSwitch() (+1 more)

### Community 79 - "Workflow Secrets Env"
Cohesion: 0.20
Nodes (10): DIGEST_PASSPHRASE, MATON_API_KEY, steps, env, name, run, uses, with (+2 more)

### Community 80 - "Workflow Deploy Steps"
Cohesion: 0.20
Nodes (10): PREV_DIRS, env, name, run, uses, with, working-directory, steps (+2 more)

### Community 81 - "Toto E2E Test"
Cohesion: 0.22
Nodes (8): { chromium }, DATA, fs, nowIL(), open(), path, ROOT, TYPES

### Community 82 - "Campus NPM Scripts"
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, prebuild, start, sync, typecheck (+1 more)

### Community 83 - "Campus Human Model Prep"
Cohesion: 0.25
Nodes (3): pngjs@^7.0.0, io, pngjs

### Community 84 - "Campus E2E Tests"
Cohesion: 0.25
Nodes (3): ARGS, { chromium, devices }, { chromium }

### Community 85 - "Campus Health E2E"
Cohesion: 0.25
Nodes (6): ARGS, { chromium }, fs, OUT, path, TYPES

### Community 86 - "Campus Tree Generator"
Cohesion: 0.25
Nodes (6): { chromium }, { join }, root, { spawn, execFileSync }, VARIANTS, { writeFileSync, unlinkSync }

### Community 87 - "Root Page Video Tools"
Cohesion: 0.54
Nodes (7): addToFileList(), createSampleVideo(), downloadAgain(), downloadDirect(), formatFileSize(), showStatus(), Direct video downloader page (root index.html)

### Community 88 - "Studio Inspector"
Cohesion: 0.54
Nodes (8): buildMaterials(), currentMatId(), onSelect(), renderInspector(), slotName(), surfName(), updateMatHint(), getItemDef()

### Community 89 - "Campus Animation Retarget"
Cohesion: 0.29
Nodes (3): clipsForModel(), retargetWorld(), withAdditiveGestures()

### Community 90 - "Toto Smart page (toto/index.html)"
Cohesion: 0.18
Nodes (11): Google Fonts runtime stylesheet (Rubik, Secular One), Neon Warfront game page (game/index.html), three.js importmap (vendor/three.module.min.js), Site apps nav (links to toto/ and game/), Neon Warfront – turn-based territory strategy game, US4: Accessible game sheet dialog, US3: Self-hosted fonts, no third-party host, Game sheet dialog (#sheet, aria-modal) (+3 more)

### Community 93 - "Game Title Screen"
Cohesion: 0.47
Nodes (3): init(), spawn(), wake()

### Community 94 - "Design 2D Plan"
Cohesion: 0.80
Nodes (5): dim(), drawItem(), drawWall(), el(), render()

### Community 95 - "Toto Model Training"
Cohesion: 0.33
Nodes (5): ctx, DIR, fs, path, vm

### Community 96 - "Campus Floor Interaction"
Cohesion: 0.60
Nodes (4): FloorInteraction(), blocked(), onClick(), onMove()

### Community 98 - "Toto Basketball Backtest"
Cohesion: 0.40
Nodes (4): ctx, fs, path, vm

### Community 99 - "Workflow Schedules"
Cohesion: 0.50
Nodes (4): on, schedule, workflow_dispatch, cron

### Community 118 - "Campus README (קמפוס דיגיטלי)"
Cohesion: 0.24
Nodes (11): campus-deploy.yml GitHub Actions workflow, Campus README (קמפוס דיגיטלי), Living world (trees, people, water, day/night), npm run sync from devops-hub/portfolio/projects.json, SPIDER tower – one floor per portfolio site, npm run validate pre-build check, Digital Campus – 3D management system, Locked weekly predictions (toto/data/frozen/) (+3 more)

## Ambiguous Edges - Review These
- `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  studio/design/index.html · relation: conceptually_related_to
- `Google Fonts runtime stylesheet (Heebo, Playfair Display)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  studio/index.html · relation: conceptually_related_to
- `Principle III: Static and Public (no CDN, no secrets)` → `Google Fonts runtime stylesheet (Rubik, Secular One)`  [AMBIGUOUS]
  game/index.html · relation: conceptually_related_to

## Knowledge Gaps
- **19 isolated node(s):** `graphify knowledge-graph usage rules`, `rtk condensed command output`, `Hero brief form (area, rooms, home type)`, `Realistic photo via three-gpu-pathtracer`, `Print / PDF dialog` (+14 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 639 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **25 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Campus Buildings` to `Studio 3D Tour`, `Studio App Core`, `Campus Neighborhood`, `Studio Furnishing`, `Studio Materials`, `Campus Plaza`, `Campus Minimap`, `Campus People Agents`, `Campus Canvas & Camera`, `Campus Foliage`, `Game 3D Assets`, `Campus Dev Dependencies`, `Studio Room Graph`, `Campus Smart Buildings`, `Studio Apartment Model`, `Campus Dependencies`, `Campus Architecture`, `Campus Routes & Lanes`, `Studio Scene Builder`, `Campus Waterfront`, `Campus Skyline`, `Campus Garden`, `Studio Catalog`, `Campus Materials`, `Campus Birds & Drones`?**
  _High betweenness centrality (0.211) - this node is a cross-community bridge._
- **What connects `graphify knowledge-graph usage rules`, `rtk condensed command output`, `Hero brief form (area, rooms, home type)` to the rest of the system?**
  _19 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Toto App Main` be split into smaller, more focused modules?**
  _Cohesion score 0.06575133485888635 - nodes in this community are weakly interconnected._
- **Why does `Studio` connect `Studio 3D Scene Class` to `Studio Room Graph`, `Studio App Core`, `Studio Item Editing`, `Studio Scene Builder`, `Studio Measure & Pointer`, `Studio Apartment UI`, `Studio Catalog`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `Studio 3D Tour` be split into smaller, more focused modules?**
  _Cohesion score 0.06164383561643835 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Google Fonts runtime stylesheet (Heebo, Playfair Display)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._