# Graph Report - project-2026-01-19  (2026-12-15)

## Corpus Check
- 184 files · ~312,256 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 95 file(s) not represented in the graph (top: .glb 76, .exr 10, (none) 5)
- WARNING: 95 of 284 files seen (33%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 2449 nodes · 5883 edges · 116 communities (93 shown, 23 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 149 edges (avg confidence: 0.84)
- Token cost: 167,653 input · 0 output

## Graph Freshness
- Built from commit: `56e14bea`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- טוטו: אפליקציה ראשית
- עיצוב: סיור תלת־ממד
- Spec Kit: עיבוד Markdown
- עיצוב: ליבת האפליקציה
- סטודיו: רינדור ווידאו
- עיצוב: עורך תמונות
- rng
- קמפוס: פנים מבנים
- טוטו: מנוע תחזיות
- משחק: ממשק משתמש
- קמפוס: הגדרות נתונים ואימות
- קמפוס: לוח בריאות מערכות
- furnish.js
- קמפוס: דואר ויומן
- Spec Kit: סקריפטים
- Spec Kit: תהליך עבודה
- קמפוס: תקציר מוצפן
- סטודיו: חומרים וטקסטורות
- משחק: סאונד
- סטודיו: ממשק דירה
- סטודיו: סצנת תלת־ממד
- קמפוס: רחבה ושבילים
- קמפוס: מצב האפליקציה (store)
- קמפוס: אנשים מהלכים
- קמפוס: קנבס ומצלמה
- קמפוס: מעטפת הדף
- קמפוס: צמחייה
- משחק: הכנת מודלים
- עיצוב: עורך פריטים
- קמפוס: תלויות פיתוח
- Workflow: פריסת קמפוס
- סטודיו: AI (Gemini)
- סטודיו: גרף חדרים וסיור
- Neighborhood.tsx
- סטודיו ועיצוב: תיעוד ותכונות
- Workflow: בדיקת טוטו
- scene3d.js
- קמפוס: תלויות
- קמפוס: ארכיטקטורה
- Props.tsx
- משחק: מנוע תלת־ממד
- SmartBuilding.tsx
- Walkthrough.tsx
- קמפוס: סרגל עליון ופאנלים
- טוטו: נתוני TheSportsDB
- קמפוס: טיילת ומים
- משחק: לוגיקת משחק
- עיצוב: תכנון חדרים
- אפיון: טוטו מספרים כנים
- מפת הקוד: דף שינויים
- קמפוס: הגדרות TypeScript
- סטודיו: עלויות שיפוץ
- טוטו: בניית נתונים (ESPN)
- משחק: מנוע דו־ממד
- אפיון: מרכז בקרת מערכות
- סטודיו: קריאת תוכנית דירה
- חוקה ותיעוד קמפוס
- Workflow: עדכון מפת הקוד
- עיצוב: וידאו ומסגרות
- קמפוס: סקריפטי נכסים ובדיקות
- טוטו: אימון ו-backtest
- טוטו: דפים
- קמפוס: מבנים וחומרים
- טוטו: תוצאות חיות
- קמפוס: פאנל פעולות
- Dock.tsx
- קמפוס: קומות ופרויקטים
- משחק: מודלי יחידות
- Workflow: תקציר
- סטודיו: שבירת קירות
- טוטו: כדורסל
- משחק: בניית העולם
- studio/js/app.js
- קמפוס: הגדרות Next.js
- קמפוס: פרסום תקציר
- Workflow: נתוני טוטו
- עיצוב: הדפסה וייצוא
- טוטו: שמות קבוצות
- RoomLayout
- .addItem
- Workflow: שלבי נתוני טוטו
- בדיקות E2E
- קמפוס: סקריפטי npm
- קמפוס: הכנת מודל אדם
- refreshGallery
- Garden.tsx
- store.js
- דף הבית: כלי וידאו
- סטודיו: חלונית מאפיינים
- studio/js/catalog.js
- דפי HTML: משחק וטוטו
- משחק: קרב תלת־ממד
- areas.js
- משחק: מסך פתיחה
- עיצוב: תוכנית דו־ממד
- react-dom@19.2
- משחק: טקסטורות
- גשר עיצוב–סטודיו
- קמפוס: PostCSS
- משחק: Service Worker
- טוטו: עדכון שבועי
- כללי Graphify
- כללי RTK
- README של קמפוס

## God Nodes (most connected - your core abstractions)
1. `useCampus` - 77 edges
2. `Studio` - 72 edges
3. `Tour` - 56 edges
4. `Renderer3D` - 43 edges
5. `react` - 38 edges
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

## Communities (116 total, 23 thin omitted)

### Community 0 - "טוטו: אפליקציה ראשית"
Cohesion: 0.07
Nodes (112): accOf(), addEntry(), analysis(), autofill(), autoSaveForm(), badge(), bestPick(), bind() (+104 more)

### Community 1 - "עיצוב: סיור תלת־ממד"
Cohesion: 0.06
Nodes (15): alphaBox(), canvasTex(), FINISH, FINISH_HEX, hsl(), modelFor(), MODELS, productOf() (+7 more)

### Community 2 - "Spec Kit: עיבוד Markdown"
Cohesion: 0.15
Nodes (8): _anchor(), _link_labels(), _main(), replace_section(), SectionCandidate, SectionDiagnostic, SectionReplacementError, validate_section_selector()

### Community 3 - "עיצוב: ליבת האפליקציה"
Cohesion: 0.09
Nodes (62): applyHero(), bindEvents(), buildForm(), defaultRoomList(), dims(), enterImmersive(), estimate(), exitImmersive() (+54 more)

### Community 4 - "סטודיו: רינדור ווידאו"
Cohesion: 0.25
Nodes (15): hasKey(), nearestRatio(), busy(), ease(), kenBurns(), pickMime(), recordCanvas(), recordTour() (+7 more)

### Community 5 - "עיצוב: עורך תמונות"
Cohesion: 0.14
Nodes (32): applyFilter(), bindStage(), cloneDab(), composite(), dab(), db(), del(), dilate() (+24 more)

### Community 6 - "rng"
Cohesion: 0.16
Nodes (16): districtToWorld(), windowTextures(), boulevardRoute(), promenadeRoute(), useWalkers(), rng(), CITY_TEX, facadeMaterial() (+8 more)

### Community 7 - "קמפוס: פנים מבנים"
Cohesion: 0.11
Nodes (28): BuildingInterior(), Room(), Bench(), Chairs(), ChartWall(), Desk(), HoloTable(), Monitor() (+20 more)

### Community 8 - "טוטו: מנוע תחזיות"
Cohesion: 0.09
Nodes (42): addDays(), addTeam(), DATA, daysBetween(), DB, emptyLeague(), ESPN_DOWN, espnMonth() (+34 more)

### Community 9 - "משחק: ממשק משתמש"
Cohesion: 0.13
Nodes (42): afterCombat(), attackDialog(), back(), bindInput(), briefing(), buildDialog(), closeModal(), deselect() (+34 more)

### Community 10 - "קמפוס: הגדרות נתונים ואימות"
Cohesion: 0.09
Nodes (21): errors, ids, warnings, buildings, campusLayout, canEmbed(), BuildingDef, RoomDef (+13 more)

### Community 11 - "קמפוס: לוח בריאות מערכות"
Cohesion: 0.10
Nodes (33): Group, groupOf(), GROUPS, HealthBoard(), ORDER, Row(), time(), MonitoredSite (+25 more)

### Community 12 - "furnish.js"
Cohesion: 0.12
Nodes (11): bedroom(), dimCache, dining(), FURNISH_STYLES, living(), PASSIVE, pt(), RECIPES (+3 more)

### Community 13 - "קמפוס: דואר ויומן"
Cohesion: 0.10
Nodes (36): zustand@^5.1.0, Bars(), CalendarView(), Card(), day(), DriveView(), FileList(), hour() (+28 more)

### Community 14 - "Spec Kit: סקריפטים"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 15 - "Spec Kit: תהליך עבודה"
Cohesion: 0.05
Nodes (37): args, inputs, integration, spec, speckit_review_plan_verdict, speckit_review_spec_verdict, default, prompt (+29 more)

### Community 16 - "קמפוס: תקציר מוצפן"
Cohesion: 0.12
Nodes (25): Card(), Days(), DigestPanel(), Gate(), Items(), Open(), PhoneLink(), copy() (+17 more)

### Community 17 - "סטודיו: חומרים וטקסטורות"
Cohesion: 0.15
Nodes (35): brushed(), cache, canvas(), fbm(), fromField(), genArt(), genFabric(), genGarden() (+27 more)

### Community 18 - "משחק: סאונד"
Cohesion: 0.13
Nodes (33): _arp(), battleEnd(), boom(), buy(), capture(), click(), duck(), engine() (+25 more)

### Community 19 - "סטודיו: ממשק דירה"
Cohesion: 0.17
Nodes (32): aptStyle(), areaCard(), buildAptUI(), buildFromRaw(), buildLocal(), calibrate(), doFurnish(), ensureStudio() (+24 more)

### Community 20 - "סטודיו: סצנת תלת־ממד"
Cohesion: 0.08
Nodes (3): cm(), isShown(), Studio

### Community 21 - "קמפוס: רחבה ושבילים"
Cohesion: 0.15
Nodes (25): darkMetal, G, Hardscape(), Lawn(), Paths(), pbr(), Plaza(), Pulses() (+17 more)

### Community 22 - "קמפוס: מצב האפליקציה (store)"
Cohesion: 0.19
Nodes (14): describe(), FALLBACK, geolocate(), hhmm(), LiveInfo, placeName(), savedLoc(), saveLoc() (+6 more)

### Community 23 - "קמפוס: אנשים מהלכים"
Cohesion: 0.07
Nodes (36): additiveCache, Agent, angleLerp(), Anim, clipsForModel(), CLOTHES, CROWD, gaitCache (+28 more)

### Community 24 - "קמפוס: קנבס ומצלמה"
Cohesion: 0.09
Nodes (40): asset(), CampusCanvas(), Clock(), RailOffset(), FACADE_FILES, FacadeKind, FacadeNight(), files() (+32 more)

### Community 25 - "קמפוס: מעטפת הדף"
Cohesion: 0.15
Nodes (27): Page(), TooltipProvider, districts, isSleepyHost(), BuildingPanel(), CampusApp(), CampusCanvas, useKeyboard() (+19 more)

### Community 26 - "קמפוס: צמחייה"
Cohesion: 0.14
Nodes (28): applyWind(), bakedGeometry(), Bed, depthFor(), FlowerBeds(), Foliage(), GrassTufts(), Hedges() (+20 more)

### Community 27 - "משחק: הכנת מודלים"
Cohesion: 0.07
Nodes (13): ASSETS, BUILD, BUILDINGS, GEO, MATS, poseArms(), prepUnit(), PROTO (+5 more)

### Community 28 - "עיצוב: עורך פריטים"
Cohesion: 0.16
Nodes (29): actionsHtml(), add(), apply(), bounds(), briefKey(), chaise(), choose(), commit() (+21 more)

### Community 29 - "קמפוס: תלויות פיתוח"
Cohesion: 0.10
Nodes (28): devDependencies, @dgreenheck/ez-tree@^1.1.0, esbuild@^0.25.12, eslint@^9.39.5, eslint-config-next@^15.5.29, @gltf-transform/cli@^4.5.1, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5 (+20 more)

### Community 30 - "Workflow: פריסת קמפוס"
Cohesion: 0.07
Nodes (27): concurrency, cancel-in-progress, group, runs-on, steps, timeout-minutes, BASE_PATH, NEXT_TELEMETRY_DISABLED (+19 more)

### Community 31 - "סטודיו: AI (Gemini)"
Cohesion: 0.15
Nodes (29): AIError, analyzePlan(), availableModels(), BLOCKED, call(), dataURLtoPart(), discoverModels(), fallbackModel() (+21 more)

### Community 32 - "סטודיו: גרף חדרים וסיור"
Cohesion: 0.20
Nodes (17): roomAt(), roomGraph(), roomRect(), apartmentTour(), area(), byId(), clampIn(), EYE (+9 more)

### Community 33 - "Neighborhood.tsx"
Cohesion: 0.07
Nodes (53): angleOf(), BOULEVARD, District, FacadeStyle, forecourtLen(), inDistrict(), names, onBoulevard() (+45 more)

### Community 34 - "סטודיו ועיצוב: תיעוד ותכונות"
Cohesion: 0.11
Nodes (25): ARCHI Studio – interior design, 3D and AI renders, Blender 4.x GLB + Cycles script export, Floor plan to 3D apartment (browser reading or Gemini), AI rendering with Gemini / Nano Banana (strict mode), Render file naming <style>-<room>.jpg, 'לסטודיו ולשיפוץ' open-in-ARCHI button (bridge.js), Furniture catalog dialog, Google Fonts runtime stylesheet (IBM Plex Sans Hebrew) (+17 more)

### Community 35 - "Workflow: בדיקת טוטו"
Cohesion: 0.08
Nodes (23): runs-on, steps, timeout-minutes, jobs, e2e, name, on, pull_request (+15 more)

### Community 36 - "scene3d.js"
Cohesion: 0.07
Nodes (21): bounds(), buildApartment(), clamp(), describePlan(), ensureConnected(), HOME_UNDERLAY, homePlan(), nid() (+13 more)

### Community 37 - "קמפוס: תלויות"
Cohesion: 0.08
Nodes (25): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, cmdk@^1.1.1, framer-motion@^14.14.0, gsap@^3.15.1, lucide-react@^1.85.0, postprocessing@^6.39.6 (+17 more)

### Community 38 - "קמפוס: ארכיטקטורה"
Cohesion: 0.21
Nodes (21): Antenna(), Architecture(), Arena(), Bushes(), Cantilever(), DataCenter(), DesignProps, Dish() (+13 more)

### Community 39 - "Props.tsx"
Cohesion: 0.08
Nodes (32): LaneDashes(), FONT_BOLD, Bird(), BIRDS, Drone(), droneMat, Life(), Pod() (+24 more)

### Community 41 - "SmartBuilding.tsx"
Cohesion: 0.13
Nodes (24): DB, levelY(), topY(), facadeGeometry(), Batch(), Body(), FACADE_OF, FloorInteraction() (+16 more)

### Community 42 - "Walkthrough.tsx"
Cohesion: 0.11
Nodes (29): B(), Cab(), canvasTex(), clamp01(), Corridor(), Doors, inOut(), LEAF (+21 more)

### Community 43 - "קמפוס: סרגל עליון ופאנלים"
Cohesion: 0.23
Nodes (19): Button, ButtonProps, buttonVariants, Tip(), DockItem(), useProblemCount(), Item(), SidePanel() (+11 more)

### Community 44 - "טוטו: נתוני TheSportsDB"
Cohesion: 0.11
Nodes (10): add(), get(), prev_bsk(), call(), current_rounds(), fetch_rounds(), merge(), prev_paths() (+2 more)

### Community 45 - "קמפוס: טיילת ומים"
Cohesion: 0.13
Nodes (22): LAKE, PIER, SHORE_T, shorePoint(), Batch(), Boat(), boatMat, fadeRing() (+14 more)

### Community 46 - "משחק: לוגיקת משחק"
Cohesion: 0.13
Nodes (14): ach(), addXP(), allUnlocked(), cd(), countryUnlocked(), has(), level(), levelProgress() (+6 more)

### Community 47 - "עיצוב: תכנון חדרים"
Cohesion: 0.18
Nodes (17): cleanRooms(), footprint(), normalize(), overlap(), planHome(), add(), addC(), check() (+9 more)

### Community 48 - "אפיון: טוטו מספרים כנים"
Cohesion: 0.20
Nodes (13): Constitution Check requirement for every plan, Status states: תקין / תקלה / השרת ענה / לא זמין / לא מחובר, Time-weighted Poisson (Dixon-Coles) model with H2H correction, US1: Honest status for every site, Requirements checklist 002, Implementation plan 002: Toto honest numbers, app.js renderHome() real-log KPIs, app.js setStatus() stale/bundled-copy warning (+5 more)

### Community 49 - "מפת הקוד: דף שינויים"
Cohesion: 0.25
Nodes (5): diff(), edges_of(), load(), main(), render()

### Community 50 - "קמפוס: הגדרות TypeScript"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 51 - "סטודיו: עלויות שיפוץ"
Cohesion: 0.19
Nodes (18): costOpts(), nis(), nisR(), renderCosts(), renoNow(), checkedDates(), dataReady(), entryFor() (+10 more)

### Community 52 - "טוטו: בניית נתונים (ESPN)"
Cohesion: 0.16
Nodes (6): american_to_prob(), espn_odds(), espn_year(), get(), key(), t()

### Community 53 - "משחק: מנוע דו־ממד"
Cohesion: 0.20
Nodes (15): addFx(), boom(), clampCam(), constructor(), drawBadges(), drawBorders(), drawFx(), frame() (+7 more)

### Community 54 - "אפיון: מרכז בקרת מערכות"
Cohesion: 0.20
Nodes (13): Systems status board (#/health), Spec quality checklist 001, CameraRig.tsx reduced-motion duration, HealthBoard.tsx Radix dialog, Implementation plan 001: Systems Control Center, campus/src/lib/status.ts (rewrite with real codes, queue), useStatusStore zustand store (60 s reuse, 6-check queue), Check result entity (+5 more)

### Community 55 - "סטודיו: קריאת תוכנית דירה"
Cohesion: 0.25
Nodes (14): analyse(), clusters(), components(), edt(), gray(), maxRect(), otsu(), readPlanLocal() (+6 more)

### Community 56 - "חוקה ותיעוד קמפוס"
Cohesion: 0.22
Nodes (7): Project Constitution v1.0.0, Spec Kit workflow (specify, plan, tasks, implement), Campus Playwright e2e (scripts/e2e.cjs, e2e-health.cjs), campusData.ts building/room config, Quality tiers and PerformanceMonitor (economy on phones), toto/tools/e2e.cjs Playwright check with routed hosts, US5: Playwright change gate on toto/

### Community 57 - "Workflow: עדכון מפת הקוד"
Cohesion: 0.09
Nodes (21): concurrency, cancel-in-progress, group, jobs, update, name, on, push (+13 more)

### Community 58 - "עיצוב: וידאו ומסגרות"
Cohesion: 0.17
Nodes (19): assignSelect(), closeEditor(), extractFrames(), get(), makeMovie(), once(), photoRooms(), records() (+11 more)

### Community 59 - "קמפוס: סקריפטי נכסים ובדיקות"
Cohesion: 0.08
Nodes (18): ARGS, { chromium }, fs, OUT, path, TYPES, copy(), EZ (+10 more)

### Community 60 - "טוטו: אימון ו-backtest"
Cohesion: 0.08
Nodes (20): compat, config, ctx, fs, path, vm, ctx, fs (+12 more)

### Community 61 - "טוטו: דפים"
Cohesion: 0.21
Nodes (18): bindPages(), BSK_ORDER, bskCard(), bskEntryProbs(), bskEntryResolve(), bskOutcome(), bskTeam(), bskUpcoming() (+10 more)

### Community 62 - "קמפוס: מבנים וחומרים"
Cohesion: 0.19
Nodes (13): Building(), beamCache, canvas(), concreteMaps(), createKit(), disposeKit(), groundTextures(), interiorMaterial() (+5 more)

### Community 63 - "טוטו: תוצאות חיות"
Cohesion: 0.27
Nodes (13): bindLiveDock(), feedLiveIntoLeagues(), fetchLive(), formPicksFor(), groupBy(), LIVE, LIVE_SOURCES, liveLeagueOf() (+5 more)

### Community 64 - "קמפוס: פאנל פעולות"
Cohesion: 0.22
Nodes (15): MetricField, ActionView(), Card(), Embed(), JsonMetrics(), NotConfigured(), OpenUrl(), Phase (+7 more)

### Community 65 - "Dock.tsx"
Cohesion: 0.19
Nodes (12): districtById, floors, ActionDef, Archetype, IconName, RoomKind, ICONS, KIND_LABEL (+4 more)

### Community 66 - "קמפוס: קומות ופרויקטים"
Cohesion: 0.20
Nodes (8): categories, CATEGORY_COLOR, floorById, levelIn, NO_EMBED_HOSTS, order, PortfolioProject, sorted

### Community 67 - "משחק: מודלי יחידות"
Cohesion: 0.27
Nodes (6): fromAsset(), geo(), makeUnit(), mats(), mesh(), soldier()

### Community 68 - "Workflow: תקציר"
Cohesion: 0.09
Nodes (22): concurrency, cancel-in-progress, group, DIGEST_PASSPHRASE, MATON_API_KEY, jobs, publish, name (+14 more)

### Community 69 - "סטודיו: שבירת קירות"
Cohesion: 0.19
Nodes (14): ROOM_TYPES, breakWall(), canBreak(), isSafeRoom(), near(), onSeg(), onSegRemoved(), RENO_DEFAULTS (+6 more)

### Community 70 - "טוטו: כדורסל"
Cohesion: 0.24
Nodes (11): BSK, BSK_HE, BSK_LEAGUES, BSK_STOP, bskFit(), bskHe(), bskKey(), bskPredict() (+3 more)

### Community 72 - "studio/js/app.js"
Cohesion: 0.06
Nodes (38): samplePlan(), autosave, buildRoomUI(), debounce(), download(), downscale(), el(), fileToDataURL() (+30 more)

### Community 73 - "קמפוס: הגדרות Next.js"
Cohesion: 0.18
Nodes (7): nextConfig, @fontsource/heebo@^5.3.0, next@^15.5.29, metadata, viewport, @fontsource/heebo, next

### Community 74 - "קמפוס: פרסום תקציר"
Cohesion: 0.20
Nodes (7): b64url(), cipher, enc, htmlOf(), iv, q, salt

### Community 75 - "Workflow: נתוני טוטו"
Cohesion: 0.13
Nodes (14): concurrency, cancel-in-progress, group, jobs, update, name, on, schedule (+6 more)

### Community 76 - "עיצוב: הדפסה וייצוא"
Cohesion: 0.35
Nodes (9): blobToData(), budgetTable(), build(), doFile(), doPrint(), planSvg(), selection(), siteHost() (+1 more)

### Community 77 - "טוטו: שמות קבוצות"
Cohesion: 0.24
Nodes (10): ALIAS, DISC, GENERIC, HE, HE_KEYS, heName(), keySimilarity(), STOP (+2 more)

### Community 78 - "RoomLayout"
Cohesion: 0.15
Nodes (3): dims(), extents(), RoomLayout

### Community 79 - ".addItem"
Cohesion: 0.29
Nodes (3): clamp(), newId(), passive()

### Community 80 - "Workflow: שלבי נתוני טוטו"
Cohesion: 0.20
Nodes (10): PREV_DIRS, env, name, run, uses, with, working-directory, steps (+2 more)

### Community 81 - "בדיקות E2E"
Cohesion: 0.12
Nodes (11): ARGS, { chromium, devices }, { chromium }, { chromium }, DATA, fs, nowIL(), open() (+3 more)

### Community 82 - "קמפוס: סקריפטי npm"
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, prebuild, start, sync, typecheck (+1 more)

### Community 83 - "קמפוס: הכנת מודל אדם"
Cohesion: 0.25
Nodes (3): pngjs@^7.0.0, io, pngjs

### Community 84 - "refreshGallery"
Cohesion: 0.18
Nodes (16): buildPromptForm(), refreshGallery(), route(), setMode(), setRenderSource(), setVideoSource(), updatePrompts(), updateRenderPrompt() (+8 more)

### Community 85 - "Garden.tsx"
Cohesion: 0.16
Nodes (13): FONT_MEDIUM, Batch(), BLOOM, BLOOM_COLORS, Board(), BOX, CYL, Garden() (+5 more)

### Community 86 - "store.js"
Cohesion: 0.21
Nodes (15): ago(), refreshProjects(), renderSavedApts(), db(), galleryDelete(), galleryList(), kvGet(), kvSet() (+7 more)

### Community 87 - "דף הבית: כלי וידאו"
Cohesion: 0.54
Nodes (7): addToFileList(), createSampleVideo(), downloadAgain(), downloadDirect(), formatFileSize(), showStatus(), Direct video downloader page (root index.html)

### Community 88 - "סטודיו: חלונית מאפיינים"
Cohesion: 0.36
Nodes (11): buildItemList(), buildMaterials(), currentMatId(), esc(), onSelect(), renderInspector(), renderTemplates(), slotName() (+3 more)

### Community 89 - "studio/js/catalog.js"
Cohesion: 0.26
Nodes (9): B(), buildItem(), C(), CATALOG, CATALOG_CATS, curvedSofa(), mesh(), P() (+1 more)

### Community 90 - "דפי HTML: משחק וטוטו"
Cohesion: 0.18
Nodes (11): Google Fonts runtime stylesheet (Rubik, Secular One), Neon Warfront game page (game/index.html), three.js importmap (vendor/three.module.min.js), Site apps nav (links to toto/ and game/), Neon Warfront – turn-based territory strategy game, US4: Accessible game sheet dialog, US3: Self-hosted fonts, no third-party host, Game sheet dialog (#sheet, aria-modal) (+3 more)

### Community 92 - "areas.js"
Cohesion: 0.50
Nodes (4): cache, planAreas(), WALL_T, wallThickness()

### Community 93 - "משחק: מסך פתיחה"
Cohesion: 0.47
Nodes (3): init(), spawn(), wake()

### Community 94 - "עיצוב: תוכנית דו־ממד"
Cohesion: 0.80
Nodes (5): dim(), drawItem(), drawWall(), el(), render()

### Community 118 - "README של קמפוס"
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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 670 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **23 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `קמפוס: פנים מבנים` to `עיצוב: סיור תלת־ממד`, `rng`, `קמפוס: הגדרות נתונים ואימות`, `קמפוס: לוח בריאות מערכות`, `furnish.js`, `סטודיו: חומרים וטקסטורות`, `קמפוס: רחבה ושבילים`, `קמפוס: אנשים מהלכים`, `קמפוס: קנבס ומצלמה`, `קמפוס: צמחייה`, `משחק: הכנת מודלים`, `קמפוס: תלויות פיתוח`, `סטודיו: גרף חדרים וסיור`, `Neighborhood.tsx`, `scene3d.js`, `קמפוס: תלויות`, `קמפוס: ארכיטקטורה`, `Props.tsx`, `SmartBuilding.tsx`, `Walkthrough.tsx`, `קמפוס: טיילת ומים`, `קמפוס: מבנים וחומרים`, `studio/js/app.js`, `Garden.tsx`, `studio/js/catalog.js`?**
  _High betweenness centrality (0.197) - this node is a cross-community bridge._
- **What connects `graphify knowledge-graph usage rules`, `rtk condensed command output`, `Living world (trees, people, water, day/night)` to the rest of the system?**
  _19 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `טוטו: אפליקציה ראשית` be split into smaller, more focused modules?**
  _Cohesion score 0.06575133485888635 - nodes in this community are weakly interconnected._
- **Why does `Studio` connect `סטודיו: סצנת תלת־ממד` to `סטודיו: גרף חדרים וסיור`, `scene3d.js`, `studio/js/app.js`, `.addItem`, `סטודיו: ממשק דירה`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `עיצוב: סיור תלת־ממד` be split into smaller, more focused modules?**
  _Cohesion score 0.06164383561643835 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Google Fonts runtime stylesheet (Heebo, Playfair Display)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._