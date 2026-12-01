/**
 * Sweetie-16: 16-color retro palette for 90s-style pixel art.
 * Named colors as hex constants for easy reference.
 */

export const SWEETIE16 = {
  // Primary colors
  red: '#d62828',
  orange: '#f0a72a',
  yellow: '#ffd35e',
  green: '#57b52c',
  cyan: '#49d6ff',
  blue: '#2f56b8',
  magenta: '#8b3fc0',
  purple: '#5a2080',

  // Neutrals
  white: '#ffffff',
  gray: '#98a2b0',
  lightGray: '#d8e0ea',
  black: '#000000',

  // Dark variants (shading)
  darkRed: '#8e1a1a',
  darkOrange: '#c8a33a',
  darkGreen: '#2f6d18',
  darkBlue: '#1c3578',
  darkCyan: '#1f7fb8',
  darkPurple: '#5a2080',
  darkGray: '#5c6674',

  // Skin tones
  skin: '#e8b088',
  skinDark: '#b07a54',

  // Hair
  blonde: '#f2d060',
  blondeDark: '#c09a30',

  // Metal/steel
  steel: '#98a2b0',
  steelDark: '#5c6674',
  steelLight: '#d8e0ea',

  // Cape
  cape: '#b02828',
  capeDark: '#7a1616',
} as const;

export type PaletteColor = (typeof SWEETIE16)[keyof typeof SWEETIE16];

/** Shared value structure, with a distinct light and material identity per biome. */
export const STARFALL_ENVIRONMENTS = {
  causeway: {
    sky: 0x080b20, far: 0x111a35, near: 0x1b2c46,
    metal: 0x29465a, edge: 0x63c7c9, accent: 0xe0a55b, glow: 0x72e5d7,
  },
  starhold: {
    sky: 0x071a2d, far: 0x12324b, near: 0x1d4960,
    metal: 0x365b70, edge: 0x8bd8e8, accent: 0xf0b45d, glow: 0x5ee8ff,
  },
  hollowMoon: {
    sky: 0x10091d, far: 0x241333, near: 0x382044,
    metal: 0x503255, edge: 0xb38ac7, accent: 0xd89a67, glow: 0xc279e8,
  },
} as const;

export type EnvironmentKit = (typeof STARFALL_ENVIRONMENTS)[keyof typeof STARFALL_ENVIRONMENTS];

/** The Guardian diamond, interrupted by a diagonal void and one detached shard. */
export function drawFracturedStar(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  radius: number,
  color: number,
  alpha: number = 1,
): void {
  graphics.lineStyle(Math.max(1, Math.round(radius / 10)), color, alpha);
  graphics.beginPath();
  graphics.moveTo(x, y - radius);
  graphics.lineTo(x - radius, y);
  graphics.lineTo(x, y + radius);
  graphics.strokePath();
  graphics.beginPath();
  graphics.moveTo(x + radius * 0.28, y - radius * 0.72);
  graphics.lineTo(x + radius, y);
  graphics.lineTo(x + radius * 0.28, y + radius * 0.72);
  graphics.strokePath();
  graphics.fillStyle(color, alpha);
  graphics.fillTriangle(
    x + radius * 1.12, y - radius * 0.9,
    x + radius * 1.45, y - radius * 0.58,
    x + radius * 1.08, y - radius * 0.42,
  );
}

/**
 * Character-to-color mapping for bakeGrid.
 */
export type CharToColor = Record<string, PaletteColor>;

/** Convert hex color string to Phaser number. */
function toPhaserColor(hex: PaletteColor): number {
  // Parse hex string to number (format: #rrggbb)
  const hexStr = hex.replace('#', '');
  return parseInt(hexStr, 16);
}

/**
 * Bake a string-grid into a texture.
 * @param scene - Phaser scene to create texture in
 * @param key - Texture key name
 * @param grid - Array of strings, one per row. '.' = transparent
 * @param charToColor - Map from grid characters to hex colors
 * @param cellSize - Size of each cell in pixels (default 1)
 */
export function bakeGrid(
  scene: Phaser.Scene,
  key: string,
  grid: string[],
  charToColor: CharToColor,
  cellSize: number = 1,
): void {
  if (scene.textures.exists(key)) return;

  const graphics = scene.add.graphics();
  graphics.clear();

  const width = grid[0]?.length ?? 0;
  const height = grid.length;

  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const char = row[x];
      if (char !== '.') {
        const color = charToColor[char];
        if (color) {
          graphics.fillStyle(toPhaserColor(color));
          graphics.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
        }
      }
    }
  });

  graphics.generateTexture(key, width * cellSize, height * cellSize);
  graphics.destroy();
}