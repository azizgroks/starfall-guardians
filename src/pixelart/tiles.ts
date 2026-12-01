/**
 * Procedural star-metal platform tiles using the established bakeGrid renderer.
 */

import { bakeGrid, SWEETIE16, type CharToColor } from './palette';
import type { Scene } from 'phaser';

const TILE_SIZE = 16;

export type TileVariant =
  | 'grass_top' | 'dirt_fill' | 'stone_top' | 'stone_fill'
  | 'grass_left_edge' | 'grass_right_edge' | 'grass_corner_tl' | 'grass_corner_tr'
  | 'grass_corner_bl' | 'grass_corner_br'
  | 'stone_left_edge' | 'stone_right_edge' | 'stone_corner_tl' | 'stone_corner_tr'
  | 'stone_corner_bl' | 'stone_corner_br'
  | 'shadow_strip';

// Cyan starlight growth, violet meteoric substrate, and blue-black star-metal.
const GRASS_CHAR_TO_COLOR: CharToColor = {
  g: SWEETIE16.cyan,
  d: SWEETIE16.darkCyan,
  '.': SWEETIE16.white,
};

const DIRT_CHAR_TO_COLOR: CharToColor = {
  b: SWEETIE16.purple,
  d: SWEETIE16.darkPurple,
  s: SWEETIE16.darkBlue,
  '.': SWEETIE16.white,
};

const STONE_CHAR_TO_COLOR: CharToColor = {
  l: SWEETIE16.steelLight,
  d: SWEETIE16.steel,
  s: SWEETIE16.darkBlue,
  '.': SWEETIE16.white,
};

const SHADOW_CHAR_TO_COLOR: CharToColor = {
  s: SWEETIE16.black,
  '.': SWEETIE16.white,
};

// Preserve every established canvas and occupied footprint; only surface pixels change.
function tileGrid(emptyRows: number, top: string, middle: string, bottom = middle): string[] {
  return [...Array<string>(emptyRows).fill('................'), top, middle, bottom];
}

const GRASS_TOP_GRID = tileGrid(7,
  '........ggdgdg....',
  '........dgddgddd...',
  '........gdddgddg...',
);
const DIRT_FILL_GRID = tileGrid(7,
  '........bdsddbds..',
  '........dbbsddbs..',
  '........sdbddbsd..',
);
const STONE_TOP_GRID = tileGrid(7,
  '........lddllsdl...',
  '........dslddlsd...',
  '........sddslddl...',
);
const STONE_FILL_GRID = tileGrid(7,
  '........lssldslss.',
  '........slsdsslsl.',
  '........dsslslsds.',
);

const GRASS_LEFT_EDGE_GRID = tileGrid(7,
  '........gddgddd..',
  '........gdgddgd..',
  '........gdddgdd..',
);
const GRASS_RIGHT_EDGE_GRID = tileGrid(7,
  '........dddgddg..',
  '........gddgddg..',
  '........ddgdddg..',
);
const GRASS_CORNER_TL_GRID = tileGrid(7,
  '........ggddgdd.',
  '........gdgddgd.',
  '........gdddgdd.',
);
const GRASS_CORNER_TR_GRID = tileGrid(7,
  '........dddgddg.',
  '........gddgddg.',
  '........ddgdddg.',
);
const GRASS_CORNER_BL_GRID = tileGrid(6,
  '........gddgddd..',
  '........gdgddgd..',
  '........gdddgdd..',
);
const GRASS_CORNER_BR_GRID = tileGrid(6,
  '........dddgddg..',
  '........gddgddg..',
  '........ddgdddg..',
);

const STONE_LEFT_EDGE_GRID = tileGrid(7,
  '........lsdslss..',
  '........lssldss..',
  '........ldsssls..',
);
const STONE_RIGHT_EDGE_GRID = tileGrid(7,
  '........ssdssdl..',
  '........slsdssl..',
  '........sdssldl..',
);
const STONE_CORNER_TL_GRID = tileGrid(7,
  '........llsdssss.',
  '........lsdsldss.',
  '........ldssslss.',
);
const STONE_CORNER_TR_GRID = tileGrid(7,
  '........ssdssdl.',
  '........slsssdl.',
  '........sdsssll.',
);
const STONE_CORNER_BL_GRID = tileGrid(6,
  '........lsdslss..',
  '........lssldss..',
  '........ldsssls..',
);
const STONE_CORNER_BR_GRID = tileGrid(6,
  '........ssdssdl..',
  '........slsdssl..',
  '........sdssldl..',
);

const SHADOW_STRIP_GRID = [
  'ssssssssssssssss',
  'ssssssssssssssss',
  'ssssssssssssssss',
  'ssssssssssssssss',
];

const TILE_GRIDS: Record<TileVariant, { grid: string[], colorMap: CharToColor }> = {
  grass_top: { grid: GRASS_TOP_GRID, colorMap: GRASS_CHAR_TO_COLOR },
  dirt_fill: { grid: DIRT_FILL_GRID, colorMap: DIRT_CHAR_TO_COLOR },
  stone_top: { grid: STONE_TOP_GRID, colorMap: STONE_CHAR_TO_COLOR },
  stone_fill: { grid: STONE_FILL_GRID, colorMap: STONE_CHAR_TO_COLOR },
  grass_left_edge: { grid: GRASS_LEFT_EDGE_GRID, colorMap: GRASS_CHAR_TO_COLOR },
  grass_right_edge: { grid: GRASS_RIGHT_EDGE_GRID, colorMap: GRASS_CHAR_TO_COLOR },
  grass_corner_tl: { grid: GRASS_CORNER_TL_GRID, colorMap: GRASS_CHAR_TO_COLOR },
  grass_corner_tr: { grid: GRASS_CORNER_TR_GRID, colorMap: GRASS_CHAR_TO_COLOR },
  grass_corner_bl: { grid: GRASS_CORNER_BL_GRID, colorMap: GRASS_CHAR_TO_COLOR },
  grass_corner_br: { grid: GRASS_CORNER_BR_GRID, colorMap: GRASS_CHAR_TO_COLOR },
  stone_left_edge: { grid: STONE_LEFT_EDGE_GRID, colorMap: STONE_CHAR_TO_COLOR },
  stone_right_edge: { grid: STONE_RIGHT_EDGE_GRID, colorMap: STONE_CHAR_TO_COLOR },
  stone_corner_tl: { grid: STONE_CORNER_TL_GRID, colorMap: STONE_CHAR_TO_COLOR },
  stone_corner_tr: { grid: STONE_CORNER_TR_GRID, colorMap: STONE_CHAR_TO_COLOR },
  stone_corner_bl: { grid: STONE_CORNER_BL_GRID, colorMap: STONE_CHAR_TO_COLOR },
  stone_corner_br: { grid: STONE_CORNER_BR_GRID, colorMap: STONE_CHAR_TO_COLOR },
  shadow_strip: { grid: SHADOW_STRIP_GRID, colorMap: SHADOW_CHAR_TO_COLOR },
};

/** Get the texture key for a tile variant. */
export function tileKey(variant: TileVariant): string {
  return `tile_${variant}`;
}

/** Generate all platform tile textures in the given scene. */
export function generateTileTextures(scene: Scene): void {
  for (const [variant, { grid, colorMap }] of Object.entries(TILE_GRIDS)) {
    bakeGrid(scene, tileKey(variant as TileVariant), grid, colorMap, TILE_SIZE);
  }
}
