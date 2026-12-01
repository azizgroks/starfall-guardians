/**
 * PixelPainter - tiny software rasteriser used to draw every sprite in the game.
 *
 * The whole game ships with ZERO external image files: each character, prop and
 * effect is painted here, pixel by pixel, and baked into a canvas texture at
 * boot time. This keeps the 90s arcade look (hard edges, limited palette,
 * one-pixel outlines) while only using the HTML5 canvas API.
 *
 * Usage:
 *   const p = new PixelPainter(16, 22);
 *   p.rect(4, 2, 8, 7, '#d62828');
 *   p.outline('#08080f');
 *   createTextureFromPainter(scene, 'hero', p);
 */

export type PixelColor = string;

export class PixelPainter {
  public readonly width: number;
  public readonly height: number;

  /** Row-major pixel grid. Empty string means "transparent". */
  private pixels: PixelColor[][];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.pixels = [];
    for (let y = 0; y < height; y++) {
      const row: PixelColor[] = new Array(width).fill('');
      this.pixels.push(row);
    }
  }

  /** Paint a single pixel (out of bounds writes are ignored). */
  set(x: number, y: number, color: PixelColor): void {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || py < 0 || px >= this.width || py >= this.height) return;
    this.pixels[py][px] = color;
  }

  /** Read a pixel (empty string when transparent). */
  get(x: number, y: number): PixelColor {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return '';
    return this.pixels[y][x];
  }

  /** Filled rectangle. */
  rect(x: number, y: number, w: number, h: number, color: PixelColor): void {
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        this.set(px, py, color);
      }
    }
  }

  /** Horizontal line. */
  hline(x: number, y: number, length: number, color: PixelColor): void {
    for (let px = x; px < x + length; px++) this.set(px, y, color);
  }

  /** Vertical line. */
  vline(x: number, y: number, length: number, color: PixelColor): void {
    for (let py = y; py < y + length; py++) this.set(x, py, color);
  }

  /** Filled circle (midpoint style, good enough for chunky arcade art). */
  circle(cx: number, cy: number, radius: number, color: PixelColor): void {
    const r2 = radius * radius;
    for (let py = Math.floor(cy - radius); py <= Math.ceil(cy + radius); py++) {
      for (let px = Math.floor(cx - radius); px <= Math.ceil(cx + radius); px++) {
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy <= r2) this.set(px, py, color);
      }
    }
  }

  /** Filled ellipse. */
  ellipse(cx: number, cy: number, rx: number, ry: number, color: PixelColor): void {
    for (let py = Math.floor(cy - ry); py <= Math.ceil(cy + ry); py++) {
      for (let px = Math.floor(cx - rx); px <= Math.ceil(cx + rx); px++) {
        const dx = (px - cx) / Math.max(rx, 0.001);
        const dy = (py - cy) / Math.max(ry, 0.001);
        if (dx * dx + dy * dy <= 1) this.set(px, py, color);
      }
    }
  }

  /**
   * Add a one-pixel dark outline around every painted shape - the signature
   * look of 90s arcade sprites. Existing pixels are never overwritten.
   */
  outline(color: PixelColor = '#08080f'): void {
    const snapshot = this.pixels.map((row) => row.slice());
    const isPainted = (x: number, y: number): boolean => {
      if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
      return snapshot[y][x] !== '';
    };

    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (snapshot[y][x] !== '') continue;
        if (
          isPainted(x - 1, y) ||
          isPainted(x + 1, y) ||
          isPainted(x, y - 1) ||
          isPainted(x, y + 1)
        ) {
          this.pixels[y][x] = color;
        }
      }
    }
  }

  /** Remove the outline again (used when a sprite must blend into a shape). */
  stripOutline(color: PixelColor): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.pixels[y][x] === color) this.pixels[y][x] = '';
      }
    }
  }

  /** Visit every painted pixel. */
  forEachPixel(callback: (x: number, y: number, color: PixelColor) => void): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const color = this.pixels[y][x];
        if (color !== '') callback(x, y, color);
      }
    }
  }
}
