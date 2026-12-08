// The walking party: player one with Charlie and Flo, one SVG sprite. CSS
// picks the frames: `walking` with data-frame a/b and `left` when heading
// back; when stopped, each rabbit's pose is data-charlie / data-flo:
// `sit`, `rest` (lying down), `beg` (standing up, reaching for player one)
// or `scratch` (sitting, scratching an ear with a hind foot).
// While the party is idle the rabbits mostly lie down. Each wakes on its own
// random clock and now and then sits up, more rarely scratches an ear, and
// rarest of all stands up to reach for player one. Only one rabbit is ever up.
// Shared by the world camera and the postcard stroll.

/** Time per walk frame: a relaxed stroll, not a sprint. */
const STEP_MS = 260;
/** No movement for this long counts as stopped (scroll events arrive in bursts). */
const STOP_MS = 150;
/** After stopping, each rabbit lies down within this time. */
const LIE_DOWN_MS: Range = [1500, 3500];
/** Each rabbit considers getting up this often, on its own clock. */
const WAKE_MS: Range = [8000, 16000];
/**
 * What a lying rabbit does when it wakes, as cumulative odds: mostly it stays
 * down, sometimes sits up, rarely scratches an ear, rarest of all stands up.
 */
const ODDS = { stay: 0.55, sit: 0.82, scratch: 0.93 } as const; // beg: the rest (7%)
/** How long a rabbit sits up before lying down again. */
const SIT_MS: Range = [3000, 6000];
const SCRATCH_MS: Range = [2000, 3000];
/** How long a rabbit stands, reaching for player one. */
const STAND_MS = 3000;
/** Sitting up (from lying) and settling (before lying down again) around an action. */
const SIT_UP_MS = 500;
const SETTLE_MS = 800;

type Range = readonly [number, number];
type Rabbit = 'charlie' | 'flo';
type Pose = 'sit' | 'rest' | 'beg' | 'scratch';

const between = ([min, max]: Range) => min + Math.random() * (max - min);

export interface Party {
  readonly el: SVGElement;
  /** Take a step in direction `dir` (sign only); stops by itself when movement ends. */
  walk(dir: number): void;
  /** Face the viewer and start both rabbits' idle agendas. */
  stop(): void;
}

export function createParty(el: SVGElement): Party {
  let frame = 0;
  let lastStep = 0;
  let stopTimer = 0;
  const idle = new Set<number>(); // pending idle-agenda timeouts, cleared on walk

  const setPose = (who: Rabbit, p: Pose) => (el.dataset[who] = p);
  // "Pause motion" (WCAG 2.2.2) holds the rabbits still; they carry on later.
  const motionOff = () => document.documentElement.classList.contains('motion-off');

  function later(ms: number, fn: () => void): void {
    const id = window.setTimeout(() => {
      idle.delete(id);
      fn();
    }, ms);
    idle.add(id);
  }

  function clearIdle(): void {
    for (const id of idle) window.clearTimeout(id);
    idle.clear();
  }

  let up: Rabbit | null = null; // the one rabbit that is not lying down

  /** One rabbit's idle agenda: lie down, then wake now and then. */
  function agenda(who: Rabbit): void {
    setPose(who, 'sit');
    later(between(LIE_DOWN_MS), () => {
      setPose(who, 'rest');
      wake(who);
    });
  }

  /** Waits, then maybe gets up for one action, unless the other rabbit is up. */
  function wake(who: Rabbit): void {
    later(between(WAKE_MS), () => {
      const roll = Math.random();
      if (motionOff() || up || roll < ODDS.stay) return wake(who);
      up = who;
      setPose(who, 'sit');
      const lieDown = (after: number) =>
        later(after, () => {
          setPose(who, 'rest');
          up = null;
          wake(who);
        });
      if (roll < ODDS.sit) return lieDown(between(SIT_MS));
      const action: Pose = roll < ODDS.scratch ? 'scratch' : 'beg';
      const length = action === 'scratch' ? between(SCRATCH_MS) : STAND_MS;
      later(SIT_UP_MS, () => {
        setPose(who, action);
        later(length, () => {
          setPose(who, 'sit');
          lieDown(SETTLE_MS);
        });
      });
    });
  }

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
    el.classList.toggle('left', dir < 0);
    clearIdle();
    up = null;
    window.clearTimeout(stopTimer);
    stopTimer = window.setTimeout(stop, STOP_MS);
  }

  function stop(): void {
    el.classList.remove('walking');
    clearIdle();
    up = null;
    agenda('charlie');
    agenda('flo');
  }

  return { el, walk, stop };
}
