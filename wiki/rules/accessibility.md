---
id: accessibility
kind: rule
scope: project-specific
status: active
last_verified: 2026-12-08
applies_to:
  - accessibility
  - world
relations:
  - owns: accessibility
  - affects: world
---

# Accessibility

## Use this when

You add or change anything people see, hear or operate: markup, motion,
links, hotspots, colours, the header or the world script.

## Rule

The site targets WCAG 2.2 AA in both modes. The pixel-art world is
decoration around real HTML: every word and link must work with a keyboard
and a screen reader, without motion, and at 320 px width.

## Do

- Keep scenery SVGs and sprites `aria-hidden`; put meaning in HTML text.
- Keep the "Pause motion" toggle working for every new ambient animation
  (WCAG 2.2.2); `html.motion-off` pauses all CSS animation in place.
- Keep `prefers-reduced-motion` removing animation and the world camera.
- Give hotspots and links visible text; new-tab links say "opens in new tab".
- Keep targets at least 24x24 px and text contrast at AA.
- Detail panels: popover with `role="group"` named by their heading.
- Typing effects are visual only; screen readers get the full text at once.
- World focus pans the camera synchronously so the focused element is on
  screen (2.4.11); postcard mode uses `scroll-padding-top` for the header.

## Do not

- No content that exists only in world mode or only as pixels.
- No flashing above three times a second over a large area.
- No hover-only or pointer-only interactions.
- Do not take over arrow keys with a modifier (Alt+← is Back), inside form
  fields, or while a detail popover is open.

## Evidence

- `tests/site.test.mjs`
- `src/components/Nav.astro`
- `src/components/world/Spot.astro`
- `src/scripts/camera.ts#createCamera`
- `src/styles/global.css`

## Retrieval hints

accessibility, a11y, wcag, screen reader, keyboard, focus, motion, pause animation, reduced motion, target size, contrast, aria
