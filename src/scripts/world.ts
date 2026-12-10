// Entry point of the home page world. One markup, two modes (see
// wiki/architecture.md):
// - World mode (large landscape screens, Popover API, no reduced motion):
//   the side-scroller camera, camera.ts.
// - Postcard mode (everything else): stacked scenes; unless reduced motion is
//   preferred, the party strolls through them, stroll.ts.
// Both move the same walking party, party.ts. Without JS the page stays in
// postcard mode with a still party.
import { WORLD_QUERY } from '../world/mode';
import { typeBootLine } from './boot-line';
import { createCamera } from './camera';
import { createParty } from './party';
import { createStroll } from './stroll';

export function initWorld(): void {
  const world = document.querySelector<HTMLElement>('[data-world]');
  const vp = world?.querySelector<HTMLElement>('[data-viewport]');
  const track = world?.querySelector<HTMLElement>('[data-track]');
  const sprite = world?.querySelector<SVGElement>('[data-sprite]');
  if (!world || !vp || !track || !sprite) return;

  typeBootLine();
  pauseOffscreen(track);
  initTeleport(track);

  const party = createParty(sprite);
  const camera = createCamera(world, track, party);
  const stroll = createStroll(vp, track, party);

  const wide = window.matchMedia(WORLD_QUERY);
  const motionOk = window.matchMedia('(prefers-reduced-motion: no-preference)');
  const popovers = 'popover' in HTMLElement.prototype;

  function setMode(): void {
    const worldOn = popovers && wide.matches;
    document.documentElement.classList.toggle('world-on', worldOn);
    if (worldOn) {
      stroll.disable(); // brings the sprite back into the viewport first
      camera.enable();
    } else {
      camera.disable();
      if (motionOk.matches) stroll.enable();
      else stroll.disable();
    }
  }

  // One update per frame, however many scroll events arrive.
  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (ticking || !(camera.on || stroll.on)) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        if (camera.on) camera.update();
        else stroll.update();
      });
    },
    { passive: true },
  );
  window.addEventListener('resize', () => {
    if (camera.on) camera.layout();
    else stroll.update();
  });
  wide.addEventListener('change', setMode);
  motionOk.addEventListener('change', setMode);

  setMode();
  if (window.location.hash) camera.goTo(window.location.hash.slice(1), false);
  // fonts change the header height
  document.fonts?.ready.then(() => camera.on && camera.layout());
}

const BEAM_MS = 450;

/**
 * The teleport pads (in the Lab and at the exit) are plain links to /forge/.
 * In world mode a click (or Enter) first plays the beam (.beaming, CSS only),
 * then follows it. Reduced or paused motion, postcard mode and modified
 * clicks (new tab or window) keep the link's native behaviour.
 */
function initTeleport(track: HTMLElement): void {
  const pads = [...track.querySelectorAll<HTMLAnchorElement>('[data-teleport]')];
  if (!pads.length) return;
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer = 0;
  const abort = (): void => {
    window.clearTimeout(timer);
    timer = 0;
    for (const pad of pads) pad.classList.remove('beaming');
  };
  for (const link of pads) {
    link.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!root.classList.contains('world-on') || root.classList.contains('motion-off') || reduce.matches) return;
      e.preventDefault();
      if (timer) return;
      link.classList.add('beaming');
      timer = window.setTimeout(() => {
        timer = 0;
        window.location.assign(link.href);
      }, BEAM_MS);
    });
  }
  // Leaving another way mid-beam, or coming back through the back/forward
  // cache: no pending jump, pads at rest.
  window.addEventListener('pagehide', abort);
  window.addEventListener('pageshow', abort);
}

/**
 * Pauses the ambient animation (stars, neon, cars, arcade screens) of every
 * location that is off screen, so the browser does not restyle them on each
 * frame; it resumes shortly before the location scrolls into view. Works in
 * both modes: the observer sees through the world camera's transform and clip.
 */
function pauseOffscreen(track: HTMLElement): void {
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) e.target.classList.toggle('offscreen', !e.isIntersecting);
    },
    { rootMargin: '25% 25%' },
  );
  for (const loc of track.querySelectorAll('.loc')) io.observe(loc);
}
