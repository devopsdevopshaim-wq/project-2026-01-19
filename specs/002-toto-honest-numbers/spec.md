# Feature Specification: Toto Smart — honest numbers, self-hosted fonts, verified changes

**Feature Branch**: `ccr-32bc0bae-bmnie8`
**Created**: 2026-12-08
**Status**: Ready
**Input**: "תעשה אותו דבר גם לטוטו": apply the campus treatment to Toto: the constitution's
principles, a real improvement, an automatic end-to-end check that gates every change.

## Problems found (audit of `toto/` on main, 2026-12-08)

1. **The home hero overstates accuracy (principle I).** "פגיעה בניחוש בודד העונה 53%" is a
   *backtest* (the model replayed on past games, with hindsight on the weights). The real test,
   predictions locked before kick-off, stands at 47% over 154 games, and the home page does not
   show it. A visitor reads the higher number as the system's real record.
2. **No warning when the data is old (principle I).** The status line shows the update time but
   nothing tells the visitor that an automatic update was missed (the job runs every 2 hours).
3. **Fonts load from Google Fonts at runtime (principle III).** A CDN outage or a blocked host
   leaves the site on fallback fonts, and every visit tells a third party.
4. **The game sheet is a dialog without dialog behaviour (principle II).** No accessible name,
   focus is not moved into it, Tab escapes behind it, focus is lost when it closes.
5. **No automatic check (principle V).** Nothing runs on a change to `toto/`; a broken script
   would reach the live site.

## User Scenarios & Testing

### User Story 1 — Real record first (P1)
A visitor on the home page sees the real locked-prediction accuracy with its sample size, and
the backtest number clearly labelled as a backtest.

**Acceptance**:
1. Given the real log has ≥1 finished game, the first hero KPI is "פגיעה אמיתית" with the
   percentage and "N משחקים, ניחוש נעול לפני המשחק".
2. Given fewer than 100 finished games, the KPI says the sample is still small.
3. The backtest KPI's label contains "בדיקה לאחור".
4. Given no finished game in the real log, the KPI shows "–" and says that counting has started,
   never a placeholder number.
5. "פגיעות בשבוע שעבר" uses the real log when it has games in the last 7 days.

### User Story 2 — Stale data is visible (P1)
**Acceptance**: when the last automatic update is older than 6 hours, the status line says
"הנתונים לא עודכנו X שעות" in the warning style; when the site fell back to the bundled copy of
the data, the status line says so.

### User Story 3 — Works with no third-party host (P2)
**Acceptance**: loading the site makes no request to any host other than its own and the data
sources it reads (raw.githubusercontent.com, ESPN); the headings still render in Rubik.

### User Story 4 — Accessible game sheet (P2)
**Acceptance**: opening a game moves focus into the sheet; the sheet has an accessible name;
Tab stays inside; Esc closes it and focus returns to the element that opened it.

### User Story 5 — Change gate (P1)
**Acceptance**: a pull request or push that touches `toto/` runs a Playwright check; a page
error, a missing view or a broken requirement above fails it.

## Requirements
- **FR-001** Hero shows the real-log accuracy first, with sample size and caveat.
- **FR-002** Backtest numbers are labelled "בדיקה לאחור" wherever they appear on the home page.
- **FR-003** Status line warns when the automatic update is >6 h old or data is the bundled copy.
- **FR-004** Fonts are served from `toto/fonts/`; no request to fonts.googleapis.com/gstatic.
- **FR-005** Sheet: `aria-labelledby`, initial focus, Tab trap, focus return on close.
- **FR-006** `toto/tools/e2e.cjs` + workflow `toto-check.yml` run on every change to `toto/`.

## Success Criteria
- **SC-001** No number on the home page can be mistaken for the real record when it is not.
- **SC-002** Zero runtime requests to font CDNs.
- **SC-003** The e2e check passes locally and in Actions before merge.

## Out of scope
The model itself, the data pipeline, and the ESPN live feed.
