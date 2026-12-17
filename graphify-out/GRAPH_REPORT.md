# Graph Report - project-2026-01-19  (2026-12-17)

## Corpus Check
- 266 files · ~384,611 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 131 file(s) not represented in the graph (top: .glb 107, .exr 10, (none) 6)
- WARNING: 131 of 404 files seen (32%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 3459 nodes · 8423 edges · 136 communities (115 shown, 21 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 202 edges (avg confidence: 0.85)
- Token cost: 167,653 input · 0 output

## Graph Freshness
- Built from commit: `22cd3e6c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- טוטו: אפליקציה ראשית
- עיצוב: סיור תלת־ממד
- Spec Kit: עיבוד Markdown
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
- הולכי רגל בעיר
- Spec Kit: סקריפטים
- Spec Kit: תהליך עבודה
- קומת הבורסה ונתוני השוק
- project.py
- משחק: סאונד
- סטודיו: ממשק דירה
- סטודיו האדריכלות: סצנת התלת־ממד
- districts.ts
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
- site.ts
- router.py
- סטודיו ועיצוב: תיעוד ותכונות
- Workflow: בדיקת טוטו
- עיצוב: סיור מודרך
- בדיקות E2E
- real/page.tsx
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
- get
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
- שיפוץ בסטודיו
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
- asset
- ניווט בין האתרים במפה
- משחק: מסך פתיחה
- עיצוב: תוכנית דו־ממד
- תהליך צילומי המסך של האתרים
- הקלטת סיור וידאו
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
- areas.js
- simulate
- Grid
- Skyline.tsx
- PCBForge – משרטוט חשמלי לכרטיס מודפס מוכן לייצור
- Circuit
- scripts
- renderInspector

## God Nodes (most connected - your core abstractions)
1. `useCampus` - 78 edges
2. `Studio` - 72 edges
3. `Tour` - 56 edges
4. `react` - 53 edges
5. `three` - 45 edges
6. `cn()` - 44 edges
7. `Renderer3D` - 43 edges
8. `asset()` - 42 edges
9. `simulate()` - 34 edges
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

## Communities (136 total, 21 thin omitted)

### Community 0 - "טוטו: אפליקציה ראשית"
Cohesion: 0.07
Nodes (112): accOf(), addEntry(), analysis(), autofill(), autoSaveForm(), badge(), bestPick(), bind() (+104 more)

### Community 1 - "עיצוב: סיור תלת־ממד"
Cohesion: 0.06
Nodes (15): alphaBox(), canvasTex(), FINISH, FINISH_HEX, hsl(), modelFor(), MODELS, productOf() (+7 more)

### Community 2 - "Spec Kit: עיבוד Markdown"
Cohesion: 0.14
Nodes (8): _anchor(), _link_labels(), _main(), replace_section(), SectionCandidate, SectionDiagnostic, SectionReplacementError, validate_section_selector()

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
Cohesion: 0.15
Nodes (18): districts, Minimap(), tx(), tz(), describe(), FALLBACK, geolocate(), hhmm() (+10 more)

### Community 11 - "status.ts"
Cohesion: 0.11
Nodes (26): Group, groupOf(), GROUPS, HealthBoard(), ORDER, Row(), time(), placedBuildings (+18 more)

### Community 12 - "עיצוב: ריהוט חדרים"
Cohesion: 0.07
Nodes (14): bedroom(), dimCache, dims(), dining(), extents(), FURNISH_STYLES, living(), PASSIVE (+6 more)

### Community 13 - "הולכי רגל בעיר"
Cohesion: 0.30
Nodes (11): CityData, advance(), buildNet(), cell(), Net, Pedestrian(), Pedestrians(), Place (+3 more)

### Community 14 - "Spec Kit: סקריפטים"
Cohesion: 0.12
Nodes (32): check-prerequisites.sh script, check_dir(), check_file(), find_specify_root(), format_speckit_command(), get_current_branch(), get_feature_paths(), get_invoke_separator() (+24 more)

### Community 15 - "Spec Kit: תהליך עבודה"
Cohesion: 0.05
Nodes (37): args, inputs, integration, spec, speckit_review_plan_verdict, speckit_review_spec_verdict, default, prompt (+29 more)

### Community 16 - "קומת הבורסה ונתוני השוק"
Cohesion: 0.15
Nodes (26): metadata, Page(), COLS, MarketFloor(), load(), n1(), pctClass(), Pick() (+18 more)

### Community 17 - "project.py"
Cohesion: 0.07
Nodes (21): _circle(), _label_pos(), silk_lines(), copper_items(), _pad_geom(), bom_csv(), bom_rows(), cpl_csv() (+13 more)

### Community 18 - "משחק: סאונד"
Cohesion: 0.13
Nodes (33): _arp(), battleEnd(), boom(), buy(), capture(), click(), duck(), engine() (+25 more)

### Community 19 - "סטודיו: ממשק דירה"
Cohesion: 0.16
Nodes (33): aptStyle(), areaCard(), buildAptUI(), buildFromRaw(), buildLightUI(), buildLocal(), calibrate(), doFurnish() (+25 more)

### Community 20 - "סטודיו האדריכלות: סצנת התלת־ממד"
Cohesion: 0.09
Nodes (3): cm(), isShown(), Studio

### Community 21 - "districts.ts"
Cohesion: 0.10
Nodes (20): sites, angleOf(), BOULEVARD, District, FacadeStyle, inDistrict(), names, onBoulevard() (+12 more)

### Community 22 - "טקסטורות ורחבת הכניסה"
Cohesion: 0.15
Nodes (25): darkMetal, G, Hardscape(), Lawn(), Paths(), pbr(), Plaza(), Pulses() (+17 more)

### Community 23 - "קמפוס: אנשים מהלכים"
Cohesion: 0.06
Nodes (42): additiveCache, Agent, angleLerp(), Anim, biped, bipedClips(), clipsForModel(), CLOTHES (+34 more)

### Community 24 - "materials.js"
Cohesion: 0.14
Nodes (33): brushed(), cache, canvas(), fbm(), fromField(), genArt(), genFabric(), genGarden() (+25 more)

### Community 25 - "useCampus"
Cohesion: 0.10
Nodes (49): Page(), Button, ButtonProps, buttonVariants, Tip(), TooltipProvider, districtById, isSleepyHost() (+41 more)

### Community 26 - "קמפוס: מפת האתר"
Cohesion: 0.09
Nodes (35): DB, forecourtLen(), planterSpots(), Batch(), blockGeometry(), Boulevard(), BOX, CYL (+27 more)

### Community 27 - "עמק הסיליקון: איסוף OSM"
Cohesion: 0.05
Nodes (39): APT, AREAS, b, buildings, ENDPOINTS, green, height(), HOUSE (+31 more)

### Community 28 - "עיצוב: עורך פריטים"
Cohesion: 0.16
Nodes (29): actionsHtml(), add(), apply(), bounds(), briefKey(), chaise(), choose(), commit() (+21 more)

### Community 29 - "package.json"
Cohesion: 0.04
Nodes (67): nextConfig, dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, cmdk@^1.1.1, @fontsource/heebo@^5.3.0, framer-motion@^14.14.0, gsap@^3.15.1 (+59 more)

### Community 30 - "Workflow: פריסת קמפוס"
Cohesion: 0.07
Nodes (27): concurrency, cancel-in-progress, group, runs-on, steps, timeout-minutes, BASE_PATH, NEXT_TELEMETRY_DISABLED (+19 more)

### Community 31 - "סטודיו: AI (Gemini)"
Cohesion: 0.15
Nodes (28): AIError, analyzePlan(), availableModels(), BLOCKED, call(), dataURLtoPart(), discoverModels(), fallbackModel() (+20 more)

### Community 32 - "site.ts"
Cohesion: 0.11
Nodes (28): LaneDashes(), plan(), Bird(), BIRDS, Drone(), droneMat, Life(), Pod() (+20 more)

### Community 33 - "router.py"
Cohesion: 0.12
Nodes (5): Track, Via, Router, _simplify(), _track_len()

### Community 34 - "סטודיו ועיצוב: תיעוד ותכונות"
Cohesion: 0.11
Nodes (25): ARCHI Studio – interior design, 3D and AI renders, Blender 4.x GLB + Cycles script export, Floor plan to 3D apartment (browser reading or Gemini), AI rendering with Gemini / Nano Banana (strict mode), Render file naming <style>-<room>.jpg, 'לסטודיו ולשיפוץ' open-in-ARCHI button (bridge.js), Furniture catalog dialog, Google Fonts runtime stylesheet (IBM Plex Sans Hebrew) (+17 more)

### Community 35 - "Workflow: בדיקת טוטו"
Cohesion: 0.08
Nodes (23): runs-on, steps, timeout-minutes, jobs, e2e, name, on, pull_request (+15 more)

### Community 36 - "עיצוב: סיור מודרך"
Cohesion: 0.21
Nodes (17): roomAt(), roomGraph(), roomRect(), apartmentTour(), area(), byId(), clampIn(), EYE (+9 more)

### Community 37 - "בדיקות E2E"
Cohesion: 0.12
Nodes (9): ARGS, { chromium, devices }, ARGS, { chromium }, fs, OUT, path, TYPES (+1 more)

### Community 39 - "קמפוס: ארכיטקטורת הבניינים"
Cohesion: 0.13
Nodes (32): Antenna(), Architecture(), Arena(), Bushes(), Cantilever(), DataCenter(), DesignProps, Dish() (+24 more)

### Community 40 - "משחק: מנוע תלת־ממד"
Cohesion: 0.06
Nodes (24): ASSETS, BUILD, BUILDINGS, canvasTex(), fromAsset(), GEO, geo(), makeUnit() (+16 more)

### Community 41 - "קמפוס: בניין חכם"
Cohesion: 0.10
Nodes (30): levelY(), topY(), FACADE_FILES, facadeGeometry(), FacadeKind, FacadeNight(), files(), NIGHT (+22 more)

### Community 42 - "קמפוס: סיור בתוך בניין"
Cohesion: 0.11
Nodes (29): B(), Cab(), canvasTex(), clamp01(), Corridor(), Doors, inOut(), LEAF (+21 more)

### Community 43 - "אוטומציה: נתוני קרנות"
Cohesion: 0.06
Nodes (24): data, funds, SOURCES, concurrency, cancel-in-progress, group, jobs, update (+16 more)

### Community 44 - "json"
Cohesion: 0.05
Nodes (26): concurrency, cancel-in-progress, group, name, on, schedule, workflow_dispatch, permissions (+18 more)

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
Cohesion: 0.07
Nodes (33): build(), is_gnd(), is_power(), _next_ref(), _supply(), to_spec(), volts_in_name(), apply_recommendations() (+25 more)

### Community 50 - "קמפוס: הגדרות TypeScript"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 51 - "סטודיו: עלויות שיפוץ"
Cohesion: 0.19
Nodes (18): costOpts(), nis(), nisR(), renderCosts(), renoNow(), checkedDates(), dataReady(), entryFor() (+10 more)

### Community 52 - "react"
Cohesion: 0.12
Nodes (16): canEmbed(), PlacedBuilding, SiteStatus, STATUS_COLOR, Building(), BuildingInterior(), CampusEntry(), onDone() (+8 more)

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

### Community 58 - "get"
Cohesion: 0.19
Nodes (18): assignSelect(), closeEditor(), extractFrames(), get(), makeMovie(), once(), photoRooms(), records() (+10 more)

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
Cohesion: 0.10
Nodes (13): delete(), _save_design(), Handler, start(), web_dir(), data_dir(), load(), _path() (+5 more)

### Community 67 - "קמפוס: חוף ומים"
Cohesion: 0.14
Nodes (23): LAKE, PIER, SHORE_T, shorePoint(), Batch(), Boat(), boatMat, fadeRing() (+15 more)

### Community 68 - "Workflow: תקציר"
Cohesion: 0.09
Nodes (22): concurrency, cancel-in-progress, group, DIGEST_PASSPHRASE, MATON_API_KEY, jobs, publish, name (+14 more)

### Community 69 - "שיפוץ בסטודיו"
Cohesion: 0.19
Nodes (14): ROOM_TYPES, breakWall(), canBreak(), isSafeRoom(), near(), onSeg(), onSegRemoved(), RENO_DEFAULTS (+6 more)

### Community 70 - "טוטו: כדורסל"
Cohesion: 0.24
Nodes (11): BSK, BSK_HE, BSK_LEAGUES, BSK_STOP, bskFit(), bskHe(), bskKey(), bskPredict() (+3 more)

### Community 71 - "ג׳רוויס: קרנות פנסיה וגמל"
Cohesion: 0.13
Nodes (17): avg(), fundsReply(), pc(), COMPANIES, companyRe(), Fund, FundQuery, Funds (+9 more)

### Community 72 - "studio/js/app.js"
Cohesion: 0.07
Nodes (36): samplePlan(), autosave, buildRoomUI(), debounce(), download(), downscale(), el(), fileToDataURL() (+28 more)

### Community 73 - "עולם העיר: עצים, טקסטורות ותאורה"
Cohesion: 0.20
Nodes (19): City, rand(), addGroundVariation(), canvasTex(), glassTextures(), houseWallTexture(), seeded(), shingleTexture() (+11 more)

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
Cohesion: 0.12
Nodes (25): Card(), Days(), DigestPanel(), Gate(), Items(), Open(), PhoneLink(), copy() (+17 more)

### Community 79 - "mail.ts"
Cohesion: 0.32
Nodes (11): matonBase(), matonKey(), cleanFrom(), fetchList(), gmail(), hasMail(), JMail, MailError (+3 more)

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
Cohesion: 0.07
Nodes (60): Hall, Page(), Hall(), HALL_EXAMPLES, SiteCard(), SiteList(), bracketGeo, CameraFly() (+52 more)

### Community 84 - "Props.tsx"
Cohesion: 0.18
Nodes (14): Batch(), Benches(), BOX, Cafe(), CANOPY, CYL, M, m4() (+6 more)

### Community 85 - "תהליך איסוף הקישורים בין האתרים"
Cohesion: 0.09
Nodes (21): concurrency, cancel-in-progress, group, jobs, update, name, on, schedule (+13 more)

### Community 86 - "מדריכה חיה LiveAvatar"
Cohesion: 0.20
Nodes (12): LiveAvatarPanel(), api(), b64(), LiveAvatar, LiveState, queue, REASON, SIGN_IN (+4 more)

### Community 87 - "דף הבית: כלי וידאו"
Cohesion: 0.54
Nodes (7): addToFileList(), createSampleVideo(), downloadAgain(), downloadDirect(), formatFileSize(), showStatus(), Direct video downloader page (root index.html)

### Community 88 - "צמחייה ותכנון המגרש"
Cohesion: 0.14
Nodes (28): applyWind(), bakedGeometry(), Bed, depthFor(), FlowerBeds(), Foliage(), GrassTufts(), Hedges() (+20 more)

### Community 89 - "עיצוב: דירה"
Cohesion: 0.11
Nodes (29): bounds(), buildApartment(), clamp(), describePlan(), ensureConnected(), HOME_UNDERLAY, homePlan(), nid() (+21 more)

### Community 90 - "דפי HTML: משחק וטוטו"
Cohesion: 0.18
Nodes (11): Google Fonts runtime stylesheet (Rubik, Secular One), Neon Warfront game page (game/index.html), three.js importmap (vendor/three.module.min.js), Site apps nav (links to toto/ and game/), Neon Warfront – turn-based territory strategy game, US4: Accessible game sheet dialog, US3: Self-hosted fonts, no third-party host, Game sheet dialog (#sheet, aria-modal) (+3 more)

### Community 91 - "asset"
Cohesion: 0.25
Nodes (12): metadata, Page(), FloorShell(), Card(), details(), hostOf(), Preview(), SitesGallery() (+4 more)

### Community 92 - "ניווט בין האתרים במפה"
Cohesion: 0.11
Nodes (44): host(), LinkChips(), NavPanel(), areaButton(), SiteCard(), dataUrl(), MAP_EXAMPLES, RealCity() (+36 more)

### Community 93 - "משחק: מסך פתיחה"
Cohesion: 0.47
Nodes (3): init(), spawn(), wake()

### Community 94 - "עיצוב: תוכנית דו־ממד"
Cohesion: 0.80
Nodes (5): dim(), drawItem(), drawWall(), el(), render()

### Community 95 - "תהליך צילומי המסך של האתרים"
Cohesion: 0.09
Nodes (21): concurrency, cancel-in-progress, group, jobs, shoot, name, on, schedule (+13 more)

### Community 96 - "הקלטת סיור וידאו"
Cohesion: 0.25
Nodes (15): hasKey(), nearestRatio(), busy(), ease(), kenBurns(), pickMime(), recordCanvas(), recordTour() (+7 more)

### Community 97 - "scene3d.js"
Cohesion: 0.23
Nodes (4): buildItem(), clamp(), newId(), passive()

### Community 98 - "MailPanel.tsx"
Cohesion: 0.11
Nodes (31): Bars(), CalendarView(), Card(), day(), DriveView(), FileList(), hour(), MailPanel() (+23 more)

### Community 99 - "פעולות ומדדים בחדרים"
Cohesion: 0.09
Nodes (30): errors, ids, warnings, buildings, campusLayout, ActionDef, Archetype, BuildingDef (+22 more)

### Community 118 - "README של קמפוס"
Cohesion: 0.24
Nodes (11): campus-deploy.yml GitHub Actions workflow, Campus README (קמפוס דיגיטלי), Living world (trees, people, water, day/night), npm run sync from devops-hub/portfolio/projects.json, SPIDER tower – one floor per portfolio site, npm run validate pre-build check, Digital Campus – 3D management system, Locked weekly predictions (toto/data/frozen/) (+3 more)

### Community 119 - "store.js"
Cohesion: 0.21
Nodes (15): ago(), refreshProjects(), renderSavedApts(), db(), galleryDelete(), galleryList(), kvGet(), kvSet() (+7 more)

### Community 120 - "catalog.py"
Cohesion: 0.14
Nodes (27): ams1117(), capacitor(), diode(), fmt(), header(), header2(), _key(), led() (+19 more)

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
Cohesion: 0.12
Nodes (19): _by_name(), _finish(), kid(), kids(), map_part(), parse_netlist(), parse_schematic(), find() (+11 more)

### Community 125 - "json"
Cohesion: 0.11
Nodes (21): diff(), edges_of(), load(), main(), render(), ai_review(), AIError, _ask() (+13 more)

### Community 126 - "קנבס הקמפוס, שמיים ואפקטים"
Cohesion: 0.06
Nodes (51): findRoom(), Weather, CameraRig(), computeView(), fitDistance(), View, CampusCanvas(), Clock() (+43 more)

### Community 127 - "areas.js"
Cohesion: 0.50
Nodes (4): cache, planAreas(), WALL_T, wallThickness()

### Community 128 - "simulate"
Cohesion: 0.06
Nodes (27): courtyard(), _overlap(), place(), put(), nearest(), run_drc(), import_file(), _board_builder() (+19 more)

### Community 131 - "Skyline.tsx"
Cohesion: 0.20
Nodes (16): districtToWorld(), boulevardRoute(), promenadeRoute(), useWalkers(), rng(), CITY_TEX, facadeMaterial(), groundGeometry() (+8 more)

### Community 132 - "PCBForge – משרטוט חשמלי לכרטיס מודפס מוכן לייצור"
Cohesion: 0.25
Nodes (7): PCBForge – משרטוט חשמלי לכרטיס מודפס מוכן לייצור, בדיקות, התקנה, מבנה, מגבלות (חשוב לדעת), מה יש בגרסה 0.3, סוגי המעגלים שהתוכנה מתכננת

### Community 133 - "Circuit"
Cohesion: 0.20
Nodes (12): _lab(), board_pads(), CopperPad, Circuit, blinker(), _clamp(), divider(), indicator() (+4 more)

### Community 138 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, prebuild, start, sync, typecheck (+1 more)

### Community 139 - "renderInspector"
Cohesion: 0.30
Nodes (15): buildItemList(), buildMaterials(), currentMatId(), esc(), onSelect(), renderAptInspector(), renderInspector(), renderTemplates() (+7 more)

## Ambiguous Edges - Review These
- `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  studio/design/index.html · relation: conceptually_related_to
- `Google Fonts runtime stylesheet (Heebo, Playfair Display)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  studio/index.html · relation: conceptually_related_to
- `Google Fonts runtime stylesheet (Rubik, Secular One)` → `Principle III: Static and Public (no CDN, no secrets)`  [AMBIGUOUS]
  game/index.html · relation: conceptually_related_to

## Knowledge Gaps
- **19 isolated node(s):** `graphify knowledge-graph usage rules`, `rtk condensed command output`, `Living world (trees, people, water, day/night)`, `Locked weekly predictions (toto/data/frozen/)`, `Weekly update script (toto/tools/weekly_update.sh)` (+14 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 971 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **21 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `קנבס הקמפוס, שמיים ואפקטים` to `עיצוב: סיור תלת־ממד`, `Skyline.tsx`, `shared.ts`, `עיצוב: ריהוט חדרים`, `הולכי רגל בעיר`, `טקסטורות ורחבת הכניסה`, `קמפוס: אנשים מהלכים`, `materials.js`, `קמפוס: מפת האתר`, `package.json`, `site.ts`, `עיצוב: סיור מודרך`, `קמפוס: ארכיטקטורת הבניינים`, `משחק: מנוע תלת־ממד`, `קמפוס: בניין חכם`, `קמפוס: סיור בתוך בניין`, `ג׳רוויס: הולוגרמה תלת־ממדית`, `react`, `מנוע העיר האמיתית: גאומטריה`, `קמפוס: חוף ומים`, `studio/js/app.js`, `עולם העיר: עצים, טקסטורות ותאורה`, `אולם האתרים בתלת ממד`, `Props.tsx`, `צמחייה ותכנון המגרש`, `עיצוב: דירה`, `ניווט בין האתרים במפה`?**
  _High betweenness centrality (0.166) - this node is a cross-community bridge._
- **What connects `graphify knowledge-graph usage rules`, `rtk condensed command output`, `Living world (trees, people, water, day/night)` to the rest of the system?**
  _19 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `טוטו: אפליקציה ראשית` be split into smaller, more focused modules?**
  _Cohesion score 0.06575133485888635 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `Skyline.tsx`, `ג׳רוויס: מאגר המצב`, `shared.ts`, `useCampus.ts`, `status.ts`, `הולכי רגל בעיר`, `קומת הבורסה ונתוני השוק`, `districts.ts`, `טקסטורות ורחבת הכניסה`, `קמפוס: אנשים מהלכים`, `useCampus`, `קמפוס: מפת האתר`, `package.json`, `site.ts`, `קמפוס: ארכיטקטורת הבניינים`, `קמפוס: בניין חכם`, `קמפוס: סיור בתוך בניין`, `ג׳רוויס: הולוגרמה תלת־ממדית`, `קמפוס: חוף ומים`, `עולם העיר: עצים, טקסטורות ותאורה`, `תקציר יומי וסרגל עליון`, `קטלוג סקילים`, `אולם האתרים בתלת ממד`, `Props.tsx`, `מדריכה חיה LiveAvatar`, `צמחייה ותכנון המגרש`, `asset`, `ניווט בין האתרים במפה`, `MailPanel.tsx`, `פעולות ומדדים בחדרים`, `קנבס הקמפוס, שמיים ואפקטים`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Should `עיצוב: סיור תלת־ממד` be split into smaller, more focused modules?**
  _Cohesion score 0.06164383561643835 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Google Fonts runtime stylesheet (IBM Plex Sans Hebrew)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `Google Fonts runtime stylesheet (Heebo, Playfair Display)` and `Principle III: Static and Public (no CDN, no secrets)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._