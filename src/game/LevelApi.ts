/**
 * LevelApi - the contract a hero / enemy uses to talk to the running level.
 *
 * Keeping it in its own module avoids a circular import between the level
 * scenes and the character classes.
 */

import Phaser from 'phaser';
import type { GameJuice } from './GameJuice';

export interface EnemyLike {
  x: number;
  y: number;
  health: number;
  isDead: boolean;
  takeDamage: (damage: number, fromX?: number) => void;
  body?: Phaser.Physics.Arcade.Body;
}

export interface ProjectileOptions {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  texture?: string;
  tint?: number;
  scale?: number;
  width?: number;
  height?: number;
  gravity?: number;
  life?: number;
  fromPlayer: boolean;
}

export interface LevelApi {
  /** All live enemies in the level. */
  getActiveEnemies(): EnemyLike[];
  /** Damage every enemy whose body overlaps the given rectangle. */
  damageEnemiesInRect(
    rect: Phaser.Geom.Rectangle,
    damage: number,
    knockback: number,
    fromX: number,
  ): void;
  /** Spawn a projectile. */
  spawnProjectile(options: ProjectileOptions): void;
  /** Add points to the run score. */
  addScore(amount: number): void;
  /** Shake the camera. */
  shake(intensity?: number, duration?: number): void;
  /** Central juice hub (hit-stop, shake, flashes, particles, popups). */
  juice?: GameJuice;
  /** The player instance (heroes and the boss use it as a target). */
  player: any;
}
