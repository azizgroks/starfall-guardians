/**
 * TEMPEST - melee hammer fighter with lightning powers.
 *
 *  Basic (J)   : STORM MAUL SLAM - heavy melee swing
 *  Special (K) : LIGHTNING BOLT - calls a bolt down on the nearest enemy
 *  Ultimate(L) : SKYBREAKER STORM - storm of lightning across the whole screen
 */

import Phaser from 'phaser';
import { CONTENT } from '../game/content';
import { Effects } from '../game/Effects';
import type { InputManager } from '../game/InputManager';
import type { LevelApi } from '../game/LevelApi';
import { GuardianHero } from './GuardianHero';

export class Tempest extends GuardianHero {
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    level: LevelApi,
    controls: InputManager,
  ) {
    super(scene, x, y, 'tempest', level, controls);
  }

  protected performBasicAttack(): void {
    this.startAttack(280);
    const facing = this.facingDirection === 'right' ? 1 : -1;

    Effects.slash(this.scene, this.x + facing * 26, this.y - 54, facing, {
      color: 0xffd35e,
      radius: 78,
      duration: 240,
    });

    this.hitBox(96, 84, this.getAttackDamage(), 260, 26);
    this.level.shake(0.004, 110);
  }

  protected performSpecial(): void {
    this.startSpecial(480);

    const target = this.nearestEnemy(820);
    const facing = this.facingDirection === 'right' ? 1 : -1;
    const targetX = target ? target.x : this.x + facing * 260;
    const targetY = target ? target.y - 40 : this.y - 40;

    Effects.lightning(this.scene, targetX, targetY, 0x9fd8ff, 760);
    Effects.explosion(this.scene, targetX, targetY, 0x9fd8ff, 70);
    this.level.shake(0.012, 320);

    const rect = new Phaser.Geom.Rectangle(
      targetX - 95,
      targetY - 95,
      190,
      190,
    );
    const juggleRect = Object.assign(rect, { comboOpening: 'launch' as const });
    this.level.damageEnemiesInRect(juggleRect, 38, 220, this.x);
  }

  protected performUltimate(): void {
    this.startUltimate(1400);

    Effects.banner(this.scene, CONTENT.banners.skybreaker, '#9fd8ff', 46);
    Effects.screenFlash(this.scene, 0xdff2ff, 260);
    this.level.shake(0.024, 900);

    const enemies = this.level.getActiveEnemies().slice(0, 8);
    enemies.forEach((enemy, index) => {
      this.scene.time.delayedCall(120 + index * 110, () => {
        Effects.lightning(this.scene, enemy.x, enemy.y - 30, 0x9fd8ff, 820);
        Effects.explosion(this.scene, enemy.x, enemy.y - 30, 0xdff2ff, 80);
      });
    });

    // Screen clearing damage for every enemy still standing.
    const screenRect = this.scene.cameras.main.worldView;
    this.level.damageEnemiesInRect(screenRect, 60, 150, this.x);
  }
}
