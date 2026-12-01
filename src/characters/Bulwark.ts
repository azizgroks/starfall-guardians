/**
 * BULWARK - melee tank fighter with ground pound and earthsplitter ultimate.
 *
 *  Basic (J)   : SMASH FIST - heavy melee swing, knockback
 *  Special (K) : GROUND POUND - area damage, staggers enemies
 *  Ultimate(L) : EARTHSPLITTER - screen-wide shockwave, instant enemy clear
 */

import Phaser from 'phaser';
import { CONTENT } from '../game/content';
import { Effects } from '../game/Effects';
import type { InputManager } from '../game/InputManager';
import type { EnemyLike, LevelApi } from '../game/LevelApi';
import type { BaseEnemy, ComboOpening } from './BaseEnemy';
import { GuardianHero } from './GuardianHero';

export class Bulwark extends GuardianHero {
  private groundPoundActive = false;
  private lastGrounded = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    level: LevelApi,
    controls: InputManager,
  ) {
    super(scene, x, y, 'bulwark', level, controls);
    this.hasDoubleJump = false;
  }

  private primeCombo(enemy: EnemyLike, opening: ComboOpening): void {
    const target = enemy as BaseEnemy;
    if (!target.armComboOpening(opening)) return;

    const launch = opening === 'launch';
    const juice = (this.scene as any).juice;
    juice?.popup(
      target.x,
      target.y - 100,
      launch ? 'LAUNCHED → 2 + K' : 'GUARD BREAK → 1 + J',
      launch ? '#ffd35e' : '#49d6ff',
    );
  }

  protected performBasicAttack(): void {
    this.startAttack(400);
    const facing = this.facingDirection === 'right' ? 1 : -1;

    Effects.slash(this.scene, this.x + facing * 30, this.y - 50, facing, {
      color: 0xff6b35,
      radius: 95,
      duration: 280,
    });

    this.hitBox(110, 90, this.getAttackDamage(), 320, 30);

    // Knockback enemies
    const enemies = this.level.getActiveEnemies();
    for (const enemy of enemies) {
      const dist = Phaser.Math.Distance.Between(
        this.x,
        this.y,
        enemy.x,
        enemy.y,
      );
      if (dist < 100) {
        const knockDir = this.x < enemy.x ? 1 : -1;
        if (enemy.body) {
          enemy.body.setVelocityX(knockDir * 400);
          enemy.body.setVelocityY(-200);
          this.primeCombo(enemy, 'launch');
        }
      }
    }

    this.level.shake(0.006, 150);
  }

  protected performSpecial(): void {
    if (this.groundPoundActive) return;
    this.startSpecial(900);

    Effects.shockwave(this.scene, this.x, this.y, 0xff6b35, 280, 900);
    Effects.banner(this.scene, 'GROUND POUND!', '#ff6b35', 38);

    // Area damage on ground
    const rect = new Phaser.Geom.Rectangle(
      this.x - 120,
      this.y - 30,
      240,
      60,
    );
    this.level.damageEnemiesInRect(rect, 40, 280, this.x);

    // Stagger all grounded enemies
    const enemies = this.level.getActiveEnemies();
    for (const enemy of enemies) {
      if (enemy.body) {
        const isOnGround = enemy.body.blocked?.down || enemy.body.onFloor?.();
        if (isOnGround) {
          enemy.body.setVelocityY(-200);
          const centerY = enemy.y - enemy.body.height / 2;
          if (rect.contains(enemy.x, centerY)) {
            this.primeCombo(enemy, 'guardBreak');
          }
        }
      }
    }

    this.level.shake(0.015, 400);
  }

  protected performUltimate(): void {
    this.startUltimate(1800);

    Effects.banner(this.scene, CONTENT.banners.earthsplitter, '#ff4400', 56);
    Effects.screenFlash(this.scene, 0xff4000, 380);
    this.level.shake(0.03, 1000);

    // Massive shockwave
    const centerX = this.x;
    const centerY = this.y + 40;

    // Expanding shockwave rings
    for (let i = 0; i < 5; i++) {
      this.scene.time.delayedCall(i * 120, () => {
        Effects.shockwave(
          this.scene,
          centerX,
          centerY,
          0xff4000,
          320 + i * 60,
          350,
        );
      });
    }

    // Screen-wide damage
    const screenRect = this.scene.cameras.main.worldView;
    this.level.damageEnemiesInRect(screenRect, 85, 450, this.x);

    // Launch all enemies into the air
    const enemies = this.level.getActiveEnemies();
    for (const enemy of enemies) {
      if (enemy.body) {
        enemy.body.setVelocityX(0);
        enemy.body.setVelocityY(-600);
      }
    }
  }

  protected handleMovement(delta: number): void {
    super.handleMovement(delta);

    // Track if we're grounded for ground pound timing
    const isGrounded = this.body.onFloor();
    if (isGrounded && !this.lastGrounded) {
      // Just landed - can start ground pound
      this.groundPoundActive = true;
    }
    this.lastGrounded = isGrounded;
  }

  protected updateVisuals(delta: number): void {
    super.updateVisuals(delta);

    // Bulwark's idle animation is different when idle
    if (this.state === 'idle' && this.body.onFloor()) {
      this.playAnim('bulwark_idle');
    }

    // Smash effect when attacking
    if (this.state === 'attack') {
      this.setTint(0xff8040);
      this.scene.time.delayedCall(100, () => {
        if (this.state === 'attack') this.clearTint();
      });
    }
  }

  protected updateTimers(delta: number): void {
    super.updateTimers(delta);

    // Reset ground pound after special ends
    if (this.state !== 'special' && this.state !== 'ultimate') {
      this.groundPoundActive = false;
    }
  }
}