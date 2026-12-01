/**
 * characterArt - original procedural sprite artwork for STARFALL GUARDIANS.
 *
 * Style brief: hard-edged retro pixel art with fractured-star details.
 *  - Limited, saturated palette (no gradients, no anti-aliasing)
 *  - Distinct silhouettes, heavy dark outlines
 *  - Purpose-built equipment and pose-specific contacts
 *
 * Uses Sweetie-16 palette for authentic 16-color retro style.
 */

import { bakeGrid, SWEETIE16, type CharToColor } from './palette';
import { PixelPainter, type PixelColor } from './PixelPainter';
import * as Phaser from 'phaser';

/** Shared palette. */
export const PAL = {
  outline: SWEETIE16.black,
  ironRed: SWEETIE16.red,
  ironRedDark: '#8e1a1a',
  gold: SWEETIE16.orange,
  goldLight: SWEETIE16.yellow,
  arc: SWEETIE16.cyan,
  arcDark: SWEETIE16.darkCyan,
  skin: SWEETIE16.skin,
  skinDark: SWEETIE16.skinDark,
  blonde: SWEETIE16.blonde,
  blondeDark: SWEETIE16.blondeDark,
  cape: SWEETIE16.magenta,
  capeDark: '#7a1616',
  blue: SWEETIE16.blue,
  blueDark: SWEETIE16.darkBlue,
  green: SWEETIE16.green,
  greenDark: SWEETIE16.darkGreen,
  greenDeep: '#1d4410',
  warden: '#8d7d72',
  wardenDark: '#514b58',
  wardenDeep: '#282c3a',
  wardenLight: '#c5b9a8',
  purple: SWEETIE16.purple,
  purpleDark: SWEETIE16.darkPurple,
  steel: SWEETIE16.gray,
  steelDark: SWEETIE16.darkGray,
  steelLight: SWEETIE16.lightGray,
  olive: '#5a6642',
  oliveDark: '#39422a',
  alien: '#7f93b4',
  alienDark: '#46587a',
  bone: '#d8d2c0',
  gold3: '#c8a33a',
  yellow: SWEETIE16.yellow,
  hostDeep: '#171a2d',
  host: '#303852',
  hostLight: '#697b98',
  hostCore: '#f0627b',
  hostHot: '#ffd166',
} as const;

export interface HeroPose {
  /** Vertical bob of the upper body (0 or 1 px). */
  bob?: number;
  /** Walk cycle phase 0-3. */
  legPhase?: number;
  /** Attack pose: the weapon arm is thrust forward. */
  attack?: boolean;
  /** Attack phase: 0=windup, 1=swing, 2=hit (clear hit frame). */
  attackPhase?: number;
  /** Extra vertical squash used for hurt / crouch frames. */
  crouch?: number;
}

export interface EnemyPose {
  bob?: number;
  legPhase?: number;
  /** 0=anticipation, 1=active, 2=recovery, 3=guard break. */
  attackPhase?: number;
}

/** Split diamond plus detached shard; readable without relying on hue. */
function paintFracturedStar(p: PixelPainter, x: number, y: number, color: PixelColor): void {
  const pixels = [
    [2, 0], [1, 1], [3, 1], [0, 2], [1, 2], [3, 2], [4, 2],
    [1, 3], [2, 3], [4, 4],
  ];
  pixels.forEach(([dx, dy]) => p.set(x + dx, y + dy, color));
}

function paintArcEmblem(p: PixelPainter, x: number, y: number): void {
  paintFracturedStar(p, x, y, PAL.arc);
  p.set(x + 2, y - 1, PAL.steelLight);
  p.set(x + 5, y + 1, PAL.arc);
}

function paintTempestEmblem(p: PixelPainter, x: number, y: number): void {
  paintFracturedStar(p, x, y, PAL.goldLight);
  p.rect(x - 2, y + 1, 2, 1, PAL.gold);
  p.rect(x + 5, y + 3, 2, 1, PAL.gold);
}

function paintBulwarkEmblem(p: PixelPainter, x: number, y: number): void {
  paintFracturedStar(p, x, y, PAL.wardenLight);
  p.rect(x - 1, y, 1, 4, PAL.steelLight);
  p.rect(x + 5, y + 1, 1, 3, PAL.steelLight);
}

/** Original-authorship coverage for every procedural gameplay and portrait frame. */
export const GUARDIAN_ART_PROVENANCE = {
  arc: {
    generator: 'paintArc',
    portraitGenerator: 'paintArcPortrait',
    frames: 'every shipped HeroPose combination and portrait',
    origin: 'Original swept survey hood, split-star compass, and forearm prism lance; no source pixels or traced contours.',
  },
  tempest: {
    generator: 'paintTempest',
    portraitGenerator: 'paintTempestPortrait',
    frames: 'every shipped HeroPose combination and portrait',
    origin: 'Original crescent collar, forked comet mantle, gale bracers, and curved pressure-wave casting; no source pixels or traced contours.',
  },
  bulwark: {
    generator: 'paintBulwark',
    portraitGenerator: 'paintBulwarkPortrait',
    frames: 'every shipped HeroPose combination and portrait',
    origin: 'Original enclosed warden helm, asymmetric tower shield, and rectangular seismic ram; no source pixels or traced contours.',
  },
  reference: 'Buch sheet consulted only for animation ordering and contact timing, never for character art.',
} as const;

/* -------------------------------------------------------------------------- */
/* HEROES                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * ARC - 32x32. A narrow star surveyor with a swept hood and forearm prism lance.
 */
export function paintArc(pose: HeroPose = {}): PixelPainter {
  const p = new PixelPainter(32, 32);
  const bob = pose.bob ?? 0;
  const phase = (pose.legPhase ?? 0) % 4;
  const step = phase === 1 || phase === 2 ? 2 : 0;
  const other = phase === 3 || pose.legPhase === 0 ? 2 : 0;

  // Keep the established boot anchors and alternating two-pixel contacts.
  p.rect(11, 26 - step, 5, 6 - step, PAL.blueDark);
  p.rect(17, 26 - other, 5, 6 - other, PAL.blueDark);
  p.rect(12, 26 - step, 2, 4 - step, PAL.steel);
  p.rect(18, 26 - other, 2, 4 - other, PAL.steel);
  p.rect(10, 29 - step, 6, 3, PAL.arcDark);
  p.rect(17, 29 - other, 6, 3, PAL.arcDark);
  p.rect(13, 29 - step, 3, 1, PAL.steelLight);
  p.rect(20, 29 - other, 3, 1, PAL.steelLight);

  // A tapered flight suit with one raised pauldron and a compass-star clasp.
  p.rect(12, 23, 9, 4, PAL.blueDark);
  p.rect(14, 23, 5, 2, PAL.steelDark);
  p.rect(11, 15 + bob, 10, 9, PAL.blueDark);
  p.rect(12, 15 + bob, 8, 7, PAL.steelDark);
  p.rect(10, 16 + bob, 2, 5, PAL.arcDark);
  p.rect(21, 15 + bob, 3, 3, PAL.steel);
  p.rect(12, 16 + bob, 3, 2, PAL.blue);
  p.rect(17, 16 + bob, 3, 2, PAL.blueDark);
  p.rect(13, 17 + bob, 7, 6, PAL.blueDark);
  paintArcEmblem(p, 14, 17 + bob);
  p.rect(13, 22 + bob, 6, 1, PAL.arcDark);
  p.rect(14, 13 + bob, 4, 2, PAL.steelDark);

  // Open lower face and a long rear-swept antenna avoid an armored faceplate.
  p.rect(11, 3 + bob, 2, 7, PAL.blueDark);
  p.rect(12, 1 + bob, 4, 2, PAL.steelDark);
  p.rect(13, 3 + bob, 7, 4, PAL.steelDark);
  p.rect(12, 5 + bob, 8, 8, PAL.blueDark);
  p.rect(13, 6 + bob, 7, 3, PAL.steelDark);
  p.rect(14, 7 + bob, 6, 1, PAL.arc);
  p.rect(14, 9 + bob, 5, 3, PAL.skin);
  p.rect(14, 11 + bob, 5, 1, PAL.skinDark);
  p.rect(18, 12 + bob, 2, 2, PAL.steelDark);

  // The off hand carries a three-vane navigation finsat.
  p.rect(8, 16 + bob, 3, 7, PAL.steelDark);
  p.rect(8, 22 + bob, 3, 3, PAL.blueDark);
  p.rect(7, 15 + bob, 1, 4, PAL.steel);
  p.rect(9, 14 + bob, 3, 2, PAL.arcDark);
  p.rect(21, 14 + bob, 3, 2, PAL.steel);
  if (pose.attack) {
    const attackPhase = pose.attackPhase ?? 0;
    if (attackPhase === 0) {
      p.rect(21, 16 + bob, 4, 7, PAL.steelDark);
      p.rect(22, 21 + bob, 4, 4, PAL.blueDark);
      p.rect(24, 23 + bob, 3, 2, PAL.arcDark);
      p.set(27, 24 + bob, PAL.steelLight);
    } else if (attackPhase === 1) {
      p.rect(20, 17 + bob, 6, 5, PAL.steelDark);
      p.rect(24, 17 + bob, 4, 6, PAL.blueDark);
      p.rect(26, 18 + bob, 3, 4, PAL.arcDark);
      p.rect(29, 19 + bob, 2, 2, PAL.steelLight);
    } else {
      p.rect(20, 17 + bob, 6, 5, PAL.steelDark);
      p.rect(24, 17 + bob, 4, 6, PAL.blueDark);
      p.rect(26, 18 + bob, 3, 4, PAL.arcDark);
      p.rect(29, 18 + bob, 2, 4, PAL.steelLight);
      p.rect(30, 19 + bob, 2, 2, PAL.arc);
    }
  } else {
    p.rect(22, 16 + bob, 3, 8, PAL.steelDark);
    p.rect(22, 21 + bob, 4, 5, PAL.blueDark);
    p.rect(25, 22 + bob, 2, 3, PAL.arcDark);
    p.set(27, 23 + bob, PAL.steelLight);
  }

  p.outline(PAL.outline);
  return p;
}

/**
 * TEMPEST - 32x32. Crescent collar, forked comet mantle, and gale bracers.
 */
export function paintTempest(pose: HeroPose = {}): PixelPainter {
  const p = new PixelPainter(32, 32);
  const bob = pose.bob ?? 0;
  const phase = (pose.legPhase ?? 0) % 4;
  const step = phase === 1 || phase === 2 ? 2 : 0;
  const other = phase === 3 || pose.legPhase === 0 ? 2 : 0;
  const flutter = phase === 1 || phase === 2 ? 1 : 0;

  // Two separated mantle tails flutter out of phase with the established feet.
  p.rect(10, 12 + bob, 12, 3, PAL.purpleDark);
  p.rect(8, 14 + bob, 15, 11, PAL.purpleDark);
  p.rect(6, 17 + bob, 14, 9, PAL.purple);
  p.rect(4 - flutter, 20 + bob, 12, 6, PAL.purpleDark);
  p.rect(3 - flutter, 25 + bob, 6, 4, PAL.purpleDark);
  p.rect(7, 26 + bob, 5, 4, PAL.purple);
  p.rect(18, 20 + bob, 7, 7, PAL.purpleDark);
  p.rect(21, 25 + bob, 4, 4, PAL.purple);
  p.rect(5 - flutter, 21 + bob, 2, 5, PAL.gold3);
  p.rect(4 - flutter, 26 + bob, 2, 2, PAL.goldLight);
  p.rect(8, 27 + bob, 3, 2, PAL.gold3);

  // Soft boots keep their original contacts beneath the split robe.
  p.rect(12, 26 - step, 4, 6 - step, PAL.purpleDark);
  p.rect(18, 26 - other, 4, 6 - other, PAL.purpleDark);
  p.rect(11, 29 - step, 5, 3, PAL.purpleDark);
  p.rect(18, 29 - other, 5, 3, PAL.purpleDark);
  p.rect(11, 29 - step, 4, 1, PAL.gold3);
  p.rect(19, 29 - other, 4, 1, PAL.gold3);

  p.rect(11, 15 + bob, 11, 10, PAL.purpleDark);
  p.rect(13, 16 + bob, 7, 8, PAL.purple);
  p.rect(14, 17 + bob, 5, 5, PAL.purpleDark);
  paintTempestEmblem(p, 15, 17 + bob);
  p.rect(12, 23 + bob, 10, 2, PAL.steelDark);
  p.rect(16, 23 + bob, 2, 2, PAL.gold3);

  // An open crescent collar surrounds a narrow, shadowed veil.
  p.rect(9, 3 + bob, 2, 4, PAL.gold3);
  p.rect(8, 6 + bob, 2, 7, PAL.purpleDark);
  p.rect(10, 2 + bob, 4, 2, PAL.purple);
  p.rect(19, 3 + bob, 2, 4, PAL.gold3);
  p.rect(22, 6 + bob, 2, 7, PAL.purpleDark);
  p.rect(11, 4 + bob, 10, 9, PAL.purpleDark);
  p.rect(12, 5 + bob, 8, 8, PAL.outline);
  p.rect(13, 6 + bob, 6, 5, PAL.purpleDark);
  p.rect(14, 8 + bob, 1, 1, PAL.goldLight);
  p.rect(18, 8 + bob, 1, 1, PAL.goldLight);
  p.rect(15, 11 + bob, 4, 1, PAL.steelDark);
  p.rect(9, 13 + bob, 14, 3, PAL.purple);
  p.rect(11, 14 + bob, 10, 2, PAL.purpleDark);
  p.rect(9, 12 + bob, 3, 1, PAL.gold3);
  p.rect(20, 12 + bob, 3, 1, PAL.gold3);

  // Square gale bracers shape curved pressure fronts, never lightning bolts.
  p.rect(8, 16 + bob, 4, 7, PAL.purple);
  p.rect(7, 21 + bob, 4, 3, PAL.purpleDark);
  p.rect(7, 22 + bob, 1, 3, PAL.gold3);
  p.rect(10, 22 + bob, 1, 3, PAL.gold3);
  if (pose.attack) {
    const attackPhase = pose.attackPhase ?? 0;
    if (attackPhase === 0) {
      p.rect(20, 16 + bob, 4, 7, PAL.purple);
      p.rect(21, 21 + bob, 4, 4, PAL.purpleDark);
      p.rect(22, 21 + bob, 1, 3, PAL.goldLight);
      p.rect(24, 21 + bob, 1, 3, PAL.goldLight);
    } else if (attackPhase === 1) {
      p.rect(20, 13 + bob, 4, 8, PAL.purple);
      p.rect(22, 10 + bob, 4, 5, PAL.purpleDark);
      p.rect(23, 9 + bob, 1, 4, PAL.gold3);
      p.rect(25, 9 + bob, 1, 4, PAL.gold3);
      p.rect(25, 7 + bob, 2, 1, PAL.goldLight);
      p.rect(27, 8 + bob, 1, 2, PAL.goldLight);
      p.rect(26, 11 + bob, 2, 1, PAL.goldLight);
    } else {
      p.rect(20, 17 + bob, 6, 5, PAL.purple);
      p.rect(24, 17 + bob, 4, 5, PAL.purpleDark);
      p.rect(25, 17 + bob, 1, 4, PAL.gold3);
      p.rect(27, 17 + bob, 1, 4, PAL.gold3);
      p.rect(28, 14 + bob, 2, 1, PAL.goldLight);
      p.rect(27, 15 + bob, 1, 2, PAL.goldLight);
      p.rect(27, 19 + bob, 1, 2, PAL.goldLight);
      p.rect(28, 21 + bob, 2, 1, PAL.goldLight);
      p.rect(30, 15 + bob, 1, 2, PAL.gold3);
      p.rect(31, 17 + bob, 1, 3, PAL.goldLight);
      p.rect(30, 20 + bob, 1, 1, PAL.gold3);
    }
  } else {
    p.rect(21, 16 + bob, 4, 7, PAL.purple);
    p.rect(22, 21 + bob, 4, 4, PAL.purpleDark);
    p.rect(22, 22 + bob, 1, 3, PAL.gold3);
    p.rect(25, 22 + bob, 1, 3, PAL.gold3);
  }

  p.outline(PAL.outline);
  return p;
}

/**
 * BULWARK - 32x32. Enclosed warden armor with a tower shield and seismic ram.
 */
export function paintBulwark(pose: HeroPose = {}): PixelPainter {
  const p = new PixelPainter(32, 32);
  const bob = pose.bob ?? 0;
  const phase = (pose.legPhase ?? 0) % 4;
  const step = phase === 1 || phase === 2 ? 2 : 0;
  const other = phase === 3 || pose.legPhase === 0 ? 2 : 0;

  // Broad, fully plated boots retain the original heavy two-pixel contacts.
  p.rect(9, 26 - step, 7, 6 - step, PAL.wardenDark);
  p.rect(18, 26 - other, 7, 6 - other, PAL.wardenDark);
  p.rect(10, 26 - step, 4, 3, PAL.warden);
  p.rect(19, 26 - other, 4, 3, PAL.warden);
  p.rect(8, 29 - step, 8, 3, PAL.wardenDeep);
  p.rect(18, 29 - other, 8, 3, PAL.wardenDeep);
  p.rect(8, 29 - step, 5, 1, PAL.steelLight);
  p.rect(21, 29 - other, 5, 1, PAL.steelLight);

  // Overlapping star-metal plates replace exposed skin, shorts, and bare fists.
  p.rect(9, 23, 16, 5, PAL.wardenDeep);
  p.rect(10, 23, 14, 2, PAL.steelDark);
  p.rect(14, 23, 5, 3, PAL.wardenLight);
  p.rect(15, 24, 3, 2, PAL.wardenDark);
  p.rect(7, 14 + bob, 19, 11, PAL.wardenDeep);
  p.rect(9, 14 + bob, 15, 10, PAL.wardenDark);
  p.rect(11, 15 + bob, 11, 8, PAL.warden);
  p.rect(10, 15 + bob, 6, 4, PAL.wardenLight);
  p.rect(17, 15 + bob, 6, 4, PAL.wardenDark);
  p.rect(11, 15 + bob, 5, 1, PAL.steelLight);
  p.rect(15, 17 + bob, 3, 6, PAL.wardenDeep);
  p.rect(10, 20 + bob, 13, 2, PAL.wardenDark);
  p.rect(12, 22 + bob, 9, 2, PAL.wardenDeep);
  paintBulwarkEmblem(p, 15, 17 + bob);

  // A slit visor is recessed between an asymmetric pair of square pauldrons.
  p.rect(12, 5 + bob, 9, 8, PAL.wardenDeep);
  p.rect(13, 4 + bob, 7, 2, PAL.wardenDark);
  p.rect(13, 6 + bob, 7, 6, PAL.warden);
  p.rect(12, 6 + bob, 9, 2, PAL.wardenDeep);
  p.rect(14, 8 + bob, 6, 1, PAL.steelLight);
  p.rect(14, 10 + bob, 6, 2, PAL.wardenDeep);
  p.rect(5, 12 + bob, 5, 2, PAL.warden);
  p.rect(4, 13 + bob, 7, 8, PAL.wardenDeep);
  p.rect(5, 13 + bob, 6, 5, PAL.wardenDark);
  p.rect(6, 14 + bob, 5, 3, PAL.wardenLight);
  p.rect(24, 12 + bob, 5, 2, PAL.warden);
  p.rect(23, 13 + bob, 7, 8, PAL.wardenDeep);
  p.rect(23, 13 + bob, 6, 4, PAL.wardenDark);
  p.rect(23, 14 + bob, 5, 2, PAL.warden);

  // The off-hand tower shield has a clipped foot and a bright vertical brace.
  p.rect(4, 18 + bob, 6, 7, PAL.wardenDark);
  p.rect(3, 17 + bob, 5, 2, PAL.wardenDeep);
  p.rect(2, 19 + bob, 7, 7, PAL.wardenDeep);
  p.rect(1, 21 + bob, 9, 4, PAL.wardenDeep);
  p.rect(3, 26 + bob, 5, 3, PAL.wardenDeep);
  p.rect(3, 19 + bob, 5, 7, PAL.warden);
  p.rect(2, 21 + bob, 2, 4, PAL.wardenLight);
  p.rect(5, 18 + bob, 1, 10, PAL.steelLight);
  if (pose.attack) {
    const attackPhase = pose.attackPhase ?? 0;
    if (attackPhase === 0) {
      p.rect(23, 19 + bob, 6, 6, PAL.wardenDark);
      p.rect(23, 23 + bob, 7, 6, PAL.warden);
      p.rect(25, 24 + bob, 5, 4, PAL.wardenDeep);
      p.rect(29, 23 + bob, 2, 6, PAL.steelLight);
    } else if (attackPhase === 1) {
      p.rect(22, 14 + bob, 7, 8, PAL.wardenDark);
      p.rect(23, 10 + bob, 7, 7, PAL.warden);
      p.rect(24, 12 + bob, 5, 3, PAL.wardenDeep);
      p.rect(23, 9 + bob, 7, 2, PAL.steelLight);
      p.rect(29, 10 + bob, 2, 7, PAL.steelDark);
    } else {
      p.rect(22, 18 + bob, 6, 7, PAL.wardenDark);
      p.rect(25, 17 + bob, 5, 8, PAL.warden);
      p.rect(26, 19 + bob, 4, 4, PAL.wardenDeep);
      p.rect(29, 16 + bob, 3, 10, PAL.steelDark);
      p.rect(30, 17 + bob, 2, 8, PAL.steelLight);
    }
  } else {
    p.rect(23, 20 + bob, 6, 5, PAL.wardenDark);
    p.rect(23, 22 + bob, 7, 7, PAL.warden);
    p.rect(25, 24 + bob, 5, 4, PAL.wardenDeep);
    p.rect(29, 22 + bob, 2, 7, PAL.steelLight);
  }

  p.outline(PAL.outline);
  return p;
}

/** ARC portrait - 24x24 bust with the same swept hood and prism compass. */
export function paintArcPortrait(): PixelPainter {
  const p = new PixelPainter(24, 24);
  p.rect(4, 19, 17, 5, PAL.blueDark);
  p.rect(7, 16, 12, 8, PAL.steelDark);
  p.rect(5, 17, 4, 4, PAL.arcDark);
  p.rect(17, 16, 4, 4, PAL.steel);
  p.rect(7, 3, 2, 10, PAL.blueDark);
  p.rect(8, 1, 5, 2, PAL.steelDark);
  p.rect(9, 3, 8, 5, PAL.steelDark);
  p.rect(8, 6, 9, 10, PAL.blueDark);
  p.rect(10, 7, 7, 3, PAL.steelDark);
  p.rect(10, 8, 7, 1, PAL.arc);
  p.rect(10, 11, 6, 4, PAL.skin);
  p.rect(11, 14, 5, 1, PAL.skinDark);
  paintArcEmblem(p, 11, 17);
  p.rect(18, 19, 4, 4, PAL.arcDark);
  p.set(22, 20, PAL.steelLight);
  p.outline(PAL.outline);
  return p;
}

/** TEMPEST portrait - 24x24 bust with crescent collar and forked mantle. */
export function paintTempestPortrait(): PixelPainter {
  const p = new PixelPainter(24, 24);
  p.rect(5, 15, 15, 9, PAL.purpleDark);
  p.rect(2, 18, 8, 5, PAL.purple);
  p.rect(1, 21, 5, 3, PAL.purpleDark);
  p.rect(16, 18, 6, 6, PAL.purple);
  p.rect(4, 4, 2, 10, PAL.gold3);
  p.rect(5, 2, 4, 2, PAL.purple);
  p.rect(18, 4, 2, 10, PAL.gold3);
  p.rect(7, 4, 11, 12, PAL.purpleDark);
  p.rect(8, 5, 9, 10, PAL.outline);
  p.rect(10, 6, 5, 6, PAL.purpleDark);
  p.set(10, 8, PAL.goldLight);
  p.set(14, 8, PAL.goldLight);
  p.rect(10, 12, 5, 1, PAL.steelDark);
  p.rect(5, 14, 15, 3, PAL.purple);
  paintTempestEmblem(p, 10, 17);
  p.rect(3, 19, 1, 4, PAL.gold3);
  p.rect(20, 19, 1, 4, PAL.gold3);
  p.outline(PAL.outline);
  return p;
}

/** BULWARK portrait - 24x24 bust with enclosed helm and tower shield. */
export function paintBulwarkPortrait(): PixelPainter {
  const p = new PixelPainter(24, 24);
  p.rect(3, 16, 19, 8, PAL.wardenDeep);
  p.rect(6, 15, 14, 9, PAL.wardenDark);
  p.rect(8, 16, 10, 7, PAL.warden);
  p.rect(2, 14, 6, 6, PAL.wardenDark);
  p.rect(18, 14, 5, 6, PAL.warden);
  p.rect(8, 3, 9, 12, PAL.wardenDeep);
  p.rect(9, 2, 7, 3, PAL.wardenDark);
  p.rect(9, 5, 7, 8, PAL.warden);
  p.rect(8, 6, 9, 3, PAL.wardenDeep);
  p.rect(10, 7, 6, 1, PAL.steelLight);
  p.rect(10, 11, 6, 2, PAL.wardenDeep);
  paintBulwarkEmblem(p, 11, 17);
  p.rect(0, 13, 5, 10, PAL.wardenDeep);
  p.rect(1, 14, 4, 8, PAL.warden);
  p.rect(2, 14, 1, 9, PAL.steelLight);
  p.outline(PAL.outline);
  return p;
}

export type GuardianPortraitId = 'arc' | 'tempest' | 'bulwark';

const PORTRAIT_PAINTERS: Record<GuardianPortraitId, () => PixelPainter> = {
  arc: paintArcPortrait,
  tempest: paintTempestPortrait,
  bulwark: paintBulwarkPortrait,
};

export function paintGuardianPortrait(id: GuardianPortraitId): PixelPainter {
  return PORTRAIT_PAINTERS[id]();
}

/* -------------------------------------------------------------------------- */
/* ENEMIES                                                                    */
/* -------------------------------------------------------------------------- */

type ColorMap = Record<string, string>;
type HostPose = 'idle' | 'anticipation' | 'active' | 'recovery' | 'guardBreak';
type HostPoseGrids = Record<HostPose, string[]>;

const HOST_COLORS: ColorMap = {
  '.': PAL.outline,
  h: PAL.hostDeep,
  H: PAL.host,
  E: PAL.hostCore,
  X: PAL.hostHot,
  S: PAL.hostLight,
};

const SWARMER_GRIDS: HostPoseGrids = {
  idle: [
    '......hh......',
    '.....hHHh.....',
    '.....hEEh.....',
    '....hHHHHh....',
    '...hHHHHHHh...',
    '..hHHHhHHHHh..',
    '..hHHEHHHHHHX.',
    '..hHHEHHHHhXX.',
    '...hHHHHHh....',
    '....hHhHHh....',
    '....hHhHHh....',
    '...hHh.hHHh...',
    '...hHh..hHh...',
    '..hHh...hHh...',
    '..hHh....hHh..',
    '..hh......hh..',
    '................',
    '................',
  ],
  anticipation: [
    '......hh......',
    '.....hHHh.....',
    '.....hEEh.....',
    '....hHHHHh....',
    '...hHHHHHHhh..',
    '..hHHHhHHHHHHX',
    '..hHHEHHHHHHXX',
    '...hHHEHHHHh..',
    '...hHHHHHh....',
    '....hHhHHh....',
    '....hHhHHh....',
    '...hHh.hHHh...',
    '...hHh..hHh...',
    '..hHh...hHh...',
    '..hHh....hHh..',
    '..hh......hh..',
    '................',
    '................',
  ],
  active: [
    '......hh......',
    '.....hHHh.....',
    '.....hEEh.....',
    '....hHHHHh....',
    '...hHHHHHHh...',
    '.hHHHhHHHHHHX.',
    '.hHHEHHHHHHXX.',
    '..hHHEHHHHh...',
    '...hHHHHHh....',
    '....hHhHHh....',
    '....hHhHHh....',
    '...hHh.hHHh...',
    '...hHh..hHh...',
    '..hHh...hHh...',
    '..hHh....hHh..',
    '..hh......hh..',
    '................',
    '................',
  ],
  recovery: [
    '......hh......',
    '.....hHHh.....',
    '.....hEEh.....',
    '....hHHHHh....',
    '...hHHHHHHh...',
    '..hHHHHHHHh...',
    '..hHHEHHHh....',
    '..hHHEHHhX....',
    '...hHHHHhXX...',
    '....hHhHHh....',
    '....hHhHHh....',
    '...hHh.hHHh...',
    '...hHh..hHh...',
    '..hHh...hHh...',
    '..hHh....hHh..',
    '..hh......hh..',
    '................',
    '................',
  ],
  guardBreak: [
    '......hh......',
    '.....hHHh.....',
    '.....hEEh.....',
    '....hHHHHh....',
    '...hHHHHHHh...',
    '..hHHHHHHHh...',
    '..hHHEHHHh....',
    '..hHHEHHhX....',
    '...hHHHHhXX...',
    '....hHhHHh....',
    '....hHhHHh....',
    '...hHh.hHHh...',
    '...hHh..hHh...',
    '..hHh...hHh...',
    '..hHh....hHh..',
    '..hh......hh..',
    '................',
    '................',
  ],
};

const SENTINEL_GRIDS: HostPoseGrids = {
  idle: [
    '.....hh.......',
    '....hHHh......',
    '...hHHEHHh....',
    '..hHHHHHHh....',
    '.hHHHHHHHHhSS.',
    '.hHHEHHHHHhSSS',
    '.hHHEHHHHHhSSS',
    '..hHHHHHHHhSS.',
    '...hHHhHHHhS..',
    '..hHh..hHHh...',
    '..hh....hh....',
    '..............',
  ],
  anticipation: [
    '.....hh.......',
    '....hHHh......',
    '...hHHEHHh....',
    '..hHHHHHHhSS..',
    '.hHHHHHHHHhSSS',
    '.hHHEHHHHHhSSS',
    '.hHHEHHHHHhSSS',
    '..hHHHHHHHhSS.',
    '...hHHhHHHhS..',
    '..hHh..hHHh...',
    '..hh....hh....',
    '..............',
  ],
  active: [
    '....hh........',
    '...hHHh.......',
    '..hHHEHHh.....',
    '.hHHHHHHhSS...',
    'hHHHHHHHHhSSS.',
    'hHHEHHHHHhSSSS',
    'hHHEHHHHHhSSSS',
    '.hHHHHHHHhSS..',
    '..hHHhHHHhS...',
    '.hHh..hHHh....',
    '.hh....hh.....',
    '..............',
  ],
  recovery: [
    '.....hh.......',
    '....hHHh......',
    '...hHHEHHh....',
    '..hHHHHHHh....',
    '.hHHHHHHHHhS..',
    '.hHHEHHHHHhS..',
    '.hHHEHHHHHhSS.',
    '..hHHHHHHHhSS.',
    '...hHHhHHHhSS.',
    '..hHh..hHHh...',
    '..hh....hh....',
    '..............',
  ],
  guardBreak: [
    '.....hh.......',
    '....hHHh......',
    '...hHHEHHh....',
    '..hHHHHHHh....',
    '.hHHHHHHHHh...',
    '.hHHEHHHHHh.S.',
    '.hHHEHHHHHh...',
    '..hHHHHHHHhS..',
    '...hHHhHHHh...',
    '..hHh..hHHh.S.',
    '..hh....hh....',
    '..............',
  ],
};

const RIPPER_GRIDS: HostPoseGrids = {
  idle: [
    '.....hh.....',
    '....hHHh....',
    '..h.hEEh.h..',
    '.hHhHHHHhHh.',
    'hHHhHEEHHhHH',
    '.hHHHHHHHHh.',
    '..hHHHHHHh..',
    '...hHHHHh...',
    '..h..hh..h..',
    '.h...hh...h.',
    '.....hh.....',
    '............',
  ],
  anticipation: [
    '.....hh.....',
    '....hHHh....',
    '....hEEh....',
    '...hHHHHh...',
    '..hHHEEHHh..',
    '..hHHHHHHh..',
    '...hHHHHh...',
    '....hHHh....',
    '.....hh.....',
    '.....hh.....',
    '......X.....',
    '............',
  ],
  active: [
    '.....hh.....',
    '....hHHh....',
    '...hHEEHh...',
    '..hHHHHHHh..',
    '.hHHHHHHHHh.',
    'hHHHHEEHHHHh',
    '..hHHHHHHh..',
    '....hHHh....',
    '.....hh.....',
    '......X.....',
    '.....X.X....',
    '............',
  ],
  recovery: [
    '.....hh.....',
    '....hHHh....',
    '..h.hEEh.h..',
    '.hHhHEEHhHh.',
    'hHHhHEEHHhHH',
    '.hHHHHHHHHh.',
    '..hHHEEHHh..',
    '...hHHHHh...',
    '..h..hh..h..',
    '.h...hh...h.',
    '.....XX.....',
    '............',
  ],
  guardBreak: [
    '.....hh.....',
    '....hHHh....',
    '..h.hEEh.h..',
    '.h..HEEH..h.',
    'h...HEEH...h',
    '.h.HHHHHH.h.',
    '..hHEEHHHh..',
    '...hHHHHh...',
    '..h..hh..h..',
    '.h...hh...h.',
    '.....XX.....',
    '............',
  ],
};

function hostGrid(grids: HostPoseGrids, attackPhase?: number): string[] {
  if (attackPhase === 0) return grids.anticipation;
  if (attackPhase === 1) return grids.active;
  if (attackPhase === 2) return grids.recovery;
  if (attackPhase === 3) return grids.guardBreak;
  return grids.idle;
}

function paintHostEclipse(p: PixelPainter, x: number, y: number): void {
  p.set(x + 1, y, PAL.hostLight);
  p.set(x, y + 1, PAL.hostCore);
  p.set(x + 2, y + 1, PAL.hostCore);
  p.set(x + 1, y + 2, PAL.hostHot);
  p.set(x + 3, y + 3, PAL.hostCore);
}

/** Bake state poses without replacing the established texture keys or animations. */
export function ensureStarfallEnemyArt(scene: Phaser.Scene): void {
  const sets = [
    ['swarmer', SWARMER_GRIDS],
    ['sentinel', SENTINEL_GRIDS],
    ['ripper', RIPPER_GRIDS],
  ] as const;
  for (const [prefix, grids] of sets) {
    const entries: [string, string[]][] = [
      [`${prefix}_idle_0`, grids.idle],
      [`${prefix}_anticipation`, grids.anticipation],
      [`${prefix}_active`, grids.active],
      [`${prefix}_recovery`, grids.recovery],
      [`${prefix}_guard_break`, grids.guardBreak],
    ];
    for (const [key, grid] of entries) {
      if (!scene.textures.exists(key)) bakeGrid(scene, key, grid, HOST_COLORS as CharToColor, 1);
    }
  }
}

export const STARLESS_HOST_ART_PROVENANCE = {
  faction: 'The Starless Host',
  motif: 'A broken inverted eclipse with a detached falling shard; obsidian planes and exposed ember cores.',
  suppressor: 'paintSwarmer and ensureStarfallEnemyArt: tall tripod stance, long forked lance, original hand-authored grids.',
  shield: 'paintDrone and ensureStarfallEnemyArt: low broad body, oversized forward slab, original hand-authored grids.',
  diver: 'paintRipper and ensureStarfallEnemyArt: serrated crescent wings folding into a needle, original hand-authored grids.',
  regent: 'paintTyrant, ensureTyrantArt, and paintTyrantPortrait: original hand-authored grids and PixelPainter geometry.',
  frames: 'Every idle, anticipation, active, recovery, guard-break, mirrored, and portrait output; no external pixels or traced contours.',
} as const;

/** STARLESS LANCER - 14x18. Tall tripod silhouette with a forked long rifle. */
export function paintSwarmer(sceneOrPose?: Phaser.Scene | EnemyPose, pose: EnemyPose = {}): PixelPainter {
  // Handle overloaded parameters: can be called as (scene, pose) or (pose) for backward compat
  let scene: Phaser.Scene | undefined;
  let bob = 0;
  let step = 0;
  let other = 0;
  let attackPhase: number | undefined;

  if (sceneOrPose instanceof Phaser.Scene) {
    scene = sceneOrPose;
    bob = pose.bob ?? 0;
    attackPhase = pose.attackPhase;
    const phase = (pose.legPhase ?? 0) % 4;
    step = phase === 1 || phase === 2 ? 1 : 0;
    other = phase === 3 || pose.legPhase === 0 ? 1 : 0;
  } else if (sceneOrPose === undefined || typeof sceneOrPose === 'object' && !('sys' in sceneOrPose)) {
    const enemyPose = sceneOrPose as EnemyPose | undefined;
    const finalPose = enemyPose ?? pose;
    bob = finalPose.bob ?? 0;
    attackPhase = finalPose.attackPhase;
    const phase = (finalPose.legPhase ?? 0) % 4;
    step = phase === 1 || phase === 2 ? 1 : 0;
    other = phase === 3 || finalPose.legPhase === 0 ? 1 : 0;
  }

  const colors = HOST_COLORS;
  const grid = hostGrid(SWARMER_GRIDS, attackPhase);
  if (scene) ensureStarfallEnemyArt(scene);

  const p = new PixelPainter(14, 18);

  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const char = row[x];
      if (char !== '.') {
        const color = colors[char];
        if (color) {
          p.set(x, y + bob, color as PixelColor);
        }
      }
    }
  }

  if (step) p.set(2, 14 + bob, PAL.hostLight);
  if (other) p.set(10, 14 + bob, PAL.hostLight);
  paintHostEclipse(p, 5, 6 + bob);

  p.outline(PAL.outline);
  return p;
}

/** STARLESS WARD - 14x12. Low broad body with an oversized forward slab. */
export function paintDrone(sceneOrPose?: Phaser.Scene | EnemyPose, pose: EnemyPose = {}): PixelPainter {
  let scene: Phaser.Scene | undefined;
  let bob = 0;
  let attackPhase: number | undefined;

  if (sceneOrPose instanceof Phaser.Scene) {
    scene = sceneOrPose;
    bob = pose.bob ?? 0;
    attackPhase = pose.attackPhase;
  } else if (sceneOrPose === undefined || typeof sceneOrPose === 'object' && !('sys' in sceneOrPose)) {
    const enemyPose = sceneOrPose as EnemyPose | undefined;
    const finalPose = enemyPose ?? pose;
    bob = finalPose.bob ?? 0;
    attackPhase = finalPose.attackPhase;
  }

  const colors = HOST_COLORS;
  const grid = hostGrid(SENTINEL_GRIDS, attackPhase);
  if (scene) ensureStarfallEnemyArt(scene);

  const p = new PixelPainter(14, 12);

  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const char = row[x];
      if (char !== '.') {
        const color = colors[char];
        if (color) {
          p.set(x, y + bob, color as PixelColor);
        }
      }
    }
  }

  paintHostEclipse(p, 5, 4 + bob);
  p.outline(PAL.outline);
  return p;
}

/** STARLESS STILETTO - 12x12. Crescent wings collapse into a diving needle. */
export function paintRipper(sceneOrPose?: Phaser.Scene | EnemyPose, pose: EnemyPose = {}): PixelPainter {
  let scene: Phaser.Scene | undefined;
  let bob = 0;
  let attackPhase: number | undefined;

  if (sceneOrPose instanceof Phaser.Scene) {
    scene = sceneOrPose;
    bob = pose.bob ?? 0;
    attackPhase = pose.attackPhase;
  } else if (sceneOrPose === undefined || typeof sceneOrPose === 'object' && !('sys' in sceneOrPose)) {
    const enemyPose = sceneOrPose as EnemyPose | undefined;
    const finalPose = enemyPose ?? pose;
    bob = finalPose.bob ?? 0;
    attackPhase = finalPose.attackPhase;
  }

  const colors = HOST_COLORS;
  const grid = hostGrid(RIPPER_GRIDS, attackPhase);
  if (scene) ensureStarfallEnemyArt(scene);

  const p = new PixelPainter(12, 12);

  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const char = row[x];
      if (char !== '.') {
        const color = colors[char];
        if (color) {
          p.set(x, y + bob, color as PixelColor);
        }
      }
    }
  }

  paintHostEclipse(p, 4, 4 + bob);
  p.outline(PAL.outline);
  return p;
}

const TYRANT_IDLE_GRID = [
  '....SS..........SS......',
  '...S..S........S..S.....',
  '..S.....hhhhhh......S...',
  '...S...hHHHHHHh....S....',
  '.......hhHHHHHHhh.......',
  '......hHSSHHHHSSHh......',
  '......hHHHHHHHHHHh......',
  '.......hhhHHHHhhh.......',
  '....hhhhHHHHHHHHhhhh....',
  '..hhHHHHHHHHHHHHHHHHhh..',
  '.hhHHHHHHEEEEEHHHHHHhh.',
  '.hHHHHhHHHHHHHHHHhHHHHh.',
  'hHHHHHhHHHHHHHHHHhHHHHHH',
  'hHHHHHhhHHHHHHHHhhHHHHHH',
  'hHHHHHh.hHHHHHHh.hHHHHHh',
  'hHHHHHh.hHHHHHHh.hHHHHHh',
  '.hHHHHh..hHHHHh..hHHHHh.',
  '.hHHHHh..hHHHHh..hHHHHh.',
  '..hhhh..hHHHHHHh..hhhh..',
  '........hHHHHHHh........',
  '......hHHHHhhHHHHh......',
  '......hHHHh..hHHHh......',
  '.....hHHHHh..hHHHHh.....',
  '.....hHHHHh..hHHHHh.....',
  '.....hHHHHh..hHHHHh.....',
  '.....hHHHHh..hHHHHh.....',
  '....hHHHHHh..hHHHHHh....',
  '...hHHHHHHh..hHHHHHHh...',
  '..hhHHHHHHh..hHHHHHHhh..',
  '..hhhhhhhhh..hhhhhhhhh..',
];

const TYRANT_POSE_ROWS: Record<Exclude<HostPose, 'idle'>, Record<number, string>> = {
  anticipation: {
    8: '....hh..hHHHHHHh..hh....',
    9: '..hh..hHHHHHHHHHHh..hh..',
    10: '..hHHHhHHHEEEHHHhHHHh...',
    11: '..hHHHh.hHHEEHHh.hHHHh..',
    12: '..hhhh..hHHEEHHh..hhhh..',
    13: '........hHHEEHHh........',
    14: '........hHHHHHHh........',
    15: '........hHHHHHHh........',
    16: '........hHHHHHHh........',
    17: '........hHHHHHHh........',
  },
  active: {
    10: '.hhHHHHHHEEEEEHHHHHHHHX',
    11: '.hHHHHhHHHHHHHHHHHHHHHX',
    12: 'hHHHHHhHHHHHHHHHHHHHHX',
    13: 'hHHHHHhHHHHHHHHHHHHHHX',
  },
  recovery: {
    10: '.hhHHHHHHXXXXXHHHHHHhh.',
    11: '.hHHHHhHHHXXXHHHhHHHHh.',
    12: 'hHHHHHhHHHXXXHHHhHHHHHH',
    13: 'hHHHHHhhHHXXXHHhhHHHHHH',
    14: 'hHHHHHh.hHHXHHh.hHHHHHh',
  },
  guardBreak: {
    8: '....hh..hHHHHHHh..hh....',
    9: '..hh....hHHHHHHh....hh..',
    10: '.h......hHXXXHHh......h.',
    11: '........hHXXXHHh........',
    12: '........hHHXHHHh........',
    13: '........hHHHHHHh........',
  },
};

function tyrantGrid(attackPhase?: number): string[] {
  const grid = [...TYRANT_IDLE_GRID];
  const pose: HostPose = attackPhase === 0 ? 'anticipation'
    : attackPhase === 1 ? 'active'
      : attackPhase === 2 ? 'recovery'
        : attackPhase === 3 ? 'guardBreak' : 'idle';
  if (pose !== 'idle') {
    for (const [row, pixels] of Object.entries(TYRANT_POSE_ROWS[pose])) {
      grid[Number(row)] = pixels;
    }
  }
  return grid;
}

const TYRANT_PORTRAIT_GRID = [
  ...TYRANT_IDLE_GRID.slice(0, 18),
  '........hHHHHHHh........',
  '.......hHHHHHHHHh.......',
  '......hHHHHHHHHHHh......',
  '......hHHHHHHHHHHh......',
  '.....hhHHHHHHHHHHhh.....',
  '.....hhhhhhhhhhhhhh.....',
];

/** Bake boss state poses and the matching spawn/HUD portrait. */
export function ensureTyrantArt(scene: Phaser.Scene): void {
  const entries: [string, string[]][] = [
    ['tyrant_idle_0', TYRANT_IDLE_GRID],
    ['tyrant_anticipation', tyrantGrid(0)],
    ['tyrant_active', tyrantGrid(1)],
    ['tyrant_recovery', tyrantGrid(2)],
    ['tyrant_guard_break', tyrantGrid(3)],
    ['tyrant_portrait', TYRANT_PORTRAIT_GRID],
  ];
  for (const [key, grid] of entries) {
    if (!scene.textures.exists(key)) bakeGrid(scene, key, grid, HOST_COLORS as CharToColor, 1);
  }
}

/** THE STARLESS REGENT - 24x30. Orbital crown, shard mantle, exposed heart. */
export function paintTyrant(sceneOrPose?: Phaser.Scene | HeroPose, pose: HeroPose = {}): PixelPainter {
  let scene: Phaser.Scene | undefined;
  let bob = 0;
  let step = 0;
  let other = 0;
  let attackPhase: number | undefined;

  if (sceneOrPose instanceof Phaser.Scene) {
    scene = sceneOrPose;
    bob = pose.bob ?? 0;
    attackPhase = pose.attackPhase;
    const phase = (pose.legPhase ?? 0) % 4;
    step = phase === 1 || phase === 2 ? 2 : 0;
    other = phase === 3 || pose.legPhase === 0 ? 2 : 0;
  } else if (sceneOrPose === undefined || typeof sceneOrPose === 'object' && !('sys' in sceneOrPose)) {
    const heroPose = sceneOrPose as HeroPose | undefined;
    const finalPose = heroPose ?? pose;
    bob = finalPose.bob ?? 0;
    attackPhase = finalPose.attackPhase;
    const phase = (finalPose.legPhase ?? 0) % 4;
    step = phase === 1 || phase === 2 ? 2 : 0;
    other = phase === 3 || finalPose.legPhase === 0 ? 2 : 0;
  }

  const colors = HOST_COLORS;
  const grid = tyrantGrid(attackPhase);
  if (scene) ensureTyrantArt(scene);

  const p = new PixelPainter(24, 30);
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      const char = grid[y][x];
      if (char !== '.') {
        p.set(x, y + bob, colors[char] as PixelColor);
      }
    }
  }

  // A single recessed crown slit and broken heart remain legible at boss scale.
  p.rect(9, 5 + bob, 6, 1, PAL.hostCore);
  paintHostEclipse(p, 10, 9 + bob);

  // Shift each thick boot as a unit so walk frames keep their weight.
  if (step) {
    p.rect(4, 26 - step, 7, 2, PAL.hostDeep);
    p.rect(2, 28 - step, 9, 2, PAL.hostDeep);
  }
  if (other) {
    p.rect(13, 26 - other, 7, 2, PAL.hostDeep);
    p.rect(13, 28 - other, 9, 2, PAL.hostDeep);
  }

  p.outline(PAL.outline);
  return p;
}

/** Matching 24x24 spawn/HUD bust with orbital crown and exposed heart. */
export function paintTyrantPortrait(): PixelPainter {
  const p = new PixelPainter(24, 24);
  for (let y = 0; y < TYRANT_PORTRAIT_GRID.length; y++) {
    for (let x = 0; x < TYRANT_PORTRAIT_GRID[y].length; x++) {
      const char = TYRANT_PORTRAIT_GRID[y][x];
      if (char !== '.') p.set(x, y, HOST_COLORS[char] as PixelColor);
    }
  }
  p.rect(9, 5, 6, 1, PAL.hostCore);
  paintHostEclipse(p, 10, 9);
  p.outline(PAL.outline);
  return p;
}

/* -------------------------------------------------------------------------- */
/* LEGACY TEXTURE ADAPTER                                                     */
/* -------------------------------------------------------------------------- */

/** Starless auxiliary; the export and texture key remain for API compatibility. */
export function paintHydra(sceneOrPose?: Phaser.Scene | EnemyPose, pose: EnemyPose = {}): PixelPainter {
  let scene: Phaser.Scene | undefined;
  let bob = 0;
  let step = 0;
  let other = 0;

  if (sceneOrPose instanceof Phaser.Scene) {
    scene = sceneOrPose;
    bob = pose.bob ?? 0;
    const phase = (pose.legPhase ?? 0) % 4;
    step = phase === 1 || phase === 2 ? 1 : 0;
    other = phase === 3 || pose.legPhase === 0 ? 1 : 0;
  } else if (sceneOrPose === undefined || typeof sceneOrPose === 'object' && !('sys' in sceneOrPose)) {
    const enemyPose = sceneOrPose as EnemyPose | undefined;
    const finalPose = enemyPose ?? pose;
    bob = finalPose.bob ?? 0;
    const phase = (finalPose.legPhase ?? 0) % 4;
    step = phase === 1 || phase === 2 ? 1 : 0;
    other = phase === 3 || finalPose.legPhase === 0 ? 1 : 0;
  }

  const grid: string[] = [
    '..............',
    '..............',
    '..............',
    '..............',
    '...OOOO......',
    '..OOOOOO.....',
    '.OOOOOOOOO...',
    'OOOOOOOOOOOO.',
    'OOO..OOO..OOO',
    'OOO..OOO..OOO',
    '..O...O...O..',
    '.....RRR.....',
    '.....RRR.....',
    '.....L.L.....',
  ];

  if (scene && !scene.textures.exists('hydra_idle_0')) {
    const adapterColors: ColorMap = {
      '.': PAL.outline,
      O: PAL.host,
      R: PAL.hostCore,
      L: PAL.hostLight,
    };
    bakeGrid(scene, 'hydra_idle_0', grid, adapterColors as CharToColor, 1);
  }

  const p = new PixelPainter(14, 18);
  p.rect(4, 1, 6, 4, PAL.hostDeep);
  p.rect(5, 2, 4, 1, PAL.hostCore);
  p.rect(4, 3, 6, 1, PAL.hostLight);
  p.rect(3, 5, 8, 7, PAL.host);
  p.rect(3, 12, 8, 1, PAL.hostDeep);
  p.rect(4, 6, 6, 2, PAL.hostDeep);
  p.rect(2, 7, 1, 5, PAL.host);
  p.rect(11, 7, 1, 5, PAL.host);
  p.rect(11, 5, 3, 1, PAL.hostLight);
  p.rect(13, 6, 1, 3, PAL.hostCore);
  p.rect(12, 9, 4, 1, PAL.hostDeep);
  p.rect(9, 10, 2, 1, PAL.hostDeep);
  p.rect(4, 13 - step, 1, 5, PAL.hostDeep);
  p.rect(10, 13 - other, 1, 5, PAL.hostDeep);
  paintHostEclipse(p, 5, 7);

  p.outline(PAL.outline);
  return p;
}

/* -------------------------------------------------------------------------- */
/* PICKUPS / PROPS                                                            */
/* -------------------------------------------------------------------------- */

/** Health shard pickup - 10x10. */
export function paintHealthShard(): PixelPainter {
  const p = new PixelPainter(10, 10);
  p.rect(3, 1, 4, 8, '#e8e8f0');
  p.rect(4, 2, 2, 6, '#ff3b3b');
  p.rect(2, 3, 6, 4, '#e8e8f0');
  p.rect(3, 4, 4, 2, '#ff3b3b');
  p.outline(PAL.outline);
  return p;
}

/** Score shard pickup - 10x10. */
export function paintScoreShard(): PixelPainter {
  const p = new PixelPainter(10, 10);
  p.rect(3, 1, 4, 8, '#ffd35e');
  p.rect(4, 2, 2, 6, '#fff0a0');
  p.rect(2, 3, 6, 4, '#ffd35e');
  p.rect(3, 4, 4, 2, '#fff0a0');
  p.outline(PAL.outline);
  return p;
}