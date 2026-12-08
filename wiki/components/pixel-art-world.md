---
id: pixel-art-world
kind: reference
scope: project-specific
status: active
last_verified: 2026-12-08
applies_to:
  - world
  - sprites
---

# Pixel-Art World

## Use this when

You draw or change scenery, the player, the rabbits or the screens in the Lab.

## Summary

Scenery and sprites are built at build time with a small `Pix` canvas that
merges rectangles into one SVG path per colour and class. A seeded RNG keeps
every build byte-identical.

## Key facts

- Layer order matters: rects merge per (colour, class), so overlapping shapes in
  one layer can paint in the wrong order. Put anything that must sit on top
  (signs, frames, mascots) on its own layer.
- The walking party is one SVG: Flo, Charlie, then the player (`PARTY` offsets).
  CSS switches frames with `walking`, `data-frame` a/b, `resting` and `left`.
  Steps advance on a timer (`STEP_MS`), not with scroll speed. The same sprite
  strolls through postcard scenes on phones and tablets (`html.stroll-on`);
  the scene sets its scale (`--u`), the script its position (`--sx`).
- On stop the player faces the viewer at once; after `REST_MS` (5 s) idle the
  rabbits lie down: front and back legs stretched, ears visible, touching the
  floor, 1-2 px apart.
- The player looks like the owner: short brown hair, light skin, mustard hoodie
  with a penguin, no bag strap.
- Charlie (warm brown-grey agouti) and Flo (dark slate grey) are the owner's
  rabbits. One of them has died and the party keeps it with the owner. Keep
  both rabbits in the world; do not remove or replace them.
- The Lab monitors show an original unicorn-at-laptop mascot (the owner's
  emblem). It appears only there, on the home screen. Never copy a stock image
  or a brand logo for it.
- Each Arcade cabinet plays an original 8-frame attract loop (CSS `.af<k>`);
  each project picks its game with `game` in `src/data/site.ts` (racer,
  platformer, shooter, snake, gems). Never recreate an existing game's
  look, characters or level.

## Evidence

- `src/world/pixel.ts#Pix`
- `src/world/scenery.ts#PARTY`
- `src/world/scenery.ts#RABBIT_FRAMES`
- `src/scripts/world.ts#REST_MS`
- `src/world/locations.ts#buildWorld`

## Retrieval hints

sprite, player, rabbits, Charlie, Flo, unicorn, mascot, idle, resting, walk animation, layer order, pixel art
