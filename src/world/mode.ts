/**
 * When the side-scrolling world is on. Anything else (phones, portrait,
 * short screens, reduced motion) gets the stacked "postcard" layout.
 * Popover support is checked separately at runtime.
 */
export const WORLD_QUERY =
  '(min-width: 64rem) and (min-height: 34rem) and (orientation: landscape) and (prefers-reduced-motion: no-preference)';

/** Height of the world in logical pixels (`H` in scenery.ts); `--s` scales it. */
export const LOGICAL_H = 180;
