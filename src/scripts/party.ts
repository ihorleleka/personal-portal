// The walking party: player one with Charlie and Flo, one SVG sprite. CSS
// picks the frames from the classes set here: `walking` with data-frame a/b,
// `left` when heading back, `resting` once the rabbits have lain down.
// Shared by the world camera and the postcard stroll.

/** Time per walk frame: a relaxed stroll, not a sprint. */
const STEP_MS = 260;
/** No movement for this long counts as stopped (scroll events arrive in bursts). */
const STOP_MS = 150;
/** Idle time before Charlie and Flo lie down. */
const REST_MS = 5000;

export interface Party {
  readonly el: SVGElement;
  /** Take a step in direction `dir` (sign only); stops by itself when movement ends. */
  walk(dir: number): void;
  /** Face the viewer now; the rabbits lie down after REST_MS. */
  stop(): void;
}

export function createParty(el: SVGElement): Party {
  let frame = 0;
  let lastStep = 0;
  let idleTimer = 0;
  let restTimer = 0;

  function walk(dir: number): void {
    // Steps change on a steady clock, so fast scrolling doesn't make the legs
    // (and the rabbits) flail; the movement speed only decides walk vs idle.
    const now = performance.now();
    if (!el.classList.contains('walking')) {
      lastStep = now;
      el.dataset.frame = 'a';
    } else if (now - lastStep >= STEP_MS) {
      lastStep = now;
      frame = 1 - frame;
      el.dataset.frame = frame ? 'b' : 'a';
    }
    el.classList.add('walking');
    el.classList.remove('resting');
    el.classList.toggle('left', dir < 0);
    window.clearTimeout(idleTimer);
    window.clearTimeout(restTimer);
    idleTimer = window.setTimeout(stop, STOP_MS);
  }

  function stop(): void {
    el.classList.remove('walking');
    window.clearTimeout(restTimer);
    restTimer = window.setTimeout(() => el.classList.add('resting'), REST_MS);
  }

  return { el, walk, stop };
}
