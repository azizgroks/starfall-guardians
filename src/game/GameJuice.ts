/**
 * GameJuice - central hub for screen shake, flashes, bursts, and other impact effects.
 * Owned by the level scene; called from hit paths (enemy takeDamage, player hurt, etc.).
 */

import Phaser from 'phaser';
import { Effects } from './Effects';
import { getFeedbackIntensity, getQuality } from './Quality';

export type CombatFeedbackEvent = 'light' | 'heavy' | 'block' | 'kill' | 'playerDamage';
export type CombatFeedbackHero = 'arc' | 'tempest' | 'bulwark' | 'default';

export interface CombatFeedbackOptions {
  hero?: CombatFeedbackHero;
  direction?: number;
  damage?: number;
  killed?: boolean;
  target?: Phaser.GameObjects.GameObject;
}

export interface FeedbackIntensity {
  shake: number;
  flash: number;
  particles: number;
}

// Magnitude constants - scale these by damage for non-uniform hits
export const HIT_STOP_MS = 80;
export const SHAKE_BASE_POWER = 0.015;
export const FLASH_DURATION_MS = 160;
export const BURST_COUNT = 12;
export const POPUP_FLOAT_Y = 24;
export const POPUP_DURATION_MS = 620;
export const SQUASH_DURATION_MS = 100;
export const SQUASH_SCALE_Y = 0.9;
export const SLOW_MO_SCALE = 0.45;
export const SLOW_MO_MS = 800;

const FEEDBACK_TIERS: Record<CombatFeedbackEvent, {
  shake: number;
  particles: number;
  impactMs: number;
  cameraFlashMs: number;
}> = {
  light: { shake: 0.15, particles: 8, impactMs: 55, cameraFlashMs: 0 },
  heavy: { shake: 0.35, particles: 12, impactMs: 80, cameraFlashMs: 0 },
  block: { shake: 0.05, particles: 4, impactMs: 40, cameraFlashMs: 0 },
  kill: { shake: 0.45, particles: 16, impactMs: 110, cameraFlashMs: 90 },
  playerDamage: { shake: 0.3, particles: 10, impactMs: 80, cameraFlashMs: 70 },
};

const HERO_FEEDBACK: Record<CombatFeedbackHero, {
  shake: number;
  particles: number;
  color: number;
}> = {
  arc: { shake: 0.9, particles: 1, color: 0x49d6ff },
  tempest: { shake: 0.75, particles: 1.15, color: 0x9fd8ff },
  bulwark: { shake: 1.2, particles: 0.9, color: 0xffb03a },
  default: { shake: 1, particles: 1, color: 0xffe066 },
};

export class GameJuice {
  private scene: Phaser.Scene;
  private frozenUntil: number = 0;
  private physicsPausedByHitStop = false;
  private trauma: number = 0;
  private traumaDecay: number = 0;
  private slowMoTimer: number = 0;
  private squashTween: Phaser.Tweens.Tween | null = null;

  // Pooled particle emitter for bursts
  private burstEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private popupPool: Phaser.GameObjects.Text[] = [];
  private popupPoolSize: number = 12;
  private popupCursor: number = 0;

  // Active particle counter for performance guard
  private activeParticleCount: number = 0;
  private readonly particleTimers = new Set<Phaser.Time.TimerEvent>();
  private static readonly MAX_PARTICLES = 200;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.initBurstEmitter();
    this.initPopupPool();
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  /** Emit the complete feedback for one resolved combat hit. */
  combatFeedback(
    event: CombatFeedbackEvent,
    x: number,
    y: number,
    options: CombatFeedbackOptions = {},
  ): void {
    const tier = options.killed ? 'kill' : event;
    const profile = FEEDBACK_TIERS[tier];
    const hero = HERO_FEEDBACK[options.hero ?? 'default'];
    const damage = Math.max(0, options.damage ?? 0);
    const color = tier === 'playerDamage'
      ? 0xff5555
      : tier === 'block' ? 0xc9d6df : hero.color;
    const lightPlayerHit = tier === 'playerDamage' && damage < 30;
    const shake = lightPlayerHit ? 0.15 : profile.shake;

    if (tier === 'block') {
      this.popup(x, y - 30, 'BLOCK', '#c9d6df');
    } else if (damage > 0) {
      this.popup(x, y - 30, damage, tier === 'playerDamage' ? '#ff8080' : '#ffd35e');
    }

    this.burst(x, y, color, Math.round(profile.particles * hero.particles));
    this.addTrauma(shake * hero.shake);

    const flashIntensity = getFeedbackIntensity().flash;
    if (options.target && flashIntensity > 0) {
      Effects.impact(this.scene, options.target, color, profile.impactMs * flashIntensity);
    }
    if (profile.cameraFlashMs > 0 && !lightPlayerHit) {
      this.flash(color, profile.cameraFlashMs);
    }

    // Preserve the established 80 ms heavy-hit stop; light kills stay responsive.
    if (tier === 'heavy' || ((tier === 'kill' || tier === 'playerDamage') && damage >= 30)) {
      this.hitStop(HIT_STOP_MS);
    }
  }

  // ==========================================================================
  // HIT STOP - freeze update for brief moment
  // ==========================================================================
  hitStop(ms: number = HIT_STOP_MS): void {
    if (ms <= 0) return;
    this.frozenUntil = Math.max(this.frozenUntil, this.scene.time.now + ms);
    const world = this.scene.physics.world;
    if (!world.isPaused) {
      world.pause();
      this.physicsPausedByHitStop = true;
    }
  }

  isFrozen(): boolean {
    return this.scene.time.now < this.frozenUntil;
  }

  update(delta: number): void {
    if (this.frozenUntil > 0 && !this.isFrozen()) {
      this.frozenUntil = 0;
      if (this.physicsPausedByHitStop) {
        this.scene.physics.world.resume();
        this.physicsPausedByHitStop = false;
      }
    }
    this.updateShake();
    this.updateSlowMo(delta);
  }

  // ==========================================================================
  // TRAUMA-BASED SHAKE - decay over time, intensity based on damage
  // ==========================================================================
  addTrauma(amount: number): void {
    this.trauma = Math.min(this.trauma + amount, 1);
    this.traumaDecay = 0.995;
  }

  updateShake(): void {
    const intensity = getFeedbackIntensity().shake;
    if (intensity <= 0) {
      this.trauma = 0;
      return;
    }
    const cam = this.scene.cameras.main;
    if (this.trauma > 0.001 && !cam.shakeEffect.isRunning) {
      cam.shake(120, (0.002 + this.trauma * 0.004) * intensity);
    }
    this.trauma *= this.traumaDecay;
    if (this.trauma < 0.001) {
      this.trauma = 0;
    }
  }

  // ==========================================================================
  // FLASH - full screen color flash
  // ==========================================================================
  flash(color: number = 0xffffff, ms: number = FLASH_DURATION_MS): void {
    const intensity = getFeedbackIntensity().flash;
    if (intensity <= 0) return;
    this.scene.cameras.main.flash(
      Math.max(1, Math.round(ms * intensity)),
      (color >> 16) & 0xff,
      (color >> 8) & 0xff,
      color & 0xff,
    );
  }

  // ==========================================================================
  // BURST - particle explosion using pooled emitter
  // ==========================================================================
  private initBurstEmitter(): void {
    // Phaser 3.60+: add.particles(x, y, texture, config) returns the emitter directly.
    // 'fx_bolt' is a small generated circle texture from the Preloader.
    this.burstEmitter = this.scene.add.particles(0, 0, 'fx_bolt', {
      speed: { min: 50, max: 200 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.4, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: 400,
      quantity: BURST_COUNT,
      blendMode: 'ADD',
      emitting: false,
    });
  }

  burst(x: number, y: number, tint: number = 0xffffff, count: number = BURST_COUNT): void {
    if (!this.burstEmitter) return;

    const quality = getQuality();
    const qualityScale = quality === 'high' ? 1 : quality === 'medium' ? 0.6 : 0.3;
    const multiplier = qualityScale * getFeedbackIntensity().particles;
    const available = GameJuice.MAX_PARTICLES - this.activeParticleCount;
    const particleCount = Math.min(available, Math.ceil(count * multiplier));
    if (particleCount <= 0) return;

    this.burstEmitter.setParticleTint(tint);
    this.burstEmitter.explode(particleCount, x, y);
    this.activeParticleCount += particleCount;

    const timer = this.scene.time.delayedCall(400, () => {
      this.particleTimers.delete(timer);
      this.activeParticleCount = Math.max(0, this.activeParticleCount - particleCount);
    });
    this.particleTimers.add(timer);
  }

  // ==========================================================================
  // POPUP - floating damage numbers (pooled Text)
  // ==========================================================================
  private initPopupPool(): void {
    for (let i = 0; i < this.popupPoolSize; i++) {
      const txt = this.scene.add.text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#ffd35e',
        stroke: '#000000',
        strokeThickness: 4,
      }) as Phaser.GameObjects.Text;
      txt.setOrigin(0.5);
      txt.setVisible(false);
      txt.setDepth(120);
      this.popupPool.push(txt);
      this.scene.add.existing(txt);
    }
  }

  popup(x: number, y: number, text: string | number, color: string = '#ffd35e'): void {
    const txt = this.popupPool[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % this.popupPool.length;
    this.scene.tweens.killTweensOf(txt);
    txt.setText(String(text));
    txt.setColor(color);
    txt.setPosition(x, y);
    txt.setVisible(true);
    txt.setAlpha(1);

    this.scene.tweens.add({
      targets: txt,
      y: y - POPUP_FLOAT_Y,
      alpha: 0.6,
      duration: POPUP_DURATION_MS,
      ease: 'Quad.easeOut',
      onComplete: () => {
        txt.setVisible(false);
      },
    });
  }

  // ==========================================================================
  // SLOW MO - time scale effect for boss kills
  // ==========================================================================
  slowMo(scale: number = SLOW_MO_SCALE, ms: number = SLOW_MO_MS): void {
    this.slowMoTimer = ms;
    // Slight zoom-in on the kill, restored by updateSlowMo.
    this.scene.cameras.main.setZoom(1.12);
    this.scene.time.timeScale = scale;
  }

  updateSlowMo(delta: number): void {
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= delta;
      if (this.slowMoTimer <= 0) {
        this.slowMoTimer = 0;
        this.scene.cameras.main.setZoom(1);
        this.scene.time.timeScale = 1;
      }
    }
  }

  // ==========================================================================
  // SQUASH - scale tween for impact
  // ==========================================================================
  squash(target: Phaser.GameObjects.GameObject, scaleY: number = SQUASH_SCALE_Y): void {
    if (this.squashTween) {
      this.squashTween.stop();
    }
    this.squashTween = this.scene.tweens.add({
      targets: target,
      scaleY: scaleY,
      duration: SQUASH_DURATION_MS,
      ease: 'Back.easeOut',
      yoyo: true,
    });
  }

  destroy(): void {
    for (const timer of this.particleTimers) timer.remove(false);
    this.particleTimers.clear();
    this.activeParticleCount = 0;
    this.burstEmitter?.killAll();
    this.burstEmitter?.destroy();
    this.burstEmitter = null;
    for (const popup of this.popupPool) {
      this.scene.tweens.killTweensOf(popup);
      popup.destroy();
    }
    this.popupPool = [];
    this.popupCursor = 0;
    this.squashTween?.stop();
    this.squashTween = null;
    this.trauma = 0;
    this.frozenUntil = 0;
    if (this.physicsPausedByHitStop) {
      this.scene.physics.world.resume();
      this.physicsPausedByHitStop = false;
    }
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = 0;
      this.scene.cameras.main.setZoom(1);
      this.scene.time.timeScale = 1;
    }
    this.scene.cameras.main.resetFX();
  }
}

// Helper function to calculate damage-scaled shake power
export function calculateShakePower(damage: number, maxDamage: number): number {
  const ratio = Math.min(damage / maxDamage, 1);
  return SHAKE_BASE_POWER * (0.5 + ratio * 0.5);
}

// Helper function to calculate damage-scaled flash duration
export function calculateFlashDuration(damage: number, maxDamage: number): number {
  const ratio = Math.min(damage / maxDamage, 1);
  return FLASH_DURATION_MS * (0.8 + ratio * 0.4);
}