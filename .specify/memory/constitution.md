# project-2026-01-19 Constitution

## Core Principles

### I. Truth in Data (NON-NEGOTIABLE)
- A number, status or metric MUST come from a real, named source (a public JSON file, a
  real reachability check, the synced portfolio).
- When the source is missing, slow or broken, the UI MUST say so ("לא ידוע", "לא מחובר",
  "לא זמין") and MUST NOT show a placeholder value, a demo value or an optimistic default.
- A status label MUST describe exactly what was measured (e.g. "the server answered in N ms",
  not "healthy").

Rationale: the sites are a working dashboard of the owner's systems; a fake green light is
worse than no light.

### II. Hebrew-First, Accessible UI
- UI text is Hebrew, laid out right-to-left.
- Every action reachable in 3D MUST also be reachable without 3D: keyboard, search, lists
  and links, so a keyboard or screen-reader user can do everything.
- Interactive controls MUST have accessible names; dialogs MUST trap focus and close on Esc.
- `prefers-reduced-motion` MUST shorten or remove camera flights and decorative animation.

Rationale: the 3D scene is the showcase, not the only door.

### III. Static and Public
- Every site is served as static files from GitHub Pages.
- Client code and data files are public: they MUST NOT contain tokens, passwords or private
  project data. Private portfolio projects are never synced.
- Runtime MUST NOT depend on third-party CDNs; fonts, models, textures and HDRIs are
  shipped in the repository.

Rationale: anyone can read a static page, and a CDN outage must not break the site.

### IV. Performance Budget
- First-load JS for a page MUST stay under 250 kB (as reported by `next build`).
- Heavy 3D code MUST be lazy-loaded after the page shell.
- Phones MUST start in economy quality; the performance monitor may lower resolution and AO,
  never data or meaning.

Rationale: the campus must open quickly on a phone over a mobile network.

### V. Verified Changes
- Before a change merges to `main`: lint, typecheck, build (with data validation) and the
  Playwright end-to-end check MUST pass.
- Deployment happens only through GitHub Actions. Built output (`3d/`) MUST NOT be edited
  by hand.
- A new behaviour SHOULD come with an e2e assertion that would fail without it.

Rationale: the owner reviews results, not code; the pipeline is the reviewer of record.

## Additional Constraints

- Stack for the campus: Next.js static export, React Three Fiber, Tailwind, zustand.
- Content for buildings and rooms lives in `campus/src/data/campusData.ts`; floors come from
  the SPIDER portfolio via `npm run sync`. Engine code MUST NOT hard-code site content.
- Webhooks called from the browser MUST be public endpoints with CORS and no secret in the URL.

## Development Workflow

- Larger changes follow Spec Kit: specify → plan → tasks → implement, with specs under
  `specs/`.
- Work happens on a feature branch and reaches `main` by pull request.
- Each user-visible change is listed in the campus README when it changes how the site is used.

## Governance

This constitution overrides other practice documents in this repository. Amendments are made
by editing this file in a pull request that states the version bump and its reason.
Versioning: MAJOR for removing or redefining a principle, MINOR for a new principle or
section, PATCH for wording. Every spec's plan MUST include a Constitution Check against
principles I–V; a violation needs a written justification in the plan's Complexity Tracking.

**Version**: 1.0.0 | **Ratified**: 2026-12-08 | **Last Amended**: 2026-12-08
