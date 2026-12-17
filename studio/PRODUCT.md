# Product

<!-- impeccable:product-schema 1 -->

Scope: ARCHI Studio only, meaning `studio/` and the מתאר planner in `studio/design/`. The other products in this repository (toto, campus/3d, game) are out of scope for this file.

## Platform

web

## Users

Clients of the owner's business. They are Israelis planning to renovate, furnish or design a home, and most of them are not design professionals. They bring a floor plan or room dimensions. They want to see the space in 3D, try changes like knocking down a wall, splitting a room or furnishing it, and understand what those changes cost before they commit.

## Product Purpose

ARCHI Studio turns a room or a whole apartment into an editable 3D model in the browser. It does this from manual dimensions, from an uploaded architectural plan, or from a plan generated in מתאר from area and room count. On the model the client can furnish rooms, renovate, estimate costs, find suppliers, make AI renders and videos, and export to Blender. Success means a client reaches a clear, priced picture of the renovation or design they want, on their own.

## Positioning

The whole chain sits in one free, browser-only tool in Hebrew: plan → 3D apartment → renovation edits measured against the original → cost estimate with Israeli suppliers → photoreal AI render that keeps the real geometry. The core works without an account or API key. Keyless plan reading happens in the browser, and Gemini is optional.

## Operating Context

- Input materials: architectural plans as images or phone photos, apartment area, room dimensions.
- Workflows: plan reading and calibration, editing rooms and openings in 2D, furnishing (55 items, 53 PBR materials, 4 styles), renovation in 3D, an eye-level guided tour recorded to video, cost and supplier views (`#costs`) printed to PDF, AI render, edit and before/after, prompt builder, Veo video, GLB and Blender export.
- Storage is local to the browser (IndexedDB: projects, autosave, gallery, "הדירות שלי").

## Capabilities and Constraints

- Static site on GitHub Pages, with no server or backend.
- Core functionality must work without an API key. AI features use the client's own Gemini key, stored only in the browser, and fall back automatically between models and to in-browser plan reading.
- Must work well on phones and be installable as a PWA (manifest and service worker).
- Keyless plan reading limits: rectangular rooms only, room type guessed from size (editable), open balconies not built.
- Area terminology: ברוטו (gross: to the outer face of the exterior walls, including interior walls), נטו (net: floor between walls), and balconies shown separately. Estimated wall thickness: exterior 25 cm, interior 12 cm, ממ״ד 30 cm. Exterior and ממ״ד walls are protected from demolition.
- Cost figures are estimates with editable unit prices and price ranges.

## Brand Commitments

- Name: ARCHI Studio. Sub-product: מתאר (planning from scratch).
- Language: Hebrew, right-to-left. Every surface is RTL-first.

## Evidence on Hand

- A 10-room sample apartment, available without a key.
- Real furniture models in three budget tiers, and Israeli retail chains with phone, nearest branch, Waze and maps (see README).
- Five CC0 HDRI files from Poly Haven (`studio/hdri/`).
- No testimonials, client case studies, usage numbers or press are on hand. Do not invent any.

## Product Principles

1. The client gets a real answer without technical help: no key, no account, no install required.
2. Faithful to the real space: measurements, geometry and the original plan are preserved, and every change is measured against them.
3. Honest about limits: show estimates as estimates, state why AI failed, and say what the keyless mode cannot do.
4. Hebrew and mobile are first-class, not adaptations.

## Accessibility & Inclusion

Hebrew RTL throughout, and usable on phone screens. No formal standard has been set yet.
