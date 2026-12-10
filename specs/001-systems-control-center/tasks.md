# Tasks: Systems Control Center

**Input**: [spec.md](spec.md), [plan.md](plan.md)

## Phase 1: Foundational (blocks all stories)

- [x] T001 Rewrite status checks with real codes, store, queue, sleepy hosts in campus/src/lib/status.ts
- [x] T002 Add `statusText()` / labels / colours for the new states in campus/src/lib/status.ts

## Phase 2: User Story 1 - Honest status (P1)

- [x] T003 [P] [US1] Update StatusPill to new states in campus/src/hud/StatusPill.tsx
- [x] T004 [P] [US1] Update room status action in campus/src/hud/actions/Actions.tsx
- [x] T005 [P] [US1] Update dock tooltip/dot in campus/src/hud/Dock.tsx
- [x] T006 [P] [US1] Update 3D sign and building trims in campus/src/three/HoloSign.tsx and campus/src/three/Building.tsx

## Phase 3: User Story 2 - Health board (P1)

- [x] T007 [US2] Monitored-site list in campus/src/lib/monitored.ts
- [x] T008 [US2] `healthOpen` state and Esc handling in campus/src/store/useCampus.ts
- [x] T009 [US2] `#/health` deep link in campus/src/lib/useHashRoute.ts
- [x] T010 [US2] Board dialog in campus/src/hud/HealthBoard.tsx, mounted in campus/src/hud/CampusApp.tsx
- [x] T011 [P] [US2] Top bar button with fault badge in campus/src/hud/TopBar.tsx
- [x] T012 [P] [US2] Search command entry in campus/src/hud/SearchCommand.tsx

## Phase 4: User Story 3 - Reduced motion (P3)

- [x] T013 [US3] Short camera flights under reduced motion in campus/src/three/CameraRig.tsx

## Phase 5: Polish & verification

- [x] T014 e2e assertions for the board in campus/scripts/e2e.cjs
- [x] T015 README section in campus/README.md
- [x] T016 lint, typecheck, build, e2e pass
