/**
 * ARC - pulse ranged fighter with flight mode.
 *
 *  Basic (J)   : PULSE SHOT - rapid piercing energy beams
 *  Special (K) : FLIGHT MODE    - hover and cross gaps while burning energy
 *  Ultimate(L) : OVERCHARGE  - screen-wide barrage, damages every enemy
 */

import Phaser from 'phaser';
import { CONTENT } from '../game/content';
import { Effects } from '../game/Effects';
import type { InputManager } from '../game/InputManager';
import type { LevelApi } from '../game/LevelApi';
import { GuardianHero } from './GuardianHero';

export class Arc extends GuardianHero {
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    level: LevelApi,
    controls: InputManager,
  ) {
    super(scene, x, y, 'arc', level, controls);
    this.hasDoubleJump = true;
  }

  private spawnShot(
    options: Parameters<LevelApi['spawnProjectile']>[0],
    attackKind: 'basic' | 'ultimate',
  ): void {
    this.level.spawnProjectile(Object.assign(options, {
      heroId: 'arc' as const,
      attackKind,
    }));
  }

  protected performBasicAttack(): void {
    this.startAttack(150);
    const facing = this.facingDirection === 'right' ? 1 : -1;

    this.spawnShot({
      x: this.x + facing * 26,
      y: this.y - 52,
      vx: facing * 620,
      vy: 0,
      damage: this.getAttackDamage(),
      texture: 'fx_laser',
      tint: 0x49d6ff,
      scale: 1,
      width: 44,
      height: 16,
      fromPlayer: true,
    }, 'basic');

    Effects.beam(
      this.scene,
      this.x + facing * 22,
      this.y - 52,
      facing,
      46,
      12,
      0x49d6ff,
      140,
    );
  }

  protected performSpecial(): void {
    const enteringFlight = !this.isFlying;
    if (enteringFlight && this.energy < 25) return;

    this.startSpecial(320);
    this.isFlying = enteringFlight;

    if (enteringFlight) {
      this.energy -= 10;
      this.body.setAllowGravity(false);
      Effects.shockwave(this.scene, this.x, this.y, 0x49d6ff, 90, 320);
      Effects.banner(this.scene, 'FLIGHT MODE', '#49d6ff', 32);
    } else {
      this.body.setAllowGravity(true);
      this.setVelocityY(80);
    }
  }

  protected updateFlight(delta: number): void {
    const seconds = delta / 1000;
    let vertical = 0;
    if (this.controls.isDown('up')) vertical = -300;
    else if (this.controls.isDown('down')) vertical = 300;

    this.setVelocityY(vertical);
    this.energy -= this.config.energyDrain * seconds;

    if (this.energy <= 0) {
      this.energy = 0;
      this.isFlying = false;
      this.body.setAllowGravity(true);
      this.setVelocityY(120);
      Effects.banner(this.scene, 'OUT OF FUEL', '#ff8a5a', 28);
    }
  }

  protected updateTimers(delta: number): void {
    super.updateTimers(delta);
    if (!this.isFlying && this.energy < this.maxEnergy) {
      this.energy = Math.min(
        this.maxEnergy,
        this.energy + this.config.energyRegen * (delta / 1000),
      );
    }
  }

  protected performUltimate(): void {
    this.startUltimate(1200);

    Effects.banner(this.scene, CONTENT.banners.overcharge, '#49d6ff', 46);
    Effects.screenFlash(this.scene, 0x9fe8ff, 220);
    this.level.shake(0.02, 700);

    // Screen-clearing barrage: every enemy on the level takes the hit.
    const screenRect = this.scene.cameras.main.worldView;
    this.level.damageEnemiesInRect(screenRect, 55, 120, this.x);

    // Horizontal beam sweeps across the whole screen.
    for (let i = 0; i < 5; i++) {
      const y = 120 + i * 130;
      this.scene.time.delayedCall(i * 90, () => {
        Effects.beam(this.scene, 0, y, 1, this.scene.scale.width, 26, 0x49d6ff, 320);
        Effects.beam(this.scene, this.scene.scale.width, y + 40, -1, this.scene.scale.width, 14, 0xffffff, 260);
      });
    }

    // Focused volley from the hero.
    const facing = this.facingDirection === 'right' ? 1 : -1;
    for (let i = 0; i < 8; i++) {
      this.scene.time.delayedCall(120 + i * 80, () => {
        this.spawnShot({
          x: this.x + facing * 26,
          y: this.y - 52,
          vx: facing * 1100,
          vy: 0,
          damage: 18,
          texture: 'fx_laser',
          tint: 0x9fe8ff,
          width: 46,
          height: 16,
          fromPlayer: true,
        }, 'ultimate');
      });
    }
  }
}
