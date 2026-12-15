# Graph Report - project-2026-01-19  (2026-12-15)

## Corpus Check
- 183 files · ~311,381 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 95 file(s) not represented in the graph (top: .glb 76, .exr 10, (none) 5)
- WARNING: 95 of 283 files seen (34%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 2438 nodes · 5854 edges · 109 communities (86 shown, 23 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 149 edges (avg confidence: 0.84)
- Token cost: 167,653 input · 0 output

## Graph Freshness
- Built from commit: `1129a195`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Toto App Main
- Studio 3D Tour
- markdown_sections.py
- Design App Core
- runRender
- Design Photo Editor
- Neighborhood.tsx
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
- Studio
- Campus Plaza
- Campus Minimap
- People.tsx
- CampusCanvas.tsx
- Campus Page Shell
- Campus Foliage
- Game 3D Assets
- Design Editor
- Campus Dev Dependencies
- Campus Deploy Workflow
- Studio AI (Gemini)
- Studio Room Graph
- site.ts
- Studio Docs & Features
- Toto Check Workflow
- apartment.js
- Campus Dependencies
- Campus Architecture
- Campus Routes & Lanes
- Game 3D Renderer
- Studio Scene Builder
- SmartBuilding.tsx
- TopBar.tsx
- tsdb.py
- Waterfront.tsx
- Game Core Logic
- Design Room Planner
- Toto Honest Numbers Spec
- graph_changes.py
- Campus TS Config
- Studio Renovation Costs
- build_data.py
- Game 2D Renderer
- Control Center Spec
- Studio Plan Vision
- Constitution & Campus Docs
- graph-update.yml
- get
- fetch-assets.mjs
- train.js
- pages.js
- materials.ts
- Toto Live Scores
- Campus Actions Panel
- Props.tsx
- floors.ts
- Game Unit Meshes
- Digest Workflow
- reno.js
- Toto Basketball
- Game World Builders
- studio/js/app.js
- Campus Next Config
- Campus Digest Publish
- Toto Data Workflow
- Design Print Export
- Toto Team Names
- tailwind-merge
- Workflow Deploy Steps
- Toto E2E Test
- Campus NPM Scripts
- Campus Human Model Prep
- Root Page Video Tools
- Studio Inspector
- Toto Smart page (toto/index.html)
- Game Battle 3D
- Game Title Screen
- Design 2D Plan
- Game Textures
- Design-Studio Bridge
- Campus PostCSS
- Game Service Worker
- Toto Weekly Update
- Graphify Rules
- RTK Rules
- Campus README (קמפוס דיגיטלי)

## God Nodes (most connected - your core abstractions)
1. `useCampus` - 76 edges
2. `Studio` - 72 edges
3. `Tour` - 56 edges
4. `Renderer3D` - 43 edges
5. `react` - 37 edges
6. `three` - 36 edges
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

## Communities (109 total, 23 thin omitted)

### Community 0 - "Toto App Main"
Cohesion: 0.07
Nodes (112): accOf(), addEntry(), analysis(), autofill(), autoSaveForm(), badge(), bestPick(), bind() (+104 more)

### Community 1 - "Studio 3D Tour"
Cohesion: 0.06
Nodes (15): alphaBox(), canvasTex(), FINISH, FINISH_HEX, hsl(), modelFor(), MODELS, productOf() (+7 more)

### Community 2 - "markdown_sections.py"
Cohesion: 0.15
Nodes (8): _anchor(), _link_labels(), _main(), replace_section(), SectionCandidate, SectionDiagnostic, SectionReplacementError, validate_section_selector()

### Community 3 - "Design App Core"
Cohesion: 0.09
Nodes (62): applyHero(), bindEvents(), buildForm(), defaultRoomList(), dims(), enterImmersive(), estimate(), exitImmersive() (+54 more)

### Community 4 - "runRender"
Cohesion: 0.28
Nodes (13): nearestRatio(), buildLocal(), busy(), ease(), kenBurns(), pickMime(), recordCanvas(), recordTour() (+5 more)

### Community 5 - "Design Photo Editor"
Cohesion: 0.14
Nodes (32): applyFilter(), bindStage(), cloneDab(), composite(), dab(), db(), del(), dilate() (+24 more)

### Community 6 - "Neighborhood.tsx"
Cohesion: 0.13
Nodes (22): forecourtLen(), planterSpots(), Batch(), blockGeometry(), Boulevard(), BOX, CYL, Forecourt() (+14 more)

### Community 7 - "Campus Buildings"
Cohesion: 0.07
Nodes (39): BuildingInterior(), Room(), Bench(), Chairs(), ChartWall(), Desk(), HoloTable(), Monitor() (+31 more)

### Community 8 - "Toto Prediction Engine"
Cohesion: 0.09
Nodes (42): addDays(), addTeam(), DATA, daysBetween(), DB, emptyLeague(), ESPN_DOWN, espnMonth() (+34 more)

### Community 9 - "Game UI"
Cohesion: 0.13
Nodes (42): afterCombat(), attackDialog(), back(), bindInput(), briefing(), buildDialog(), closeModal(), deselect() (+34 more)

### Community 10 - "Campus Data Validation"
Cohesion: 0.09
Nodes (26): errors, ids, warnings, buildings, campusLayout, ActionDef, Archetype, BuildingDef (+18 more)

### Community 11 - "Campus Health Board"
Cohesion: 0.09
Nodes (36): Status(), DockItem(), Group, groupOf(), GROUPS, HealthBoard(), ORDER, Row() (+28 more)

### Community 12 - "Studio Furnishing"
Cohesion: 0.07
Nodes (15): buildItem(), bedroom(), dimCache, dims(), dining(), extents(), FURNISH_STYLES, living() (+7 more)

### Community 13 - "Campus Encrypted Digest"
Cohesion: 0.11
Nodes (34): Bars(), CalendarView(), Card(), day(), DriveView(), FileList(), hour(), MailPanel() (+26 more)

### Community 14 - "Spec Kit Scripts"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 15 - "Spec Kit Workflow"
Cohesion: 0.05
Nodes (37): args, inputs, integration, spec, speckit_review_plan_verdict, speckit_review_spec_verdict, default, prompt (+29 more)

### Community 16 - "Campus UI Components"
Cohesion: 0.11
Nodes (26): Card(), Days(), DigestPanel(), Gate(), Items(), Open(), PhoneLink(), copy() (+18 more)

### Community 17 - "Studio Materials"
Cohesion: 0.16
Nodes (33): brushed(), cache, canvas(), fbm(), fromField(), genArt(), genFabric(), genGarden() (+25 more)

### Community 18 - "Game Audio"
Cohesion: 0.13
Nodes (33): _arp(), battleEnd(), boom(), buy(), capture(), click(), duck(), engine() (+25 more)

### Community 19 - "Studio Apartment UI"
Cohesion: 0.14
Nodes (35): aptStyle(), areaCard(), buildAptUI(), buildFromRaw(), buildItemList(), buildRoomUI(), calibrate(), debounce() (+27 more)

### Community 20 - "Studio"
Cohesion: 0.08
Nodes (4): clamp(), newId(), passive(), Studio

### Community 21 - "Campus Plaza"
Cohesion: 0.15
Nodes (26): darkMetal, G, Hardscape(), Lawn(), Paths(), pbr(), Plaza(), Pulses() (+18 more)

### Community 22 - "Campus Minimap"
Cohesion: 0.19
Nodes (14): describe(), FALLBACK, geolocate(), hhmm(), LiveInfo, placeName(), savedLoc(), saveLoc() (+6 more)

### Community 23 - "People.tsx"
Cohesion: 0.07
Nodes (37): additiveCache, Agent, angleLerp(), Anim, clipsForModel(), CLOTHES, CROWD, gaitCache (+29 more)

### Community 24 - "CampusCanvas.tsx"
Cohesion: 0.09
Nodes (38): asset(), CameraRig(), CampusCanvas(), Clock(), RailOffset(), FACADE_FILES, FacadeNight(), NIGHT (+30 more)

### Community 25 - "Campus Page Shell"
Cohesion: 0.15
Nodes (27): Page(), TooltipProvider, districts, canEmbed(), isSleepyHost(), BuildingPanel(), CampusApp(), CampusCanvas (+19 more)

### Community 26 - "Campus Foliage"
Cohesion: 0.14
Nodes (29): districtToWorld(), applyWind(), bakedGeometry(), Bed, depthFor(), FlowerBeds(), Foliage(), GrassTufts() (+21 more)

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
Cohesion: 0.14
Nodes (30): AIError, analyzePlan(), availableModels(), BLOCKED, call(), dataURLtoPart(), discoverModels(), fallbackModel() (+22 more)

### Community 32 - "Studio Room Graph"
Cohesion: 0.21
Nodes (20): roomAt(), roomGraph(), roomRect(), furnishApartment(), apartmentTour(), apply(), area(), byId() (+12 more)

### Community 33 - "site.ts"
Cohesion: 0.09
Nodes (38): inDistrict(), onBoulevard(), Block, BLOCKS, CONNECTOR_W, connectorEnd(), CONNECTORS, inAmenity() (+30 more)

### Community 34 - "Studio Docs & Features"
Cohesion: 0.11
Nodes (25): ARCHI Studio – interior design, 3D and AI renders, Blender 4.x GLB + Cycles script export, Floor plan to 3D apartment (browser reading or Gemini), AI rendering with Gemini / Nano Banana (strict mode), Render file naming <style>-<room>.jpg, 'לסטודיו ולשיפוץ' open-in-ARCHI button (bridge.js), Furniture catalog dialog, Google Fonts runtime stylesheet (IBM Plex Sans Hebrew) (+17 more)

### Community 35 - "Toto Check Workflow"
Cohesion: 0.08
Nodes (23): runs-on, steps, timeout-minutes, jobs, e2e, name, on, pull_request (+15 more)

### Community 36 - "apartment.js"
Cohesion: 0.09
Nodes (31): bounds(), buildApartment(), clamp(), describePlan(), ensureConnected(), HOME_UNDERLAY, homePlan(), nid() (+23 more)

### Community 37 - "Campus Dependencies"
Cohesion: 0.08
Nodes (24): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, cmdk@^1.1.1, framer-motion@^14.14.0, gsap@^3.15.1, lucide-react@^1.85.0, postprocessing@^6.39.6 (+16 more)

### Community 38 - "Campus Architecture"
Cohesion: 0.18
Nodes (23): Antenna(), Architecture(), Arena(), Bushes(), Cantilever(), DataCenter(), DesignProps, Dish() (+15 more)

### Community 39 - "Campus Routes & Lanes"
Cohesion: 0.16
Nodes (16): LaneDashes(), Bird(), BIRDS, Drone(), droneMat, Life(), Pod(), podMat (+8 more)

### Community 41 - "Studio Scene Builder"
Cohesion: 0.08
Nodes (8): blenderScript(), hexToRGB(), cm(), isShown(), LIGHTING, NO_COLLIDE, QUALITY, TUCK()

### Community 42 - "SmartBuilding.tsx"
Cohesion: 0.06
Nodes (56): angleOf(), BOULEVARD, DB, District, FacadeStyle, levelY(), names, STYLES (+48 more)

### Community 43 - "TopBar.tsx"
Cohesion: 0.25
Nodes (17): Button, ButtonProps, buttonVariants, Tip(), Item(), SidePanel(), Stat(), Compass() (+9 more)

### Community 44 - "tsdb.py"
Cohesion: 0.11
Nodes (10): add(), get(), prev_bsk(), call(), current_rounds(), fetch_rounds(), merge(), prev_paths() (+2 more)

### Community 45 - "Waterfront.tsx"
Cohesion: 0.15
Nodes (24): boulevardRoute(), promenadeRoute(), useWalkers(), shorePoint(), rng(), Batch(), Boat(), boatMat (+16 more)

### Community 46 - "Game Core Logic"
Cohesion: 0.13
Nodes (14): ach(), addXP(), allUnlocked(), cd(), countryUnlocked(), has(), level(), levelProgress() (+6 more)

### Community 47 - "Design Room Planner"
Cohesion: 0.18
Nodes (17): cleanRooms(), footprint(), normalize(), overlap(), planHome(), add(), addC(), check() (+9 more)

### Community 48 - "Toto Honest Numbers Spec"
Cohesion: 0.20
Nodes (13): Constitution Check requirement for every plan, Status states: תקין / תקלה / השרת ענה / לא זמין / לא מחובר, Time-weighted Poisson (Dixon-Coles) model with H2H correction, US1: Honest status for every site, Requirements checklist 002, Implementation plan 002: Toto honest numbers, app.js renderHome() real-log KPIs, app.js setStatus() stale/bundled-copy warning (+5 more)

### Community 49 - "graph_changes.py"
Cohesion: 0.25
Nodes (5): diff(), edges_of(), load(), main(), render()

### Community 50 - "Campus TS Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 51 - "Studio Renovation Costs"
Cohesion: 0.19
Nodes (18): costOpts(), nis(), nisR(), renderCosts(), renoNow(), checkedDates(), dataReady(), entryFor() (+10 more)

### Community 52 - "build_data.py"
Cohesion: 0.16
Nodes (6): american_to_prob(), espn_odds(), espn_year(), get(), key(), t()

### Community 53 - "Game 2D Renderer"
Cohesion: 0.20
Nodes (15): addFx(), boom(), clampCam(), constructor(), drawBadges(), drawBorders(), drawFx(), frame() (+7 more)

### Community 54 - "Control Center Spec"
Cohesion: 0.20
Nodes (13): Systems status board (#/health), Spec quality checklist 001, CameraRig.tsx reduced-motion duration, HealthBoard.tsx Radix dialog, Implementation plan 001: Systems Control Center, campus/src/lib/status.ts (rewrite with real codes, queue), useStatusStore zustand store (60 s reuse, 6-check queue), Check result entity (+5 more)

### Community 55 - "Studio Plan Vision"
Cohesion: 0.25
Nodes (14): analyse(), clusters(), components(), edt(), gray(), maxRect(), otsu(), readPlanLocal() (+6 more)

### Community 56 - "Constitution & Campus Docs"
Cohesion: 0.22
Nodes (7): Project Constitution v1.0.0, Spec Kit workflow (specify, plan, tasks, implement), Campus Playwright e2e (scripts/e2e.cjs, e2e-health.cjs), campusData.ts building/room config, Quality tiers and PerformanceMonitor (economy on phones), toto/tools/e2e.cjs Playwright check with routed hosts, US5: Playwright change gate on toto/

### Community 57 - "graph-update.yml"
Cohesion: 0.09
Nodes (21): concurrency, cancel-in-progress, group, jobs, update, name, on, push (+13 more)

### Community 58 - "get"
Cohesion: 0.17
Nodes (19): assignSelect(), closeEditor(), extractFrames(), get(), makeMovie(), once(), photoRooms(), records() (+11 more)

### Community 59 - "fetch-assets.mjs"
Cohesion: 0.08
Nodes (18): ARGS, { chromium }, fs, OUT, path, TYPES, copy(), EZ (+10 more)

### Community 60 - "train.js"
Cohesion: 0.08
Nodes (20): compat, config, ctx, fs, path, vm, ctx, fs (+12 more)

### Community 61 - "pages.js"
Cohesion: 0.21
Nodes (18): bindPages(), BSK_ORDER, bskCard(), bskEntryProbs(), bskEntryResolve(), bskOutcome(), bskTeam(), bskUpcoming() (+10 more)

### Community 62 - "materials.ts"
Cohesion: 0.18
Nodes (13): Building(), beamCache, canvas(), concreteMaps(), createKit(), groundTextures(), interiorMaterial(), plazaTextures() (+5 more)

### Community 63 - "Toto Live Scores"
Cohesion: 0.27
Nodes (13): bindLiveDock(), feedLiveIntoLeagues(), fetchLive(), formPicksFor(), groupBy(), LIVE, LIVE_SOURCES, liveLeagueOf() (+5 more)

### Community 64 - "Campus Actions Panel"
Cohesion: 0.24
Nodes (14): MetricField, ActionView(), Card(), Embed(), JsonMetrics(), NotConfigured(), OpenUrl(), Phase (+6 more)

### Community 65 - "Props.tsx"
Cohesion: 0.18
Nodes (15): Batch(), Benches(), BOX, Cafe(), CANOPY, CYL, M, m4() (+7 more)

### Community 66 - "floors.ts"
Cohesion: 0.13
Nodes (13): districtById, categories, CATEGORY_COLOR, floorById, floors, levelIn, NO_EMBED_HOSTS, order (+5 more)

### Community 67 - "Game Unit Meshes"
Cohesion: 0.27
Nodes (6): fromAsset(), geo(), makeUnit(), mats(), mesh(), soldier()

### Community 68 - "Digest Workflow"
Cohesion: 0.09
Nodes (22): concurrency, cancel-in-progress, group, DIGEST_PASSPHRASE, MATON_API_KEY, jobs, publish, name (+14 more)

### Community 69 - "reno.js"
Cohesion: 0.23
Nodes (12): ROOM_TYPES, canBreak(), isSafeRoom(), near(), onSeg(), onSegRemoved(), RENO_DEFAULTS, renoEstimate() (+4 more)

### Community 70 - "Toto Basketball"
Cohesion: 0.24
Nodes (11): BSK, BSK_HE, BSK_LEAGUES, BSK_STOP, bskFit(), bskHe(), bskKey(), bskPredict() (+3 more)

### Community 72 - "studio/js/app.js"
Cohesion: 0.06
Nodes (61): ago(), autosave, buildPromptForm(), download(), downscale(), el(), fileToDataURL(), imgSize() (+53 more)

### Community 73 - "Campus Next Config"
Cohesion: 0.18
Nodes (7): nextConfig, @fontsource/heebo@^5.3.0, next@^15.5.29, metadata, viewport, @fontsource/heebo, next

### Community 74 - "Campus Digest Publish"
Cohesion: 0.20
Nodes (7): b64url(), cipher, enc, htmlOf(), iv, q, salt

### Community 75 - "Toto Data Workflow"
Cohesion: 0.13
Nodes (14): concurrency, cancel-in-progress, group, jobs, update, name, on, schedule (+6 more)

### Community 76 - "Design Print Export"
Cohesion: 0.35
Nodes (9): blobToData(), budgetTable(), build(), doFile(), doPrint(), planSvg(), selection(), siteHost() (+1 more)

### Community 77 - "Toto Team Names"
Cohesion: 0.24
Nodes (10): ALIAS, DISC, GENERIC, HE, HE_KEYS, heName(), keySimilarity(), STOP (+2 more)

### Community 80 - "Workflow Deploy Steps"
Cohesion: 0.20
Nodes (10): PREV_DIRS, env, name, run, uses, with, working-directory, steps (+2 more)

### Community 81 - "Toto E2E Test"
Cohesion: 0.12
Nodes (11): ARGS, { chromium, devices }, { chromium }, { chromium }, DATA, fs, nowIL(), open() (+3 more)

### Community 82 - "Campus NPM Scripts"
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, prebuild, start, sync, typecheck (+1 more)

### Community 83 - "Campus Human Model Prep"
Cohesion: 0.25
Nodes (3): pngjs@^7.0.0, io, pngjs

### Community 87 - "Root Page Video Tools"
Cohesion: 0.54
Nodes (7): addToFileList(), createSampleVideo(), downloadAgain(), downloadDirect(), formatFileSize(), showStatus(), Direct video downloader page (root index.html)

### Community 88 - "Studio Inspector"
Cohesion: 0.30
Nodes (14): buildMaterials(), currentMatId(), onSelect(), renderAptInspector(), renderInspector(), showLibTab(), slotName(), surfName() (+6 more)

### Community 90 - "Toto Smart page (toto/index.html)"
Cohesion: 0.18
Nodes (11): Google Fonts runtime stylesheet (Rubik, Secular One), Neon Warfront game page (game/index.html), three.js importmap (vendor/three.module.min.js), Site apps nav (links to toto/ and game/), Neon Warfront – turn-based territory strategy game, US4: Accessible game sheet dialog, US3: Self-hosted fonts, no third-party host, Game sheet dialog (#sheet, aria-modal) (+3 more)

### Community 93 - "Game Title Screen"
Cohesion: 0.47
Nodes (3): init(), spawn(), wake()

### Community 94 - "Design 2D Plan"
Cohesion: 0.80
Nodes (5): dim(), drawItem(), drawWall(), el(), render()

### Community 118 - "Campus README (קמפוס דיגיטלי)"
Cohesion: 0.24
Nodes (11): campus-deploy.yml GitHub Actions workflow, Campus README (קמפוס דיגיטלי), Living world (trees, people, water, day/night), npm run sync from devops-hub/portfolio/projects.json, SPIDER tower – one floor per portfolio site, npm run validate pre-build check, Digital Campus – 3D management system, Locked weekly predictions (toto/data/frozen/) (+3 more)

## Ambiguous Edges - Review These
- `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  studio/design/index.html · relation: conceptually_related_to
- `Google Fonts runtime stylesheet (Heebo, Playfair Display)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  studio/index.html · relation: conceptually_related_to
- `Google Fonts runtime stylesheet (Rubik, Secular One)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  game/index.html · relation: conceptually_related_to

## Knowledge Gaps
- **19 isolated node(s):** `graphify knowledge-graph usage rules`, `rtk condensed command output`, `Living world (trees, people, water, day/night)`, `Locked weekly predictions (toto/data/frozen/)`, `Weekly update script (toto/tools/weekly_update.sh)` (+14 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 666 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **23 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `Campus Buildings` to `Studio 3D Tour`, `Neighborhood.tsx`, `Campus Data Validation`, `Campus Health Board`, `Studio Furnishing`, `Studio Materials`, `Campus Plaza`, `People.tsx`, `CampusCanvas.tsx`, `Campus Foliage`, `Game 3D Assets`, `Campus Dev Dependencies`, `Studio Room Graph`, `site.ts`, `apartment.js`, `Campus Dependencies`, `Campus Architecture`, `Campus Routes & Lanes`, `Studio Scene Builder`, `SmartBuilding.tsx`, `Waterfront.tsx`, `materials.ts`, `Props.tsx`, `studio/js/app.js`?**
  _High betweenness centrality (0.184) - this node is a cross-community bridge._
- **What connects `graphify knowledge-graph usage rules`, `rtk condensed command output`, `Living world (trees, people, water, day/night)` to the rest of the system?**
  _19 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Toto App Main` be split into smaller, more focused modules?**
  _Cohesion score 0.06575133485888635 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Campus Page Shell` to `Neighborhood.tsx`, `Campus Buildings`, `Campus Data Validation`, `Campus Health Board`, `Campus Encrypted Digest`, `Campus UI Components`, `Campus Plaza`, `Campus Minimap`, `People.tsx`, `CampusCanvas.tsx`, `Campus Foliage`, `Campus Dev Dependencies`, `site.ts`, `Campus Dependencies`, `Campus Architecture`, `Campus Routes & Lanes`, `SmartBuilding.tsx`, `TopBar.tsx`, `Waterfront.tsx`, `Campus Actions Panel`, `Props.tsx`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `Studio 3D Tour` be split into smaller, more focused modules?**
  _Cohesion score 0.06164383561643835 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Google Fonts runtime stylesheet (Heebo, Playfair Display)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._