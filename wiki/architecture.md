---
id: architecture
kind: decision
scope: project-specific
status: active
last_verified: 2026-12-10
applies_to:
  - world
relations:
  - owns: world
  - affects: components/forge.md
---

# Architecture: One World, Two Modes

## Use this when

You change the home page layout, the scroll behaviour, the detail panels, or the
breakpoints that pick a mode.

## Decision

- The home page is one continuous 16-bit world, read as a side-scroller:
  vertical scroll pans a camera right through five locations (Lab, Rooftop,
  Market, Arcade, Exit) with parallax sky, far and mid layers.
- One markup serves two modes. **Postcard mode** is the default: locations stack
  as scenes and every detail panel shows inline. **World mode** is opt-in at
  runtime: `html.world-on` is set only when `WORLD_QUERY` matches (large
  landscape screen, no reduced-motion preference) and the browser supports the
  Popover API.
- Scenes show short headlines; details open on click as `popover` panels.
- In postcard mode (phones, tablets in portrait) the same party sprite
  "strolls": `html.stroll-on` moves it into the scene nearest the middle of the
  screen and walks it across that scene as the page scrolls. It replaces the
  still party at the Lab desk (`.pc-only`) and is off under reduced motion.
  Desktop world mode is unchanged.
- In world mode the left and right arrow keys walk the party (hold to walk,
  tap for one step) by scrolling the page. Modified keys, form fields and an
  open detail popover keep the browser's own arrow-key behaviour.
- All art is drawn in code at build time; the only client script on the home
  page is the world script (camera and party).
- The Forge (the `/forge/` hub and the Agent Bundler page, `/forge/agent-bundler/`) is a second set of pages outside the world, reached by the
  two teleport pads (in the Lab, and at the exit under the green down-arrow
  sign) and the nav link. The world script only handles `/#` anchors (a pad
  link is a plain link that plays a beam in world mode and then navigates);
  the Lab pad must sit inside the camera-0 view. See
  [Forge](components/forge.md).

## Rationale

The world is the point of the redesign, but phones, reduced motion, no-JS and
older browsers must still get every word. Deciding the mode from one markup
keeps content in one place and makes the fallback the safe default.

## Consequences

- Never put content only in world mode; postcard CSS must keep popovers inline.
- Keep `WORLD_QUERY` in `src/world/mode.ts` the single source for both the early
  inline script and `initWorld()`.
- The Lab section keeps `id="hero"`; nav links stay root-relative (`/#about`).
- Covering every SDLC phase is a skill (the Delivery shop in the Market), not a
  location of its own; do not bring back a Stages section.
- Coordinates are logical pixels (180 high, ground at 150); `--s` scales them.
- Performance: CSS and scripts are inlined (`build.inlineStylesheets` and a
  `vite.build.assetsInlineLimit` function that never inlines fonts), fonts ship
  the Latin subset only and are preloaded in `Base.astro`. Text outside Latin
  (Cyrillic, arrows) falls back to system fonts; add a subset if that changes.
  Locations off screen get `.offscreen` (IntersectionObserver in the world
  script) and their ambient animation pauses; most of the main-thread cost was
  restyling 130 off-screen animations every frame.
  The pixel font has no arrow glyphs: the Lab hint draws them as inline SVG on
  the font's 8x8 grid (`glyph()` in `World.astro`) so they align with the text.

## Evidence

- `src/world/mode.ts#WORLD_QUERY`
- `src/components/world/World.astro`
- `src/scripts/world.ts#initWorld` (entry: picks the mode)
- `src/scripts/camera.ts#createCamera`
- `src/scripts/stroll.ts#createStroll`
- `src/styles/world.css`

## Retrieval hints

world mode, postcard mode, side scroller, camera, parallax, popover, reduced motion, breakpoint, world-on
