// Postcard mode (phones, tablets in portrait): the party stands on the ground
// of the scene nearest the middle of the screen and walks across it as that
// scene scrolls by, right when scrolling down, left when scrolling up.
// `html.stroll-on` shows the sprite and hides the still party at the Lab desk.
import { LOGICAL_H } from '../world/mode';
import { GROUND } from '../world/scenery';
import type { Party } from './party';

export interface Stroll {
  readonly on: boolean;
  enable(): void;
  disable(): void;
  /** Place the party for the current scroll position; once per frame. */
  update(): void;
}

export function createStroll(home: HTMLElement, track: HTMLElement, party: Party): Stroll {
  const root = document.documentElement;
  const sprite = party.el;
  const scenes = [...track.querySelectorAll<HTMLElement>('.loc-scene')];
  const partyW = Number(sprite.style.getPropertyValue('--pw')) || 0; // logical px

  let on = false;
  let scene: HTMLElement | null = null; // scene the party is in
  let lastX = -1;

  function update(): void {
    if (!on) return;
    const vh = window.innerHeight;
    let best: { el: HTMLElement; r: DOMRect } | null = null;
    let bestD = Infinity;
    for (const el of scenes) {
      const r = el.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - vh / 2);
      if (d < bestD) [best, bestD] = [{ el, r }, d];
    }
    if (!best) return;
    const { el, r } = best;
    // The scene's SVG is cropped to fill its box (xMidYMax slice), inside the
    // scene's border: its scale is the larger fit, and the ground sits
    // (H - GROUND) logical px above the bottom whichever side is cropped.
    const art = el.querySelector('svg');
    const cw = art?.clientWidth || r.width;
    const ch = art?.clientHeight || r.height;
    const vbw = art?.viewBox.baseVal.width || cw / (ch / LOGICAL_H);
    const u = Math.max(cw / vbw, ch / LOGICAL_H);
    const room = Math.max(0, cw - partyW * u);
    // 0 as the scene enters at the bottom, 1 as it leaves at the top
    const progress = Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
    const x = Math.round(progress * room);
    if (el !== scene) {
      scene = el;
      el.append(sprite);
      lastX = -1;
    }
    sprite.style.setProperty('--u', `${u}px`);
    sprite.style.setProperty('--sy', `${(LOGICAL_H - GROUND) * u}px`);
    sprite.style.setProperty('--sx', `${x}px`);
    if (lastX >= 0 && x !== lastX) party.walk(x - lastX);
    lastX = x;
  }

  function enable(): void {
    on = true;
    root.classList.add('stroll-on');
    scene = null;
    lastX = -1;
    update();
    party.stop();
  }

  function disable(): void {
    on = false;
    root.classList.remove('stroll-on');
    scene = null;
    lastX = -1;
    sprite.style.removeProperty('--u');
    sprite.style.removeProperty('--sx');
    sprite.style.removeProperty('--sy');
    if (sprite.parentElement !== home) home.append(sprite);
  }

  return {
    get on() {
      return on;
    },
    enable,
    disable,
    update,
  };
}
