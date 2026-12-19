# Graph Report - project-2026-01-19  (2026-12-19)

## Corpus Check
- 267 files · ~389,324 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 131 file(s) not represented in the graph (top: .glb 107, .exr 10, (none) 6)
- WARNING: 131 of 405 files seen (32%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 3505 nodes · 8546 edges · 141 communities (117 shown, 24 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 209 edges (avg confidence: 0.85)
- Token cost: 167,653 input · 0 output

## Graph Freshness
- Built from commit: `b5b0aa1f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- טוטו: אפליקציה ראשית
- עיצוב: סיור תלת־ממד
- assembly.py
- עיצוב: ליבת האפליקציה
- ג׳רוויס: המוח
- עיצוב: עורך תמונות
- ג׳רוויס: מאגר המצב
- shared.ts
- טוטו: מנוע תחזיות
- משחק: ממשק משתמש
- live.ts
- status.ts
- עיצוב: ריהוט חדרים
- הולכי רגל בעיר
- Spec Kit: סקריפטים
- Spec Kit: תהליך עבודה
- קומת הבורסה ונתוני השוק
- project.py
- משחק: סאונד
- סטודיו: ממשק דירה
- סטודיו האדריכלות: סצנת התלת־ממד
- asset
- טקסטורות ורחבת הכניסה
- קמפוס: אנשים מהלכים
- materials.js
- useCampus
- קמפוס: מפת האתר
- עמק הסיליקון: איסוף OSM
- עיצוב: עורך פריטים
- package.json
- Workflow: פריסת קמפוס
- סטודיו: AI (Gemini)
- dependencies
- router.py
- סטודיו ועיצוב: תיעוד ותכונות
- Workflow: בדיקת טוטו
- עיצוב: סיור מודרך
- בדיקות E2E
- Actions.tsx
- קמפוס: ארכיטקטורת הבניינים
- משחק: מנוע תלת־ממד
- קמפוס: בניין חכם
- קמפוס: סיור בתוך בניין
- אוטומציה: נתוני קרנות
- json
- ג׳רוויס: הולוגרמה תלת־ממדית
- משחק: לוגיקת משחק
- עיצוב: תכנון חדרים
- אפיון: טוטו מספרים כנים
- project.py
- קמפוס: הגדרות TypeScript
- סטודיו: עלויות שיפוץ
- react
- משחק: מנוע דו־ממד
- אפיון: מרכז בקרת מערכות
- סטודיו: קריאת תוכנית דירה
- חוקה ותיעוד קמפוס
- Workflow: עדכון מפת הקוד
- JarvisPanel.tsx
- קמפוס: הורדת נכסים
- site-shots.cjs
- טוטו: דפים
- מנוע העיר האמיתית: גאומטריה
- טוטו: תוצאות חיות
- נתוני בורסה: איסוף
- steps
- project.py
- קמפוס: חוף ומים
- Workflow: תקציר
- Garden.tsx
- טוטו: כדורסל
- ג׳רוויס: קרנות פנסיה וגמל
- studio/js/app.js
- עולם העיר: עצים, טקסטורות ותאורה
- קמפוס: פרסום תקציר
- refreshGallery
- עיצוב: הדפסה וייצוא
- טוטו: שמות קבוצות
- תקציר יומי וסרגל עליון
- mail.ts
- Workflow: שלבי נתוני טוטו
- בדיקות E2E
- קטלוג סקילים
- אולם האתרים בתלת ממד
- Props.tsx
- תהליך איסוף הקישורים בין האתרים
- מדריכה חיה LiveAvatar
- דף הבית: כלי וידאו
- צמחייה ותכנון המגרש
- עיצוב: דירה
- דפי HTML: משחק וטוטו
- artwork.py
- ניווט בין האתרים במפה
- משחק: מסך פתיחה
- עיצוב: תוכנית דו־ממד
- תהליך צילומי המסך של האתרים
- materials.ts
- scene3d.js
- MailPanel.tsx
- פעולות ומדדים בחדרים
- גשר עיצוב–סטודיו
- קמפוס: PostCSS
- משחק: Service Worker
- טוטו: עדכון שבועי
- כללי Graphify
- כללי RTK
- README של קמפוס
- store.js
- catalog.py
- site-links.ts
- המרת דמויות אנשים
- web/app.js
- re
- json
- קנבס הקמפוס, שמיים ואפקטים
- studio/js/catalog.js
- simulate
- next
- steps
- Skyline.tsx
- PCBForge – משרטוט חשמלי לכרטיס מודפס מוכן לייצור
- jarvis/sites.ts
- hall/page.tsx
- livekit-client
- postprocessing
- scripts
- renderInspector
- tailwind-merge

## God Nodes (most connected - your core abstractions)
1. `useCampus` - 78 edges
2. `Studio` - 72 edges
3. `Tour` - 56 edges
4. `react` - 53 edges
5. `three` - 45 edges
6. `cn()` - 44 edges
7. `Renderer3D` - 43 edges
8. `asset()` - 42 edges
9. `simulate()` - 36 edges
10. `Button` - 33 edges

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

## Communities (141 total, 24 thin omitted)

### Community 0 - "טוטו: אפליקציה ראשית"
Cohesion: 0.07
Nodes (112): accOf(), addEntry(), analysis(), autofill(), autoSaveForm(), badge(), bestPick(), bind() (+104 more)

### Community 1 - "עיצוב: סיור תלת־ממד"
Cohesion: 0.06
Nodes (15): alphaBox(), canvasTex(), FINISH, FINISH_HEX, hsl(), modelFor(), MODELS, productOf() (+7 more)

### Community 2 - "assembly.py"
Cohesion: 0.11
Nodes (20): assembly_pdf(), _draw_ops_pdf(), drawing(), drawing_svg(), _fmt_ohm(), _fmt_v(), guide_html(), orient_html() (+12 more)

### Community 3 - "עיצוב: ליבת האפליקציה"
Cohesion: 0.09
Nodes (62): applyHero(), bindEvents(), buildForm(), defaultRoomList(), dims(), enterImmersive(), estimate(), exitImmersive() (+54 more)

### Community 4 - "ג׳רוויס: המוח"
Cohesion: 0.14
Nodes (32): analysisText(), esc(), FINAL, findBuilding(), findSites(), forms(), GENERIC, has() (+24 more)

### Community 5 - "עיצוב: עורך תמונות"
Cohesion: 0.10
Nodes (51): applyFilter(), assignSelect(), bindStage(), cloneDab(), closeEditor(), composite(), dab(), db() (+43 more)

### Community 6 - "ג׳רוויס: מאגר המצב"
Cohesion: 0.18
Nodes (16): Reply, Visual, Quote, canListen(), canSpeak(), Ctor(), hebrewVoice(), listen() (+8 more)

### Community 7 - "shared.ts"
Cohesion: 0.08
Nodes (35): Room(), Bench(), Chairs(), ChartWall(), Desk(), HoloTable(), Monitor(), Portal() (+27 more)

### Community 8 - "טוטו: מנוע תחזיות"
Cohesion: 0.09
Nodes (42): addDays(), addTeam(), DATA, daysBetween(), DB, emptyLeague(), ESPN_DOWN, espnMonth() (+34 more)

### Community 9 - "משחק: ממשק משתמש"
Cohesion: 0.13
Nodes (42): afterCombat(), attackDialog(), back(), bindInput(), briefing(), buildDialog(), closeModal(), deselect() (+34 more)

### Community 10 - "live.ts"
Cohesion: 0.36
Nodes (9): describe(), FALLBACK, geolocate(), hhmm(), placeName(), savedLoc(), saveLoc(), sunPosition() (+1 more)

### Community 11 - "status.ts"
Cohesion: 0.09
Nodes (33): districtById, Group, groupOf(), GROUPS, HealthBoard(), ORDER, Row(), time() (+25 more)

### Community 12 - "עיצוב: ריהוט חדרים"
Cohesion: 0.07
Nodes (14): bedroom(), dimCache, dims(), dining(), extents(), FURNISH_STYLES, living(), PASSIVE (+6 more)

### Community 13 - "הולכי רגל בעיר"
Cohesion: 0.27
Nodes (12): CityData, advance(), buildNet(), cell(), Net, Pedestrian(), Pedestrians(), Place (+4 more)

### Community 14 - "Spec Kit: סקריפטים"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 15 - "Spec Kit: תהליך עבודה"
Cohesion: 0.05
Nodes (37): args, inputs, integration, spec, speckit_review_plan_verdict, speckit_review_spec_verdict, default, prompt (+29 more)

### Community 16 - "קומת הבורסה ונתוני השוק"
Cohesion: 0.15
Nodes (25): metadata, Page(), COLS, MarketFloor(), load(), n1(), pctClass(), Pick() (+17 more)

### Community 17 - "project.py"
Cohesion: 0.12
Nodes (14): copper_items(), _pad_geom(), bom_csv(), bom_rows(), cpl_csv(), fab_zip(), full_bom_csv(), Board (+6 more)

### Community 18 - "משחק: סאונד"
Cohesion: 0.13
Nodes (33): _arp(), battleEnd(), boom(), buy(), capture(), click(), duck(), engine() (+25 more)

### Community 19 - "סטודיו: ממשק דירה"
Cohesion: 0.11
Nodes (41): samplePlan(), aptStyle(), areaCard(), autosave, buildAptUI(), buildFromRaw(), buildItemList(), buildLocal() (+33 more)

### Community 21 - "asset"
Cohesion: 0.11
Nodes (23): sites, metadata, Page(), canEmbed(), categories, CATEGORY_COLOR, floorById, floors (+15 more)

### Community 22 - "טקסטורות ורחבת הכניסה"
Cohesion: 0.15
Nodes (26): darkMetal, G, Hardscape(), LaneDashes(), Lawn(), Paths(), pbr(), Plaza() (+18 more)

### Community 23 - "קמפוס: אנשים מהלכים"
Cohesion: 0.06
Nodes (41): additiveCache, Agent, angleLerp(), Anim, biped, bipedClips(), clipsForModel(), CLOTHES (+33 more)

### Community 24 - "materials.js"
Cohesion: 0.16
Nodes (33): brushed(), cache, canvas(), fbm(), fromField(), genArt(), genFabric(), genGarden() (+25 more)

### Community 25 - "useCampus"
Cohesion: 0.15
Nodes (27): Page(), TooltipProvider, districts, isSleepyHost(), BuildingPanel(), CampusApp(), CampusCanvas, useKeyboard() (+19 more)

### Community 26 - "קמפוס: מפת האתר"
Cohesion: 0.07
Nodes (54): angleOf(), BOULEVARD, DB, District, FacadeStyle, forecourtLen(), inDistrict(), names (+46 more)

### Community 27 - "עמק הסיליקון: איסוף OSM"
Cohesion: 0.05
Nodes (39): APT, AREAS, b, buildings, ENDPOINTS, green, height(), HOUSE (+31 more)

### Community 28 - "עיצוב: עורך פריטים"
Cohesion: 0.16
Nodes (29): actionsHtml(), add(), apply(), bounds(), briefKey(), chaise(), choose(), commit() (+21 more)

### Community 29 - "package.json"
Cohesion: 0.09
Nodes (30): devDependencies, @dgreenheck/ez-tree@^1.1.0, esbuild@^0.25.12, eslint@^9.39.5, eslint-config-next@^15.5.29, @gltf-transform/cli@^4.5.1, pngjs@^7.0.0, tailwindcss@^4.3.5 (+22 more)

### Community 30 - "Workflow: פריסת קמפוס"
Cohesion: 0.07
Nodes (27): concurrency, cancel-in-progress, group, runs-on, steps, timeout-minutes, BASE_PATH, NEXT_TELEMETRY_DISABLED (+19 more)

### Community 31 - "סטודיו: AI (Gemini)"
Cohesion: 0.15
Nodes (29): AIError, analyzePlan(), availableModels(), BLOCKED, call(), dataURLtoPart(), discoverModels(), fallbackModel() (+21 more)

### Community 32 - "dependencies"
Cohesion: 0.10
Nodes (21): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, cmdk@^1.1.1, framer-motion@^14.14.0, gsap@^3.15.1, lucide-react@^1.85.0, @radix-ui/react-dialog@^1.3.1 (+13 more)

### Community 33 - "router.py"
Cohesion: 0.08
Nodes (8): board_pads(), CopperPad, Track, Via, Grid, Router, _simplify(), _track_len()

### Community 34 - "סטודיו ועיצוב: תיעוד ותכונות"
Cohesion: 0.11
Nodes (25): ARCHI Studio – interior design, 3D and AI renders, Blender 4.x GLB + Cycles script export, Floor plan to 3D apartment (browser reading or Gemini), AI rendering with Gemini / Nano Banana (strict mode), Render file naming <style>-<room>.jpg, 'לסטודיו ולשיפוץ' open-in-ARCHI button (bridge.js), Furniture catalog dialog, Google Fonts runtime stylesheet (IBM Plex Sans Hebrew) (+17 more)

### Community 35 - "Workflow: בדיקת טוטו"
Cohesion: 0.08
Nodes (23): runs-on, steps, timeout-minutes, jobs, e2e, name, on, pull_request (+15 more)

### Community 36 - "עיצוב: סיור מודרך"
Cohesion: 0.19
Nodes (20): roomAt(), roomGraph(), roomRect(), furnishApartment(), apartmentTour(), apply(), area(), byId() (+12 more)

### Community 37 - "בדיקות E2E"
Cohesion: 0.12
Nodes (9): ARGS, { chromium, devices }, ARGS, { chromium }, fs, OUT, path, TYPES (+1 more)

### Community 38 - "Actions.tsx"
Cohesion: 0.20
Nodes (16): ActionDef, MetricField, ActionView(), Card(), Embed(), JsonMetrics(), NotConfigured(), OpenUrl() (+8 more)

### Community 39 - "קמפוס: ארכיטקטורת הבניינים"
Cohesion: 0.21
Nodes (21): Antenna(), Architecture(), Arena(), Bushes(), Cantilever(), DataCenter(), DesignProps, Dish() (+13 more)

### Community 40 - "משחק: מנוע תלת־ממד"
Cohesion: 0.06
Nodes (24): ASSETS, BUILD, BUILDINGS, canvasTex(), fromAsset(), GEO, geo(), makeUnit() (+16 more)

### Community 41 - "קמפוס: בניין חכם"
Cohesion: 0.13
Nodes (23): levelY(), topY(), facadeGeometry(), Batch(), Body(), FACADE_OF, FloorInteraction(), blocked() (+15 more)

### Community 42 - "קמפוס: סיור בתוך בניין"
Cohesion: 0.11
Nodes (29): B(), Cab(), canvasTex(), clamp01(), Corridor(), Doors, inOut(), LEAF (+21 more)

### Community 43 - "אוטומציה: נתוני קרנות"
Cohesion: 0.06
Nodes (24): data, funds, SOURCES, concurrency, cancel-in-progress, group, jobs, update (+16 more)

### Community 44 - "json"
Cohesion: 0.05
Nodes (31): diff(), edges_of(), load(), main(), render(), concurrency, cancel-in-progress, group (+23 more)

### Community 45 - "ג׳רוויס: הולוגרמה תלת־ממדית"
Cohesion: 0.15
Nodes (21): CYAN, DOWN, Dust(), fmtVal(), FundBars(), FundsPodium(), HIGH_RISK, Hologram() (+13 more)

### Community 46 - "משחק: לוגיקת משחק"
Cohesion: 0.13
Nodes (14): ach(), addXP(), allUnlocked(), cd(), countryUnlocked(), has(), level(), levelProgress() (+6 more)

### Community 47 - "עיצוב: תכנון חדרים"
Cohesion: 0.18
Nodes (17): cleanRooms(), footprint(), normalize(), overlap(), planHome(), add(), addC(), check() (+9 more)

### Community 48 - "אפיון: טוטו מספרים כנים"
Cohesion: 0.20
Nodes (13): Constitution Check requirement for every plan, Status states: תקין / תקלה / השרת ענה / לא זמין / לא מחובר, Time-weighted Poisson (Dixon-Coles) model with H2H correction, US1: Honest status for every site, Requirements checklist 002, Implementation plan 002: Toto honest numbers, app.js renderHome() real-log KPIs, app.js setStatus() stale/bundled-copy warning (+5 more)

### Community 49 - "project.py"
Cohesion: 0.08
Nodes (30): ai_review(), _kinds_list(), build(), is_gnd(), is_power(), _lab(), _next_ref(), _supply() (+22 more)

### Community 50 - "קמפוס: הגדרות TypeScript"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 51 - "סטודיו: עלויות שיפוץ"
Cohesion: 0.19
Nodes (18): costOpts(), nis(), nisR(), renderCosts(), renoNow(), checkedDates(), dataReady(), entryFor() (+10 more)

### Community 52 - "react"
Cohesion: 0.13
Nodes (16): PlacedBuilding, Building(), BuildingInterior(), CampusEntry(), FACADE_FILES, FacadeKind, FacadeNight(), files() (+8 more)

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

### Community 58 - "JarvisPanel.tsx"
Cohesion: 0.22
Nodes (15): EXAMPLES, JarvisPanel(), JarvisScene, MOOD_TEXT, SettingsBox(), answerWith(), geminiKey(), gen() (+7 more)

### Community 59 - "קמפוס: הורדת נכסים"
Cohesion: 0.11
Nodes (12): copy(), EZ, models, pub(), root, { chromium }, { join }, root (+4 more)

### Community 60 - "site-shots.cjs"
Cohesion: 0.06
Nodes (29): compat, config, { chromium }, fileOf(), fs, manifestFile, path, previewImage() (+21 more)

### Community 61 - "טוטו: דפים"
Cohesion: 0.21
Nodes (18): bindPages(), BSK_ORDER, bskCard(), bskEntryProbs(), bskEntryResolve(), bskOutcome(), bskTeam(), bskUpcoming() (+10 more)

### Community 62 - "מנוע העיר האמיתית: גאומטריה"
Cohesion: 0.13
Nodes (25): Buf, buf(), buildCity(), area(), centroid(), CityBuilding, cross(), flat() (+17 more)

### Community 63 - "טוטו: תוצאות חיות"
Cohesion: 0.27
Nodes (13): bindLiveDock(), feedLiveIntoLeagues(), fetchLive(), formPicksFor(), groupBy(), LIVE, LIVE_SOURCES, liveLeagueOf() (+5 more)

### Community 64 - "נתוני בורסה: איסוף"
Cohesion: 0.07
Nodes (29): all(), chart(), data, FX, INDICES, pct(), quote(), STOCKS (+21 more)

### Community 65 - "steps"
Cohesion: 0.07
Nodes (27): defaults, runs-on, steps, timeout-minutes, run, GH_TOKEN, jobs, build (+19 more)

### Community 66 - "project.py"
Cohesion: 0.06
Nodes (30): apply_recommendations(), auto_improve(), build(), create(), create_free(), delete(), designs(), fabrication() (+22 more)

### Community 67 - "קמפוס: חוף ומים"
Cohesion: 0.13
Nodes (23): LAKE, PIER, SHORE_T, shorePoint(), Batch(), Boat(), boatMat, fadeRing() (+15 more)

### Community 68 - "Workflow: תקציר"
Cohesion: 0.15
Nodes (12): concurrency, cancel-in-progress, group, jobs, publish, name, on, workflow_dispatch (+4 more)

### Community 69 - "Garden.tsx"
Cohesion: 0.16
Nodes (13): FONT_MEDIUM, Batch(), BLOOM, BLOOM_COLORS, Board(), BOX, CYL, Garden() (+5 more)

### Community 70 - "טוטו: כדורסל"
Cohesion: 0.24
Nodes (11): BSK, BSK_HE, BSK_LEAGUES, BSK_STOP, bskFit(), bskHe(), bskKey(), bskPredict() (+3 more)

### Community 71 - "ג׳רוויס: קרנות פנסיה וגמל"
Cohesion: 0.13
Nodes (17): avg(), fundsReply(), pc(), COMPANIES, companyRe(), Fund, FundQuery, Funds (+9 more)

### Community 72 - "studio/js/app.js"
Cohesion: 0.08
Nodes (43): hasKey(), nearestRatio(), busy(), download(), downscale(), ease(), el(), fileToDataURL() (+35 more)

### Community 73 - "עולם העיר: עצים, טקסטורות ותאורה"
Cohesion: 0.16
Nodes (21): City, rand(), addGroundVariation(), canvasTex(), glassTextures(), houseWallTexture(), seeded(), shingleTexture() (+13 more)

### Community 74 - "קמפוס: פרסום תקציר"
Cohesion: 0.20
Nodes (7): b64url(), cipher, enc, htmlOf(), iv, q, salt

### Community 75 - "refreshGallery"
Cohesion: 0.18
Nodes (16): buildPromptForm(), refreshGallery(), route(), setMode(), setRenderSource(), setVideoSource(), updatePrompts(), updateRenderPrompt() (+8 more)

### Community 76 - "עיצוב: הדפסה וייצוא"
Cohesion: 0.35
Nodes (9): blobToData(), budgetTable(), build(), doFile(), doPrint(), planSvg(), selection(), siteHost() (+1 more)

### Community 77 - "טוטו: שמות קבוצות"
Cohesion: 0.24
Nodes (10): ALIAS, DISC, GENERIC, HE, HE_KEYS, heName(), keySimilarity(), STOP (+2 more)

### Community 78 - "תקציר יומי וסרגל עליון"
Cohesion: 0.09
Nodes (43): Button, ButtonProps, buttonVariants, Tip(), Card(), Days(), DigestPanel(), Gate() (+35 more)

### Community 79 - "mail.ts"
Cohesion: 0.35
Nodes (10): matonBase(), matonKey(), cleanFrom(), fetchList(), gmail(), JMail, MailError, searchMail() (+2 more)

### Community 80 - "Workflow: שלבי נתוני טוטו"
Cohesion: 0.14
Nodes (14): PREV_DIRS, jobs, update, env, name, run, uses, with (+6 more)

### Community 81 - "בדיקות E2E"
Cohesion: 0.22
Nodes (8): { chromium }, DATA, fs, nowIL(), open(), path, ROOT, TYPES

### Community 82 - "קטלוג סקילים"
Cohesion: 0.17
Nodes (12): installed(), metadata, Page(), ANTHROPIC, Catalog, CATALOG, CopyCmd(), DOCS (+4 more)

### Community 83 - "אולם האתרים בתלת ממד"
Cohesion: 0.08
Nodes (58): Hall(), HALL_EXAMPLES, SiteCard(), SiteList(), bracketGeo, CameraFly(), CROWD, dotGeo (+50 more)

### Community 84 - "Props.tsx"
Cohesion: 0.17
Nodes (17): campusRoute(), pt(), useGroups(), Batch(), Benches(), BOX, Cafe(), CANOPY (+9 more)

### Community 85 - "תהליך איסוף הקישורים בין האתרים"
Cohesion: 0.09
Nodes (21): concurrency, cancel-in-progress, group, jobs, update, name, on, schedule (+13 more)

### Community 86 - "מדריכה חיה LiveAvatar"
Cohesion: 0.23
Nodes (11): api(), b64(), LiveAvatar, LiveState, queue, REASON, SIGN_IN, signedIn() (+3 more)

### Community 87 - "דף הבית: כלי וידאו"
Cohesion: 0.54
Nodes (7): addToFileList(), createSampleVideo(), downloadAgain(), downloadDirect(), formatFileSize(), showStatus(), Direct video downloader page (root index.html)

### Community 88 - "צמחייה ותכנון המגרש"
Cohesion: 0.13
Nodes (30): applyWind(), bakedGeometry(), Bed, depthFor(), FlowerBeds(), Foliage(), GrassTufts(), Hedges() (+22 more)

### Community 89 - "עיצוב: דירה"
Cohesion: 0.09
Nodes (33): bounds(), buildApartment(), clamp(), describePlan(), ensureConnected(), HOME_UNDERLAY, homePlan(), nid() (+25 more)

### Community 90 - "דפי HTML: משחק וטוטו"
Cohesion: 0.18
Nodes (11): Google Fonts runtime stylesheet (Rubik, Secular One), Neon Warfront game page (game/index.html), three.js importmap (vendor/three.module.min.js), Site apps nav (links to toto/ and game/), Neon Warfront – turn-based territory strategy game, US4: Accessible game sheet dialog, US3: Self-hosted fonts, no third-party host, Game sheet dialog (#sheet, aria-modal) (+3 more)

### Community 91 - "artwork.py"
Cohesion: 0.19
Nodes (5): _circle(), _label_pos(), silk_lines(), text_strokes(), board_svg()

### Community 92 - "ניווט בין האתרים במפה"
Cohesion: 0.09
Nodes (49): Page(), RealCity, LiveAvatarPanel(), setSiteNavigator(), host(), LinkChips(), NavPanel(), areaButton() (+41 more)

### Community 93 - "משחק: מסך פתיחה"
Cohesion: 0.47
Nodes (3): init(), spawn(), wake()

### Community 94 - "עיצוב: תוכנית דו־ממד"
Cohesion: 0.80
Nodes (5): dim(), drawItem(), drawWall(), el(), render()

### Community 95 - "תהליך צילומי המסך של האתרים"
Cohesion: 0.09
Nodes (21): concurrency, cancel-in-progress, group, jobs, shoot, name, on, schedule (+13 more)

### Community 96 - "materials.ts"
Cohesion: 0.27
Nodes (12): addRoof(), beamCache, canvas(), concreteMaps(), createKit(), disposeKit(), groundTextures(), interiorMaterial() (+4 more)

### Community 97 - "scene3d.js"
Cohesion: 0.18
Nodes (9): buildItem(), clamp(), cm(), isShown(), newId(), NO_COLLIDE, passive(), QUALITY (+1 more)

### Community 98 - "MailPanel.tsx"
Cohesion: 0.11
Nodes (31): Bars(), CalendarView(), Card(), day(), DriveView(), FileList(), hour(), MailPanel() (+23 more)

### Community 99 - "פעולות ומדדים בחדרים"
Cohesion: 0.11
Nodes (22): errors, ids, warnings, buildings, campusLayout, Archetype, BuildingDef, IconName (+14 more)

### Community 118 - "README של קמפוס"
Cohesion: 0.24
Nodes (11): campus-deploy.yml GitHub Actions workflow, Campus README (קמפוס דיגיטלי), Living world (trees, people, water, day/night), npm run sync from devops-hub/portfolio/projects.json, SPIDER tower – one floor per portfolio site, npm run validate pre-build check, Digital Campus – 3D management system, Locked weekly predictions (toto/data/frozen/) (+3 more)

### Community 119 - "store.js"
Cohesion: 0.21
Nodes (15): ago(), refreshProjects(), renderSavedApts(), db(), galleryDelete(), galleryList(), kvGet(), kvSet() (+7 more)

### Community 120 - "catalog.py"
Cohesion: 0.13
Nodes (28): ams1117(), capacitor(), diode(), fmt(), header(), header2(), _key(), led() (+20 more)

### Community 121 - "site-links.ts"
Cohesion: 0.36
Nodes (8): decode(), get(), hub, main(), norm(), siteOf(), sites, siteUrls

### Community 122 - "המרת דמויות אנשים"
Cohesion: 0.10
Nodes (15): io, { ALL_EXTENSIONS }, ANIMS, AVATARS, FBX2GLTF, io, { meshopt, prune, dedup, textureCompress, resample }, { MeshoptEncoder, MeshoptDecoder } (+7 more)

### Community 123 - "web/app.js"
Cohesion: 0.11
Nodes (44): afterNew(), api(), applySelected(), CH, COLORS, curT(), drawScope(), esc() (+36 more)

### Community 124 - "re"
Cohesion: 0.07
Nodes (27): _by_name(), _finish(), kid(), kids(), map_part(), parse_netlist(), parse_schematic(), find() (+19 more)

### Community 125 - "json"
Cohesion: 0.17
Nodes (13): AIError, _ask(), ask_claude(), ask_gemini(), _extract_json(), generate_free(), _http_reason(), interpret() (+5 more)

### Community 126 - "קנבס הקמפוס, שמיים ואפקטים"
Cohesion: 0.07
Nodes (42): @react-three/postprocessing@^3.2.2, findRoom(), LiveInfo, CampusState, EmbedState, Level, Weather, CameraRig() (+34 more)

### Community 127 - "studio/js/catalog.js"
Cohesion: 0.30
Nodes (8): B(), C(), CATALOG, CATALOG_CATS, curvedSofa(), mesh(), P(), worldUV()

### Community 128 - "simulate"
Cohesion: 0.06
Nodes (30): bench_data(), dc_resistance(), courtyard(), _overlap(), place(), put(), run_drc(), import_file() (+22 more)

### Community 129 - "next"
Cohesion: 0.18
Nodes (7): nextConfig, @fontsource/heebo@^5.3.0, next@^15.5.29, metadata, viewport, @fontsource/heebo, next

### Community 130 - "steps"
Cohesion: 0.20
Nodes (10): DIGEST_PASSPHRASE, MATON_API_KEY, steps, env, name, run, uses, with (+2 more)

### Community 131 - "Skyline.tsx"
Cohesion: 0.16
Nodes (16): districtToWorld(), windowTextures(), boulevardRoute(), promenadeRoute(), useWalkers(), rng(), CITY_TEX, facadeMaterial() (+8 more)

### Community 132 - "PCBForge – משרטוט חשמלי לכרטיס מודפס מוכן לייצור"
Cohesion: 0.25
Nodes (7): PCBForge – משרטוט חשמלי לכרטיס מודפס מוכן לייצור, בדיקות, התקנה, מבנה, מגבלות (חשוב לדעת), מה יש בגרסה 0.3, סוגי המעגלים שהתוכנה מתכננת

### Community 133 - "jarvis/sites.ts"
Cohesion: 0.53
Nodes (5): catalog(), gatherSites(), pageCache, readPage(), siteList()

### Community 138 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, prebuild, start, sync, typecheck (+1 more)

### Community 139 - "renderInspector"
Cohesion: 0.32
Nodes (13): buildMaterials(), currentMatId(), onSelect(), renderAptInspector(), renderInspector(), slotName(), surfName(), updateMatHint() (+5 more)

## Ambiguous Edges - Review These
- `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  studio/design/index.html · relation: conceptually_related_to
- `Google Fonts runtime stylesheet (Heebo, Playfair Display)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  studio/index.html · relation: conceptually_related_to
- `Google Fonts runtime stylesheet (Rubik, Secular One)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  game/index.html · relation: conceptually_related_to

## Knowledge Gaps
- **19 isolated node(s):** `graphify knowledge-graph usage rules`, `rtk condensed command output`, `Living world (trees, people, water, day/night)`, `Locked weekly predictions (toto/data/frozen/)`, `Weekly update script (toto/tools/weekly_update.sh)` (+14 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 985 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `עולם העיר: עצים, טקסטורות ותאורה` to `עיצוב: סיור תלת־ממד`, `Skyline.tsx`, `shared.ts`, `status.ts`, `עיצוב: ריהוט חדרים`, `הולכי רגל בעיר`, `טקסטורות ורחבת הכניסה`, `קמפוס: אנשים מהלכים`, `materials.js`, `קמפוס: מפת האתר`, `package.json`, `dependencies`, `עיצוב: סיור מודרך`, `קמפוס: ארכיטקטורת הבניינים`, `משחק: מנוע תלת־ממד`, `קמפוס: בניין חכם`, `קמפוס: סיור בתוך בניין`, `ג׳רוויס: הולוגרמה תלת־ממדית`, `react`, `מנוע העיר האמיתית: גאומטריה`, `קמפוס: חוף ומים`, `Garden.tsx`, `studio/js/app.js`, `אולם האתרים בתלת ממד`, `Props.tsx`, `צמחייה ותכנון המגרש`, `עיצוב: דירה`, `ניווט בין האתרים במפה`, `materials.ts`, `scene3d.js`, `קנבס הקמפוס, שמיים ואפקטים`, `studio/js/catalog.js`?**
  _High betweenness centrality (0.173) - this node is a cross-community bridge._
- **What connects `graphify knowledge-graph usage rules`, `rtk condensed command output`, `Living world (trees, people, water, day/night)` to the rest of the system?**
  _19 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `טוטו: אפליקציה ראשית` be split into smaller, more focused modules?**
  _Cohesion score 0.06575133485888635 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `Skyline.tsx`, `shared.ts`, `live.ts`, `status.ts`, `הולכי רגל בעיר`, `קומת הבורסה ונתוני השוק`, `asset`, `טקסטורות ורחבת הכניסה`, `קמפוס: אנשים מהלכים`, `useCampus`, `קמפוס: מפת האתר`, `package.json`, `dependencies`, `Actions.tsx`, `קמפוס: ארכיטקטורת הבניינים`, `קמפוס: בניין חכם`, `קמפוס: סיור בתוך בניין`, `ג׳רוויס: הולוגרמה תלת־ממדית`, `JarvisPanel.tsx`, `קמפוס: חוף ומים`, `Garden.tsx`, `עולם העיר: עצים, טקסטורות ותאורה`, `תקציר יומי וסרגל עליון`, `קטלוג סקילים`, `אולם האתרים בתלת ממד`, `Props.tsx`, `מדריכה חיה LiveAvatar`, `צמחייה ותכנון המגרש`, `ניווט בין האתרים במפה`, `MailPanel.tsx`, `קנבס הקמפוס, שמיים ואפקטים`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `עיצוב: סיור תלת־ממד` be split into smaller, more focused modules?**
  _Cohesion score 0.06164383561643835 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Google Fonts runtime stylesheet (Heebo, Playfair Display)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._