---
id: pixel-art-world
kind: reference
scope: project-specific
status: active
last_verified: 2026-12-08
applies_to:
  - world
  - sprites
relations:
  - owns: sprites
  - depends_on: architecture.md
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
  CSS switches frames with `walking`, `data-frame` a/b and `left`; when
  stopped, each rabbit's pose is its own attribute (`data-charlie`,
  `data-flo`: `sit`, `rest`, `beg`, `scratch`). Rabbit frames differ in
  height and are drawn standing on the ground (bottom row aligned).
  Steps advance on a timer (`STEP_MS`), not with scroll speed. The same sprite
  strolls through postcard scenes on phones and tablets (`html.stroll-on`);
  the scene sets its scale (`--u`), the script its position (`--sx`).
- On stop the player faces the viewer at once. Each rabbit then follows its
  own idle agenda on its own random clock (`party.ts`): it lies down within
  a few seconds and stays down most of the time. Every 8-16 s it may get up
  for one action (odds in `ODDS`): usually nothing, sometimes sitting up for
  a few seconds, rarely scratching an ear with a hind foot, rarest of all
  standing on its hind legs for 3 s, reaching towards the player. Then it
  lies down again. Only one rabbit is ever up at a time. "Pause motion"
  holds the agenda.
- Lying down: front and back legs stretched, ears laid back, touching the
  floor, 1-2 px apart. Charlie and Flo are dwarf rabbits: round head, short
  muzzle with the nose on its edge (never sticking out as a snout), chubby
  body. Upright poses show two ears, a back ear and a front ear with a pink
  inside.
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
- `src/scripts/party.ts#ODDS`
- `src/world/locations.ts#buildWorld`

## Retrieval hints

sprite, player, rabbits, Charlie, Flo, unicorn, mascot, idle, resting, standing, begging, ear scratch, agenda, walk animation, layer order, pixel art
