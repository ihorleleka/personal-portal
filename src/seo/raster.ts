// Build-time rasterizer for the site's own pixel-art SVG (rects and
// "M x y h w v h h -w z" paths, as emitted by Pix) plus a minimal PNG encoder.
// Used for the social preview image and PNG icons; no image dependencies.

type RGBA = [number, number, number, number];

function parseColor(fill: string): RGBA | null {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(fill);
  if (hex) {
    const h = hex[1]!.length === 3 ? [...hex[1]!].map((c) => c + c).join('') : hex[1]!;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
  }
  const rgba = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(fill);
  if (rgba) return [+rgba[1]!, +rgba[2]!, +rgba[3]!, rgba[4] === undefined ? 1 : +rgba[4]];
  return null; // gradients, patterns, none
}

const attr = (attrs: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(attrs)?.[1];

/** Classes that mark later animation frames; a still image shows frame one. */
const LATER_FRAME = /\b(type-b|af[1-7])\b/;

export class Bitmap {
  readonly data: Float32Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Float32Array(width * height * 3);
  }

  fill(x: number, y: number, w: number, h: number, fill: string): void {
    const c = parseColor(fill);
    if (!c) return;
    const [r, g, b, a] = c;
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(this.width, x + w);
    const y1 = Math.min(this.height, y + h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const i = (py * this.width + px) * 3;
        this.data[i] = this.data[i]! * (1 - a) + r * a;
        this.data[i + 1] = this.data[i + 1]! * (1 - a) + g * a;
        this.data[i + 2] = this.data[i + 2]! * (1 - a) + b * a;
      }
    }
  }

  /** Draws rects and rect-only paths from `svg`, offset by (dx, dy), in document order. */
  drawSvg(svg: string, dx = 0, dy = 0): void {
    const body = svg.replace(/<(pattern|defs)\b[\s\S]*?<\/\1>/g, '');
    for (const m of body.matchAll(/<(rect|path)\b([^>]*)>/g)) {
      const attrs = m[2]!;
      if (LATER_FRAME.test(attr(attrs, 'class') ?? '')) continue;
      const fill = attr(attrs, 'fill') ?? '#000000';
      if (m[1] === 'rect') {
        const n = (k: string) => Number(attr(attrs, k) ?? 0);
        this.fill(n('x') + dx, n('y') + dy, n('width'), n('height'), fill);
      } else {
        for (const r of (attr(attrs, 'd') ?? '').matchAll(/M(-?[\d.]+) (-?[\d.]+)h(-?[\d.]+)v(-?[\d.]+)h-?[\d.]+z/g)) {
          this.fill(+r[1]! + dx, +r[2]! + dy, +r[3]!, +r[4]!, fill);
        }
      }
    }
  }

  /** Nearest-neighbour upscale to an exact size, encoded as an opaque PNG. */
  async toPng(outW: number, outH: number): Promise<Uint8Array<ArrayBuffer>> {
    const row = outW * 3 + 1;
    const raw = new Uint8Array(row * outH);
    for (let y = 0; y < outH; y++) {
      const sy = Math.min(this.height - 1, Math.floor((y * this.height) / outH));
      // raw[y * row] stays 0: filter type none
      for (let x = 0; x < outW; x++) {
        const sx = Math.min(this.width - 1, Math.floor((x * this.width) / outW));
        const i = (sy * this.width + sx) * 3;
        const o = y * row + 1 + x * 3;
        raw[o] = Math.round(this.data[i]!);
        raw[o + 1] = Math.round(this.data[i + 1]!);
        raw[o + 2] = Math.round(this.data[i + 2]!);
      }
    }
    const ihdr = new Uint8Array(13);
    const v = new DataView(ihdr.buffer);
    v.setUint32(0, outW);
    v.setUint32(4, outH);
    ihdr.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
    return concat([
      new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr),
      chunk('IDAT', await deflate(raw)),
      chunk('IEND', new Uint8Array(0)),
    ]);
  }
}

/** zlib-format deflate (what PNG IDAT expects) via the web-standard CompressionStream. */
async function deflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = CRC[(c ^ out[i]!) & 0xff]! ^ (c >>> 8);
  v.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}

// 5x7 pixel font, only the glyphs the social card uses.
const GLYPHS: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ' ': ['.....'],
};

/** Width in logical pixels of `text` at `scale` (6 px advance per glyph). */
export const textWidth = (text: string, scale = 1) => (text.length * 6 - 1) * scale;

export function drawText(bmp: Bitmap, text: string, x: number, y: number, fill: string, scale = 1): void {
  [...text.toUpperCase()].forEach((ch, i) => {
    const glyph = GLYPHS[ch];
    if (!glyph) throw new Error(`no glyph for "${ch}"`);
    glyph.forEach((row, j) =>
      [...row].forEach((p, k) => {
        if (p === '#') bmp.fill(x + (i * 6 + k) * scale, y + j * scale, scale, scale, fill);
      }),
    );
  });
}
