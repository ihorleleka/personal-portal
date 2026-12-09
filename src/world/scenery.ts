// Reusable 16-bit scenery pieces drawn on a Pix layer.
// Coordinates are logical pixels; one world screen is about 320 x 180.
import { int, pick, rng, Pix, type Layer, type Rng } from './pixel';

export const H = 180;
/** Top of the walkable ground (floor, roof or pavement) in every location. */
export const GROUND = 150;

export const C = {
  black: '#05030a',
  ink: '#0b0814',
  steel: '#2f3a5c',
  steelDark: '#1d2744',
  wall: '#10162a',
  rack: '#141a2e',
  rackSlot: '#0a0e1c',
  floor: '#0d1226',
  floorLine: '#1a2442',
  green: '#39ff88',
  purple: '#a855ff',
  lilac: '#c98cff',
  cyan: '#22e1ff',
  magenta: '#ff3dcb',
  amber: '#ffcf5a',
  orange: '#ff9d3d',
  red: '#ff3d5a',
  text: '#e8e4f5',
} as const;

// ---------------------------------------------------------------- sky

const SKY_BANDS = ['#06040f', '#0a0719', '#0e0a25', '#140d31', '#1c1145', '#24144f', '#2e1758', '#3d1a63'];

/** Width of the shared sky symbol; wider than any location or viewport. */
export const SKY_W = 640;

/** <symbol> content for the banded, dithered night sky with stars (no moon). */
export function skySymbol(): string {
  const r = rng(101);
  const bandH = GROUND / SKY_BANDS.length;
  let defs = '';
  let body = '';
  SKY_BANDS.forEach((c, i) => {
    const y = Math.round(i * bandH);
    body += `<rect x="0" y="${y}" width="${SKY_W}" height="${Math.ceil(bandH) + 1}" fill="${c}"/>`;
    if (i > 0) {
      // checkerboard dither on the band seam
      defs += `<pattern id="w-dith-${i}" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="${c}"/><rect x="1" y="1" width="1" height="1" fill="${c}"/></pattern>`;
      body += `<rect x="0" y="${y - 2}" width="${SKY_W}" height="2" fill="url(#w-dith-${i})"/>`;
    }
  });
  body += `<rect x="0" y="${GROUND}" width="${SKY_W}" height="${H - GROUND}" fill="${SKY_BANDS.at(-1)}"/>`;
  const stars = new Pix();
  const l = stars.layer();
  for (let i = 0; i < 110; i++) {
    const cls = r() < 0.25 ? pick(r, ['tw-a', 'tw-b']) : '';
    l.px(int(r, 0, SKY_W - 1), int(r, 2, 84), pick(r, ['#cfd8ff', '#8a7cff', '#ffffff', '#6f62c9']), cls);
  }
  // a few bigger "plus" stars
  for (let i = 0; i < 8; i++) {
    const x = int(r, 4, SKY_W - 4);
    const y = int(r, 4, 60);
    l.px(x, y, '#ffffff', 'tw-b').px(x - 1, y, '#8a7cff').px(x + 1, y, '#8a7cff').px(x, y - 1, '#8a7cff').px(x, y + 1, '#8a7cff');
  }
  return `<defs>${defs}</defs>${body}${stars.toSvg()}`;
}

/** Pixel moon, drawn into the fixed sky layer and the Lab window. */
export function moon(l: Layer, x: number, y: number): Layer {
  const rows = [
    '...mmmmm...',
    '.mmmmmmmmm.',
    '.mmmmmmsmmm',
    'mmmmmmmssmm',
    'mmsmmmmmmmm',
    'mmssmmmmmmm',
    'mmmmmmmmsmm',
    'mmmmmmmmmmm',
    '.mmmmsmmmm.',
    '.mmmmmmmmm.',
    '...mmmmm...',
  ];
  l.rect(x - 2, y - 2, 15, 15, 'rgba(232,228,245,0.06)');
  return l.sprite(x, y, rows, { m: '#e8e4f5', s: '#c9c2e6' });
}

// ---------------------------------------------------------------- skyline

interface SkylineSpec {
  seed: number;
  width: number;
  base: number;
  body: string;
  edge: string;
  windows: readonly string[];
  density: number;
  minH: number;
  maxH: number;
  minW: number;
  maxW: number;
  gap: number;
}

export function skyline(spec: SkylineSpec): string {
  const r = rng(spec.seed);
  const pix = new Pix();
  const bodies = pix.layer();
  const lights = pix.layer();
  let x = -4;
  while (x < spec.width) {
    const w = int(r, spec.minW, spec.maxW);
    const h = int(r, spec.minH, spec.maxH);
    const top = spec.base - h;
    bodies.rect(x, top, w, h + (H - spec.base), spec.body);
    bodies.rect(x, top, w, 1, spec.edge);
    // stepped roof / water tower / antenna
    const roll = r();
    if (roll < 0.3) bodies.rect(x + 2, top - 4, Math.max(3, Math.floor(w / 3)), 4, spec.body);
    else if (roll < 0.5) {
      const ax = x + Math.floor(w / 2);
      bodies.rect(ax, top - 10, 1, 10, spec.edge);
      lights.px(ax, top - 11, C.red, pick(r, ['bl-a', 'bl-b']));
    }
    for (let wy = top + 3; wy < spec.base - 3; wy += 4) {
      for (let wx = x + 2; wx < x + w - 2; wx += 3) {
        if (r() < spec.density) {
          const blink = r() < 0.03 ? pick(r, ['bl-a', 'bl-b', 'bl-c']) : '';
          lights.rect(wx, wy, 2, 2, pick(r, spec.windows), blink);
        }
      }
    }
    x += w + spec.gap;
  }
  return pix.toSvg();
}

/** Logical widths of the parallax strips and how fast they move. */
export const FAR = { width: 1240, speed: 0.25 } as const;
export const MID = { width: 1880, speed: 0.5 } as const;

export const farSkyline = () =>
  skyline({
    seed: 7,
    width: FAR.width,
    base: 142,
    body: '#1a1238',
    edge: '#2a1d55',
    windows: ['#3a2d6b', '#4a3a80', '#2e2a66'],
    density: 0.16,
    minH: 44,
    maxH: 104,
    minW: 14,
    maxW: 30,
    gap: 1,
  });

export const midSkyline = () =>
  skyline({
    seed: 11,
    width: MID.width,
    base: 147,
    body: '#0f1a3a',
    edge: '#1f3366',
    windows: ['#22e1ff', '#5fb4ff', '#ffcf5a', '#1b6b8a', '#ffcf5a', '#2a4f7a'],
    density: 0.3,
    minH: 30,
    maxH: 92,
    minW: 16,
    maxW: 34,
    gap: 6,
  });

// ---------------------------------------------------------------- props

export function rack(l: Layer, r: Rng, x: number, y: number, w: number, h: number): void {
  l.rect(x, y, w, h, C.rack).rect(x, y, w, 1, C.steel).rect(x, y, 1, h, C.steel).rect(x + w - 1, y, 1, h, C.black);
  for (let ry = y + 4; ry < y + h - 5; ry += 6) {
    l.rect(x + 3, ry, w - 6, 4, C.rackSlot);
    for (let lx = x + 5; lx < x + w - 5; lx += 4) {
      const c = pick(r, [C.green, C.green, C.amber, C.red, C.cyan, C.rackSlot, C.rackSlot]);
      const cls = c !== C.rackSlot && r() < 0.3 ? pick(r, ['bl-a', 'bl-b', 'bl-c']) : '';
      l.rect(lx, ry + 1, 2, 2, c, cls);
    }
  }
}

// ---------------------------------------------------------------- the unicorn

/** Ihor's mascot: a rainbow-maned unicorn typing on a laptop (original pixel art). */
export const UNICORN_PALETTE: Record<string, string> = {
  k: '#3a2a4a',
  w: '#f4f0fa',
  y: '#ffcf5a',
  Y: '#e0a030',
  n: '#f2a7b8',
  c: '#ff8fb0',
  e: '#1a1020',
  P: '#ff5fa8',
  u: '#a855ff',
  b: '#4fb8ff',
  g: '#ffe066',
  h: '#9b5fd0',
  L: '#9aa3b5',
  G: '#c3c9d6',
};

const UNICORN_TOP = [
  '.....y........',
  '.....yY..k....',
  '....kkkkkPk...',
  '...kwwwwwPuk..',
  '..kwwwwwwbPuk.',
  '..kwwewwwbbPk.',
  '.knnnwwcwwgbuk',
  '.knnnnwwwwwgbk',
  '..knnkwwwwwwgk',
  '...kkLLLLLwwk.',
];
/** Bottom rows in two typing poses (hoof down / hoof up). */
const UNICORN_TYPING = {
  a: ['...kLLLLLLwwPu', '..kLLLLLLLhwbg', '.kGGGGGGGGhkk.'],
  b: ['...kLLLLLLhwPu', '..kLLLLLLLwwbg', '.kGGGGGGGGkhk.'],
} as const;
export const UNICORN_W = 14;
export const UNICORN_H = UNICORN_TOP.length + 3;

/** Draws the typing unicorn; the two hoof poses alternate via CSS (type-a / type-b). */
export function unicorn(l: Layer, x: number, y: number): void {
  l.sprite(x, y, UNICORN_TOP, UNICORN_PALETTE);
  l.sprite(x, y + UNICORN_TOP.length, UNICORN_TYPING.a, UNICORN_PALETTE, 1, 'type-a');
  l.sprite(x, y + UNICORN_TOP.length, UNICORN_TYPING.b, UNICORN_PALETTE, 1, 'type-b');
}

/** A small rainbow bar, e.g. a build progress bar on the unicorn's screen. */
export function rainbow(l: Layer, x: number, y: number, w: number): void {
  const colors = ['#ff5fa8', '#ff9d3d', '#ffe066', '#39ff88', '#4fb8ff', '#a855ff'];
  const seg = Math.max(1, Math.floor(w / colors.length));
  colors.forEach((c, i) => l.rect(x + i * seg, y, seg, 1, c));
}

export function monitor(l: Layer, r: Rng, x: number, y: number, w: number, h: number, kind: 'chart' | 'code' | 'unicorn'): void {
  l.rect(x - 2, y - 2, w + 4, h + 4, C.steel).rect(x, y, w, h, '#071a1c');
  l.rect(x + Math.floor(w / 2) - 2, y + h + 2, 4, 3, C.steel);
  if (kind === 'unicorn') {
    unicorn(l, x + 2, y + h - UNICORN_H - 1);
    const cx = x + UNICORN_W + 4;
    for (let ly = y + 3; ly < y + h - 6; ly += 3) l.rect(cx, ly, int(r, 4, x + w - cx - 2), 1, pick(r, [C.cyan, C.green, C.purple]));
    rainbow(l, cx, y + h - 4, Math.min(18, x + w - cx - 2));
  } else if (kind === 'chart') {
    let py = y + h - 4;
    for (let px = x + 2; px < x + w - 2; px += 2) {
      py = Math.min(y + h - 3, Math.max(y + 3, py + int(r, -2, 2)));
      l.rect(px, py, 2, 1, C.green);
    }
  } else {
    for (let ly = y + 2; ly < y + h - 2; ly += 3) {
      l.rect(x + 2 + (r() < 0.3 ? 3 : 0), ly, int(r, 4, w - 8), 1, pick(r, [C.cyan, C.green, C.purple]));
    }
  }
  l.rect(x, y, w, h, 'rgba(255,255,255,0.05)', 'scr');
}

/** Sagging cable made of 2x2 blocks between (x1,y) and (x1+span,y). */
export function cable(l: Layer, x1: number, y: number, span: number, sag: number, color: string): void {
  for (let t = 0; t <= span; t += 2) {
    const u = t / span;
    l.rect(x1 + t, y + Math.round(4 * sag * u * (1 - u)), 2, 2, color);
  }
}

/** Pavement, kerb, road with lane dashes and lamp posts, across width w. */
/** Pavement, road and traffic. Lamps go every `lampEvery` px, or exactly at `lampXs` (post x) when given. */
export function street(l: Layer, top: Layer, r: Rng, w: number, lampEvery = 64, lampOffset = 20, lampXs?: number[]): void {
  l.rect(0, GROUND, w, 8, '#1d1730').rect(0, GROUND, w, 1, '#3a2d5c');
  for (let x = 0; x < w; x += 12) l.rect(x, GROUND + 1, 1, 7, '#2a2142');
  l.rect(0, GROUND + 8, w, 2, '#3a2d5c');
  l.rect(0, GROUND + 10, w, H - GROUND - 10, C.black);
  for (let x = 4; x < w; x += 20) l.rect(x, GROUND + 19, 10, 1, '#4a3d22');
  const lamps = lampXs ?? Array.from({ length: Math.max(0, Math.ceil((w - lampOffset) / lampEvery)) }, (_, i) => lampOffset + i * lampEvery);
  for (const x of lamps) {
    top.rect(x, GROUND - 40, 2, 40, '#2c1d4d').rect(x, GROUND - 41, 8, 2, '#2c1d4d');
    top.rect(x + 5, GROUND - 39, 4, 2, C.amber, 'flick');
    top.rect(x + 1, GROUND - 37, 12, 1, 'rgba(255,207,90,0.18)').rect(x - 1, GROUND - 30, 16, 1, 'rgba(255,207,90,0.1)');
    top.rect(x - 2, GROUND + 1, 18, 2, 'rgba(255,207,90,0.12)');
  }
  // traffic: whole groups slide via CSS (car-r / car-l)
  for (let x = 0; x < w + 120; x += int(r, 50, 110)) {
    top.rect(x - 80, GROUND + 22, 16, 4, '#1a1238', 'car-r').rect(x - 77, GROUND + 20, 9, 2, '#22394f', 'car-r');
    top.rect(x - 64, GROUND + 23, 1, 2, C.text, 'car-r');
  }
  for (let x = 0; x < w + 120; x += int(r, 60, 130)) {
    top.rect(x, GROUND + 13, 8, 1, C.red, 'car-l').rect(x + 1, GROUND + 12, 6, 1, 'rgba(255,61,90,0.3)', 'car-l');
  }
}

/** Neon tube outline with a faint glow. */
export function neon(l: Layer, x: number, y: number, w: number, h: number, color: string, cls = 'neon'): void {
  l.frame(x - 1, y - 1, w + 2, h + 2, color.replace(/^#(..)(..)(..)$/, (_, a, b, c) => `rgba(${parseInt(a, 16)},${parseInt(b, 16)},${parseInt(c, 16)},0.25)`));
  l.frame(x, y, w, h, color, 1, cls);
}

// ---------------------------------------------------------------- portrait

/** 12x12 pixel portrait (player card, social card, avatar): brown hair, mustard hoodie, a tiny penguin. */
export const PORTRAIT = [
  '...hhhhhh...',
  '..hHhhhhhh..',
  '.hhhhhhhhhh.',
  '.hhsshhhssh.',
  '.hssssssssh.',
  '..sesssses..',
  '..ssssssss..',
  '...ssmmss...',
  '..yyyyyyyy..',
  '.yyywyywyyy.',
  '.yyyyybwyyy.',
  '.yyyyybwyyy.',
] as const;

export const PORTRAIT_PALETTE = {
  h: '#6b4a2f',
  H: '#8f6a44',
  s: '#ecc3a2',
  e: '#2a1a12',
  m: '#b5776a',
  y: '#d4a13c',
  w: '#eef0f4',
  b: '#120c10',
};

// ---------------------------------------------------------------- player one

/** Ihor: short brown hair, mustard hoodie with a tiny penguin, jeans. */
export const PLAYER_PALETTE: Record<string, string> = {
  k: '#120c10',
  h: '#6b4a2f',
  H: '#8f6a44',
  s: '#ecc3a2',
  S: '#c99a7c',
  e: '#2a1a12',
  m: '#b5776a',
  y: '#d4a13c',
  Y: '#a87b24',
  b: '#120c10',
  w: '#eef0f4',
  j: '#2c3a5c',
  J: '#1f2a44',
};

const BODY = [
  '....kkkkk....',
  '...khHhHhk...',
  '..khhhhhhhk..',
  '..khhhhhhhhk.',
  '..khhssssshk.',
  '..khssssesk..',
  '..kSsssssssk.',
  '..khssssssk..',
  '...kssssssk..',
  '....kSSSk....',
  '...kYyyyyYk..',
  '..kyyyyyyyyk.',
  '..kyYyyyyyyk.',
  '..kyYyyybyyk.',
  '..kyYyyybwyk.',
  '..kyYyyybwyk.',
  '..kyyyyyyysk.',
  '..kYyyyyyyYk.',
  '...kjjjjjjk..',
];

/** Standing still: turned to face the viewer. */
const FRONT = [
  '....kkkkk....',
  '...khHhHhk...',
  '..khhhhhhhk..',
  '..khhhhhhhk..',
  '..khssshhhk..',
  '.kSsssssssSk.',
  '..ksesssesk..',
  '..ksssssssk..',
  '...ksssssk...',
  '....kSSSk....',
  '..kYyyyyyYk..',
  '.kyyyyyyyyyk.',
  '.kyyyyyyyyyk.',
  '.kyyyybyyyyk.',
  '.kyyyybwyyyk.',
  '.kyyyybwyyyk.',
  '.ksyyyyyyysk.',
  '..kYyyyyyYk..',
  '..kjjjjjjjk..',
  '..kjjjkjjjk..',
  '..kjjjkjjjk..',
  '..kjJjkjJjk..',
  '..kwwwkwwwk..',
  '..kkkkkkkkk..',
];

export const PLAYER_FRAMES = {
  front: FRONT,
  stepA: [...BODY, '...kjjkkjjk..', '..kjjk..kjjk.', '.kjjk....kjk.', 'kwwwk....kwwk', 'kkkkk....kkkk'],
  stepB: [...BODY, '....kjjjjk...', '....kjjjk....', '....kjjjk....', '....kwwwwk...', '....kkkkkk...'],
} as const;

export const PLAYER_W = 13;
export const PLAYER_H = PLAYER_FRAMES.front.length;

// ---------------------------------------------------------------- Charlie and Flo

/** Charlie: brown-grey agouti with a warmer face. Flo: dark slate grey. */
export const RABBITS = {
  charlie: { E: '#5c524f', b: '#6e6562', h: '#86705f', k: '#120d0d', n: '#c9a0a0', t: '#a39a96', p: '#c4b8ae' },
  flo: { E: '#363841', b: '#474a54', h: '#52555f', k: '#0b0b0e', n: '#8a7a80', t: '#6a6d78', p: '#6a6d78' },
} as const;

/**
 * Rabbit frames, facing right (towards player one). E ear, n inner ear and
 * nose, h head, k eye, b body, t tail, p paws. Frames have different heights;
 * they are drawn standing on the ground (see `rabbit` and World.astro).
 */
export const RABBIT_FRAMES = {
  /** Dwarf proportions: round head, short muzzle, two upright ears (back ear, then the front one with its pink inside). */
  sit: [
    '.....E..EE..',
    '.....EE.EnE.',
    '......EEEnE.',
    '......hhhh..',
    '.....hhhhkh.',
    '.....hhhhhhn',
    '..bbbbbhhhh.',
    '.bbbbbbbbb..',
    'tbbbbbbbbb..',
    '.bbbbbbbbpp.',
    '..ppppp.pp..',
  ],
  /** Mid-hop: stretched out, hind legs pushing off behind. */
  hop: [
    '........E.EE',
    '........EEnE',
    '........hhhh',
    '..bbbbbbhhkh',
    '.bbbbbbbhhhn',
    'tbbbbbbbbbpp',
    'pbbb....bb..',
    'pp..........',
  ],
  /** Lying stretched out, ears laid back: legs out front and behind, 13 px long. */
  rest: [
    '.......E.EE..',
    '.......EEnEE.',
    '........EEhh.',
    '...bbbbbhhhkh',
    '.bbbbbbbbhhhn',
    'tbbbbbbbbbbb.',
    'pppbbbbbbbppp',
  ],
} as const;

/**
 * Standing up on the hind legs, front paws reaching towards player one. Two
 * frames that alternate: paws forward at the chest, then stretched a row
 * taller with the paws raised under the chin. Pear-shaped, dwarf-chubby body.
 */
const BEG_HEAD = ['..E..EE.....', '..EE.EnE....', '...EEEnE....', '...hhhhh....', '..hhhhhkh...', '..hhhhhhhn..'];
const BEG_BASE = ['.bbbbbbbb...', 'tbbbbbbbb...', '.bbbbbbbb...', '..bbbbbbb...', '.bppp.ppp...'];
export const RABBIT_BEG = {
  a: [...BEG_HEAD, '...hhhhhh...', '..bbbbbbbpp.', '..bbbbbbb...', ...BEG_BASE],
  b: [...BEG_HEAD, '...hhhhhh.p.', '..bbbbbbbpp.', '..bbbbbbb...', '..bbbbbbb...', ...BEG_BASE],
} as const;

/**
 * Sitting, scratching an ear with a hind foot: the foot (p) comes up beside
 * the head. Two frames, foot at the ear and at the cheek, alternate fast.
 */
export const RABBIT_SCRATCH = {
  a: ['.....E..EE..', '.....EE.EnE.', '.....pEEEnE.', '.....phhhh..', '....bphhhkh.', '....bphhhhhn', '..bbbbbhhhh.', '.bbbbbbbbb..', 'tbbbbbbbbb..', '.bbbbbbbbpp.', '..pp....pp..'],
  b: ['.....E..EE..', '.....EE.EnE.', '......EEEnE.', '......hhhh..', '.....phhhkh.', '....bphhhhhn', '..bbbpbhhhh.', '.bbbbpbbbb..', 'tbbbbbbbbb..', '.bbbbbbbbpp.', '..pp....pp..'],
} as const;

/** The walking party, left to right: Flo, Charlie, then player one. */
// Lying down, a rabbit is 13 px long: 15 px apart leaves a 2 px gap.
export const PARTY = { flo: 0, charlie: 15, player: 28, width: 41, height: PLAYER_H } as const;

export function player(l: Layer, x: number, frame: keyof typeof PLAYER_FRAMES = 'front', cls = ''): void {
  l.sprite(x, GROUND - PLAYER_H, PLAYER_FRAMES[frame], PLAYER_PALETTE, 1, cls);
}

export function rabbit(l: Layer, x: number, who: keyof typeof RABBITS, frame: keyof typeof RABBIT_FRAMES = 'sit'): void {
  const rows = RABBIT_FRAMES[frame];
  l.sprite(x, GROUND - rows.length, rows, RABBITS[who]);
}
