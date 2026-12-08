# Feature Specification: Systems Control Center

**Feature Branch**: `ccr-32bc0bae-bmnie8`
**Created**: 2026-12-08
**Status**: Draft
**Input**: User description: "Campus Systems Control Center: honest per-site status, a 2D health board of every building and tower floor, reduced-motion camera, e2e coverage."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Honest status for every site (Priority: P1)

The owner looks at a building or floor in the campus and sees a status they can trust. A site that
returns an error page (for example "page not found" after a broken deploy) shows as a fault, not
as working. A site whose real answer cannot be read is labelled for exactly what is known: "the
server answered".

**Why this priority**: today a broken deploy on the owner's own GitHub Pages shows a green "פעיל"
light. Every other part of the board depends on statuses being true.

**Independent Test**: point one entry at a missing page on the campus's own host and one at a
working page; the first shows "תקלה" with its error code, the second "תקין" with response time.

**Acceptance Scenarios**:

1. **Given** a site on the campus's own host that returns 404, **When** its status is checked,
   **Then** it shows "תקלה · 404" in red, never "פעיל".
2. **Given** a site on the campus's own host that returns 200, **When** checked, **Then** it shows
   "תקין" with the response time in ms.
3. **Given** a site on another host, **When** checked and it answers, **Then** it shows "השרת ענה"
   with the response time and no error code (the code cannot be read).
4. **Given** a site on a host that sleeps when idle, **When** checked, **Then** the check waits
   longer before giving up and the row says the server may be waking up.
5. **Given** a site with no address, **Then** it shows "לא מחובר" in grey and no request is made.

---

### User Story 2 - One board of all systems (Priority: P1)

The owner opens a "מצב מערכות" board and sees, in one list, every building and every tower floor
with its state, response time, error code where known and when it was last checked, plus counters
at the top: תקין / תקלה / לא זמין / לא מחובר. They filter to faults only, search by name,
re-check everything, and jump from a row to the building or floor in 3D or open the site.

**Why this priority**: it answers "what is broken right now?" in one look, without flying the
camera to 60+ places, and it is the non-3D path to every site.

**Independent Test**: open `#/health`; the board lists all buildings and all public floors,
counters add up to the total, the "faults" filter shows only faults, and a row's "go to" action
lands in the right building or floor.

**Acceptance Scenarios**:

1. **Given** the campus has loaded, **When** the owner clicks "מצב מערכות" in the top bar, presses
   Ctrl+K and picks it, or opens `#/health`, **Then** the board opens.
2. **Given** the board is open, **Then** the counters sum to the number of rows and update as
   checks finish.
3. **Given** the board, **When** a state filter or a search text is applied, **Then** only matching
   rows are listed and the visible count says how many.
4. **Given** the board, **When** "בדוק הכל" is pressed, **Then** all addressed sites are checked
   again and each row's "last checked" time updates.
5. **Given** a building row, **When** "עבור" is pressed, **Then** the board closes and the camera
   goes to that building; for a floor row the floor panel opens.
6. **Given** a keyboard-only user, **Then** every control on the board is reachable with Tab, has
   an accessible name, Esc closes the board and focus returns to where it was.

---

### User Story 3 - Calm motion on request (Priority: P3)

A viewer whose system asks for reduced motion moves between campus, buildings and rooms without
long camera flights.

**Why this priority**: accessibility requirement of the constitution; small change.

**Independent Test**: with reduced motion emulated, navigating to a building settles within half a
second.

**Acceptance Scenarios**:

1. **Given** reduced motion is requested, **When** the owner goes to a building, **Then** the
   camera arrives in at most 0.3 s.

---

### Edge Cases

- No network at all: every addressed site shows "לא זמין" after its timeout; no row stays
  "בודק…" forever.
- A redirect on the own host (e.g. missing trailing slash) counts by its final answer.
- The same address used by several rooms or floors is checked once and shared.
- 60+ addresses: no more than 6 checks are in flight at once.
- A check result is reused for 60 s unless the owner asks to re-check.
- Private portfolio projects never appear (they are not in the public data).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: For addresses on the campus's own host the system MUST read the real response code;
  2xx–3xx = "תקין", 4xx/5xx = "תקלה" with the code shown.
- **FR-002**: For other hosts the system MUST show only "השרת ענה" + response time, or "לא זמין".
- **FR-003**: Hosts known to sleep when idle MUST get a longer timeout (at least 30 s) and a note.
- **FR-004**: No more than 6 status checks MAY run at the same time; identical addresses are
  checked once.
- **FR-005**: The board MUST list every building and every public floor with name, place
  (building / floor number), state, response time, code if known and last-check time.
- **FR-006**: The board MUST show counters per state that always sum to the row count.
- **FR-007**: The board MUST offer a state filter, a text search, "בדוק הכל", and per-row
  "עבור" (go to in 3D) and "פתח" (open in new tab, only when there is an address).
- **FR-008**: The board MUST open from the top bar, from the Ctrl+K search and from `#/health`,
  and closing it MUST clear that link.
- **FR-009**: The board MUST be usable fully by keyboard and screen reader (dialog semantics,
  names, Esc to close, focus return, state not shown by colour alone).
- **FR-010**: With reduced motion requested, camera transitions MUST take at most 0.3 s.
- **FR-011**: Existing status displays (dock, building panel, room status, floor panel) MUST use
  the same new states and labels.
- **FR-012**: The end-to-end check MUST cover opening the board by link, counters summing, the
  faults filter and "עבור".

### Key Entities

- **Monitored site**: name, place (building or floor), address (may be empty), colour.
- **Check result**: state (checking / ok / fault / answered / unreachable / unconfigured),
  response time, response code (own host only), checked-at time, may-be-waking flag.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A broken page on the own host is shown as a fault in 100% of checks (0 false "ok").
- **SC-002**: The owner can tell how many systems are faulty within 5 s of opening the board.
- **SC-003**: Every site in the campus is reachable from the board in at most 2 actions without
  using the 3D scene.
- **SC-004**: Opening the board never has more than 6 checks in flight.
- **SC-005**: First-load size of the page stays within the 250 kB budget.

## Assumptions

- The campus is served from `devopsdevopshaim-wq.github.io`, the same host as 25 of 31 live floors
  and most buildings, so their real codes are readable.
- Sleeping hosts are those on onrender.com (already recognised in the code).
- "Last checked" is shown as a local time (HH:MM:SS); no history is stored between visits.
- The board is a 2D overlay; no new 3D content is added for it.
