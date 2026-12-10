// QR code for a share link: one SVG path over a module grid. Pure and offline
// (the encoder is a small MIT library, no network). Level L keeps the code as
// coarse as it can be, which is what a projector needs to be read from the room.
import qrcode from 'qrcode-generator';

export interface Qr {
  /** Modules per side, quiet zone included. */
  size: number;
  /** SVG path data: one 1x1 square per dark module. */
  path: string;
}

export const QR_QUIET = 4;

/** The code for `text`, or null when it holds more than a QR code can (about 2.9 KB). */
export function makeQr(text: string): Qr | null {
  const code = qrcode(0, 'L');
  code.addData(text, 'Byte');
  try {
    code.make();
  } catch {
    return null;
  }
  const n = code.getModuleCount();
  let path = '';
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (!code.isDark(y, x)) {
        x++;
        continue;
      }
      const start = x;
      while (x < n && code.isDark(y, x)) x++;
      path += `M${start + QR_QUIET} ${y + QR_QUIET}h${x - start}v1h${start - x}z`;
    }
  }
  return { size: n + 2 * QR_QUIET, path };
}
