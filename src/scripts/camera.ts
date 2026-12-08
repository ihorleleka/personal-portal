// World mode: the side-scroller camera. Vertical scroll inside the world
// section pans the track horizontally, with parallax layers; the party walks
// while the camera moves. Nav links pan to a location, focus pans to the
// focused element, and the left/right arrow keys walk the party.
import { LOGICAL_H } from '../world/mode';
import type { Party } from './party';

/** Arrow-key walking speed, logical px per second. */
const WALK_SPEED = 80;
/** A single arrow-key tap moves at least this far, logical px. */
const TAP_STEP = 8;

export interface Camera {
  readonly on: boolean;
  enable(): void;
  disable(): void;
  /** Measure the page and size the world; call on resize and font load. */
  layout(): void;
  /** Apply the current scroll position; call once per frame while scrolling. */
  update(): void;
  /** Pan to a location by id; false when the camera is off or the id unknown. */
  goTo(id: string, smooth: boolean): boolean;
}

export function createCamera(world: HTMLElement, track: HTMLElement, party: Party): Camera {
  const root = document.documentElement;
  const header = document.querySelector<HTMLElement>('.site-header');
  const layers = [...world.querySelectorAll<SVGElement>('.layer[data-speed]')].map((el) => ({
    el,
    speed: Number(el.dataset.speed),
  }));
  const locs = [...track.querySelectorAll<HTMLElement>('.loc')].map((el) => ({
    el,
    id: el.id,
    x: Number(el.style.getPropertyValue('--x')),
    w: Number(el.style.getPropertyValue('--w')),
  }));
  const navLinks = [...document.querySelectorAll<HTMLAnchorElement>('nav a[href^="/#"]')];
  const worldW = Number(world.dataset.width);

  let on = false;
  let s = 1; // CSS px per logical px
  let headerH = 0;
  let vw = 0; // viewport width, cached so scrolling never reads layout
  let maxCam = 0;
  let worldTop = 0;
  let cam = -1; // camera x in CSS px; -1 until the first update
  let current = ''; // location the nav marks as current

  function layout(): void {
    // All reads first, then writes: interleaving them forces extra reflows.
    // The world's top does not depend on the sizes written below.
    headerH = header?.getBoundingClientRect().height ?? 0;
    vw = root.clientWidth;
    worldTop = world.getBoundingClientRect().top + window.scrollY;
    const vpH = window.innerHeight - headerH;
    s = vpH / LOGICAL_H;
    maxCam = Math.max(0, Math.round(worldW * s - vw));
    root.style.setProperty('--hh', `${headerH}px`);
    root.style.setProperty('--s', String(s));
    world.style.height = `${Math.round(vpH + maxCam)}px`;
    cam = -1;
    update();
  }

  const clampCam = (x: number) => Math.max(0, Math.min(maxCam, x));
  /** Window scrollY that puts the camera at `x` (CSS px). */
  const scrollFor = (x: number) => worldTop - headerH + clampCam(x);

  function update(): void {
    if (!on) return;
    const next = clampCam(Math.round(window.scrollY - (worldTop - headerH)));
    if (next === cam) return;
    const moving = cam >= 0;
    const dir = next - cam;
    cam = next;
    track.style.transform = `translate3d(${-cam}px,0,0)`;
    for (const l of layers) l.el.style.transform = `translate3d(${-Math.round(cam * l.speed)}px,0,0)`;
    if (moving) party.walk(dir);
    markCurrent();
  }

  /** The nav marks the location under the middle of the screen. */
  function markCurrent(): void {
    const centre = (cam + vw * 0.5) / s;
    let id = locs[0]?.id ?? '';
    for (const l of locs) if (l.x <= centre) id = l.id;
    if (id === current) return;
    current = id;
    for (const a of navLinks) {
      if (a.hash === `#${id}`) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  }

  function goTo(id: string, smooth: boolean): boolean {
    const loc = locs.find((l) => l.id === id);
    if (!on || !loc) return false;
    // centre the location; wide ones keep their (centred) sign in view
    const x = (loc.x + loc.w / 2) * s - vw / 2;
    window.scrollTo({ top: scrollFor(x), behavior: smooth ? 'smooth' : 'instant' });
    return true;
  }

  function enable(): void {
    on = true;
    layout();
    party.stop(); // start the rest countdown on arrival too
  }

  function disable(): void {
    on = false;
    current = '';
    world.style.height = '';
    track.style.transform = '';
    for (const l of layers) l.el.style.transform = '';
    for (const a of navLinks) a.removeAttribute('aria-current');
  }

  // Nav and any in-page link to a location pans the camera there.
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest?.('a[href*="#"]') as HTMLAnchorElement | null;
    if (!a || a.pathname !== window.location.pathname || !a.hash) return;
    if (goTo(a.hash.slice(1), true)) {
      e.preventDefault();
      history.pushState(null, '', a.hash);
    }
  });
  window.addEventListener('popstate', () => goTo(window.location.hash.slice(1), false));

  // Keyboard focus: bring a focused hotspot/link into view by panning, not by
  // letting the browser scroll the clipped viewport.
  track.addEventListener('focusin', (e) => {
    if (!on) return;
    const el = e.target as HTMLElement;
    if (el.closest('[popover]')) return;
    const r = el.getBoundingClientRect();
    if (r.left >= 16 && r.right <= vw - 16) return;
    const target = cam + r.left + r.width / 2 - vw / 2;
    window.scrollTo({ top: scrollFor(target), behavior: 'instant' });
    // Apply the pan now, not on the next frame: assistive tech may read the
    // focused element's position at once, and frames are throttled in
    // background tabs.
    update();
  });

  // Arrow keys: hold to walk, tap for a step. Modified keys (Alt+← is browser
  // Back), form fields and open detail panels keep their usual behaviour.
  const held = new Set<string>();
  let walkRaf = 0;
  let walkLast = 0;
  let kx = 0; // camera x with sub-pixel precision while walking

  function keyStep(px: number): void {
    kx = clampCam(kx + px);
    window.scrollTo({ top: scrollFor(kx), behavior: 'instant' });
    update();
  }

  function keyWalk(now: number): void {
    if (!on || held.size === 0) {
      walkRaf = 0;
      return;
    }
    const dir = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0);
    const dt = Math.min(0.05, (now - walkLast) / 1000);
    walkLast = now;
    if (dir) keyStep(dir * WALK_SPEED * s * dt);
    walkRaf = requestAnimationFrame(keyWalk);
  }

  const editable = (t: EventTarget | null) =>
    t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

  document.addEventListener('keydown', (e) => {
    if (!on || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || editable(e.target)) return;
    if (document.querySelector(':popover-open')) return;
    e.preventDefault();
    held.add(e.key);
    if (!walkRaf) {
      kx = Math.max(0, cam);
      walkLast = performance.now();
      walkRaf = requestAnimationFrame(keyWalk);
    }
    // a quick tap may end before the next frame: step at once
    if (!e.repeat) keyStep((e.key === 'ArrowRight' ? 1 : -1) * TAP_STEP * s);
  });
  document.addEventListener('keyup', (e) => held.delete(e.key));
  window.addEventListener('blur', () => held.clear());

  return {
    get on() {
      return on;
    },
    enable,
    disable,
    layout,
    update,
    goTo,
  };
}
