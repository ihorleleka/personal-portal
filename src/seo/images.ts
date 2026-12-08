// Social preview card and PNG icons, rendered from the site's own pixel art.
import favicon from '../../public/favicon.svg?raw';
import { profile, projects, skillGroups } from '../data/site';
import { buildWorld } from '../world/locations';
import { Pix } from '../world/pixel';
import { C, PORTRAIT, PORTRAIT_PALETTE, farSkyline, midSkyline, moon, skySymbol } from '../world/scenery';
import { Bitmap, drawText, textWidth } from './raster';

/** 1200x630 card: a 240x126 crop of the Lab at 5x, with a neon name plate. */
export function ogImage(): Promise<Uint8Array<ArrayBuffer>> {
  const W = 240;
  const H = 126;
  // crop window into the Lab (location-local logical pixels)
  const cropX = 120;
  const cropY = 44;
  const bmp = new Bitmap(W, H);
  bmp.fill(0, 0, W, H, '#0b0814');
  bmp.drawSvg(skySymbol(), 0, -cropY);
  const sky = new Pix();
  moon(sky.layer(), 170 + cropX, 6 + cropY);
  bmp.drawSvg(farSkyline(), -40, -cropY);
  bmp.drawSvg(midSkyline(), -90, -cropY);
  bmp.drawSvg(sky.toSvg(), -cropX, -cropY);
  const lab = buildWorld({ skills: skillGroups.length, games: projects.map((p) => p.game) }).byId.hero!;
  bmp.drawSvg(lab.svg, -cropX, -cropY);

  // name plate
  const name = profile.name;
  const role = 'Solutions Architect';
  const host = 'ihorleleka.dev';
  // portrait (the player card's) in a frame on the left, text to its right
  const tx = 48;
  const pw = tx + Math.max(textWidth(name, 2), textWidth(role), textWidth(host)) + 6;
  const px = 6;
  const py = 6;
  bmp.fill(px, py, pw, 46, 'rgba(11,8,20,0.92)');
  for (const [x, y, w, h] of [[px, py, pw, 1], [px, py + 45, pw, 1], [px, py, 1, 46], [px + pw - 1, py, 1, 46]] as const) {
    bmp.fill(x, y, w, h, C.magenta);
  }
  portrait(bmp, px + 4, py + 4, 3);
  drawText(bmp, name, px + tx + 1, py + 7, C.purple, 2);
  drawText(bmp, name, px + tx, py + 6, '#f4f0ff', 2);
  drawText(bmp, role, px + tx, py + 24, C.cyan);
  drawText(bmp, host, px + tx, py + 34, C.green);
  return bmp.toPng(1200, 630);
}

/** The player-card portrait, scaled by `scale`, in a 1 px green frame, top-left at (x, y). */
function portrait(bmp: Bitmap, x: number, y: number, scale: number): void {
  const size = 12 * scale + 2;
  bmp.fill(x, y, size, size, '#160f26');
  for (const [fx, fy, w, h] of [[0, 0, size, 1], [0, size - 1, size, 1], [0, 0, 1, size], [size - 1, 0, 1, size]] as const) {
    bmp.fill(x + fx, y + fy, w, h, C.green);
  }
  const art = new Pix();
  art.layer().sprite(x + 1, y + 1, PORTRAIT, PORTRAIT_PALETTE, scale);
  bmp.drawSvg(art.toSvg());
}

/** Square avatar (schema.org Person image): the portrait with a 2 px margin. */
export function avatarPng(size: number): Promise<Uint8Array<ArrayBuffer>> {
  const bmp = new Bitmap(18, 18);
  bmp.fill(0, 0, 18, 18, '#0b0814');
  portrait(bmp, 2, 2, 1);
  return bmp.toPng(size, size);
}

/** Square icon from the 16x16 favicon, upscaled with hard pixel edges. */
export function iconPng(size: number): Promise<Uint8Array<ArrayBuffer>> {
  const bmp = new Bitmap(16, 16);
  bmp.drawSvg(favicon);
  return bmp.toPng(size, size);
}
