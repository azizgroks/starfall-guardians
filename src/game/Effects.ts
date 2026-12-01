/**
 * Effects - reusable canvas-drawn combat effects.
 *
 * Every effect is a Phaser Graphics object animated with tweens, so no image
 * or particle assets are required. The palette and hard edges keep the
 * 90s Capcom arcade look.
 */

import Phaser from 'phaser';

export interface SlashOptions {
  color?: number;
  radius?: number;
  duration?: number;
  arc?: number;
}

interface ImpactTint {
  tint: number;
  tinted: boolean;
  fill: boolean;
  revision: number;
}

type ImpactTarget = Phaser.GameObjects.GameObject & {
  tint: number;
  isTinted: boolean;
  tintFill: boolean;
  setTint: (topLeft?: number, topRight?: number, bottomLeft?: number, bottomRight?: number) => unknown;
  setTintFill: (topLeft?: number, topRight?: number, bottomLeft?: number, bottomRight?: number) => unknown;
  clearTint: () => unknown;
};

const impactTints = new WeakMap<Phaser.GameObjects.GameObject, ImpactTint>();

export class Effects {
  /** Brief local tint that restores the target's current tint, including on repeated hits. */
  static impact(
    scene: Phaser.Scene,
    target: Phaser.GameObjects.GameObject,
    color = 0xffffff,
    duration = 60,
  ): void {
    if (!target.active || duration <= 0) return;
    const tinted = target as ImpactTarget;
    if (
      typeof tinted.setTintFill !== 'function'
      || typeof tinted.setTint !== 'function'
      || typeof tinted.clearTint !== 'function'
    ) return;

    const state = impactTints.get(target) ?? {
      tint: tinted.tint,
      tinted: tinted.isTinted,
      fill: tinted.tintFill,
      revision: 0,
    };
    const revision = ++state.revision;
    impactTints.set(target, state);
    tinted.setTintFill(color);

    scene.time.delayedCall(duration, () => {
      if (!target.active || impactTints.get(target) !== state || state.revision !== revision) return;
      impactTints.delete(target);
      if (!state.tinted) {
        tinted.clearTint();
      } else if (state.fill) {
        tinted.setTintFill(state.tint);
      } else {
        tinted.setTint(state.tint);
      }
    });
  }

  /** Crescent slash used by melee attacks. */
  static slash(
    scene: Phaser.Scene,
    x: number,
    y: number,
    facing: number,
    options: SlashOptions = {},
  ): Phaser.GameObjects.Graphics {
    const color = options.color ?? 0xffffff;
    const radius = options.radius ?? 70;
    const duration = options.duration ?? 220;
    const arc = options.arc ?? 1.35;

    const graphics = scene.add.graphics();
    graphics.setPosition(x, y);
    graphics.setDepth(60);
    graphics.lineStyle(10, color, 0.95);
    graphics.beginPath();
    graphics.arc(0, 0, radius, -arc / 2, arc / 2, false);
    graphics.strokePath();
    graphics.lineStyle(4, 0xffffff, 0.9);
    graphics.beginPath();
    graphics.arc(0, 0, radius - 5, -arc / 2 + 0.15, arc / 2 - 0.15, false);
    graphics.strokePath();

    graphics.setScale(0.55, 0.85);
    graphics.setAlpha(0.95);
    scene.tweens.add({
      targets: graphics,
      scaleX: 1.15 * (facing >= 0 ? 1 : -1),
      scaleY: 1.1,
      alpha: 0,
      duration,
      ease: 'Quad.easeOut',
      onComplete: () => graphics.destroy(),
    });
    return graphics;
  }

  /** Straight energy beam (used by lasers and the Reality Stone). */
  static beam(
    scene: Phaser.Scene,
    x: number,
    y: number,
    direction: number,
    length: number,
    thickness: number,
    color: number,
    duration = 260,
  ): Phaser.GameObjects.Graphics {
    const graphics = scene.add.graphics();
    graphics.setDepth(60);
    graphics.fillStyle(color, 0.9);
    graphics.fillRect(
      direction >= 0 ? x : x - length,
      y - thickness / 2,
      length,
      thickness,
    );
    graphics.fillStyle(0xffffff, 0.95);
    graphics.fillRect(
      direction >= 0 ? x : x - length,
      y - thickness / 4,
      length,
      thickness / 2,
    );

    scene.tweens.add({
      targets: graphics,
      alpha: 0,
      duration,
      ease: 'Quad.easeIn',
      onComplete: () => graphics.destroy(),
    });
    return graphics;
  }

  /** Expanding ground shockwave. */
  static shockwave(
    scene: Phaser.Scene,
    x: number,
    y: number,
    color: number,
    radius = 220,
    duration = 500,
  ): Phaser.GameObjects.Graphics {
    const graphics = scene.add.graphics();
    graphics.setPosition(x, y);
    graphics.setDepth(55);
    graphics.lineStyle(8, color, 1);
    graphics.strokeEllipse(0, 0, radius * 2, radius * 0.7);
    graphics.lineStyle(3, 0xffffff, 0.9);
    graphics.strokeEllipse(0, 0, radius * 1.7, radius * 0.6);

    graphics.setScale(0.2, 0.2);
    scene.tweens.add({
      targets: graphics,
      scaleX: 1,
      scaleY: 1,
      alpha: 0,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => graphics.destroy(),
    });
    return graphics;
  }

  /** Jagged lightning bolt from the sky down to a point. */
  static lightning(
    scene: Phaser.Scene,
    x: number,
    y: number,
    color = 0x9fd8ff,
    height = 900,
  ): Phaser.GameObjects.Graphics {
    const graphics = scene.add.graphics();
    graphics.setDepth(80);
    graphics.lineStyle(6, color, 1);
    graphics.beginPath();
    graphics.moveTo(x, y - height);
    let currentX = x;
    let currentY = y - height;
    while (currentY < y) {
      currentX += Phaser.Math.Between(-22, 22);
      currentY += Phaser.Math.Between(28, 52);
      graphics.lineTo(currentX, Math.min(currentY, y));
    }
    graphics.strokePath();
    graphics.lineStyle(2, 0xffffff, 0.9);
    graphics.strokePath();

    scene.tweens.add({
      targets: graphics,
      alpha: 0,
      duration: 420,
      delay: 80,
      ease: 'Quad.easeIn',
      onComplete: () => graphics.destroy(),
    });
    return graphics;
  }

  /** Chunky pixel explosion. */
  static explosion(
    scene: Phaser.Scene,
    x: number,
    y: number,
    color = 0xffb03a,
    size = 60,
  ): void {
    const graphics = scene.add.graphics();
    graphics.setPosition(x, y);
    graphics.setDepth(70);
    graphics.fillStyle(color, 1);
    graphics.fillCircle(0, 0, size * 0.5);
    graphics.fillStyle(0xffffff, 1);
    graphics.fillCircle(0, 0, size * 0.25);

    scene.tweens.add({
      targets: graphics,
      displayWidth: size * 2,
      displayHeight: size * 2,
      alpha: 0,
      duration: 320,
      ease: 'Quad.easeOut',
      onComplete: () => graphics.destroy(),
    });
  }

  /** Floating damage number (arcade style). */
  static damageText(
    scene: Phaser.Scene,
    x: number,
    y: number,
    value: number,
    color = '#ffd35e',
    fontSize = 20,
  ): void {
    const text = scene.add
      .text(x, y, `${Math.round(value)}`, {
        fontFamily: 'monospace',
        fontSize: `${fontSize}px`,
        color,
        stroke: '#000000',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(120);

    scene.tweens.add({
      targets: text,
      y: y - 42,
      alpha: 0,
      duration: 620,
      ease: 'Quad.easeOut',
      onComplete: () => text.destroy(),
    });
  }

  /** Big centred banner text (ultimates, phase changes). */
  static banner(
    scene: Phaser.Scene,
    text: string,
    color = '#ffd35e',
    fontSize = 44,
  ): void {
    const label = scene.add
      .text(scene.scale.width / 2, 190, text, {
        fontFamily: 'monospace',
        fontSize: `${fontSize}px`,
        color,
        stroke: '#000000',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(200)
      .setScale(0.4);

    scene.tweens.add({
      targets: label,
      scaleX: 1,
      scaleY: 1,
      duration: 260,
      ease: 'Back.easeOut',
      onComplete: () => {
        scene.tweens.add({
          targets: label,
          alpha: 0,
          y: 140,
          delay: 700,
          duration: 420,
          onComplete: () => label.destroy(),
        });
      },
    });
  }

  /** Full screen colour flash. */
  static screenFlash(
    scene: Phaser.Scene,
    color = 0xffffff,
    duration = 160,
  ): void {
    scene.cameras.main.flash(duration, (color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff);
  }
}
