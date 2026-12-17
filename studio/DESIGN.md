---
name: ARCHI Studio
description: Hebrew, browser-only planning suite (plan → 3D → renovation → costs → AI render), dark drafting-table studio with a light מתאר planner.
colors:
  night-ground: "#0f1012"
  night-ground-raised: "#16171a"
  drafting-panel: "#1b1c20"
  drafting-panel-raised: "#222328"
  graphite-line: "#2c2d33"
  graphite-line-strong: "#3a3b42"
  chalk-text: "#ecebe8"
  pencil-muted: "#9b9a96"
  brass-gold: "#d9a441"
  lamp-gold: "#f0c66e"
  gold-ink: "#1a1408"
  ok-green: "#6fbf8a"
  error-coral: "#e56b5d"
  meter-limestone-ground: "#f2f2ee"
  meter-limestone-surface: "#fafaf7"
  meter-raised: "#ffffff"
  meter-ink: "#1a1e21"
  meter-muted: "#5f666a"
  meter-line: "#d4d6d1"
  meter-cypress: "#2d5a4e"
  meter-cypress-soft: "#dde8e3"
  meter-oak: "#a5723f"
  meter-warn: "#a9432b"
  meter-focus: "#1f6fd1"
typography:
  display:
    fontFamily: "Heebo, system-ui, -apple-system, 'Segoe UI', Arial, sans-serif"
    fontSize: "clamp(2rem, 4.6vw, 3.6rem)"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.5px"
  display-accent:
    fontFamily: "Heebo, system-ui, sans-serif"
    fontWeight: 300
  headline:
    fontFamily: "Heebo, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: "Heebo, system-ui, sans-serif"
    fontSize: "1.35rem"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "Heebo, system-ui, -apple-system, 'Segoe UI', Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Heebo, system-ui, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 500
    lineHeight: 1.4
  eyebrow:
    fontFamily: "Heebo, system-ui, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 600
    letterSpacing: "1px"
  meter-display:
    fontFamily: "'IBM Plex Sans Hebrew', 'Assistant', 'Segoe UI', 'Arial Hebrew', Arial, sans-serif"
    fontSize: "clamp(2rem, 3.6vw, 3rem)"
    fontWeight: 300
    lineHeight: 1.08
    letterSpacing: "-0.015em"
  meter-body:
    fontFamily: "'IBM Plex Sans Hebrew', 'Assistant', 'Segoe UI', 'Arial Hebrew', Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
    fontFeature: "tnum"
  meter-mono:
    fontFamily: "'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace"
    fontSize: "0.86em"
    letterSpacing: "-0.01em"
rounded:
  r: "12px"
  control: "10px"
  input: "9px"
  tool: "8px"
  pill: "99px"
  meter: "4px"
  meter-btn: "3px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "14px"
  lg: "18px"
  xl: "28px"
components:
  button:
    backgroundColor: "{colors.drafting-panel-raised}"
    textColor: "{colors.chalk-text}"
    rounded: "{rounded.control}"
    padding: "9px 15px"
  button-primary:
    backgroundColor: "{colors.brass-gold}"
    textColor: "{colors.gold-ink}"
    rounded: "{rounded.control}"
    padding: "9px 15px"
  button-lg:
    padding: "13px 22px"
  button-sm:
    padding: "5px 10px"
  input:
    backgroundColor: "{colors.night-ground-raised}"
    textColor: "{colors.chalk-text}"
    rounded: "{rounded.input}"
    padding: "9px 11px"
  chip:
    textColor: "{colors.pencil-muted}"
    rounded: "{rounded.pill}"
    padding: "6px 11px"
  chip-on:
    backgroundColor: "{colors.brass-gold}"
    textColor: "{colors.gold-ink}"
  card:
    backgroundColor: "{colors.drafting-panel}"
    rounded: "{rounded.r}"
    padding: "20px"
  side-panel:
    backgroundColor: "{colors.drafting-panel}"
    width: "330px"
  meter-button:
    backgroundColor: "{colors.meter-ink}"
    textColor: "{colors.meter-limestone-ground}"
    rounded: "{rounded.meter-btn}"
    padding: "9px 18px"
  meter-button-hover:
    backgroundColor: "{colors.meter-cypress}"
    textColor: "{colors.meter-raised}"
---

# Design System: ARCHI Studio

## Overview

**Creative North Star: "The Night Drafting Table"**

ARCHI Studio is an architect's table after dark. The room is quiet graphite, and the work sits under a single warm lamp. The lit 3D room or plan is always the brightest thing on screen. Panels, toolbars and inspectors are the table around it: dark, ordered and close at hand. Gold is the lamp and the brass ruler. It marks what is selected, what is measured and the one action that moves the client forward, and nothing else.

Precision is the voice. Dimensions sit in small gold-on-graphite tags with tabular figures. Every control is labelled in plain Hebrew. The interface is right-to-left first, and mobile reshapes the table (stage on top, panel below) rather than shrinking it. The home and marketing surfaces can be warmer: the product's own render as the hero photograph, kept readable (not dimmed to black), and an upright light-weight accent phrase in lamp gold. The working surfaces stay strict.

The suite has a second world, **מתאר** (`studio/design/`): a daylight drafting sheet in limestone, graphite and cypress. It is light-first with its own dark scheme, uses IBM Plex Sans Hebrew and IBM Plex Mono, has near-square corners (4px), and sets numbers like a drawing. The two worlds are joined only by the ARCHI suite bar (`design/css/suite.css`), which carries the dark studio palette into מתאר. Each world keeps its own tokens, so never mix them on one surface.

**Key Characteristics:**
- Dark graphite ground with tonal panel steps, and gold reserved for selection, measurement and the primary action.
- Heebo throughout the studio. The display accent is the same face at weight 300 in Lamp Gold, upright.
- RTL-first layout using logical properties (`inset-inline-end`, `padding-inline-start`).
- The stage leads: floating controls over the 3D view are translucent and blurred, so the room shows through.
- מתאר is a separate, light drafting-sheet world, bridged only by the suite bar.

## Colors

The studio palette is warm graphite with a single brass-gold accent. מתאר is limestone and cypress with an oak secondary.

### Primary
- **Brass Gold** (#d9a441): Selection outlines, active-tab underline, chip-on fill, range and checkbox accent, focus border on inputs, spinner, compare-slider line.
- **Lamp Gold** (#f0c66e): The lighter end of the primary button gradient, links, dimension-tag text, the hero accent phrase, and the hover state of card links.
- **Gold Ink** (#1a1408): Text on any gold fill.

### Neutral
- **Night Ground** (#0f1012) and **Night Ground Raised** (#16171a): Page background, then input and item-tile wells.
- **Drafting Panel** (#1b1c20) and **Drafting Panel Raised** (#222328): Side panel, cards and default buttons, then active nav and hover lift.
- **Graphite Line** (#2c2d33) and **Graphite Line Strong** (#3a3b42): Hairline borders, then control borders.
- **Chalk Text** (#ecebe8) and **Pencil Muted** (#9b9a96): Primary text, then labels, hints and inactive tabs.

### Status
- **OK Green** (#6fbf8a): The connected-key pill and snap hints.
- **Error Coral** (#e56b5d): The AI error panel (8% tint fill, 45% border) and error toasts.

### מתאר (separate world)
- **Limestone** (#f2f2ee ground, #fafaf7 surface, #ffffff raised) with **Drafting Ink** (#1a1e21) and **Muted Graphite** (#5f666a).
- **Cypress** (#2d5a4e, soft #dde8e3): The accent for selection, hover and links. **Oak** (#a5723f) is secondary. **Warn** (#a9432b). **Focus** (#1f6fd1).
- A full dark scheme exists via `prefers-color-scheme` and `[data-theme="dark"]`, with cypress lifted to #86c0ad. Floor-plan fills (`--fp-*`) are material tints for the drawing only.

### Named Rules
**The One Lamp Rule.** Gold appears only where something is selected, measured, or is the single primary action in view. Two gold primary buttons in one panel means one of them is wrong.

**The Two Worlds Rule.** Studio tokens never enter מתאר's surfaces and מתאר tokens never enter the studio. The suite bar is the only bridge.

## Typography

**Display and Body Font:** Heebo (self-hosted, variable 100–900, Hebrew and Latin subsets), with system-ui as fallback. It is a sturdy, legible Hebrew sans that holds up at small panel sizes.
**Accent:** Heebo 300 in Lamp Gold, upright, for one emphasised phrase in a display headline. Playfair Display is self-hosted with Latin glyphs only, so it must never set Hebrew; it survives only in the costs-view heading, which is a known debt.
**Mono:** `ui-monospace, 'SF Mono', Menlo, Consolas`, used only for left-to-right code, prompts and API text.

### Hierarchy
- **Display** (800, clamp(2rem, 4.6vw, 3.6rem), 1.2, -0.5px): Hero headline only, max ~760px wide.
- **Headline** (700, 1.5rem): Section titles on home and content views.
- **Title** (700, 1.35rem, 1.2): h2 inside views and cards.
- **Body** (400, 15px, 1.55): All running text. Lead paragraphs step up to 1.12rem in a softer #c9c7c2.
- **Label** (500, 0.85rem): Field labels and hints in Pencil Muted. Category headers are 0.8rem 600 with 0.5px tracking.
- **Eyebrow** (600, 0.9rem, 1px tracking, Brass Gold): The kicker above a hero headline.

מתאר sets display in IBM Plex Sans Hebrew 300 (light, tight -0.015em), body at 16px/1.6 with tabular figures, and every measurement in IBM Plex Mono.

## Layout

- **App shell:** a fixed top bar (58px, 52px under 860px), with views beneath it.
- **Studio workspace:** a grid with a 330px side panel and a flexible stage. Under 860px it stacks as stage 56% on top and panel 44% below, using `100dvh`.
- **Content views:** `.wrap` max 1240px (narrow 760px), padding 28px 20px 60px (18px 14px 50px on mobile). The hero container is max 1180px.
- **Grids:** templates `auto-fill, minmax(230px, 1fr)`, features `minmax(300px, 1fr)`, steps 4 → 2 → 1 columns.
- **Spacing rhythm:** 6 / 8 / 14 / 18 / 28px. Gaps between tiles are 6–8px and between cards 14px.
- **Breakpoints:** 1100px (nav labels collapse to icons, except the active one), 860px (mobile shell), 520px (single-column fields). מתאר uses 900px for its main layout.

## Elevation & Depth

Today depth is mostly tonal: ground → panel → raised panel, separated by graphite hairlines. Real shadows appear only on layers that float above the 3D stage or the page.

**Confirmed direction: lifted and rich.** New floating layers and key cards should read as physically lifted off the table: a soft ambient shadow plus a tonal step, never a shadow alone. Do not add a 1px border under a wide soft shadow; declare elevation once. Floating controls over the stage stay translucent (rgba panel at 0.88–0.95 opacity plus `backdrop-filter: blur(8–12px)`).

**Shadow Vocabulary:**
- `0 12px 40px rgba(0,0,0,.45)`: The inspector floating over the stage.
- `0 10px 30px rgba(0,0,0,.4)`: Toasts.
- `inset 0 -2px 0 var(--gold)`: The active nav tab underline (a line, not a lift).
- `inset 0 0 0 1px rgba(217,164,65,.45)`: The active toolbar tool.
- מתאר: `0 12px 32px rgba(0,0,0,.22)` for popovers, `0 40px 90px -30px rgba(0,0,0,.6)` for the catalog dialog.

**The Lifted Instrument Rule.** Anything that floats over the stage or page (inspector, toolbar, toast, dialog, the "עוד" menu, the resume card) is lifted with an ambient shadow and a tonal step. Stage overlays add a hairline for edge definition against the 3D view; page-level lifted blocks do not. Flat in-panel content does not get a shadow.

## Shapes

Gently rounded and consistent: cards and panels at 12px, buttons at 10px, inputs and nav items at 9px, toolbar tools and thumbnails at 6–8px, and chips, pills and toasts fully round (99px). Number badges in the steps list are circles. Upload drop zones use a 1.5px dashed border.

מתאר is near-square: 4px radius, with 3px on buttons.

## Components

**Buttons.** Calm graphite slabs, with one golden exception.
- Default: Drafting Panel Raised fill, 1px Graphite Line Strong border, 10px radius, 9px 15px padding, weight 500. On hover the border turns #55565f and the fill #2a2b31.
- Primary: a vertical gradient Lamp Gold → Brass Gold, Gold Ink text, weight 700, no border. On hover it brightens (`filter: brightness(1.06)`).
- Ghost: transparent fill. Sizes are `lg` (13px 22px, 1.02rem) and `sm` (5px 10px, 0.85rem), plus a `block` full width.
- Disabled: opacity 0.5 with a wait cursor.

**Chips.** Pill toggles (6px 11px) in Pencil Muted with a hairline. When on, they fill with Brass Gold, Gold Ink text and weight 600.

**Inputs.** Night Ground Raised wells, 1px Graphite Line Strong border, 9px radius. On focus the border turns Brass Gold and there is no outline ring. Range and checkbox controls use the gold accent.

**Navigation.** Five top-level links (בית, מתוכנית לדירה, תכנון מאפס, סטודיו 3D, עלויות וספקים) and an "עוד" menu for the rest. The menu is a lifted Drafting Panel Raised sheet with 44px rows, closing on Escape or an outside click. Below 1100px labels are visually hidden, never removed, so each link keeps an accessible name; the active link carries `aria-current="page"`. Top-bar links are muted. On hover the text turns chalk on a panel fill. The active link gets a raised panel fill and a 2px gold inset underline. Side-panel tabs use a 2px gold bottom border when active. **Below 860px the nav becomes a fixed, labelled bottom tab bar** in thumb reach: five equal columns (בית, תוכנית, סטודיו, עלויות, עוד) using short visible labels, a 60px bar plus the safe-area inset, and a gold icon and label (no fill) for the active tab. מתאר leaves the bar and moves into the "עוד" sheet, which opens above the bar at full width. The top bar keeps only the brand mark, and the AI pill appears there only once a key is set. Fixed layers inside the top bar must not use backdrop-filter, because it would turn the bar into the containing block of the fixed nav.

**Cards and tiles.** A panel fill, hairline border and 12px radius. Template and feature cards turn their border gold on hover, and templates rise 2px.

**Stage overlays (signature).** The centred top toolbar, the inspector on the inline-end side, the dimension tags, the snap hint and the tour caption are all translucent graphite with blur, sitting over the 3D view. Dimension tags are gold text on rgba(20,20,22,.86) with tabular figures.

**Home structure.** The headline promises the outcome: "מתוכנית הדירה ועד כמה זה יעלה". One primary action (I have a plan), one ghost action (plan from scratch), and a hint line offering the sample apartment. Then a proof strip, "ככה זה נראה בדירת הדוגמה": three real captures from the sample apartment (plan, 3D, cost summary, 800×520 JPEG in `img/proof-*.jpg`) joined by gold arrows and regenerated from the product, never mocked. Then "שלוש דרכים להתחיל" in three cards: plan, from scratch, sample. Templates, more tools, the honesty box (with a collapsed "for professionals" detail) and the closing block follow. On mobile the hero photo sits above the text, and the proof strip and template row scroll horizontally with snap.

**Resume card and closing block.** The home view lifts a "להמשיך מאיפה שעצרתם" card when saved work exists, and ends with a lifted closing block that repeats the primary action. Both follow the Lifted Instrument Rule: a tonal step and an ambient shadow, without a hairline border under the shadow.

**Toast.** Bottom-centre, #26272c fill, 10px radius. It slides up 30px as it fades in over .25s. The error variant has a coral border and text.

**AI error panel.** A coral-tinted box that states the exact reason, with a collapsible technical detail and a retry action.

**מתאר buttons.** Ink fill with limestone text, 3px radius, weight 600. Hover turns them cypress. The ghost variant is an inset 1.5px line.

## Do's and Don'ts

### Do:
- **Do** keep gold (#d9a441 / #f0c66e) for selection, measurement and the single primary action.
- **Do** write layout with logical properties so RTL stays correct, and keep LTR content (code, prompts, model names) explicitly `direction: ltr`.
- **Do** float stage controls as translucent blurred graphite, so the room stays the brightest element.
- **Do** lift floating layers with an ambient shadow and a tonal step.
- **Do** show measurements with tabular figures (gold tags in the studio, IBM Plex Mono in מתאר).
- **Do** collapse to the stage-over-panel layout under 860px instead of shrinking the desktop layout.
- **Do** keep every tap target at least 44×44px on phones, and hide labels visually (not with `display:none`) when space runs out.
- **Do** write home copy as outcomes for homeowners; technical specs go behind "למקצוענים".

### Don't:
- **Don't** mix studio and מתאר tokens, fonts or radii on one surface.
- **Don't** set Hebrew in Playfair Display or any italic: it has no Hebrew glyphs.
- **Don't** use eyebrow labels above headings, or 01/02 numbers on cards that are not a sequence.
- **Don't** put a shadow on in-panel content, or use a shadow without a tonal step.
- **Don't** add a second accent hue to the studio. Status green and coral are for state only.
- **Don't** place opaque panels over the 3D stage.
