# Implementation Plan: Systems Control Center

**Branch**: `ccr-32bc0bae-bmnie8` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

## Summary

Make every site status truthful (real HTTP code on the campus's own host), share check results
in one store with a 6-request limit, and add a 2D "מצב מערכות" board (dialog) over the campus,
reachable by top bar, Ctrl+K and `#/health`. Camera flights honour reduced motion.

## Technical Context

**Language/Version**: TypeScript 5.9, React 19, Next.js 15 static export
**Primary Dependencies**: zustand (state), @radix-ui/react-dialog (dialog), cmdk (search), gsap (camera)
**Storage**: none (in-memory, 60 s reuse)
**Testing**: eslint, tsc, `next build` + validate, Playwright `scripts/e2e.cjs`
**Target Platform**: GitHub Pages, desktop + mobile browsers
**Constraints**: first-load JS < 250 kB; no new dependencies; no CDN

## Constitution Check

| Principle | Status |
|---|---|
| I. Truth in data | Core of the feature: 404/5xx become "תקלה"; cross-origin says only "השרת ענה". ✅ |
| II. Hebrew, accessible | Board is a labelled dialog, keyboard-complete, state shown as text + colour; reduced motion. ✅ |
| III. Static & public | Browser-only checks, no secrets, no new hosts. ✅ |
| IV. Performance | Board code is small, in the HUD bundle; requests capped at 6. ✅ |
| V. Verified | e2e extended (FR-012). ✅ |

## Design

- `src/lib/status.ts` (rewrite): states `unconfigured | checking | ok | fault | answered | offline`.
  `sameOrigin(url)` → `fetch(url, {method:'HEAD', cache:'no-store'})`, read `res.status`
  (405/501 → retry GET). Other hosts → `no-cors` GET as today. `onrender.com` → 35 s timeout,
  `checking.waking = true`. A queue runs at most 6 checks. Results live in a zustand store
  `useStatusStore` keyed by URL (`results`, `inflight`), 60 s reuse; `recheckAll(urls)`.
  `useSiteStatus(url)` reads the store and starts a check when missing/stale.
- `src/lib/monitored.ts`: list of monitored sites = `placedBuildings` + public `floors`, each with
  `kind`, `name`, `place`, `url`, `color`, and a `go()` target.
- `src/store/useCampus.ts`: `healthOpen` + `setHealthOpen`; `back()` closes it first.
- `src/lib/useHashRoute.ts`: `#/health` opens the board; closing clears the hash.
- `src/hud/HealthBoard.tsx`: Radix dialog; counters (buttons that also filter), state filter,
  search input, "בדוק הכל", table-like list (`role="list"`), rows with "עבור" / "פתח".
- `src/hud/TopBar.tsx`: "מצב מערכות" button with a fault-count badge.
- `src/hud/SearchCommand.tsx`: "מצב מערכות" command.
- Status consumers (`StatusPill`, `Actions`, `Dock`, `HoloSign`, `Building`) use the new
  `statusText()` helper and states.
- `src/three/CameraRig.tsx`: `dur = prefersReducedMotion ? 0.3 : 1.5`; also skips the establishing move.
- `scripts/e2e.cjs`: board assertions.

## Complexity Tracking

None.
