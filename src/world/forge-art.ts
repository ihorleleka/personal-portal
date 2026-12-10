// Pixel header art for /forge/: a night skyline strip behind an anvil with a
// hot ingot, a hammer mid-strike and a burst of sparks. Original art, drawn at
// build time with the Pix canvas; the seeded RNG keeps builds byte-identical.
import { int, pick, rng, Pix } from './pixel';
import { C } from './scenery';

const W = 384;
const H = 64;
const GROUND = 58;

export function forgeHeaderSvg(): string {
  const r = rng(131);
  const p = new Pix();

  // sky: a few dark bands and stars
  const sky = p.layer();
  ['#06040f', '#0a0719', '#0e0a25', '#140d31', '#1c1145'].forEach((c, i) => sky.rect(0, i * 10, W, i === 4 ? GROUND - 40 : 10, c));
  for (let i = 0; i < 28; i++) sky.px(int(r, 0, W - 1), int(r, 1, 30), pick(r, ['#3a2d6b', '#6a5aa0', C.lilac]));

  // skyline strip: a far row, then a near row with lit windows
  const far = p.layer();
  for (let x = -6; x < W; ) {
    const w = int(r, 10, 22);
    far.rect(x, GROUND - int(r, 18, 34), w, 40, '#130e2a');
    x += w + int(r, 0, 3);
  }
  const near = p.layer();
  const wins = p.layer();
  for (let x = -4; x < W; ) {
    const w = int(r, 14, 30);
    const top = GROUND - int(r, 10, 26);
    near.rect(x, top, w, GROUND - top, '#1a1238').rect(x, top, w, 1, '#2c1d4d');
    for (let wy = top + 3; wy < GROUND - 3; wy += 5) {
      for (let wx = x + 2; wx < x + w - 3; wx += 4) {
        if (r() < 0.3) wins.rect(wx, wy, 2, 2, pick(r, [C.amber, C.cyan, C.magenta, '#5fb4ff']));
      }
    }
    x += w + int(r, 1, 6);
  }

  // floor with hazard dashes, like the Lab
  const floor = p.layer();
  floor.rect(0, GROUND, W, H - GROUND, C.floor).rect(0, GROUND, W, 1, C.steel);
  for (let x = 0; x < W; x += 8) floor.rect(x, H - 2, 4, 2, C.amber);
  floor.rect(146, GROUND + 1, 92, 1, 'rgba(255,157,61,0.35)');

  // anvil: feet, waist, face, horn and heel
  const anvil = p.layer();
  anvil.rect(170, 54, 44, 4, C.steelDark).rect(176, 50, 32, 4, C.steelDark);
  anvil.rect(182, 41, 20, 9, C.steel);
  anvil.rect(168, 35, 48, 6, C.steel).rect(216, 35, 6, 4, C.steel);
  // the horn tapers to a point, its top flush with the face
  anvil.rect(158, 35, 10, 4, C.steel).rect(152, 35, 6, 3, C.steel).rect(148, 35, 4, 2, C.steel).rect(145, 35, 3, 1, C.steel);
  const shine = p.layer();
  shine.rect(145, 35, 77, 1, '#8a9ad0').rect(168, 40, 48, 1, C.steelDark);
  shine.rect(184, 41, 1, 9, '#4a5a86').rect(178, 50, 1, 4, '#3a4870');

  // hot ingot and the hammer coming down on it (handle up and to the right)
  const hot = p.layer();
  hot.rect(182, 30, 22, 1, 'rgba(255,157,61,0.35)');
  hot.rect(184, 31, 18, 4, C.orange).rect(186, 31, 14, 1, C.amber).rect(190, 32, 6, 1, '#fff2c2');
  const hammer = p.layer();
  for (let i = 0; i < 9; i++) hammer.rect(208 + i * 2, 19 - i * 2, 3, 3, '#7a5230');
  hammer.rect(196, 20, 14, 9, C.steel).rect(196, 20, 14, 1, '#8a9ad0').rect(196, 27, 14, 2, C.steelDark);

  // sparks flying up from the strike
  const sparks = p.layer();
  for (let i = 0; i < 26; i++) {
    const a = Math.PI * (0.05 + 0.9 * r());
    const d = int(r, 5, 34);
    const x = Math.round(193 - Math.cos(a) * d * 1.6);
    const y = Math.round(31 - Math.sin(a) * d);
    if (y < 1) continue;
    sparks.px(x, y, pick(r, [C.amber, C.orange, C.red, '#fff2c2']), i % 3 === 0 ? 'spark-a' : i % 3 === 1 ? 'spark-b' : '');
  }

  return `<svg class="forge-art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${p.toSvg()}</svg>`;
}
