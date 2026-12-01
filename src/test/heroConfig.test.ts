/**
 * heroConfig.test - trivial data tests for the hero roster.
 * Pure config checks only; no Phaser scene is instantiated.
 */
import { describe, expect, it } from 'vitest';
import {
  HERO_CONFIGS,
  HERO_ORDER,
  resolveHeroId,
} from '../game/heroConfig';

describe('hero roster', () => {
  it('has exactly three heroes in order', () => {
    expect(HERO_ORDER).toEqual(['arc', 'tempest', 'bulwark']);
    for (const id of HERO_ORDER) {
      expect(HERO_CONFIGS[id].id).toBe(id);
    }
  });

  it('gives Bulwark the most health and Arc the least', () => {
    expect(HERO_CONFIGS.bulwark.maxHealth).toBeGreaterThan(
      HERO_CONFIGS.tempest.maxHealth,
    );
    expect(HERO_CONFIGS.tempest.maxHealth).toBeGreaterThan(
      HERO_CONFIGS.arc.maxHealth,
    );
  });

  it('gives every hero a basic, special and ultimate name', () => {
    for (const id of HERO_ORDER) {
      const cfg = HERO_CONFIGS[id];
      expect(cfg.basicName.length).toBeGreaterThan(0);
      expect(cfg.specialName.length).toBeGreaterThan(0);
      expect(cfg.ultimateName.length).toBeGreaterThan(0);
      expect(cfg.attackDamage).toBeGreaterThan(0);
      expect(cfg.ultimateCooldown).toBeGreaterThan(cfg.specialCooldown);
    }
  });
});

describe('resolveHeroId', () => {
  it('maps selection keys to hero ids', () => {
    expect(resolveHeroId('Arc')).toBe('arc');
    expect(resolveHeroId('tempest')).toBe('tempest');
    expect(resolveHeroId('BULWARK')).toBe('bulwark');
  });

  it('defaults to Arc for empty or unknown values', () => {
    expect(resolveHeroId()).toBe('arc');
    expect(resolveHeroId('')).toBe('arc');
    expect(resolveHeroId('captain')).toBe('arc');
  });
});
