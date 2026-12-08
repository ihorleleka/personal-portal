// Side-scroller camera: maps vertical scroll inside the world section to a
// horizontal pan, with parallax layers and a walking player sprite.
// Without JS, without popover support, on small/portrait screens or with
// reduced motion the page stays in its stacked "postcard" layout. There the
// party walks across whichever scene is on screen as the page scrolls
// (unless reduced motion is preferred). In world mode, holding the left and
// right arrow keys walks the party too.
import { WORLD_QUERY } from '../world/mode';

const LOGICAL_H = 180;
/** Time per walk frame: a relaxed stroll, not a sprint. */
const STEP_MS = 260;
/** No scroll for this long counts as stopped (scroll events arrive in bursts). */
const STOP_MS = 150;
/** Idle time before Charlie and Flo lie down. */
const REST_MS = 5000;
/** Arrow-key walking speed, logical px per second. */
const WALK_SPEED = 80;
/** A single arrow-key tap moves at least this far, logical px. */
const TAP_STEP = 8;

export function initWorld(): void {
  const root = document.documentElement;
  const world = document.querySelector<HTMLElement>('[data-world]');
  const vp = world?.querySelector<HTMLElement>('[data-viewport]');
  const track = world?.querySelector<HTMLElement>('[data-track]');
  const sprite = world?.querySelector<SVGElement>('[data-sprite]');
  if (!world || !vp || !track || !sprite) return;

  typeBootLine();
  pauseOffscreen(track);

  const mq = window.matchMedia(WORLD_QUERY);
  const supported = 'popover' in HTMLElement.prototype;
  const layers = [...world.querySelectorAll<SVGElement>('.layer[data-speed]')].map((el) => ({
    el,
    speed: Number(el.dataset.speed),
  }));
  const locs = [...track.querySelectorAll<HTMLElement>('.loc')].map((el) => ({
    el,
    id: el.id,
    x: Number(el.style.getPropertyValue('--x')),
  }));
  const scenes = [...track.querySelectorAll<HTMLElement>('.loc-scene')];
  const motionOk = window.matchMedia('(prefers-reduced-motion: no-preference)');
  const navLinks = [...document.querySelectorAll<HTMLAnchorElement>('nav a[href^="/#"]')];
  const worldW = Number(world.dataset.width);

  let on = false;
  let pc = false; // postcard stroll active
  let pcScene: HTMLElement | null = null;
  let pcX = -1;
  let s = 1; // CSS px per logical px
  let headerH = 0;
  let vw = 0; // viewport width, cached by layout() so scrolling never reads layout
  let maxCam = 0;
  let worldTop = 0;
  let cam = -1;
  let frame = 0;
  let lastStep = 0;
  let restTimer = 0;
  let idleTimer = 0;
  let ticking = false;

  const header = document.querySelector<HTMLElement>('.site-header');

  function layout(): void {
    // All reads first, then writes: interleaving them forces extra reflows.
    // The world's top does not depend on the sizes written below.
    headerH = header?.getBoundingClientRect().height ?? 0;
    vw = root.clientWidth;
    worldTop = world!.getBoundingClientRect().top + window.scrollY;
    const vpH = window.innerHeight - headerH;
    s = vpH / LOGICAL_H;
    maxCam = Math.max(0, Math.round(worldW * s - vw));
    root.style.setProperty('--hh', `${headerH}px`);
    root.style.setProperty('--s', String(s));
    world!.style.height = `${Math.round(vpH + maxCam)}px`;
    cam = -1;
    update();
  }

  /** Window scrollY that puts the camera at `x` (CSS px). */
  const scrollFor = (x: number) => worldTop - headerH + Math.max(0, Math.min(maxCam, x));

  function update(): void {
    ticking = false;
    if (!on) return;
    const next = Math.max(0, Math.min(maxCam, Math.round(window.scrollY - (worldTop - headerH))));
    if (next === cam) return;
    const moving = cam >= 0;
    const dir = next - cam;
    cam = next;
    track!.style.transform = `translate3d(${-cam}px,0,0)`;
    for (const l of layers) l.el.style.transform = `translate3d(${-Math.round(cam * l.speed)}px,0,0)`;
    if (moving) walk(dir);
    markCurrent();
  }

  function walk(dir: number): void {
    // Steps change on a steady clock, so fast scrolling doesn't make the legs
    // (and the rabbits) flail; the camera speed only decides walk vs idle.
    const now = performance.now();
    if (!sprite!.classList.contains('walking')) {
      lastStep = now;
      sprite!.dataset.frame = 'a';
    } else if (now - lastStep >= STEP_MS) {
      lastStep = now;
      frame = 1 - frame;
      sprite!.dataset.frame = frame ? 'b' : 'a';
    }
    sprite!.classList.add('walking');
    sprite!.classList.remove('resting');
    sprite!.classList.toggle('left', dir < 0);
    window.clearTimeout(idleTimer);
    window.clearTimeout(restTimer);
    idleTimer = window.setTimeout(stop, STOP_MS);
  }

  /** Player turns to face the viewer at once; the rabbits flop down later. */
  function stop(): void {
    sprite!.classList.remove('walking');
    window.clearTimeout(restTimer);
    restTimer = window.setTimeout(() => sprite!.classList.add('resting'), REST_MS);
  }

  function markCurrent(): void {
    const centre = (cam + vw * 0.5) / s;
    let current = locs[0]?.id;
    for (const l of locs) if (l.x <= centre) current = l.id;
    for (const a of navLinks) {
      if (a.hash === `#${current}`) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  }

  /**
   * Postcard stroll: the party stands on the ground of the scene nearest the
   * middle of the screen and walks across it as that scene scrolls by.
   */
  function stroll(): void {
    ticking = false;
    if (!pc) return;
    const vh = window.innerHeight;
    let best: HTMLElement | null = null;
    let bestD = Infinity;
    for (const el of scenes) {
      const r = el.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - vh / 2);
      if (d < bestD) [best, bestD] = [el, d];
    }
    if (!best) return;
    const r = best.getBoundingClientRect();
    const u = r.height / LOGICAL_H; // scenes are cropped to fill their height
    const room = Math.max(0, r.width - Number(sprite!.style.getPropertyValue('--pw') || 0) * u);
    const p = Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
    const x = Math.round(p * room);
    if (best !== pcScene) {
      pcScene = best;
      best.append(sprite!);
      pcX = -1;
    }
    sprite!.style.setProperty('--u', `${u}px`);
    sprite!.style.setProperty('--sx', `${x}px`);
    if (pcX >= 0 && x !== pcX) walk(x - pcX);
    pcX = x;
  }

  function onScroll(): void {
    if (!ticking && (on || pc)) {
      ticking = true;
      requestAnimationFrame(on ? update : stroll);
    }
  }

  function setMode(): void {
    const want = supported && mq.matches;
    on = want;
    root.classList.toggle('world-on', want);
    setStroll(!want && motionOk.matches);
    if (want) {
      layout();
      stop(); // start the rest countdown on arrival too
    } else {
      world!.style.height = '';
      track!.style.transform = '';
      for (const l of layers) l.el.style.transform = '';
      for (const a of navLinks) a.removeAttribute('aria-current');
    }
  }

  function setStroll(want: boolean): void {
    pc = want;
    root.classList.toggle('stroll-on', want);
    pcScene = null;
    pcX = -1;
    if (want) {
      stroll();
      stop();
    } else {
      sprite!.style.removeProperty('--u');
      sprite!.style.removeProperty('--sx');
      if (sprite!.parentElement !== vp) vp!.append(sprite!);
    }
  }

  function goTo(id: string, smooth: boolean): boolean {
    const loc = locs.find((l) => l.id === id);
    if (!on || !loc) return false;
    // centre the location; wide ones keep their (centred) sign in view
    const w = Number(loc.el.style.getPropertyValue('--w'));
    const x = (loc.x + w / 2) * s - root.clientWidth / 2;
    window.scrollTo({ top: scrollFor(x), behavior: smooth ? 'smooth' : 'instant' });
    return true;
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

  // Keyboard: bring a focused hotspot/link into view by panning, not by
  // letting the browser scroll the clipped viewport.
  track.addEventListener('focusin', (e) => {
    if (!on) return;
    const el = e.target as HTMLElement;
    if (el.closest('[popover]')) return;
    const r = el.getBoundingClientRect();
    const vw = root.clientWidth;
    if (r.left >= 16 && r.right <= vw - 16) return;
    const target = cam + r.left + r.width / 2 - vw / 2;
    window.scrollTo({ top: scrollFor(target), behavior: 'instant' });
    // Apply the pan now, not on the next frame: assistive tech may read the
    // focused element's position at once, and frames are throttled in
    // background tabs.
    update();
  });

  // Keyboard: hold ← / → to walk the party through the world (world mode
  // only). Modified keys (Alt+← is browser Back), form fields and open detail
  // panels keep their usual arrow-key behaviour.
  const held = new Set<string>();
  let walkRaf = 0;
  let walkLast = 0;
  let kx = 0; // camera position with sub-pixel precision while walking

  function keyStep(px: number): void {
    kx = Math.max(0, Math.min(maxCam, kx + px));
    window.scrollTo({ top: scrollFor(kx), behavior: 'instant' });
    update();
  }

  function keyWalk(now: number): void {
    const dir = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0);
    if (!on || held.size === 0) {
      walkRaf = 0;
      return;
    }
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

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => (on ? layout() : pc && stroll()));
  mq.addEventListener('change', setMode);
  motionOk.addEventListener('change', setMode);
  setMode();
  if (window.location.hash) goTo(window.location.hash.slice(1), false);
  // fonts change the header height
  document.fonts?.ready.then(() => on && layout());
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

/**
 * Types the boot line in the Lab HUD. The typing is visual only: screen
 * readers get the full sentence at once from a visually hidden copy.
 */
function typeBootLine(): void {
  const line = document.querySelector<HTMLElement>('[data-boot]');
  if (!line || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (document.documentElement.classList.contains('motion-off')) return;
  const text = line.textContent ?? '';
  const spoken = document.createElement('span');
  spoken.className = 'visually-hidden';
  spoken.textContent = text;
  const shown = document.createElement('span');
  const rest = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  rest.textContent = text;
  rest.style.visibility = 'hidden';
  rest.setAttribute('aria-hidden', 'true');
  line.textContent = '';
  line.append(spoken, shown, rest);
  let i = 0;
  const tick = () => {
    i += 1;
    shown.textContent = text.slice(0, i);
    rest.textContent = text.slice(i);
    if (i < text.length) window.setTimeout(tick, 28);
    else rest.remove();
  };
  window.setTimeout(tick, 250);
}
