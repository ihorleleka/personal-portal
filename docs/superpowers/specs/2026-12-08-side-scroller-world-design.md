# Side-scroller world: design

Status: implemented (2026-12-08). Ihor asked for the rebuild to be finished
while away; the open builder questions were settled as my calls (see
"Builder-check calls"). Size: a project. Supersedes the "Visual language" and
"Page structure" parts of `2026-12-08-personal-portal-design.md`; everything else
in that spec (content rules, non-goals, constraints, deployment) still holds.

Amended 2026-12-08: the Stages location (the districts) was removed. Covering
every SDLC phase is a skill, shown as a Delivery shop in the Market, not a
place of its own; Search moved inside Agentic Systems and Backend. The world
now has five locations, and the Arcade shows five projects
(IL.InMemoryCacheProvider and IL.Misc were dropped). Rows and tests below that mention Stages are history.

## Intent and why

The first prototype works but reads as a dressed-up terminal: flat panels on a
dark background. Ihor wants ihorleleka.dev to feel like a remastered Mega Drive
game: a rich 16-bit world (atmospheric light, depth, detailed scenery), the
mood of the reference images (a cluttered engineering lab with glowing
equipment; a night city skyline), while it stays a fast, serious personal site.
A visitor should remember it and still leave knowing who Ihor is, what they do
and what they have built.

## Decisions made with Ihor

- **Art drawn in code.** No raster images, no bought or AI art. Scenes are SVG
  generated from code.
- **Opening scene: "Lab with a view".** A lab interior (server racks, cables,
  a ceiling light, the player-one sprite at a desk) framing a big window onto
  the night city.
- **One continuous world, side-scroller.** Scrolling down pans the camera
  right, like a 16-bit side-scrolling stage: out of the lab, across the
  rooftops, through the streets.
- **Short headlines in the world, detail on click.** Each location shows a
  headline; clicking (or keyboard-activating) a hotspot opens an RPG-style
  dialog box with the full text.
- **Build approach: code-drawn SVG plus a small scroll script** (see
  Approaches).

## Goals

- The whole home page is one side-scrolling world on desktop.
- Every current section survives as a location: Hero, About, Skills, Stages,
  Built, Links.
- All text stays real HTML (screen readers, search, copy/paste).
- Phones, reduced motion and no-JavaScript get a complete, readable version.
- Still fully static, self-hosted, deployable to Cloudflare Pages unchanged.

## Non-goals

- No PixiJS, Phaser, Vue or other runtime library in this iteration. PixiJS
  for one showpiece effect may come later as its own change.
- No game mechanics: no score, health, lives, keyboard-controlled character,
  sound, or "fake percentage" skill bars.
- No changes to content rules from the first spec (no CV/employer names, no
  contact details, no private repo, no "coming soon").
- No light theme. The 404 page only needs to stay on-palette; it does not
  join the world.

## Anti-goals (failure even if it technically works)

- Scroll-jacking that fights the user: hijacked wheel speed, snapping they
  can't escape, or a pan that keeps going after they stop scrolling.
- Text that is hard to read against busy scenery.
- Content that is only reachable by mouse, or only visible to sighted users.
- A heavy page: long load, janky scroll, fans spinning.
- Copying a specific existing game's look (the Streets of Rage-like skyline
  in Ihor's references is a mood reference only).

## Constraints

- Astro 7, static output, TypeScript, plain Astro components and CSS (as now).
- Fonts stay self-hosted via `@fontsource`. No third-party requests (existing
  tests enforce this).
- Existing tests in `tests/site.test.mjs` keep passing: social links, every
  public repo linked, no private repo, no leaks, head/landmarks, nav targets.
- Colours from `src/styles/tokens.css`; text on panels stays WCAG AA.
- Honour `prefers-reduced-motion`.

## Approaches considered

1. **Code-drawn SVG + small scroll script (chosen by Ihor).** Scenes generated
   at build time by TypeScript helpers into inline SVG; a pinned viewport whose
   layers are translated by scroll progress; CSS for ambient animation.
   No new dependencies, mostly static markup, the fallback is the same scenes
   without the pan. Limit: no real lighting/particles.
2. **PixiJS canvas world with an HTML overlay.** Richest effects, but ~200 KB+
   of JS, a second rendering system, and a canvas is invisible to screen
   readers and search, so the fallback would be a separate build of every
   scene.
3. Dropped: Phaser (a game engine for a scrolled page) and a Vue island (adds
   nothing over Astro here).

## Design

### The journey (left to right)

| # | Location | Section | Anchor | What is there |
|---|----------|---------|--------|---------------|
| 1 | Lab with a view | Hero | `#top` | Racks, cables, ceiling light, player-one at the desk, big window onto the city. Name, role, tagline, GitHub/LinkedIn buttons in a HUD panel. |
| 2 | Rooftop | About | `#about` | Antenna, water tank, a billboard showing the "player card". Headline + hotspot opening the three About paragraphs. |
| 3 | Market street | Skills | `#skills` | A row of shopfronts, one per skill group (7). Each shop sign is the group title; its hotspot opens the group's items. |
| 4 | The districts | Stages | `#stages` | A long street with 7 district gates/signs, Discovery → Maintain, in order. Each sign shows the stage name; its hotspot opens the blurb. |
| 5 | Arcade | Built | `#built` | 7 cartridge cabinets, one per project, name on the marquee. Hotspot opens blurb + repo link + NuGet link (when present). |
| 6 | Subway exit | Links / footer | `#links` (my call) | Neon GitHub and LinkedIn signs as real links, the year. |

Rough desktop frame at the Arcade:

```
 ihorleleka.dev  [LAB][ROOF][SHOPS][DISTRICTS][ARCADE][EXIT]   GitHub LinkedIn
┌──────────────────────────────────────────────────────────────────────────────┐
│  ·  ·    ▒▒▒  far skyline (slow)  ▒▒▒▒   ·      ☾                              │
│ ▓▓▓▓ ▓▓▓▓▓  mid skyline (medium) ▓▓▓▓▓▓▓▓  ▓▓▓▓                               │
│ ┌──────────── A R C A D E ────────────┐                                       │
│ │ [IL.Umbraco] [Local-Rag] [AttrDI] … │   ┌─ IL.UmbracoSearch ─────────────┐  │
│ │   ▐█▌        ▐█▌        ▐█▌         │   │ Search for Umbraco 17/18 over… │  │
│ └─────────────────────────────────────┘   │ [GitHub] [NuGet]          [x] │  │
│ ▔▔▔▔▔▔▔ street, lamps, traffic (1:1) ▔▔▔▔ └────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Two modes from one markup

- **World mode** (desktop: JS on, no reduced motion, viewport at least about
  1024 × 600 and landscape; exact thresholds the builder's call). A tall outer
  section supplies the scroll distance; an inner `position: sticky` viewport
  holds the world. Scroll progress through the outer section maps linearly to
  the camera's x position. Scrolling down moves right, up moves left; the pan
  stops when scrolling stops (no inertia added beyond the browser's own).
- **Postcard mode** (phones, reduced motion, no JS, and the initial server
  render). The same locations stack vertically; each location is its scene as
  a still picture (16:9 or taller crop) with its headline and hotspots below or
  over it. This is the default markup; world mode is applied by JS adding a
  class on `<html>`, so no-JS gets postcards without any special handling.

Switching between modes on resize or when the reduced-motion preference
changes must work without reload (listen to the media queries).

### Depth and motion

- Parallax layers, slowest to fastest: sky + moon + stars (almost static), far
  skyline, mid skyline, foreground set (the location itself, 1:1 with camera).
  Ratios the builder's call.
- Ambient animation in CSS only: window and LED blinks, neon flicker, ceiling
  light flicker, cars on the street, the lab ring/monitor glow. Use stepped
  timing (`steps()`) so it feels sprite-like. Off under reduced motion.
- **Player-one sprite (my call):** in world mode a small sprite walks at a
  fixed screen x in the foreground, playing a walk cycle only while the camera
  moves and idling when it stops; it faces left when scrolling back up. In
  postcard mode it appears only in the Lab.
- Pan implemented with `transform: translate3d` on layer groups, updated in a
  `requestAnimationFrame` loop driven by scroll events. No layout-affecting
  properties animated.

### Content in the world

- Headlines are short (a few words). New short fields go into
  `src/data/site.ts` next to the existing long text (for example
  `about.headline`, per-group shop label, per-project marquee name); the long
  text stays where it is. Ihor reviews all new copy; I draft it.
- **Hotspots** are real `<button>` elements positioned over the scene object
  they belong to (cabinet, shopfront, sign), with a visible label and visible
  focus ring. They open their detail with the **Popover API**
  (`popover` + `popovertarget`), which works without JS and gives Escape and
  click-outside closing for free (my call). The detail box is styled as a
  16-bit RPG dialog: bevelled frame, pixel title, readable mono body text,
  a close button.
- The detail content lives in the HTML at build time, so links (repos,
  NuGet) are in `dist/index.html` and existing link tests keep working.
- The Hero HUD and the Links signs are not hidden behind hotspots: name, role,
  tagline and both social links are visible without clicking.

### Navigation and focus

- The top nav keeps its root-relative `/#anchor` links (tests depend on it),
  restyled as a stage strip (LAB · ROOF · SHOPS · DISTRICTS · ARCADE · EXIT,
  labels my call) with the current location highlighted in world mode.
- In world mode, a nav click (and a page load with a hash) scrolls the window
  to the vertical position whose camera x shows that location; the element
  with the matching `id` stays the location container. In postcard mode
  anchors behave normally.
- Keyboard: tabbing to a hotspot in an off-screen location scrolls the window
  so that location is in view (on `focusin`). Tab order follows the journey.
- Skip link, `<main>`, `<nav>`, `<footer>` landmarks stay. Scenes are
  `aria-hidden` decoration; each location is a `<section>` with a heading
  (visually styled as a sign where appropriate).

### Drawing system

- `src/world/` (my call) holds small TypeScript drawing helpers modelled on
  the mockup generator: banded/dithered sky, star field, skyline layer,
  building with windows, rack, monitor, cable, sprite-from-ASCII-map, street
  with lamps and traffic. They return SVG strings or Astro-friendly fragments
  and use a seeded RNG so the build is deterministic.
- Logical resolution about 320 × 180 per screen, scaled up with
  `shape-rendering: crispEdges` and integer-ish scaling where possible.
- Size discipline: merge same-colour rects into one `<path>` per colour per
  layer (or equivalent) so the markup stays small.
- Palette: the existing tokens plus a small set of scene colours (deep blues,
  amber window light) added to `tokens.css`.

### Budgets

- `dist/index.html` ≤ 120 KB gzipped (fonts excluded); world script ≤ 6 KB
  minified. Builder may revise with a measured reason.
- Scrolling holds 60 fps on a mid-range laptop in Chromium (checked with the
  performance panel, no long tasks during scroll).

## Verification

- `npm test` passes, including new tests: every location id exists and is a
  nav target; each project's repo link appears inside its detail; every
  `popovertarget` points at an existing `popover` element; HTML size budget.
- Real-browser checks with screenshots: desktop world mode at several scroll
  positions; phone width (375 px) postcard mode with no horizontal overflow;
  reduced motion; JS disabled.
- Keyboard-only run: reach and open every hotspot, close with Escape, nav
  links land on the right location.
- Text contrast AA on every panel and dialog.

## Builder-check calls (my calls, made without Ihor)

1. **Tests may be rewritten where they pin the old layout**, as long as the
   intent survives: social and repo links, no private repo, no leaks, no
   third-party requests, head/landmarks, root-relative nav targets, one h1,
   stages in order, skills present, reduced motion honoured, AA contrast,
   minimum font size, 404 page. The Lab HUD keeps one short boot line
   (`> booting ihor.exe ... OK`) and the typing effect, as a terminal readout
   inside the lab: cheap, on-theme, and keeps the no-JS hero test meaningful.
   Locations never contain a nested `<section>`.
2. **Postcard mode shows all detail text inline.** Each detail block is one
   element carrying the `popover` attribute; in postcard mode author CSS
   overrides the UA popover styles (`display: block; position: static`, etc.)
   so the text reads as a normal panel and the hotspot buttons are hidden. In
   world mode the same element behaves as a popover. No duplicated markup;
   phones, reduced motion, no-JS and find-in-page all get the full text.
3. **No Popover API, no world mode.** World mode is enabled only when the
   browser supports popovers (`'popover' in HTMLElement.prototype`), so older
   browsers get postcard mode, which needs neither JS nor popovers.
4. **Ship with draft headlines.** I write the short copy; it is listed for
   Ihor's review on return. Tests pin structure, not the new copy.
5. Structural: the Exit location is the last world location; the site
   `<footer>` landmark stays below the world. The Lab section gets `id="hero"`;
   `#top` stays on `<body>`.

## Left to the builder

Exact scene composition and props per location, colours within the palette,
parallax ratios, animation timings, world-mode thresholds, sprite design,
dialog styling, file layout under `src/world/`, and the short headline copy
(for Ihor's review).
