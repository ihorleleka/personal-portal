// Tiny build-time pixel canvas that emits compact SVG.
//
// Rects are collected per layer and merged into one <path> per
// (colour, class) pair, so thousands of "pixels" cost a few bytes each.
// Within one layer, same-key rects are drawn together, so callers start a new
// layer whenever later shapes must sit on top of earlier ones.

export type Rng = () => number;

/** Deterministic Park–Miller RNG so every build draws the same world. */
export function rng(seed: number): Rng {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export const pick = <T>(r: Rng, items: readonly T[]): T => items[Math.floor(r() * items.length)]!;
export const int = (r: Rng, min: number, max: number) => min + Math.floor(r() * (max - min + 1));

class Layer {
  private paths = new Map<string, string[]>();
  private extra: string[] = [];

  rect(x: number, y: number, w: number, h: number, fill: string, cls = ''): this {
    if (w <= 0 || h <= 0) return this;
    const key = `${fill}|${cls}`;
    let list = this.paths.get(key);
    if (!list) this.paths.set(key, (list = []));
    list.push(`M${x} ${y}h${w}v${h}h${-w}z`);
    return this;
  }

  /** Single pixel. */
  px(x: number, y: number, fill: string, cls = ''): this {
    return this.rect(x, y, 1, 1, fill, cls);
  }

  /** Hollow rectangle outline of thickness t. */
  frame(x: number, y: number, w: number, h: number, fill: string, t = 1, cls = ''): this {
    return this.rect(x, y, w, t, fill, cls)
      .rect(x, y + h - t, w, t, fill, cls)
      .rect(x, y + t, t, h - 2 * t, fill, cls)
      .rect(x + w - t, y + t, t, h - 2 * t, fill, cls);
  }

  /** Raw SVG markup (gradients, <use>, glow circles) appended after the paths. */
  raw(svg: string): this {
    this.extra.push(svg);
    return this;
  }

  /**
   * Draws an ASCII sprite: each character maps to a colour in `palette`;
   * characters missing from the palette (e.g. '.') are transparent.
   */
  sprite(x: number, y: number, rows: readonly string[], palette: Record<string, string>, scale = 1, cls = ''): this {
    rows.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        const c = palette[ch];
        if (c) this.rect(x + i * scale, y + j * scale, scale, scale, c, cls);
      }),
    );
    return this;
  }

  toSvg(): string {
    let out = '';
    for (const [key, d] of this.paths) {
      const [fill, cls] = key.split('|');
      out += `<path fill="${fill}"${cls ? ` class="${cls}"` : ''} d="${d.join('')}"/>`;
    }
    return out + this.extra.join('');
  }
}

export class Pix {
  private layers: Layer[] = [];

  /** Starts a new z-layer; everything drawn on it sits above earlier layers. */
  layer(): Layer {
    const l = new Layer();
    this.layers.push(l);
    return l;
  }

  toSvg(): string {
    return this.layers.map((l) => l.toSvg()).join('');
  }
}

export type { Layer };
