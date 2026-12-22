# Graph Report - project-2026-01-19  (2026-12-22)

## Corpus Check
- 272 files · ~401,435 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 131 file(s) not represented in the graph (top: .glb 107, .exr 10, (none) 6)
- WARNING: 131 of 410 files seen (32%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 3632 nodes · 8868 edges · 142 communities (121 shown, 21 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 214 edges (avg confidence: 0.85)
- Token cost: 167,653 input · 0 output

## Graph Freshness
- Built from commit: `c58d6091`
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
- useCampus.ts
- status.ts
- עיצוב: ריהוט חדרים
- test_gate.py
- Spec Kit: סקריפטים
- Spec Kit: תהליך עבודה
- קומת הבורסה ונתוני השוק
- Board
- משחק: סאונד
- סטודיו: ממשק דירה
- סטודיו האדריכלות: סצנת התלת־ממד
- floors.ts
- טקסטורות ורחבת הכניסה
- קמפוס: אנשים מהלכים
- react
- useCampus
- קמפוס: מפת האתר
- עמק הסיליקון: איסוף OSM
- עיצוב: עורך פריטים
- package.json
- Workflow: פריסת קמפוס
- סטודיו: AI (Gemini)
- markdown_sections.py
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
- get
- משחק: מנוע דו־ממד
- אפיון: מרכז בקרת מערכות
- סטודיו: קריאת תוכנית דירה
- חוקה ותיעוד קמפוס
- Workflow: עדכון מפת הקוד
- JarvisPanel.tsx
- קמפוס: הורדת נכסים
- ref_fs
- טוטו: דפים
- מנוע העיר האמיתית: גאומטריה
- טוטו: תוצאות חיות
- נתוני בורסה: איסוף
- steps
- project.py
- קמפוס: חוף ומים
- Workflow: תקציר
- funds.ts
- טוטו: כדורסל
- next
- studio/js/app.js
- עולם העיר: עצים, טקסטורות ותאורה
- קמפוס: פרסום תקציר
- Circuit
- עיצוב: הדפסה וייצוא
- טוטו: שמות קבוצות
- תקציר יומי וסרגל עליון
- mail.ts
- Workflow: שלבי נתוני טוטו
- בדיקות E2E
- cn
- אולם האתרים בתלת ממד
- SkillsCatalog.tsx
- תהליך איסוף הקישורים בין האתרים
- מדריכה חיה LiveAvatar
- דף הבית: כלי וידאו
- Foliage.tsx
- apartment.js
- דפי HTML: משחק וטוטו
- electrical
- ניווט בין האתרים במפה
- משחק: מסך פתיחה
- עיצוב: תוכנית דו־ממד
- תהליך צילומי המסך של האתרים
- runRender
- Grid
- MailPanel.tsx
- lib/layout.ts
- גשר עיצוב–סטודיו
- קמפוס: PostCSS
- משחק: Service Worker
- טוטו: עדכון שבועי
- כללי Graphify
- כללי RTK
- README של קמפוס
- steps
- catalog.py
- site-links.ts
- המרת דמויות אנשים
- web/app.js
- re
- json
- קנבס הקמפוס, שמיים ואפקטים
- build_data.py
- simulate
- logic.py
- json
- validate
- PCBForge – משרטוט חשמלי לכרטיס מודפס מוכן לייצור
- reno.js
- scripts
- renderInspector
- train.js
- backtest_basketball.js
- site-shots.cjs
- update
- on

## God Nodes (most connected - your core abstractions)
1. `useCampus` - 78 edges
2. `Studio` - 72 edges
3. `Tour` - 56 edges
4. `react` - 53 edges
5. `three` - 45 edges
6. `cn()` - 44 edges
7. `Renderer3D` - 43 edges
8. `asset()` - 42 edges
9. `simulate()` - 40 edges
10. `Circuit` - 33 edges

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

## Communities (142 total, 21 thin omitted)

### Community 0 - "טוטו: אפליקציה ראשית"
Cohesion: 0.07
Nodes (112): accOf(), addEntry(), analysis(), autofill(), autoSaveForm(), badge(), bestPick(), bind() (+104 more)

### Community 1 - "עיצוב: סיור תלת־ממד"
Cohesion: 0.06
Nodes (15): alphaBox(), canvasTex(), FINISH, FINISH_HEX, hsl(), modelFor(), MODELS, productOf() (+7 more)

### Community 2 - "assembly.py"
Cohesion: 0.07
Nodes (31): assembly_pdf(), bench_data(), dc_resistance(), _draw_ops_pdf(), drawing(), drawing_svg(), _fmt_ohm(), _fmt_v() (+23 more)

### Community 3 - "עיצוב: ליבת האפליקציה"
Cohesion: 0.09
Nodes (62): applyHero(), bindEvents(), buildForm(), defaultRoomList(), dims(), enterImmersive(), estimate(), exitImmersive() (+54 more)

### Community 4 - "ג׳רוויס: המוח"
Cohesion: 0.11
Nodes (39): analysisText(), esc(), FINAL, findBuilding(), findSites(), forms(), GENERIC, has() (+31 more)

### Community 5 - "עיצוב: עורך תמונות"
Cohesion: 0.13
Nodes (33): applyFilter(), bindStage(), cloneDab(), composite(), dab(), db(), del(), dilate() (+25 more)

### Community 6 - "ג׳רוויס: מאגר המצב"
Cohesion: 0.18
Nodes (16): Reply, Visual, Quote, canListen(), canSpeak(), Ctor(), hebrewVoice(), listen() (+8 more)

### Community 7 - "shared.ts"
Cohesion: 0.06
Nodes (48): panelMat, Bench(), Chairs(), ChartWall(), Desk(), HoloTable(), Monitor(), Portal() (+40 more)

### Community 8 - "טוטו: מנוע תחזיות"
Cohesion: 0.09
Nodes (42): addDays(), addTeam(), DATA, daysBetween(), DB, emptyLeague(), ESPN_DOWN, espnMonth() (+34 more)

### Community 9 - "משחק: ממשק משתמש"
Cohesion: 0.13
Nodes (42): afterCombat(), attackDialog(), back(), bindInput(), briefing(), buildDialog(), closeModal(), deselect() (+34 more)

### Community 10 - "useCampus.ts"
Cohesion: 0.14
Nodes (19): districts, Minimap(), tx(), tz(), describe(), FALLBACK, geolocate(), hhmm() (+11 more)

### Community 11 - "status.ts"
Cohesion: 0.09
Nodes (41): metadata, Page(), FloorShell(), Card(), details(), hostOf(), Preview(), SitesGallery() (+33 more)

### Community 12 - "עיצוב: ריהוט חדרים"
Cohesion: 0.07
Nodes (15): buildItem(), bedroom(), dimCache, dims(), dining(), extents(), FURNISH_STYLES, living() (+7 more)

### Community 13 - "test_gate.py"
Cohesion: 0.12
Nodes (8): copper_items(), _pad_geom(), run_drc(), _board_builder(), bb(), route(), Rules, Wiring

### Community 14 - "Spec Kit: סקריפטים"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 15 - "Spec Kit: תהליך עבודה"
Cohesion: 0.05
Nodes (37): args, inputs, integration, spec, speckit_review_plan_verdict, speckit_review_spec_verdict, default, prompt (+29 more)

### Community 16 - "קומת הבורסה ונתוני השוק"
Cohesion: 0.15
Nodes (25): metadata, Page(), COLS, MarketFloor(), load(), n1(), pctClass(), Pick() (+17 more)

### Community 17 - "Board"
Cohesion: 0.08
Nodes (18): _circle(), _label_pos(), silk_lines(), bom_csv(), bom_rows(), cpl_csv(), fab_zip(), full_bom_csv() (+10 more)

### Community 18 - "משחק: סאונד"
Cohesion: 0.13
Nodes (33): _arp(), battleEnd(), boom(), buy(), capture(), click(), duck(), engine() (+25 more)

### Community 19 - "סטודיו: ממשק דירה"
Cohesion: 0.16
Nodes (33): aptStyle(), areaCard(), autosave, buildAptUI(), buildFromRaw(), buildLightUI(), buildLocal(), calibrate() (+25 more)

### Community 20 - "סטודיו האדריכלות: סצנת התלת־ממד"
Cohesion: 0.05
Nodes (38): brushed(), cache, canvas(), fbm(), fromField(), genArt(), genFabric(), genGarden() (+30 more)

### Community 21 - "floors.ts"
Cohesion: 0.10
Nodes (22): districtById, categories, CATEGORY_COLOR, floorById, floors, levelIn, LOCAL_PROJECTS, NO_EMBED_HOSTS (+14 more)

### Community 22 - "טקסטורות ורחבת הכניסה"
Cohesion: 0.16
Nodes (25): darkMetal, G, Hardscape(), LaneDashes(), Lawn(), Paths(), pbr(), Plaza() (+17 more)

### Community 23 - "קמפוס: אנשים מהלכים"
Cohesion: 0.05
Nodes (55): GUIDE, Guide(), rng(), CityData, advance(), buildNet(), cell(), Net (+47 more)

### Community 24 - "react"
Cohesion: 0.10
Nodes (25): canEmbed(), PlacedBuilding, Building(), BuildingInterior(), Room(), CampusEntry(), onDone(), HoloSign() (+17 more)

### Community 25 - "useCampus"
Cohesion: 0.16
Nodes (26): Page(), Button, ButtonProps, buttonVariants, TooltipProvider, isSleepyHost(), BuildingPanel(), CampusApp() (+18 more)

### Community 26 - "קמפוס: מפת האתר"
Cohesion: 0.07
Nodes (45): angleOf(), BOULEVARD, DB, District, FacadeStyle, forecourtLen(), inDistrict(), names (+37 more)

### Community 27 - "עמק הסיליקון: איסוף OSM"
Cohesion: 0.05
Nodes (39): APT, AREAS, b, buildings, ENDPOINTS, green, height(), HOUSE (+31 more)

### Community 28 - "עיצוב: עורך פריטים"
Cohesion: 0.16
Nodes (29): actionsHtml(), add(), apply(), bounds(), briefKey(), chaise(), choose(), commit() (+21 more)

### Community 29 - "package.json"
Cohesion: 0.05
Nodes (58): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, cmdk@^1.1.1, @fontsource/heebo@^5.3.0, framer-motion@^14.14.0, gsap@^3.15.1, livekit-client@^2.26.3 (+50 more)

### Community 30 - "Workflow: פריסת קמפוס"
Cohesion: 0.07
Nodes (27): concurrency, cancel-in-progress, group, runs-on, steps, timeout-minutes, BASE_PATH, NEXT_TELEMETRY_DISABLED (+19 more)

### Community 31 - "סטודיו: AI (Gemini)"
Cohesion: 0.14
Nodes (30): AIError, analyzePlan(), availableModels(), BLOCKED, call(), dataURLtoPart(), discoverModels(), fallbackModel() (+22 more)

### Community 32 - "markdown_sections.py"
Cohesion: 0.15
Nodes (8): _anchor(), _link_labels(), _main(), replace_section(), SectionCandidate, SectionDiagnostic, SectionReplacementError, validate_section_selector()

### Community 33 - "router.py"
Cohesion: 0.11
Nodes (7): board_pads(), CopperPad, Track, Via, Router, _simplify(), _track_len()

### Community 34 - "סטודיו ועיצוב: תיעוד ותכונות"
Cohesion: 0.11
Nodes (25): ARCHI Studio – interior design, 3D and AI renders, Blender 4.x GLB + Cycles script export, Floor plan to 3D apartment (browser reading or Gemini), AI rendering with Gemini / Nano Banana (strict mode), Render file naming <style>-<room>.jpg, 'לסטודיו ולשיפוץ' open-in-ARCHI button (bridge.js), Furniture catalog dialog, Google Fonts runtime stylesheet (IBM Plex Sans Hebrew) (+17 more)

### Community 35 - "Workflow: בדיקת טוטו"
Cohesion: 0.08
Nodes (23): runs-on, steps, timeout-minutes, jobs, e2e, name, on, pull_request (+15 more)

### Community 36 - "עיצוב: סיור מודרך"
Cohesion: 0.18
Nodes (21): roomAt(), roomGraph(), roomRect(), furnishApartment(), apartmentTour(), apply(), area(), byId() (+13 more)

### Community 37 - "בדיקות E2E"
Cohesion: 0.12
Nodes (9): ARGS, { chromium, devices }, ARGS, { chromium }, fs, OUT, path, TYPES (+1 more)

### Community 38 - "Actions.tsx"
Cohesion: 0.16
Nodes (19): ActionDef, Archetype, MetricField, RoomKind, ActionView(), Card(), Embed(), JsonMetrics() (+11 more)

### Community 39 - "קמפוס: ארכיטקטורת הבניינים"
Cohesion: 0.21
Nodes (21): Antenna(), Architecture(), Arena(), Bushes(), Cantilever(), DataCenter(), DesignProps, Dish() (+13 more)

### Community 40 - "משחק: מנוע תלת־ממד"
Cohesion: 0.06
Nodes (24): ASSETS, BUILD, BUILDINGS, canvasTex(), fromAsset(), GEO, geo(), makeUnit() (+16 more)

### Community 41 - "קמפוס: בניין חכם"
Cohesion: 0.14
Nodes (22): levelY(), topY(), facadeGeometry(), Batch(), Body(), FACADE_OF, FloorInteraction(), blocked() (+14 more)

### Community 42 - "קמפוס: סיור בתוך בניין"
Cohesion: 0.11
Nodes (29): B(), Cab(), canvasTex(), clamp01(), Corridor(), Doors, inOut(), LEAF (+21 more)

### Community 43 - "אוטומציה: נתוני קרנות"
Cohesion: 0.06
Nodes (24): data, funds, SOURCES, concurrency, cancel-in-progress, group, jobs, update (+16 more)

### Community 44 - "json"
Cohesion: 0.10
Nodes (10): add(), get(), prev_bsk(), call(), current_rounds(), fetch_rounds(), merge(), prev_paths() (+2 more)

### Community 45 - "ג׳רוויס: הולוגרמה תלת־ממדית"
Cohesion: 0.16
Nodes (20): CYAN, DOWN, Dust(), fmtVal(), FundBars(), FundsPodium(), HIGH_RISK, Hologram() (+12 more)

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
Cohesion: 0.13
Nodes (17): build(), is_gnd(), is_power(), _lab(), _next_ref(), _supply(), volts_in_name(), apply_actions() (+9 more)

### Community 50 - "קמפוס: הגדרות TypeScript"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 51 - "סטודיו: עלויות שיפוץ"
Cohesion: 0.19
Nodes (18): costOpts(), nis(), nisR(), renderCosts(), renoNow(), checkedDates(), dataReady(), entryFor() (+10 more)

### Community 52 - "get"
Cohesion: 0.19
Nodes (18): assignSelect(), closeEditor(), extractFrames(), get(), makeMovie(), once(), photoRooms(), records() (+10 more)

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
Cohesion: 0.17
Nodes (11): concurrency, cancel-in-progress, group, name, on, push, workflow_dispatch, permissions (+3 more)

### Community 58 - "JarvisPanel.tsx"
Cohesion: 0.22
Nodes (15): EXAMPLES, JarvisPanel(), JarvisScene, MOOD_TEXT, SettingsBox(), answerWith(), geminiKey(), gen() (+7 more)

### Community 59 - "קמפוס: הורדת נכסים"
Cohesion: 0.11
Nodes (12): copy(), EZ, models, pub(), root, { chromium }, { join }, root (+4 more)

### Community 60 - "ref_fs"
Cohesion: 0.16
Nodes (9): ctx, fs, vm, ctx, fs, vm, ctx, fs (+1 more)

### Community 61 - "טוטו: דפים"
Cohesion: 0.21
Nodes (18): bindPages(), BSK_ORDER, bskCard(), bskEntryProbs(), bskEntryResolve(), bskOutcome(), bskTeam(), bskUpcoming() (+10 more)

### Community 62 - "מנוע העיר האמיתית: גאומטריה"
Cohesion: 0.12
Nodes (26): Buf, buf(), buildCity(), area(), centroid(), City, CityBuilding, cross() (+18 more)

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
Cohesion: 0.05
Nodes (40): to_spec(), apply_recommendations(), auto_improve(), backup_data(), build(), create(), create_free(), delete() (+32 more)

### Community 67 - "קמפוס: חוף ומים"
Cohesion: 0.08
Nodes (38): districtToWorld(), boulevardRoute(), promenadeRoute(), useWalkers(), LAKE, PIER, SHORE, SHORE_T (+30 more)

### Community 68 - "Workflow: תקציר"
Cohesion: 0.09
Nodes (22): concurrency, cancel-in-progress, group, DIGEST_PASSPHRASE, MATON_API_KEY, jobs, publish, name (+14 more)

### Community 69 - "funds.ts"
Cohesion: 0.14
Nodes (16): avg(), fundsReply(), pc(), COMPANIES, companyRe(), Fund, FundQuery, Funds (+8 more)

### Community 70 - "טוטו: כדורסל"
Cohesion: 0.24
Nodes (11): BSK, BSK_HE, BSK_LEAGUES, BSK_STOP, bskFit(), bskHe(), bskKey(), bskPredict() (+3 more)

### Community 71 - "next"
Cohesion: 0.22
Nodes (5): nextConfig, next@^15.5.29, metadata, viewport, next

### Community 72 - "studio/js/app.js"
Cohesion: 0.05
Nodes (63): ago(), buildPromptForm(), buildRoomUI(), debounce(), download(), downscale(), el(), fileToDataURL() (+55 more)

### Community 73 - "עולם העיר: עצים, טקסטורות ותאורה"
Cohesion: 0.23
Nodes (17): rand(), addGroundVariation(), canvasTex(), glassTextures(), houseWallTexture(), seeded(), shingleTexture(), CAR_COLOURS (+9 more)

### Community 74 - "קמפוס: פרסום תקציר"
Cohesion: 0.20
Nodes (7): b64url(), cipher, enc, htmlOf(), iv, q, salt

### Community 75 - "Circuit"
Cohesion: 0.16
Nodes (12): Circuit, blinker(), _clamp(), divider(), gate(), gate_machine(), indicator(), _led_resistor() (+4 more)

### Community 76 - "עיצוב: הדפסה וייצוא"
Cohesion: 0.35
Nodes (9): blobToData(), budgetTable(), build(), doFile(), doPrint(), planSvg(), selection(), siteHost() (+1 more)

### Community 77 - "טוטו: שמות קבוצות"
Cohesion: 0.24
Nodes (10): ALIAS, DISC, GENERIC, HE, HE_KEYS, heName(), keySimilarity(), STOP (+2 more)

### Community 78 - "תקציר יומי וסרגל עליון"
Cohesion: 0.13
Nodes (24): Card(), Days(), Gate(), Items(), Open(), PhoneLink(), copy(), Report() (+16 more)

### Community 79 - "mail.ts"
Cohesion: 0.35
Nodes (10): matonBase(), matonKey(), cleanFrom(), fetchList(), gmail(), JMail, MailError, searchMail() (+2 more)

### Community 80 - "Workflow: שלבי נתוני טוטו"
Cohesion: 0.20
Nodes (10): PREV_DIRS, env, name, run, uses, with, working-directory, steps (+2 more)

### Community 81 - "בדיקות E2E"
Cohesion: 0.22
Nodes (8): { chromium }, DATA, fs, nowIL(), open(), path, ROOT, TYPES

### Community 82 - "cn"
Cohesion: 0.31
Nodes (14): Tip(), Dock(), DockItem(), JarvisButton(), Compass(), Conditions(), item(), Crumb() (+6 more)

### Community 83 - "אולם האתרים בתלת ממד"
Cohesion: 0.07
Nodes (55): Hall, Page(), Hall(), HALL_EXAMPLES, SiteCard(), SiteList(), bracketGeo, CameraFly() (+47 more)

### Community 84 - "SkillsCatalog.tsx"
Cohesion: 0.17
Nodes (12): installed(), metadata, Page(), ANTHROPIC, Catalog, CATALOG, CopyCmd(), DOCS (+4 more)

### Community 85 - "תהליך איסוף הקישורים בין האתרים"
Cohesion: 0.09
Nodes (21): concurrency, cancel-in-progress, group, jobs, update, name, on, schedule (+13 more)

### Community 86 - "מדריכה חיה LiveAvatar"
Cohesion: 0.20
Nodes (12): LiveAvatarPanel(), api(), b64(), LiveAvatar, LiveState, queue, REASON, SIGN_IN (+4 more)

### Community 87 - "דף הבית: כלי וידאו"
Cohesion: 0.54
Nodes (7): addToFileList(), createSampleVideo(), downloadAgain(), downloadDirect(), formatFileSize(), showStatus(), Direct video downloader page (root index.html)

### Community 88 - "Foliage.tsx"
Cohesion: 0.07
Nodes (57): applyWind(), bakedGeometry(), Bed, depthFor(), FlowerBeds(), Foliage(), GrassTufts(), Hedges() (+49 more)

### Community 89 - "apartment.js"
Cohesion: 0.09
Nodes (36): bounds(), buildApartment(), clamp(), describePlan(), ensureConnected(), HOME_UNDERLAY, homePlan(), nid() (+28 more)

### Community 90 - "דפי HTML: משחק וטוטו"
Cohesion: 0.18
Nodes (11): Google Fonts runtime stylesheet (Rubik, Secular One), Neon Warfront game page (game/index.html), three.js importmap (vendor/three.module.min.js), Site apps nav (links to toto/ and game/), Neon Warfront – turn-based territory strategy game, US4: Accessible game sheet dialog, US3: Self-hosted fonts, no third-party host, Game sheet dialog (#sheet, aria-modal) (+3 more)

### Community 91 - "electrical"
Cohesion: 0.14
Nodes (3): electrical(), stages(), GateBoard

### Community 92 - "ניווט בין האתרים במפה"
Cohesion: 0.10
Nodes (47): Page(), RealCity, host(), LinkChips(), NavPanel(), areaButton(), SiteCard(), dataUrl() (+39 more)

### Community 93 - "משחק: מסך פתיחה"
Cohesion: 0.47
Nodes (3): init(), spawn(), wake()

### Community 94 - "עיצוב: תוכנית דו־ממד"
Cohesion: 0.80
Nodes (5): dim(), drawItem(), drawWall(), el(), render()

### Community 95 - "תהליך צילומי המסך של האתרים"
Cohesion: 0.09
Nodes (21): concurrency, cancel-in-progress, group, jobs, shoot, name, on, schedule (+13 more)

### Community 96 - "runRender"
Cohesion: 0.32
Nodes (12): nearestRatio(), busy(), ease(), kenBurns(), pickMime(), recordCanvas(), recordTour(), retryNote() (+4 more)

### Community 98 - "MailPanel.tsx"
Cohesion: 0.11
Nodes (31): Bars(), CalendarView(), Card(), day(), DriveView(), FileList(), hour(), MailPanel() (+23 more)

### Community 99 - "lib/layout.ts"
Cohesion: 0.15
Nodes (13): sites, errors, ids, warnings, buildings, campusLayout, BuildingDef, RoomDef (+5 more)

### Community 118 - "README של קמפוס"
Cohesion: 0.24
Nodes (11): campus-deploy.yml GitHub Actions workflow, Campus README (קמפוס דיגיטלי), Living world (trees, people, water, day/night), npm run sync from devops-hub/portfolio/projects.json, SPIDER tower – one floor per portfolio site, npm run validate pre-build check, Digital Campus – 3D management system, Locked weekly predictions (toto/data/frozen/) (+3 more)

### Community 119 - "steps"
Cohesion: 0.20
Nodes (10): jobs, update, name, run, uses, with, runs-on, steps (+2 more)

### Community 120 - "catalog.py"
Cohesion: 0.09
Nodes (35): ams1117(), capacitor(), diode(), fmt(), header(), header2(), _key(), led() (+27 more)

### Community 121 - "site-links.ts"
Cohesion: 0.36
Nodes (8): decode(), get(), hub, main(), norm(), siteOf(), sites, siteUrls

### Community 122 - "המרת דמויות אנשים"
Cohesion: 0.10
Nodes (15): io, { ALL_EXTENSIONS }, ANIMS, AVATARS, FBX2GLTF, io, { meshopt, prune, dedup, textureCompress, resample }, { MeshoptEncoder, MeshoptDecoder } (+7 more)

### Community 123 - "web/app.js"
Cohesion: 0.08
Nodes (61): afterNew(), api(), applySelected(), CH, COLORS, curT(), drawScope(), esc() (+53 more)

### Community 124 - "re"
Cohesion: 0.09
Nodes (20): _by_name(), _finish(), kid(), kids(), map_part(), parse_netlist(), parse_schematic(), find() (+12 more)

### Community 125 - "json"
Cohesion: 0.23
Nodes (13): ai_review(), AIError, _ask(), ask_claude(), ask_gemini(), _extract_json(), generate_free(), _http_reason() (+5 more)

### Community 126 - "קנבס הקמפוס, שמיים ואפקטים"
Cohesion: 0.06
Nodes (50): @react-three/drei@^10.7.9, @react-three/fiber@^9.8.2, @react-three/postprocessing@^3.2.2, CameraRig(), computeView(), fitDistance(), View, CampusCanvas() (+42 more)

### Community 127 - "build_data.py"
Cohesion: 0.27
Nodes (6): american_to_prob(), espn_odds(), espn_year(), get(), key(), t()

### Community 128 - "simulate"
Cohesion: 0.07
Nodes (22): courtyard(), _overlap(), place(), put(), import_file(), jexp(), _led_is(), measurement() (+14 more)

### Community 129 - "logic.py"
Cohesion: 0.16
Nodes (18): arduino(), browser_view(), compile_safety(), ev(), ExprError, outputs_of(), parse(), and_e() (+10 more)

### Community 130 - "json"
Cohesion: 0.39
Nodes (5): diff(), edges_of(), load(), main(), render()

### Community 132 - "PCBForge – משרטוט חשמלי לכרטיס מודפס מוכן לייצור"
Cohesion: 0.22
Nodes (8): PCBForge – משרטוט חשמלי לכרטיס מודפס מוכן לייצור, בדיקות, התקנה, חדש בגרסה 0.4: בקר שער / מחסום חניה, מבנה, מגבלות (חשוב לדעת), מה יש בגרסה 0.3, סוגי המעגלים שהתוכנה מתכננת

### Community 134 - "reno.js"
Cohesion: 0.21
Nodes (13): breakWall(), canBreak(), isSafeRoom(), near(), onSeg(), onSegRemoved(), RENO_DEFAULTS, renoEstimate() (+5 more)

### Community 138 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, prebuild, start, sync, typecheck (+1 more)

### Community 139 - "renderInspector"
Cohesion: 0.30
Nodes (15): buildItemList(), buildMaterials(), currentMatId(), esc(), onSelect(), renderAptInspector(), renderInspector(), renderTemplates() (+7 more)

### Community 140 - "train.js"
Cohesion: 0.15
Nodes (11): concurrency, cancel-in-progress, group, name, permissions, contents, ctx, DIR (+3 more)

### Community 141 - "backtest_basketball.js"
Cohesion: 0.18
Nodes (6): compat, config, ctx, fs, path, vm

### Community 143 - "site-shots.cjs"
Cohesion: 0.27
Nodes (9): { chromium }, fileOf(), fs, manifestFile, path, previewImage(), sites, sleepy() (+1 more)

### Community 149 - "update"
Cohesion: 0.50
Nodes (4): jobs, update, runs-on, timeout-minutes

### Community 150 - "on"
Cohesion: 0.50
Nodes (4): on, schedule, workflow_dispatch, cron

## Ambiguous Edges - Review These
- `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  studio/design/index.html · relation: conceptually_related_to
- `Google Fonts runtime stylesheet (Heebo, Playfair Display)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  studio/index.html · relation: conceptually_related_to
- `Google Fonts runtime stylesheet (Rubik, Secular One)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  game/index.html · relation: conceptually_related_to

## Knowledge Gaps
- **19 isolated node(s):** `graphify knowledge-graph usage rules`, `rtk condensed command output`, `Living world (trees, people, water, day/night)`, `Locked weekly predictions (toto/data/frozen/)`, `Weekly update script (toto/tools/weekly_update.sh)` (+14 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1024 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **21 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `קנבס הקמפוס, שמיים ואפקטים` to `עיצוב: סיור תלת־ממד`, `shared.ts`, `עיצוב: ריהוט חדרים`, `סטודיו האדריכלות: סצנת התלת־ממד`, `טקסטורות ורחבת הכניסה`, `קמפוס: אנשים מהלכים`, `react`, `קמפוס: מפת האתר`, `package.json`, `עיצוב: סיור מודרך`, `קמפוס: ארכיטקטורת הבניינים`, `משחק: מנוע תלת־ממד`, `קמפוס: בניין חכם`, `קמפוס: סיור בתוך בניין`, `ג׳רוויס: הולוגרמה תלת־ממדית`, `מנוע העיר האמיתית: גאומטריה`, `קמפוס: חוף ומים`, `studio/js/app.js`, `עולם העיר: עצים, טקסטורות ותאורה`, `אולם האתרים בתלת ממד`, `Foliage.tsx`, `apartment.js`, `ניווט בין האתרים במפה`?**
  _High betweenness centrality (0.145) - this node is a cross-community bridge._
- **What connects `graphify knowledge-graph usage rules`, `rtk condensed command output`, `Living world (trees, people, water, day/night)` to the rest of the system?**
  _19 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `טוטו: אפליקציה ראשית` be split into smaller, more focused modules?**
  _Cohesion score 0.06575133485888635 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `shared.ts`, `useCampus.ts`, `status.ts`, `קומת הבורסה ונתוני השוק`, `floors.ts`, `טקסטורות ורחבת הכניסה`, `קמפוס: אנשים מהלכים`, `useCampus`, `קמפוס: מפת האתר`, `package.json`, `Actions.tsx`, `קמפוס: ארכיטקטורת הבניינים`, `קמפוס: בניין חכם`, `קמפוס: סיור בתוך בניין`, `ג׳רוויס: הולוגרמה תלת־ממדית`, `JarvisPanel.tsx`, `קמפוס: חוף ומים`, `עולם העיר: עצים, טקסטורות ותאורה`, `תקציר יומי וסרגל עליון`, `cn`, `אולם האתרים בתלת ממד`, `SkillsCatalog.tsx`, `מדריכה חיה LiveAvatar`, `Foliage.tsx`, `ניווט בין האתרים במפה`, `MailPanel.tsx`, `קנבס הקמפוס, שמיים ואפקטים`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Should `עיצוב: סיור תלת־ממד` be split into smaller, more focused modules?**
  _Cohesion score 0.06164383561643835 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Google Fonts runtime stylesheet (Heebo, Playfair Display)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._