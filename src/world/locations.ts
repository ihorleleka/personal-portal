// The five locations of the side-scrolling world, left to right.
// Each location draws its own foreground; the sky and parallax skylines are
// shared layers (see World.astro). Boxes are in location-local logical pixels
// and position the HTML overlays (headings, hotspots) in world mode.
import { int, pick, rng, Pix } from './pixel';
import { C, GROUND, H, PORTRAIT, PORTRAIT_PALETTE, cable, monitor, neon, player, rabbit, rack, street } from './scenery';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LocationDef {
  id: string;
  x: number;
  w: number;
  svg: string;
  /** Where the heading/headline block sits in world mode. */
  title: Box;
  /** Hotspot boxes, in content order. */
  spots: Box[];
}

// ---------------------------------------------------------------- Lab

const LAB_W = 360;
export const LAB_WINDOW: Box = { x: 156, y: 26, w: 160, h: 86 };
/**
 * The teleport pad to the Forge: on the floor in front of the racks, left of
 * where the party stands, so it is in view at camera 0 (about 310 logical px
 * wide at 1440x900 and 1280x800), after "Teleport back" and in the phone crop
 * (x 36-324), and under the HUD (bottom ~95). The box spans the pad and its
 * beam; the link sits over it.
 */
export const LAB_PAD: Box = { x: 60, y: 104, w: 50, h: GROUND - 104 };

/**
 * The second pad, at the end of the journey: under the green sign with the
 * down arrow (x 48-76, bottom y 88) by the subway steps, left of where the
 * party stands (right of x ~150).
 */
export const EXIT_PAD: Box = { x: 37, y: 90, w: 50, h: GROUND - 90 };

/** Pad art on its own layer, so the scene never paints over it. */
function teleportPad(box: Box, seed: number): string {
  const r = rng(seed);
  const { x, y, w } = box;
  const p = new Pix();
  // faint beam column above the emitter
  const beam = p.layer();
  beam.rect(x + 7, y + 2, w - 14, 139 - y - 2, 'rgba(34,225,255,0.06)');
  beam.rect(x + 13, y + 2, w - 26, 139 - y - 2, 'rgba(34,225,255,0.08)', 'pad-glow');
  for (let i = 0; i < 9; i++) {
    beam.px(int(r, x + 9, x + w - 10), int(r, y + 4, 136), pick(r, [C.cyan, C.lilac, '#bff6ff']), i % 2 ? 'tw-a' : 'tw-b');
  }
  // plinth, shadow and emitter disc
  const base = p.layer();
  base.rect(x + 2, GROUND, w - 4, 1, '#060912');
  base.rect(x, 145, w, 5, C.steelDark).rect(x, 145, w, 1, '#4a5a86');
  base.rect(x + 4, 141, w - 8, 4, C.steel).rect(x + 4, 141, w - 8, 1, '#5a6a96');
  // glowing ring and rim lights
  const glow = p.layer();
  glow.rect(x + 5, 139, w - 10, 2, 'rgba(34,225,255,0.3)', 'pad-glow');
  glow.rect(x + 7, 142, w - 14, 2, C.cyan, 'pad-glow');
  for (let i = 0; i < 7; i++) glow.px(x + 3 + i * 7, 147, i % 2 ? C.magenta : C.cyan, i % 2 ? 'bl-a' : 'bl-b');
  return `<g class="pad">${p.toSvg()}</g>`;
}

function lab(): Omit<LocationDef, 'id' | 'x'> {
  const r = rng(23);
  const p = new Pix();
  const wall = p.layer();
  const win = LAB_WINDOW;
  // wall with a hole for the window, so the parallax city shows through
  wall.rect(0, 0, LAB_W, win.y, C.wall);
  wall.rect(0, win.y + win.h, LAB_W, GROUND - win.y - win.h, C.wall);
  wall.rect(0, win.y, win.x, win.h, C.wall);
  wall.rect(win.x + win.w, win.y, LAB_W - win.x - win.w, win.h, C.wall);
  const seams = p.layer();
  for (let x = 16; x < LAB_W; x += 32) {
    if (x > win.x - 2 && x < win.x + win.w + 2) {
      seams.rect(x, 18, 1, win.y - 18, '#1a2340').rect(x, win.y + win.h, 1, GROUND - win.y - win.h, '#1a2340');
    } else seams.rect(x, 18, 1, GROUND - 18, '#1a2340');
  }
  seams.rect(0, 96, win.x, 1, '#1a2340').rect(win.x + win.w, 96, LAB_W - win.x - win.w, 1, '#1a2340');
  // ceiling + light
  const ceil = p.layer();
  ceil.rect(0, 0, LAB_W, 18, '#060912').rect(0, 18, LAB_W, 1, C.steel);
  for (let x = 6; x < LAB_W; x += 24) ceil.rect(x, 4, 12, 2, '#0e1424');
  ceil.rect(196, 14, 80, 4, C.cyan, 'flick').rect(190, 19, 92, 1, 'rgba(34,225,255,0.35)').rect(200, 20, 72, 1, 'rgba(34,225,255,0.15)');
  // window frame, mullions and sill
  const frame = p.layer();
  frame.rect(win.x, win.y, win.w, win.h, 'rgba(34,225,255,0.05)');
  frame.frame(win.x - 3, win.y - 3, win.w + 6, win.h + 6, C.steel, 3);
  frame.rect(win.x + Math.round(win.w / 3) - 1, win.y, 2, win.h, C.steel).rect(win.x + Math.round((2 * win.w) / 3) - 1, win.y, 2, win.h, C.steel);
  frame.rect(win.x, win.y + Math.round(win.h / 2) - 1, win.w, 2, C.steel);
  frame.rect(win.x - 6, win.y + win.h + 3, win.w + 12, 4, '#3a4870');
  // glass glints
  frame.rect(win.x + 6, win.y + 6, 1, 10, 'rgba(255,255,255,0.18)').rect(win.x + 8, win.y + 6, 1, 5, 'rgba(255,255,255,0.12)');
  // racks on the left
  const racks = p.layer();
  rack(racks, r, 4, 32, 36, GROUND - 32);
  rack(racks, r, 44, 48, 30, GROUND - 48);
  rack(racks, r, 78, 60, 26, GROUND - 60);
  rack(racks, r, 108, 74, 30, GROUND - 74);
  // cables from the ceiling
  const cables = p.layer();
  for (let i = 0; i < 12; i++) {
    const x1 = int(r, -20, LAB_W - 40);
    const color = i === 4 || i === 9 ? C.orange : pick(r, ['#1a2238', '#3a1d2b', '#1d2e3a', '#262040']);
    cable(cables, x1, 18, int(r, 40, 110), int(r, 6, 22), color);
  }
  // desk + monitors under the window
  const desk = p.layer();
  desk.rect(176, 128, 122, 5, C.steel).rect(176, 128, 122, 1, '#4a5a86').rect(180, 133, 4, GROUND - 133, C.steelDark).rect(290, 133, 4, GROUND - 133, C.steelDark);
  desk.rect(250, 133, 36, 12, C.steelDark).rect(252, 136, 32, 1, C.steel).rect(252, 140, 32, 1, C.steel);
  const screens = p.layer();
  monitor(screens, r, 196, 107, 26, 16, 'chart');
  monitor(screens, r, 226, 101, 42, 21, 'unicorn');
  monitor(screens, r, 274, 110, 18, 13, 'code');
  screens.rect(214, 126, 22, 2, '#3a4870').rect(240, 125, 4, 3, C.text).rect(244, 126, 1, 1, C.text);
  // exit door on the right
  const door = p.layer();
  door.rect(326, 94, 28, GROUND - 94, '#18203a').frame(326, 94, 28, GROUND - 94, C.steel, 2);
  door.rect(348, 122, 2, 4, C.amber).rect(330, 100, 20, 10, '#0e1424');
  door.rect(330, 84, 20, 7, '#06210f').rect(331, 85, 18, 5, C.green, 'flick');
  // floor with perspective lines
  const floor = p.layer();
  floor.rect(0, GROUND, LAB_W, H - GROUND, C.floor).rect(0, GROUND, LAB_W, 1, C.steel);
  for (const y of [156, 164, 174]) floor.rect(0, y, LAB_W, 1, C.floorLine);
  for (let bx = -120; bx <= LAB_W + 120; bx += 30) {
    for (let y = GROUND + 1; y < H; y++) {
      const u = (y - GROUND) / (H - GROUND);
      floor.px(Math.round(180 + (bx - 180) * (0.3 + 0.7 * u)), y, C.floorLine);
    }
  }
  for (let x = 0; x < LAB_W; x += 8) floor.rect(x, H - 4, 4, 4, C.amber);
  // player one at the desk: postcard mode only (world mode has the walking sprite)
  const pc = new Pix();
  const party = pc.layer();
  rabbit(party, 156, 'flo', 'rest');
  rabbit(party, 171, 'charlie', 'rest');
  player(party, 186);
  return {
    w: LAB_W,
    svg: `${p.toSvg()}${teleportPad(LAB_PAD, 29)}<g class="pc-only">${pc.toSvg()}</g>`,
    title: { x: 8, y: 26, w: 150, h: 110 },
    spots: [],
  };
}

// ---------------------------------------------------------------- Rooftop (About)

const ROOF_W = 320;
export const ROOF_AVATAR = { x: 50, y: 48, scale: 4 };

function rooftop(): Omit<LocationDef, 'id' | 'x'> {
  const r = rng(41);
  const p = new Pix();
  const back = p.layer();
  // antenna lattice
  const ax = 286;
  back.rect(ax, 30, 2, GROUND - 30, '#2c1d4d').rect(ax + 10, 60, 2, GROUND - 60, '#2c1d4d');
  for (let y = 40; y < GROUND; y += 8) back.rect(ax, y, 12, 1, '#2c1d4d');
  back.rect(ax + 1, 26, 1, 4, '#2c1d4d').px(ax + 1, 25, C.red, 'bl-a');
  // water tank
  back.rect(234, 96, 34, 32, '#2a1d4d').rect(234, 96, 34, 2, '#3d2a6b');
  for (let x = 238; x < 268; x += 6) back.rect(x, 98, 1, 30, '#22173f');
  back.rect(232, 92, 38, 4, '#3d2a6b').rect(240, 128, 2, GROUND - 128, '#2c1d4d').rect(260, 128, 2, GROUND - 128, '#2c1d4d');
  // billboard posts + board
  const board = p.layer();
  board.rect(64, 116, 4, GROUND - 116, '#2c1d4d').rect(208, 116, 4, GROUND - 116, '#2c1d4d');
  board.rect(56, 116, 164, 3, '#2c1d4d');
  board.rect(24, 24, 204, 92, C.ink).frame(24, 24, 204, 92, C.steel, 3).frame(27, 27, 198, 86, '#1d1534', 1);
  for (let x = 30; x < 224; x += 8) board.px(x, 22, x % 16 === 6 ? C.amber : '#7a5a1a', x % 16 === 6 ? 'bl-b' : '');
  // spotlights on the posts throwing light up
  board.rect(60, 112, 8, 3, C.steel).rect(204, 112, 8, 3, C.steel);
  board.rect(40, 92, 60, 20, 'rgba(255,207,90,0.04)').rect(160, 92, 60, 20, 'rgba(255,207,90,0.04)');
  // pixel portrait on the board: brown hair, mustard hoodie, a tiny penguin
  const av = p.layer();
  av.rect(ROOF_AVATAR.x - 3, ROOF_AVATAR.y - 3, 54, 54, '#160f26').frame(ROOF_AVATAR.x - 3, ROOF_AVATAR.y - 3, 54, 54, C.green, 1);
  av.sprite(
    ROOF_AVATAR.x,
    ROOF_AVATAR.y,
    PORTRAIT,
    PORTRAIT_PALETTE,
    ROOF_AVATAR.scale,
  );
  // roof surface, parapet, vents
  const roof = p.layer();
  roof.rect(0, GROUND - 6, ROOF_W, 6, '#2c1d4d').rect(0, GROUND - 6, ROOF_W, 1, '#4a3580');
  for (let x = 0; x < ROOF_W; x += 16) roof.rect(x, GROUND - 5, 1, 5, '#1a1238');
  roof.rect(0, GROUND, ROOF_W, H - GROUND, '#160f26');
  for (let y = GROUND + 6; y < H; y += 7) roof.rect(0, y, ROOF_W, 1, '#1d1534');
  for (let i = 0; i < 40; i++) roof.px(int(r, 0, ROOF_W), int(r, GROUND + 2, H - 2), '#251b40');
  const units = p.layer();
  for (const ux of [6, 236]) {
    units.rect(ux, GROUND - 20, 30, 14, '#3a4870').rect(ux, GROUND - 20, 30, 1, '#5a6a96');
    units.frame(ux + 4, GROUND - 17, 10, 10, '#1d2744').rect(ux + 8, GROUND - 17, 2, 10, '#1d2744').rect(ux + 4, GROUND - 13, 10, 2, '#1d2744');
  }
  units.rect(150, GROUND - 14, 6, 8, '#3a4870').rect(148, GROUND - 16, 10, 2, '#5a6a96');
  return {
    w: ROOF_W,
    svg: p.toSvg(),
    title: { x: 106, y: 32, w: 116, h: 78 },
    spots: [{ x: 106, y: 92, w: 116, h: 18 }],
  };
}

// ---------------------------------------------------------------- Market street (Skills)

const MARKET_W = 480;
const SHOP_COLORS = [C.green, C.purple, C.cyan, C.amber, C.magenta, C.orange, '#5fb4ff'];

function market(count: number): Omit<LocationDef, 'id' | 'x'> {
  const r = rng(57);
  const p = new Pix();
  const blocks = p.layer();
  const blockDefs = [
    { x: 0, w: 150, top: 36 },
    { x: 150, w: 178, top: 84 },
    { x: 328, w: 152, top: 28 },
  ];
  for (const b of blockDefs) {
    blocks.rect(b.x, b.top, b.w, GROUND - b.top, '#120d26').rect(b.x, b.top, b.w, 2, '#241a45');
  }
  const wins = p.layer();
  for (const b of blockDefs) {
    for (let y = b.top + 6; y < 86; y += 8) {
      for (let x = b.x + 6; x < b.x + b.w - 8; x += 10) {
        const lit = r() < 0.45;
        wins.rect(x, y, 5, 5, lit ? pick(r, ['#ffcf5a', '#5fb4ff', '#2a2050']) : '#1d1736', lit && r() < 0.06 ? 'bl-c' : '');
      }
    }
  }
  // rooftop sign frame on the low middle block for the heading
  const sign = p.layer();
  sign.rect(170, 38, 140, 40, 'rgba(11,8,20,0.85)');
  neon(sign, 170, 38, 140, 40, C.cyan);
  sign.rect(186, 78, 2, 6, '#2c1d4d').rect(292, 78, 2, 6, '#2c1d4d');
  // shopfronts
  const shops = p.layer();
  const glow = p.layer();
  const boards = p.layer();
  const boardEdges = p.layer();
  const spots = [];
  const shopW = 62;
  const step = (MARKET_W - 14) / count;
  for (let i = 0; i < count; i++) {
    const x = Math.round(10 + i * step);
    const color = SHOP_COLORS[i % SHOP_COLORS.length]!;
    shops.rect(x, 96, shopW, GROUND - 96, '#1d1534').rect(x, 96, shopW, 1, '#3a2d5c');
    // awning stripes
    for (let sx = 0; sx < shopW; sx += 6) shops.rect(x + sx, 100, 3, 7, color).rect(x + sx + 3, 100, 3, 7, '#2a1d4d');
    for (let sx = 0; sx < shopW; sx += 6) shops.rect(x + sx, 107, 3, 2, color);
    // window with goods
    shops.rect(x + 4, 114, 34, 26, '#0b0814');
    glow.rect(x + 4, 114, 34, 26, 'rgba(255,255,255,0.05)');
    for (let g = 0; g < 7; g++) glow.rect(x + 7 + g * 4, int(r, 124, 132), 3, int(r, 4, 8), pick(r, [color, C.text, '#3a2d6b']));
    glow.rect(x + 4, 134, 34, 2, '#3a2d5c');
    // door
    shops.rect(x + 44, 116, 14, GROUND - 116, '#120d26').frame(x + 44, 116, 14, GROUND - 116, '#3a2d5c');
    shops.px(x + 46, 132, C.amber);
    // sign board above the awning (the hotspot sits here)
    boards.rect(x, 76, shopW, 20, C.ink);
    boardEdges.frame(x, 76, shopW, 20, color, 1).rect(x + 6, 96, 1, 4, '#3a2d5c').rect(x + shopW - 7, 96, 1, 4, '#3a2d5c');
    spots.push({ x, y: 76, w: shopW, h: 20 });
  }
  const ground = p.layer();
  const top = p.layer();
  street(ground, top, r, MARKET_W, 70, 64);
  return { w: MARKET_W, svg: p.toSvg(), title: { x: 170, y: 38, w: 140, h: 40 }, spots };
}

// ---------------------------------------------------------------- Arcade (Built)

const ARCADE_W = 480;
const CAB_W = 50;

type Layer = ReturnType<Pix['layer']>;
/**
 * Attract-mode loop on a 34x20 cabinet screen at (x, y). Each loop is FRAMES
 * frames long; pixels drawn with `f(k)` show only in frame k (CSS .af<k>).
 * Separate layers keep back-to-front order, because one layer merges shapes by
 * colour (across every cabinet) and may paint them in any order.
 */
type AttractScreen = (g: { bg: Layer; mid: Layer; fg: Layer; top: Layer }, x: number, y: number) => void;

const FRAMES = 8;
const frames = [...Array(FRAMES).keys()];
const f = (k: number) => `af af${k}`;
const WHITE = '#f4f0ff';

export type ArcadeGame = 'racer' | 'platformer' | 'shooter' | 'snake' | 'gems';

/** Original mini games, one genre per cabinet (no existing game's look). */
const ATTRACT: Record<ArcadeGame, AttractScreen> = {
  // night racer: road and roadside posts rush past, the car weaves, a rival approaches
  racer: ({ bg, mid, fg, top }, x, y) => {
    bg.rect(x, y, 34, 6, '#2a1d5c').rect(x, y + 6, 34, 14, '#1d4a2a');
    bg.px(x + 27, y + 2, C.amber).rect(x + 4, y + 4, 6, 2, '#1d1640').rect(x + 22, y + 3, 9, 3, '#1d1640');
    const cx = x + 17;
    const half = (j: number) => 3 + j;
    for (let j = 0; j < 14; j++) mid.rect(cx - half(j), y + 6 + j, half(j) * 2, 1, '#4a4a5e');
    const sway = [0, 0, 1, 2, 1, 0, -1, -1];
    for (const k of frames) {
      for (let j = 0; j < 14; j++) {
        // road markings sit under both cars, which only use `top`
        if ((((j - k) % 4) + 4) % 4 < 2) fg.px(cx, y + 6 + j, WHITE, f(k));
        if ((((j - 2 * k) % 7) + 7) % 7 === 0) {
          fg.px(cx - half(j) - 1, y + 6 + j, C.red, f(k)).px(cx + half(j), y + 6 + j, WHITE, f(k));
        }
      }
      if (k < 7) {
        const j = Math.min(13, k * 2);
        const s = 1 + Math.floor(k / 3);
        top.rect(cx - Math.round(half(j) / 2) - s, y + 6 + j, s * 2, s, C.amber, f(k));
      }
      top.sprite(cx - 3 + sway[k]!, y + 15, ['.rrrr.', 'rrccrr', 'rrrrrr', 'k....k'], { r: C.red, c: C.cyan, k: C.black }, 1, f(k));
    }
  },
  // platformer: hero runs, jumps onto the ledge and grabs the coin; a blob patrols
  platformer: ({ bg, mid, fg }, x, y) => {
    bg.rect(x, y, 34, 20, '#14204a');
    mid.rect(x + 22, y + 3, 6, 1, '#3a4a80').rect(x + 24, y + 2, 3, 1, '#3a4a80');
    const ledge = (lx: number, ly: number, w: number) => mid.rect(lx, ly, w, 1, C.green).rect(lx, ly + 1, w, 2, '#6b4a2a');
    ledge(x + 1, y + 17, 32);
    ledge(x + 20, y + 11, 11);
    ledge(x + 3, y + 8, 8);
    const path: [number, number][] = [[2, 13], [5, 13], [8, 13], [11, 11], [14, 8], [17, 6], [21, 7], [24, 7]];
    const run = [['.h.', 'sss', '.s.', 's.s'], ['.h.', 'sss', '.s.', '.s.']];
    const jump = ['.h.', 'sss', 's.s', '...'];
    for (const k of frames) {
      const [hx, hy] = path[k]!;
      const pose = k >= 3 && k <= 5 ? jump : run[k % 2]!;
      fg.sprite(x + hx, y + hy, pose, { h: C.amber, s: C.cyan }, 1, f(k));
      if (k < 7) fg.px(x + 26, y + 8 + (k % 2), C.amber, f(k));
      else fg.px(x + 26, y + 6, WHITE, f(k)).px(x + 25, y + 7, WHITE, f(k)).px(x + 27, y + 7, WHITE, f(k));
      fg.sprite(x + 30 - k, y + 15, k % 2 ? ['.r.', 'rrr'] : ['.r.', 'r.r'], { r: C.red }, 1, f(k));
    }
  },
  // vertical shooter: ship strafes and fires, a saucer bursts and respawns
  shooter: ({ bg, fg }, x, y) => {
    bg.rect(x, y, 34, 20, '#0a0a1e');
    const stars: [number, number][] = [[3, 2], [29, 5], [8, 12], [25, 14], [18, 1], [12, 7]];
    const ship = [14, 14, 13, 12, 12, 13, 14, 15];
    const drift = [0, 1, 2, 2, 1, 0, -1, -1];
    const saucer = ['.ccc.', 'mmmmm', '.y.y.'];
    const pal = { c: C.cyan, m: C.magenta, y: C.amber };
    for (const k of frames) {
      for (const [sx, sy] of stars) fg.px(x + sx, y + ((sy + k * 2) % 20), C.lilac, f(k));
      for (const sx of [3, 14, 25]) {
        if (sx === 14 && k >= 4 && k <= 6) continue;
        fg.sprite(x + sx + drift[k]!, y + (sx === 14 && k === 7 ? 0 : 2), saucer, pal, 1, f(k));
      }
      if (k <= 3) fg.rect(x + 16, y + 12 - k * 3, 1, 2, C.green, f(k));
      if (k >= 4) fg.rect(x + ship[4]! + 2, y + 12 - (k - 4) * 3, 1, 2, C.green, f(k));
      if (k === 4) fg.sprite(x + 15, y + 2, ['w.y.w', '.yay.', 'yawa.', '.yay.', 'w.y.w'], { w: WHITE, y: C.amber, a: C.red }, 1, f(k));
      if (k === 5) fg.sprite(x + 14, y + 1, ['y...y', '..a..', '.a.a.', '..a..', 'y...y'], { y: C.amber, a: C.red }, 1, f(k));
      fg.sprite(x + ship[k]!, y + 15, ['..w..', '.ccc.', 'ccwcc', 'c...c'], { w: WHITE, c: C.cyan }, 1, f(k));
    }
  },
  // snake: turns a corner and eats the food
  snake: ({ bg, mid, fg }, x, y) => {
    bg.rect(x, y, 34, 20, '#0c1f0c');
    mid.frame(x, y, 34, 20, '#2f6b2f');
    const path: [number, number][] = [
      [2, 4], [4, 4], [6, 4], [8, 4], [10, 4], [10, 6], [10, 8], [10, 10], [12, 10], [14, 10], [16, 10], [18, 10],
    ];
    for (const k of frames) {
      const body = path.slice(k, k + 5);
      body.forEach(([cx, cy], i) => fg.rect(x + cx, y + cy, 2, 2, i === body.length - 1 ? '#b6ff7a' : C.green, f(k)));
      if (k < 7) fg.rect(x + 18, y + 10, 2, 2, C.red, f(k));
      else fg.rect(x + 24, y + 4, 2, 2, C.red, f(k));
      for (let s = 0; s < (k < 7 ? 3 : 4); s++) fg.px(x + 24 + s * 2, y + 2, C.amber, f(k));
    }
  },
  // gem puzzle: two gems slide and swap, three in a row flash, clear and refill
  gems: ({ bg, mid, fg }, x, y) => {
    bg.rect(x, y, 34, 20, '#1a0f33');
    const gem = ['.gg.', 'gggg', 'gggg', '.gg.'];
    const colors = [C.magenta, C.cyan, C.amber, C.green, C.lilac];
    const gx = (col: number) => x + 3 + col * 6;
    const gy = (row: number) => y + 2 + row * 6;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        if (row === 1 && col >= 1) continue;
        mid.sprite(gx(col), gy(row), gem, { g: colors[(row * 2 + col) % colors.length]! });
      }
    }
    const refill = [C.amber, C.green, C.lilac];
    for (const k of frames) {
      if (k <= 2) {
        // magenta and cyan slide towards each other's cell
        fg.sprite(gx(1) + k * 2, gy(1), gem, { g: C.magenta }, 1, f(k));
        fg.sprite(gx(2) - k * 2, gy(1), gem, { g: C.cyan }, 1, f(k));
        for (const col of [3, 4]) fg.sprite(gx(col), gy(1), gem, { g: C.magenta }, 1, f(k));
      } else {
        fg.sprite(gx(1), gy(1), gem, { g: C.cyan }, 1, f(k));
        for (const [i, col] of [2, 3, 4].entries()) {
          if (k === 3) fg.sprite(gx(col), gy(1), gem, { g: C.magenta }, 1, f(k));
          if (k === 4) fg.sprite(gx(col), gy(1), gem, { g: WHITE }, 1, f(k));
          if (k === 5) fg.px(gx(col) + 1, gy(1) + 1, WHITE, f(k)).px(gx(col) + 2, gy(1) + 2, C.amber, f(k));
          if (k === 6) fg.sprite(gx(col), gy(1) - 2, gem.slice(0, 3), { g: refill[i]! }, 1, f(k));
          if (k === 7) fg.sprite(gx(col), gy(1), gem, { g: refill[i]! }, 1, f(k));
        }
      }
    }
  },
};

function arcade(games: ArcadeGame[]): Omit<LocationDef, 'id' | 'x'> {
  const r = rng(89);
  const p = new Pix();
  const facade = p.layer();
  facade.rect(8, 16, ARCADE_W - 16, GROUND - 16, '#160f26').rect(8, 16, ARCADE_W - 16, 2, '#2c1d4d');
  for (let x = 8; x < ARCADE_W - 8; x += 4) facade.px(x, 14, x % 8 === 0 ? C.magenta : C.purple, x % 8 === 0 ? 'bl-a' : 'bl-b');
  // marquee for the heading
  facade.rect(130, 22, 220, 38, C.ink);
  neon(facade, 130, 22, 220, 38, C.magenta);
  // shop glass with the arcade floor inside
  const glass = p.layer();
  glass.rect(20, 66, ARCADE_W - 40, GROUND - 66, '#0d0a1c');
  for (let y = 132; y < GROUND; y += 6) for (let x = 20 + ((y / 6) % 2) * 6; x < ARCADE_W - 20; x += 12) glass.rect(x, y, 6, 6, '#1a1238');
  const cabs = p.layer();
  const marquees = p.layer();
  const screens = p.layer();
  const screenLayers = { bg: p.layer(), mid: p.layer(), fg: p.layer(), top: p.layer() };
  const spots = [];
  const count = games.length;
  const step = (ARCADE_W - 52) / count;
  const cabX = (i: number) => Math.round(28 + i * step);
  for (let i = 0; i < count; i++) {
    const x = cabX(i);
    const cw = CAB_W;
    const color = SHOP_COLORS[(i + 2) % SHOP_COLORS.length]!;
    cabs.rect(x, 74, cw, GROUND - 74, '#2a1d4d').rect(x, 74, cw, 1, '#4a3580');
    cabs.rect(x + 6, 92, cw - 12, 24, C.black);
    marquees.rect(x + 2, 74, cw - 4, 14, color).rect(x + 2, 74, cw - 4, 1, 'rgba(255,255,255,0.35)');
    screens.rect(x + 8, 94, cw - 16, 20, '#0a0a1e');
    ATTRACT[games[i]!](screenLayers, x + 8, 94);
    cabs.rect(x + 4, 118, cw - 8, 6, '#3d2a6b');
    cabs.px(x + 12, 120, C.red).px(x + 18, 120, C.amber).px(x + 30, 120, C.green).px(x + 34, 121, C.cyan);
    cabs.rect(x + 2, 126, cw - 4, GROUND - 126, '#22173f');
    spots.push({ x, y: 74, w: cw, h: 42 });
  }
  // glass frame + reflections
  const front = p.layer();
  front.frame(18, 64, ARCADE_W - 36, GROUND - 64, '#3a2d5c', 2);
  front.rect(30, 70, 1, 30, 'rgba(255,255,255,0.12)').rect(33, 70, 1, 16, 'rgba(255,255,255,0.08)');
  const ground = p.layer();
  const top = p.layer();
  // lamps stand in the gaps between cabinets (post is 2 px, arm reaches 8 px)
  const lampXs = Array.from({ length: count - 1 }, (_, i) => Math.round((cabX(i) + CAB_W + cabX(i + 1)) / 2) - 4);
  street(ground, top, r, ARCADE_W, 96, 4, lampXs);
  return { w: ARCADE_W, svg: p.toSvg(), title: { x: 130, y: 22, w: 220, h: 38 }, spots };
}

// ---------------------------------------------------------------- Exit (links)

const EXIT_W = 320;

function exit(): Omit<LocationDef, 'id' | 'x'> {
  const r = rng(97);
  const p = new Pix();
  const bld = p.layer();
  bld.rect(196, 30, 124, GROUND - 30, '#120d26').rect(196, 30, 124, 2, '#241a45');
  for (let y = 120; y < GROUND - 4; y += 8) for (let x = 202; x < 316; x += 10) bld.rect(x, y, 5, 5, r() < 0.5 ? '#ffcf5a' : '#1d1736');
  const signs = p.layer();
  signs.rect(206, 44, 104, 28, C.ink).rect(206, 80, 104, 28, C.ink);
  neon(signs, 206, 44, 104, 28, C.green);
  neon(signs, 206, 80, 104, 28, C.purple);
  // subway entrance: railings and stairs going down
  const sub = p.layer();
  sub.rect(36, GROUND - 22, 2, 22, C.steel).rect(150, GROUND - 22, 2, 22, C.steel).rect(36, GROUND - 22, 116, 2, C.steel);
  for (let x = 40; x < 150; x += 8) sub.rect(x, GROUND - 20, 1, 20, '#26304d');
  sub.rect(60, GROUND - 62, 2, 40, C.steel).rect(48, GROUND - 74, 28, 12, '#0b1a10');
  sub.rect(49, GROUND - 73, 26, 10, C.green, 'flick');
  // a down-arrow on the sign
  sub.sprite(57, GROUND - 72, ['...kk....', '...kk....', '...kk....', 'kkkkkkkk.', '.kkkkkk..', '..kkkk...', '...kk....'].map((s) => s.slice(0, 8)), { k: C.ink }, 1);
  const ground = p.layer();
  const top = p.layer();
  street(ground, top, r, EXIT_W, 90, 170);
  // stairwell cut into the pavement
  top.rect(40, GROUND, 108, 10, C.black);
  for (let s = 0; s < 4; s++) top.rect(40, GROUND + 2 + s * 2, 108, 1, '#2a2142');
  return { w: EXIT_W, svg: `${p.toSvg()}${teleportPad(EXIT_PAD, 31)}`, title: { x: 82, y: 22, w: 110, h: 50 }, spots: [{ x: 206, y: 44, w: 104, h: 28 }, { x: 206, y: 80, w: 104, h: 28 }] };
}

// ---------------------------------------------------------------- assembly

export function buildWorld(counts: { skills: number; games: ArcadeGame[] }) {
  const parts = [
    { id: 'hero', ...lab() },
    { id: 'about', ...rooftop() },
    { id: 'skills', ...market(counts.skills) },
    { id: 'built', ...arcade(counts.games) },
    { id: 'links', ...exit() },
  ];
  let x = 0;
  const locations: LocationDef[] = parts.map((part) => {
    const loc = { ...part, x };
    x += part.w;
    return loc;
  });
  return { width: x, locations, byId: Object.fromEntries(locations.map((l) => [l.id, l])) as Record<string, LocationDef> };
}
