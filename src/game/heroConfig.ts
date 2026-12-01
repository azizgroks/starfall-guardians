/**
 * heroConfig - typed access to the hero roster stored in gameConfig.json.
 */

import {
  GUARDIAN_ART_PROVENANCE,
  paintArcPortrait,
  paintBulwarkPortrait,
  paintTempestPortrait,
} from '../pixelart/characterArt';
import gameConfig from '../gameConfig.json';

export type HeroId = 'arc' | 'tempest' | 'bulwark';
export type HeroPortraitPainter = () => ReturnType<typeof paintArcPortrait>;

export interface HeroConfig {
  id: HeroId;
  name: string;
  tagline: string;
  basicName: string;
  specialName: string;
  ultimateName: string;
  maxHealth: number;
  walkSpeed: number;
  jumpPower: number;
  attackDamage: number;
  attackCooldown: number;
  specialCooldown: number;
  ultimateCooldown: number;
  energyMax: number;
  energyDrain: number;
  energyRegen: number;
  description: string;
  paintPortrait: HeroPortraitPainter;
  artProvenance: string;
}

interface RawHeroConfig {
  id: HeroId;
  name: string;
  tagline: string;
  basicName: string;
  specialName: string;
  ultimateName: string;
  maxHealth: number;
  walkSpeed: number;
  jumpPower: number;
  attackDamage: number;
  attackCooldown: number;
  specialCooldown: number;
  ultimateCooldown: number;
  energyMax: number;
  energyDrain: number;
  energyRegen: number;
  description: string;
}

const raw = gameConfig.heroes as unknown as Record<string, RawHeroConfig>;

export const HERO_ORDER: HeroId[] = ['arc', 'tempest', 'bulwark'];

export const HERO_CONFIGS: Record<HeroId, HeroConfig> = {
  arc: {
    ...raw.Arc,
    paintPortrait: paintArcPortrait,
    artProvenance: GUARDIAN_ART_PROVENANCE.arc.origin,
  },
  tempest: {
    ...raw.Tempest,
    paintPortrait: paintTempestPortrait,
    artProvenance: GUARDIAN_ART_PROVENANCE.tempest.origin,
  },
  bulwark: {
    ...raw.Bulwark,
    paintPortrait: paintBulwarkPortrait,
    artProvenance: GUARDIAN_ART_PROVENANCE.bulwark.origin,
  },
};

/** Map a registry selection key ('Arc', 'tempest', ...) to a hero id. */
export function resolveHeroId(value?: string | null): HeroId {
  if (!value) return 'arc';
  const lowered = value.toLowerCase();
  if (lowered.includes('tempest')) return 'tempest';
  if (lowered.includes('bulwark')) return 'bulwark';
  return 'arc';
}
