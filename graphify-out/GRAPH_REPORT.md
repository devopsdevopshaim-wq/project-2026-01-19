# Graph Report - project-2026-01-19  (2026-12-22)

## Corpus Check
- 274 files · ~403,710 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 131 file(s) not represented in the graph (top: .glb 107, .exr 10, (none) 6)
- WARNING: 131 of 412 files seen (32%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 3656 nodes · 8935 edges · 148 communities (124 shown, 24 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 219 edges (avg confidence: 0.85)
- Token cost: 167,653 input · 0 output

## Graph Freshness
- Built from commit: `81f98ee2`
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
- os
- Spec Kit: סקריפטים
- Spec Kit: תהליך עבודה
- קומת הבורסה ונתוני השוק
- artwork.py
- משחק: סאונד
- סטודיו: ממשק דירה
- סטודיו האדריכלות: סצנת התלת־ממד
- floors.ts
- טקסטורות ורחבת הכניסה
- קמפוס: אנשים מהלכים
- materials.ts
- useCampus
- קמפוס: מפת האתר
- עמק הסיליקון: איסוף OSM
- עיצוב: עורך פריטים
- package.json
- Workflow: פריסת קמפוס
- סטודיו: AI (Gemini)
- markdown_sections.py
- test_gate.py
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
- ai.py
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
- esc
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
- asset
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
- footprints.py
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
- site.ts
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
- Life.tsx
- catalog.py
- site-links.ts
- המרת דמויות אנשים
- web/app.js
- kicad_import.py
- Props.tsx
- קנבס הקמפוס, שמיים ואפקטים
- parse
- simulate
- logic.py
- Garden.tsx
- re
- PCBForge – משרטוט חשמלי לכרטיס מודפס מוכן לייצור
- Pedestrians.tsx
- reno.js
- _Gerber
- autoplace.py
- scripts
- studio/js/catalog.js
- train.js
- backtest_basketball.js
- hall/page.tsx
- site-shots.cjs
- real/page.tsx
- battle3d.js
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

## Communities (148 total, 24 thin omitted)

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
Cohesion: 0.12
Nodes (27): EXAMPLES, JarvisPanel(), JarvisScene, MOOD_TEXT, SettingsBox(), Visual, answerWith(), geminiKey() (+19 more)

### Community 7 - "shared.ts"
Cohesion: 0.12
Nodes (24): Room(), Bench(), Chairs(), ChartWall(), Desk(), HoloTable(), Monitor(), Portal() (+16 more)

### Community 8 - "טוטו: מנוע תחזיות"
Cohesion: 0.09
Nodes (42): addDays(), addTeam(), DATA, daysBetween(), DB, emptyLeague(), ESPN_DOWN, espnMonth() (+34 more)

### Community 9 - "משחק: ממשק משתמש"
Cohesion: 0.13
Nodes (42): afterCombat(), attackDialog(), back(), bindInput(), briefing(), buildDialog(), closeModal(), deselect() (+34 more)

### Community 10 - "useCampus.ts"
Cohesion: 0.27
Nodes (11): describe(), FALLBACK, geolocate(), hhmm(), LiveInfo, placeName(), savedLoc(), saveLoc() (+3 more)

### Community 11 - "status.ts"
Cohesion: 0.10
Nodes (34): @radix-ui/react-dialog@^1.3.1, Dock(), DockItem(), JarvisButton(), Group, groupOf(), GROUPS, HealthBoard() (+26 more)

### Community 12 - "עיצוב: ריהוט חדרים"
Cohesion: 0.05
Nodes (50): buildItem(), bedroom(), dimCache, dims(), dining(), extents(), FURNISH_STYLES, living() (+42 more)

### Community 13 - "os"
Cohesion: 0.10
Nodes (11): delete(), restore(), _save_design(), _valid(), data_dir(), load(), _path(), _read() (+3 more)

### Community 14 - "Spec Kit: סקריפטים"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 15 - "Spec Kit: תהליך עבודה"
Cohesion: 0.05
Nodes (37): args, inputs, integration, spec, speckit_review_plan_verdict, speckit_review_spec_verdict, default, prompt (+29 more)

### Community 16 - "קומת הבורסה ונתוני השוק"
Cohesion: 0.15
Nodes (26): metadata, Page(), COLS, MarketFloor(), load(), n1(), pctClass(), Pick() (+18 more)

### Community 17 - "artwork.py"
Cohesion: 0.19
Nodes (5): _circle(), _label_pos(), silk_lines(), text_strokes(), board_svg()

### Community 18 - "משחק: סאונד"
Cohesion: 0.13
Nodes (33): _arp(), battleEnd(), boom(), buy(), capture(), click(), duck(), engine() (+25 more)

### Community 19 - "סטודיו: ממשק דירה"
Cohesion: 0.14
Nodes (37): aptStyle(), areaCard(), autosave, buildAptUI(), buildFromRaw(), buildLocal(), buildRoomUI(), calibrate() (+29 more)

### Community 20 - "סטודיו האדריכלות: סצנת התלת־ממד"
Cohesion: 0.08
Nodes (6): clamp(), isShown(), newId(), passive(), Studio, TUCK()

### Community 21 - "floors.ts"
Cohesion: 0.18
Nodes (9): categories, CATEGORY_COLOR, floorById, levelIn, LOCAL_PROJECTS, NO_EMBED_HOSTS, order, PortfolioProject (+1 more)

### Community 22 - "טקסטורות ורחבת הכניסה"
Cohesion: 0.15
Nodes (25): darkMetal, G, Hardscape(), Lawn(), Paths(), pbr(), Plaza(), Pulses() (+17 more)

### Community 23 - "קמפוס: אנשים מהלכים"
Cohesion: 0.06
Nodes (46): additiveCache, Agent, angleLerp(), Anim, biped, bipedClips(), boulevardRoute(), clipsForModel() (+38 more)

### Community 24 - "materials.ts"
Cohesion: 0.27
Nodes (12): addRoof(), beamCache, BuildingKit, canvas(), concreteMaps(), createKit(), groundTextures(), interiorMaterial() (+4 more)

### Community 25 - "useCampus"
Cohesion: 0.14
Nodes (24): Page(), TooltipProvider, districts, isSleepyHost(), BuildingPanel(), CampusApp(), CampusCanvas, useKeyboard() (+16 more)

### Community 26 - "קמפוס: מפת האתר"
Cohesion: 0.08
Nodes (33): angleOf(), BOULEVARD, DB, District, districtToWorld(), FacadeStyle, forecourtLen(), inDistrict() (+25 more)

### Community 27 - "עמק הסיליקון: איסוף OSM"
Cohesion: 0.05
Nodes (39): APT, AREAS, b, buildings, ENDPOINTS, green, height(), HOUSE (+31 more)

### Community 28 - "עיצוב: עורך פריטים"
Cohesion: 0.16
Nodes (29): actionsHtml(), add(), apply(), bounds(), briefKey(), chaise(), choose(), commit() (+21 more)

### Community 29 - "package.json"
Cohesion: 0.04
Nodes (65): nextConfig, dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, cmdk@^1.1.1, @fontsource/heebo@^5.3.0, framer-motion@^14.14.0, gsap@^3.15.1 (+57 more)

### Community 30 - "Workflow: פריסת קמפוס"
Cohesion: 0.07
Nodes (27): concurrency, cancel-in-progress, group, runs-on, steps, timeout-minutes, BASE_PATH, NEXT_TELEMETRY_DISABLED (+19 more)

### Community 31 - "סטודיו: AI (Gemini)"
Cohesion: 0.15
Nodes (29): AIError, analyzePlan(), availableModels(), BLOCKED, call(), dataURLtoPart(), discoverModels(), fallbackModel() (+21 more)

### Community 32 - "markdown_sections.py"
Cohesion: 0.12
Nodes (18): ExprError, parse(), and_e(), atom(), cmp_e(), not_e(), or_e(), peek() (+10 more)

### Community 33 - "test_gate.py"
Cohesion: 0.07
Nodes (24): copper_items(), _pad_geom(), run_drc(), bom_csv(), bom_rows(), cpl_csv(), fab_zip(), full_bom_csv() (+16 more)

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
Cohesion: 0.22
Nodes (15): MetricField, ActionView(), Card(), Embed(), JsonMetrics(), NotConfigured(), OpenUrl(), Phase (+7 more)

### Community 39 - "קמפוס: ארכיטקטורת הבניינים"
Cohesion: 0.21
Nodes (21): Antenna(), Architecture(), Arena(), Bushes(), Cantilever(), DataCenter(), DesignProps, Dish() (+13 more)

### Community 40 - "משחק: מנוע תלת־ממד"
Cohesion: 0.06
Nodes (24): ASSETS, BUILD, BUILDINGS, canvasTex(), fromAsset(), GEO, geo(), makeUnit() (+16 more)

### Community 41 - "קמפוס: בניין חכם"
Cohesion: 0.13
Nodes (24): levelY(), topY(), facadeGeometry(), FacadeKind, Batch(), Body(), FACADE_OF, FloorInteraction() (+16 more)

### Community 42 - "קמפוס: סיור בתוך בניין"
Cohesion: 0.11
Nodes (29): B(), Cab(), canvasTex(), clamp01(), Corridor(), Doors, inOut(), LEAF (+21 more)

### Community 43 - "אוטומציה: נתוני קרנות"
Cohesion: 0.06
Nodes (24): data, funds, SOURCES, concurrency, cancel-in-progress, group, jobs, update (+16 more)

### Community 44 - "ai.py"
Cohesion: 0.05
Nodes (34): diff(), edges_of(), load(), main(), render(), ai_review(), AIError, _ask() (+26 more)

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
Cohesion: 0.12
Nodes (19): build(), is_gnd(), is_power(), _lab(), _next_ref(), _supply(), to_spec(), volts_in_name() (+11 more)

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
Cohesion: 0.27
Nodes (13): analyse(), clusters(), components(), edt(), gray(), maxRect(), otsu(), readPlanLocal() (+5 more)

### Community 56 - "חוקה ותיעוד קמפוס"
Cohesion: 0.22
Nodes (7): Project Constitution v1.0.0, Spec Kit workflow (specify, plan, tasks, implement), Campus Playwright e2e (scripts/e2e.cjs, e2e-health.cjs), campusData.ts building/room config, Quality tiers and PerformanceMonitor (economy on phones), toto/tools/e2e.cjs Playwright check with routed hosts, US5: Playwright change gate on toto/

### Community 57 - "Workflow: עדכון מפת הקוד"
Cohesion: 0.09
Nodes (21): concurrency, cancel-in-progress, group, jobs, update, name, on, push (+13 more)

### Community 58 - "esc"
Cohesion: 0.09
Nodes (34): ago(), buildItemList(), buildPromptForm(), esc(), refreshGallery(), refreshProjects(), renderSavedApts(), renderTemplates() (+26 more)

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
Cohesion: 0.07
Nodes (24): apply_recommendations(), auto_improve(), backup_data(), build(), create(), create_free(), designs(), fabrication() (+16 more)

### Community 67 - "קמפוס: חוף ומים"
Cohesion: 0.14
Nodes (23): LAKE, PIER, SHORE_T, shorePoint(), Batch(), Boat(), boatMat, fadeRing() (+15 more)

### Community 68 - "Workflow: תקציר"
Cohesion: 0.09
Nodes (22): concurrency, cancel-in-progress, group, DIGEST_PASSPHRASE, MATON_API_KEY, jobs, publish, name (+14 more)

### Community 69 - "funds.ts"
Cohesion: 0.13
Nodes (17): avg(), fundsReply(), pc(), COMPANIES, companyRe(), Fund, FundQuery, Funds (+9 more)

### Community 70 - "טוטו: כדורסל"
Cohesion: 0.24
Nodes (11): BSK, BSK_HE, BSK_LEAGUES, BSK_STOP, bskFit(), bskHe(), bskKey(), bskPredict() (+3 more)

### Community 71 - "asset"
Cohesion: 0.13
Nodes (24): metadata, Page(), canEmbed(), FloorShell(), Card(), details(), hostOf(), Preview() (+16 more)

### Community 72 - "studio/js/app.js"
Cohesion: 0.08
Nodes (44): hasKey(), nearestRatio(), busy(), download(), downscale(), ease(), el(), fileToDataURL() (+36 more)

### Community 73 - "עולם העיר: עצים, טקסטורות ותאורה"
Cohesion: 0.23
Nodes (17): rand(), addGroundVariation(), canvasTex(), glassTextures(), houseWallTexture(), seeded(), shingleTexture(), CAR_COLOURS (+9 more)

### Community 74 - "קמפוס: פרסום תקציר"
Cohesion: 0.20
Nodes (7): b64url(), cipher, enc, htmlOf(), iv, q, salt

### Community 75 - "Circuit"
Cohesion: 0.11
Nodes (16): Circuit, _label(), schematic_svg(), _tl(), _two_pin(), blinker(), _clamp(), divider() (+8 more)

### Community 76 - "עיצוב: הדפסה וייצוא"
Cohesion: 0.35
Nodes (9): blobToData(), budgetTable(), build(), doFile(), doPrint(), planSvg(), selection(), siteHost() (+1 more)

### Community 77 - "טוטו: שמות קבוצות"
Cohesion: 0.24
Nodes (10): ALIAS, DISC, GENERIC, HE, HE_KEYS, heName(), keySimilarity(), STOP (+2 more)

### Community 78 - "תקציר יומי וסרגל עליון"
Cohesion: 0.10
Nodes (42): Button, ButtonProps, buttonVariants, Tip(), Card(), Days(), DigestPanel(), Gate() (+34 more)

### Community 79 - "mail.ts"
Cohesion: 0.32
Nodes (11): matonBase(), matonKey(), cleanFrom(), fetchList(), gmail(), hasMail(), JMail, MailError (+3 more)

### Community 80 - "Workflow: שלבי נתוני טוטו"
Cohesion: 0.20
Nodes (10): PREV_DIRS, env, name, run, uses, with, working-directory, steps (+2 more)

### Community 81 - "בדיקות E2E"
Cohesion: 0.22
Nodes (8): { chromium }, DATA, fs, nowIL(), open(), path, ROOT, TYPES

### Community 82 - "footprints.py"
Cohesion: 0.18
Nodes (15): build(), chip_0805(), header_1x2(), header_1xn(), led_0805(), nano_socket(), sma(), smdip4() (+7 more)

### Community 83 - "אולם האתרים בתלת ממד"
Cohesion: 0.08
Nodes (56): Hall(), HALL_EXAMPLES, SiteCard(), SiteList(), bracketGeo, CameraFly(), CROWD, dotGeo (+48 more)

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
Cohesion: 0.14
Nodes (28): applyWind(), bakedGeometry(), Bed, depthFor(), FlowerBeds(), Foliage(), GrassTufts(), Hedges() (+20 more)

### Community 89 - "apartment.js"
Cohesion: 0.11
Nodes (28): bounds(), buildApartment(), clamp(), describePlan(), ensureConnected(), HOME_UNDERLAY, homePlan(), nid() (+20 more)

### Community 90 - "דפי HTML: משחק וטוטו"
Cohesion: 0.18
Nodes (11): Google Fonts runtime stylesheet (Rubik, Secular One), Neon Warfront game page (game/index.html), three.js importmap (vendor/three.module.min.js), Site apps nav (links to toto/ and game/), Neon Warfront – turn-based territory strategy game, US4: Accessible game sheet dialog, US3: Self-hosted fonts, no third-party host, Game sheet dialog (#sheet, aria-modal) (+3 more)

### Community 91 - "electrical"
Cohesion: 0.14
Nodes (3): electrical(), stages(), GateBoard

### Community 92 - "ניווט בין האתרים במפה"
Cohesion: 0.10
Nodes (48): City, host(), LinkChips(), NavPanel(), areaButton(), SiteCard(), StatusDot(), dataUrl() (+40 more)

### Community 93 - "משחק: מסך פתיחה"
Cohesion: 0.47
Nodes (3): init(), spawn(), wake()

### Community 94 - "עיצוב: תוכנית דו־ממד"
Cohesion: 0.80
Nodes (5): dim(), drawItem(), drawWall(), el(), render()

### Community 95 - "תהליך צילומי המסך של האתרים"
Cohesion: 0.09
Nodes (21): concurrency, cancel-in-progress, group, jobs, shoot, name, on, schedule (+13 more)

### Community 96 - "site.ts"
Cohesion: 0.15
Nodes (23): plan(), Block, BLOCKS, CONNECTOR_W, connectorEnd(), CONNECTORS, inAmenity(), inBlock() (+15 more)

### Community 98 - "MailPanel.tsx"
Cohesion: 0.11
Nodes (31): Bars(), CalendarView(), Card(), day(), DriveView(), FileList(), hour(), MailPanel() (+23 more)

### Community 99 - "lib/layout.ts"
Cohesion: 0.10
Nodes (25): sites, errors, ids, warnings, buildings, campusLayout, districtById, floors (+17 more)

### Community 118 - "README של קמפוס"
Cohesion: 0.24
Nodes (11): campus-deploy.yml GitHub Actions workflow, Campus README (קמפוס דיגיטלי), Living world (trees, people, water, day/night), npm run sync from devops-hub/portfolio/projects.json, SPIDER tower – one floor per portfolio site, npm run validate pre-build check, Digital Campus – 3D management system, Locked weekly predictions (toto/data/frozen/) (+3 more)

### Community 119 - "Life.tsx"
Cohesion: 0.16
Nodes (16): LaneDashes(), Bird(), BIRDS, Drone(), droneMat, Life(), Pod(), podMat (+8 more)

### Community 120 - "catalog.py"
Cohesion: 0.14
Nodes (20): ams1117(), capacitor(), diode(), fmt(), header(), header2(), _key(), led() (+12 more)

### Community 121 - "site-links.ts"
Cohesion: 0.36
Nodes (8): decode(), get(), hub, main(), norm(), siteOf(), sites, siteUrls

### Community 122 - "המרת דמויות אנשים"
Cohesion: 0.10
Nodes (15): io, { ALL_EXTENSIONS }, ANIMS, AVATARS, FBX2GLTF, io, { meshopt, prune, dedup, textureCompress, resample }, { MeshoptEncoder, MeshoptDecoder } (+7 more)

### Community 123 - "web/app.js"
Cohesion: 0.08
Nodes (65): afterNew(), api(), applySelected(), CH, COLORS, confTag(), curT(), drawScope() (+57 more)

### Community 124 - "kicad_import.py"
Cohesion: 0.20
Nodes (12): _by_name(), _finish(), kid(), kids(), map_part(), parse_netlist(), parse_schematic(), find() (+4 more)

### Community 125 - "Props.tsx"
Cohesion: 0.18
Nodes (14): Batch(), Benches(), BOX, Cafe(), CANOPY, CYL, M, m4() (+6 more)

### Community 126 - "קנבס הקמפוס, שמיים ואפקטים"
Cohesion: 0.06
Nodes (60): findRoom(), PlacedBuilding, EmbedState, Level, useCampus, Weather, Building(), BuildingInterior() (+52 more)

### Community 127 - "parse"
Cohesion: 0.21
Nodes (8): _f(), _has(), parse(), vin_from(), vout_to(), _voltages(), Understanding, Describe

### Community 128 - "simulate"
Cohesion: 0.06
Nodes (22): validate(), place(), import_file(), _simplify(), jexp(), _led_is(), measurement(), Net (+14 more)

### Community 129 - "logic.py"
Cohesion: 0.20
Nodes (8): arduino(), browser_view(), compile_safety(), ev(), outputs_of(), run(), to_c(), verify()

### Community 130 - "Garden.tsx"
Cohesion: 0.17
Nodes (12): Batch(), BLOOM, BLOOM_COLORS, Board(), BOX, CYL, Garden(), M (+4 more)

### Community 131 - "re"
Cohesion: 0.22
Nodes (6): analyze(), _clean_ref(), _conf(), _kinds(), to_report(), Photo

### Community 132 - "PCBForge – משרטוט חשמלי לכרטיס מודפס מוכן לייצור"
Cohesion: 0.20
Nodes (9): PCBForge – משרטוט חשמלי לכרטיס מודפס מוכן לייצור, בדיקות, התקנה, חדש בגרסה 0.4.3: פענוח כרטיס מתמונה (AI), חדש בגרסה 0.4: בקר שער / מחסום חניה, מבנה, מגבלות (חשוב לדעת), מה יש בגרסה 0.3 (+1 more)

### Community 133 - "Pedestrians.tsx"
Cohesion: 0.30
Nodes (11): CityData, advance(), buildNet(), cell(), Net, Pedestrian(), Pedestrians(), Place (+3 more)

### Community 134 - "reno.js"
Cohesion: 0.21
Nodes (13): breakWall(), canBreak(), isSafeRoom(), near(), onSeg(), onSegRemoved(), RENO_DEFAULTS, renoEstimate() (+5 more)

### Community 137 - "autoplace.py"
Cohesion: 0.29
Nodes (3): courtyard(), _overlap(), put()

### Community 138 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, prebuild, start, sync, typecheck (+1 more)

### Community 139 - "studio/js/catalog.js"
Cohesion: 0.21
Nodes (15): buildMaterials(), currentMatId(), onSelect(), renderInspector(), slotName(), surfName(), updateMatHint(), B() (+7 more)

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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1032 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `קנבס הקמפוס, שמיים ואפקטים` to `עיצוב: סיור תלת־ממד`, `Garden.tsx`, `Pedestrians.tsx`, `shared.ts`, `studio/js/catalog.js`, `עיצוב: ריהוט חדרים`, `battle3d.js`, `טקסטורות ורחבת הכניסה`, `קמפוס: אנשים מהלכים`, `materials.ts`, `קמפוס: מפת האתר`, `package.json`, `עיצוב: סיור מודרך`, `קמפוס: ארכיטקטורת הבניינים`, `משחק: מנוע תלת־ממד`, `קמפוס: בניין חכם`, `קמפוס: סיור בתוך בניין`, `ג׳רוויס: הולוגרמה תלת־ממדית`, `מנוע העיר האמיתית: גאומטריה`, `קמפוס: חוף ומים`, `asset`, `studio/js/app.js`, `עולם העיר: עצים, טקסטורות ותאורה`, `אולם האתרים בתלת ממד`, `Foliage.tsx`, `apartment.js`, `ניווט בין האתרים במפה`, `Life.tsx`, `Props.tsx`?**
  _High betweenness centrality (0.137) - this node is a cross-community bridge._
- **What connects `graphify knowledge-graph usage rules`, `rtk condensed command output`, `Living world (trees, people, water, day/night)` to the rest of the system?**
  _19 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `טוטו: אפליקציה ראשית` be split into smaller, more focused modules?**
  _Cohesion score 0.06575133485888635 - nodes in this community are weakly interconnected._
- **Why does `react` connect `קנבס הקמפוס, שמיים ואפקטים` to `Garden.tsx`, `Pedestrians.tsx`, `ג׳רוויס: מאגר המצב`, `shared.ts`, `useCampus.ts`, `status.ts`, `קומת הבורסה ונתוני השוק`, `floors.ts`, `טקסטורות ורחבת הכניסה`, `קמפוס: אנשים מהלכים`, `useCampus`, `קמפוס: מפת האתר`, `package.json`, `Actions.tsx`, `קמפוס: ארכיטקטורת הבניינים`, `קמפוס: בניין חכם`, `קמפוס: סיור בתוך בניין`, `ג׳רוויס: הולוגרמה תלת־ממדית`, `קמפוס: חוף ומים`, `asset`, `עולם העיר: עצים, טקסטורות ותאורה`, `תקציר יומי וסרגל עליון`, `אולם האתרים בתלת ממד`, `SkillsCatalog.tsx`, `מדריכה חיה LiveAvatar`, `Foliage.tsx`, `ניווט בין האתרים במפה`, `MailPanel.tsx`, `Life.tsx`, `Props.tsx`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Should `עיצוב: סיור תלת־ממד` be split into smaller, more focused modules?**
  _Cohesion score 0.06164383561643835 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Google Fonts runtime stylesheet (Heebo, Playfair Display)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._