# Implementation Plan: Toto Smart — honest numbers

**Spec**: [spec.md](./spec.md)

## Technical context
Vanilla JS static site (`toto/index.html`, `js/{names,engine,basket,pages,app,live}.js`), served
by GitHub Pages from `main`. Data from the `toto-data` branch (raw.githubusercontent.com), with
the bundled `toto/data/` as fallback (always used on localhost).

## Constitution Check
| Principle | Status |
|---|---|
| I. Truth in Data | Fixed by FR-001..003: real log first, backtest labelled, stale data warned. |
| II. Hebrew-first, accessible | Fixed by FR-005 (sheet dialog). |
| III. Static and public | Fixed by FR-004 (self-hosted fonts, OFL licence shipped). |
| IV. Performance | Fonts: Hebrew + Latin woff2 subsets only, `font-display: swap`. |
| V. Verified changes | FR-006: Playwright e2e in Actions on every change to `toto/`. |

## Design
- `app.js renderHome()`: compute `realLog()` finished rows; KPI 1 = real accuracy; KPI 2 =
  real double; KPI 3 = last 7 days (real log if any, else backtest, labelled); KPI 4 = backtest
  season single, labelled "בדיקה לאחור".
- `setStatus()`: hours since `DB.model.updatedAt` (UTC); > 6 → warn text; `DATA.src` all local
  while not on localhost → "עותק שמור".
- Fonts: `@fontsource-variable/rubik` and `/heebo` woff2 (hebrew, latin) copied to
  `toto/fonts/`; `@font-face` in `css/fonts.css`.
- Sheet: `aria-labelledby` → first heading in body (id assigned), remember opener, focus close
  button, keydown Tab trap, restore focus.
- e2e: Playwright serves the repo as `https://devopsdevopshaim-wq.github.io/project-2026-01-19/`
  via `ctx.route`; raw data requests answered from `toto/data/`; other hosts aborted (records
  any font CDN request as failure).

## Complexity Tracking
None.
