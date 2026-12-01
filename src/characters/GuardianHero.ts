/**
 * GuardianHero - base class for the three playable Guardians.
 *
 * Handles the shared platformer feel: acceleration, jumping, invulnerability
 * frames, state management and the three action buttons (basic attack,
 * special skill and screen-clearing ultimate).
 *
 * Each concrete hero overrides:
 *   performBasicAttack()  - the "J" button
 *   performSpecial()      - the "K" button
 *   performUltimate()     - the "L" button
 */

import Phaser from 'phaser';
import { Effects } from '../game/Effects';
import type { InputManager } from '../game/InputManager';
import type { EnemyLike, LevelApi } from '../game/LevelApi';
import { HERO_CONFIGS, type HeroConfig, type HeroId } from '../game/heroConfig';
import { Progression, UPGRADES } from '../game/Progression';

const AERIAL_EXTENSION_BOOST = 90;
const AERIAL_EXTENSION_MAX_SPEED = 360;
const AERIAL_EXTENSION_LIFT = 140;

export type HeroState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'attack'
  | 'special'
  | 'ultimate'
  | 'hurt'
  | 'dead';

export abstract class GuardianHero extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  // Attack-assisted extension fits all three existing attacks and needs no extra
  // input; unlike a dash-jump, it cannot accidentally alter baseline jump timing.
  // Per-instance state resets naturally on scene restart and hero switch.
  private aerialExtensionUsed = false;

  // Equipped sidegrade state (Phase 16): applied once in the constructor so it
  // survives hero switching, deaths and level restarts via fresh construction.
  private walkSpeedScale = 1;
  private jumpPowerScale = 1;
  private damageIntakeScale = 1;
  private aerialExtensionDisabled = false;
  private counterEnabled = false;
  private counterWindowMs = 0;
  private counterDamageBonus = 1;
  private counterKnockbackScale = 1;
  private counterWindowUntil = 0;

  public readonly heroId: HeroId;
  public readonly config: HeroConfig;
  public readonly level: LevelApi;
  public readonly controls: InputManager;

  public health: number;
  public maxHealth: number;
  public energy: number;
  public maxEnergy: number;

  public damageMultiplier: number = 1;
  public cooldownMultiplier: number = 1;

  public facingDirection: 'left' | 'right' = 'right';
  public state: HeroState = 'idle';

  public isDead = false;
  public isHurting = false;
  public isInvulnerable = false;
  public isFlying = false;

  public invulnerableTimer = 0;
  public attackCooldown = 0;
  public specialCooldown = 0;
  public ultimateCooldown = 0;
  public slowTimer = 0;

  protected stateTimer = 0;
  protected blinkTimer = 0;
  protected airJumpsUsed = 0;
  protected hasDoubleJump: boolean = false;

  // Jump forgiveness: coyote time + jump buffer (ms).
  protected lastGroundedTime = -Infinity;
  protected jumpBufferedTime = -Infinity;

  protected constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    heroId: HeroId,
    level: LevelApi,
    controls: InputManager,
  ) {
    super(scene, x, y, `${heroId}_idle_0`);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.heroId = heroId;
    this.config = HERO_CONFIGS[heroId];
    this.level = level;
    this.controls = controls;

    this.maxHealth = this.config.maxHealth;
    this.health = this.maxHealth;
    this.maxEnergy = this.config.energyMax;
    this.energy = this.maxEnergy;

    this.damageMultiplier = 1;
    this.cooldownMultiplier = 1;

    try {
      const saveData = Progression.load();
      const maxHPLevel = saveData.upgrades['maxHP'] ?? 0;
      const energyLevel = saveData.upgrades['energy'] ?? 0;
      const damageLevel = saveData.upgrades['damage'] ?? 0;
      const cooldownLevel = saveData.upgrades['cooldown'] ?? 0;
      const doubleJumpLevel = saveData.upgrades['doubleJump'] ?? 0;

      this.maxHealth += 20 * maxHPLevel;
      this.health = this.maxHealth;
      this.maxEnergy += 25 * energyLevel;
      this.energy = this.maxEnergy;
      this.damageMultiplier = 1 + 0.15 * damageLevel;
      this.cooldownMultiplier = 1 - 0.2 * cooldownLevel;
      this.hasDoubleJump = this.hasDoubleJump || doubleJumpLevel >= 1;

      this.applySidegrades(Progression.getEquippedLoadout(saveData));
    } catch {
      // ignore corrupt save - keep defaults
    }

    this.setOrigin(0.5, 1);
    this.setScale(4);
    this.body.setMaxVelocityY(1100);

    const textureWidth = this.texture.source[0].width;
    const bodyWidth = heroId === 'bulwark' ? 12 : 10;
    this.body.setSize(bodyWidth, 20);
    this.body.setOffset((textureWidth - bodyWidth) / 2, 4);

    this.setCollideWorldBounds(false);
  }

  /**
   * Phase 16 sidegrades: every node trades something for something, so an
   * equipped loadout always changes behavior rather than only adding power.
   * Runs once per hero instance (constructor), covering combat, switching,
   * death respawns and boss restarts alike.
   */
  private applySidegrades(loadout: Record<string, string>): void {
    const aegis = loadout['aegis'];
    if (aegis) {
      this.counterEnabled = true;
      if (aegis === 'launch') {
        this.counterWindowMs = 1500;
        this.counterDamageBonus = 1.6;
        this.counterKnockbackScale = 1.6;
      } else {
        this.counterWindowMs = 3600;
        this.counterDamageBonus = 1.25;
      }
    }

    const tempo = loadout['tempo'];
    if (tempo) {
      this.maxHealth = Math.round(this.maxHealth * 0.85);
      this.health = this.maxHealth;
      this.cooldownMultiplier *= 0.8;
      if (tempo === 'fleet') {
        this.walkSpeedScale = 1.25;
      } else if (tempo === 'cycle') {
        this.cooldownMultiplier *= 0.75;
      }
    }

    const titan = loadout['titan'];
    if (titan) {
      this.aerialExtensionDisabled = true;
      if (titan === 'bulwark') {
        this.damageIntakeScale = 0.65;
        this.jumpPowerScale = 0.8;
      } else if (titan === 'plate') {
        this.damageIntakeScale = 0.8;
        this.jumpPowerScale = 0.92;
      }
    }
  }

  private isCounterWindowActive(): boolean {
    return this.counterEnabled && this.scene.time.now < this.counterWindowUntil;
  }

  // ==========================================================================
  // MAIN UPDATE
  // ==========================================================================

  update(delta: number): void {
    if (this.isDead) {
      this.handleDeath(delta);
      return;
    }

    this.updateTimers(delta);
    this.handleMovement(delta);
    this.handleActions();
    this.updateVisuals(delta);

    // Clear one-shot input flags (justPressed / justReleased) for this frame.
    // Without this, a single jump press would re-trigger every frame.
    this.controls.endFrame();
  }

  protected updateTimers(delta: number): void {
    if (this.attackCooldown > 0) this.attackCooldown -= delta;
    if (this.specialCooldown > 0) this.specialCooldown -= delta;
    if (this.ultimateCooldown > 0) this.ultimateCooldown -= delta;
    if (this.slowTimer > 0) this.slowTimer -= delta;

    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer -= delta;
      if (this.invulnerableTimer <= 0) {
        this.isInvulnerable = false;
        this.clearTint();
        this.setAlpha(1);
      }
    }

    if (this.stateTimer > 0) {
      this.stateTimer -= delta;
      if (this.stateTimer <= 0 && this.state !== 'dead') {
        this.state = 'idle';
      }
    }
  }

  protected handleMovement(delta: number): void {
    if (this.body.onFloor()) this.aerialExtensionUsed = false;

    const canMove =
      this.state !== 'attack' &&
      this.state !== 'ultimate' &&
      this.state !== 'special' &&
      this.state !== 'hurt';

    let direction = 0;
    if (canMove) {
      if (this.controls.isDown('left')) direction = -1;
      else if (this.controls.isDown('right')) direction = 1;
    }

    if (direction !== 0) {
      this.facingDirection = direction < 0 ? 'left' : 'right';
    }

    const slowFactor = this.slowTimer > 0 ? 0.45 : 1;
    const targetSpeed = direction * this.config.walkSpeed * slowFactor * this.walkSpeedScale;
    const response = this.body.onFloor() ? 0.3 : 0.14;
    const blend = 1 - Math.pow(1 - response, delta / (1000 / 60));
    this.setVelocityX(
      Phaser.Math.Linear(this.body.velocity.x, targetSpeed, blend),
    );
    if (this.aerialExtensionUsed) {
      this.setVelocityX(
        Phaser.Math.Clamp(
          this.body.velocity.x,
          -AERIAL_EXTENSION_MAX_SPEED,
          AERIAL_EXTENSION_MAX_SPEED,
        ),
      );
    }

    if (this.isFlying) {
      this.updateFlight(delta);
    } else {
      this.handleJump(delta);
      this.correctCorner(direction);
    }

    this.setFlipX(this.facingDirection === 'left');
  }

  private correctCorner(direction: number): void {
    const body = this.body;
    const hitCeiling = body.blocked.up || body.touching.up;
    if (
      direction === 0 ||
      body.onFloor() ||
      body.velocity.y > 0 ||
      !hitCeiling
    ) {
      return;
    }

    const offset = direction * 4;
    const overlaps = this.scene.physics.overlapRect(
      Math.min(body.position.x, body.position.x + offset),
      body.position.y,
      body.width + Math.abs(offset),
      body.height,
    );
    if (overlaps.some((other) => other !== body && other.enable)) return;

    body.position.x += offset;
    body.updateCenter();
    this.x += offset;
  }

  protected handleJump(delta: number): void {
    const onFloor = this.body.onFloor();
    const now = this.scene.time.now;
    const grounded = onFloor && this.body.velocity.y >= 0;

    if (grounded) this.lastGroundedTime = now;

    if (this.controls.justPressed('jump')) {
      const withinCoyote = now - this.lastGroundedTime <= 110;
      if (grounded || withinCoyote) {
        this.doGroundJump();
      } else if (this.hasDoubleJump && this.airJumpsUsed < 1) {
        this.jumpBufferedTime = -Infinity;
        this.airJumpsUsed += 1;
        this.setVelocityY(-this.config.jumpPower * 0.92 * this.jumpPowerScale);
        this.state = 'jump';
        this.playAnim(`${this.heroId}_jump`);
        Effects.shockwave(this.scene, this.x, this.y, 0x9fd8ff, 60, 260);
      } else {
        this.jumpBufferedTime = now;
      }
    }

    if (this.jumpBufferedTime >= 0) {
      if (now - this.jumpBufferedTime > 120) {
        this.jumpBufferedTime = -Infinity;
      } else if (grounded || now - this.lastGroundedTime <= 110) {
        this.doGroundJump();
      }
    }

    // Variable jump height: releasing jump early while rising cuts the jump.
    if (this.controls.justReleased('jump') && this.body.velocity.y < -200) {
      this.setVelocityY(this.body.velocity.y * 0.5);
    }

    // Floaty apex while the jump button is still held.
    if (
      !onFloor &&
      this.controls.isDown('jump') &&
      this.body.velocity.y > -60 &&
      this.body.velocity.y < 60
    ) {
      const drag = Math.pow(0.9, delta / (1000 / 60));
      this.setVelocityY(this.body.velocity.y * drag);
    }
  }

  private doGroundJump(): void {
    this.jumpBufferedTime = -Infinity;
    this.lastGroundedTime = -Infinity;
    this.setVelocityY(-this.config.jumpPower * this.jumpPowerScale);
    this.airJumpsUsed = 0;
    this.state = 'jump';
    this.playAnim(`${this.heroId}_jump`);
    ((this.scene as any).audio?.jump?.());
  }

  /** Flying heroes override this to control altitude. */
  protected updateFlight(_delta: number): void {
    /* no-op for ground based heroes */
  }

  protected handleActions(): void {
    if (this.state === 'hurt') return;

    if (this.controls.justPressed('attack') && this.attackCooldown <= 0) {
      this.extendAerialAttack();
      this.performBasicAttack();
    }

    if (this.controls.justPressed('special') && this.specialCooldown <= 0) {
      this.performSpecial();
    }

    if (this.controls.justPressed('ultimate') && this.ultimateCooldown <= 0) {
      this.performUltimate();
    }
  }

  private extendAerialAttack(): void {
    if (
      this.aerialExtensionUsed ||
      this.aerialExtensionDisabled ||
      this.body.onFloor() ||
      this.isFlying ||
      this.state === 'special' ||
      this.state === 'ultimate'
    ) {
      return;
    }

    this.aerialExtensionUsed = true;
    const direction = this.facingDirection === 'left' ? -1 : 1;
    const speed = Math.min(
      AERIAL_EXTENSION_MAX_SPEED,
      Math.max(
        this.config.walkSpeed,
        Math.abs(this.body.velocity.x) + AERIAL_EXTENSION_BOOST,
      ),
    );
    this.setVelocityX(direction * speed);
    this.setVelocityY(Math.min(this.body.velocity.y, -AERIAL_EXTENSION_LIFT));
  }

  protected updateVisuals(delta: number): void {
    // Blinking while invulnerable.
    if (this.isInvulnerable) {
      this.blinkTimer -= delta;
      if (this.blinkTimer <= 0) {
        this.blinkTimer = 90;
        this.setAlpha(this.alpha > 0.5 ? 0.35 : 1);
      }
    }

    if (this.state === 'attack' || this.state === 'special' || this.state === 'ultimate') {
      return;
    }

    if (this.body.onFloor()) {
      if (Math.abs(this.body.velocity.x) > 25) {
        this.state = 'run';
        this.playAnim(`${this.heroId}_walk`);
      } else {
        this.state = 'idle';
        this.playAnim(`${this.heroId}_idle`);
      }
    } else {
      this.state = 'jump';
      this.playAnim(`${this.heroId}_jump`);
    }
  }

  protected handleDeath(delta: number): void {
    this.body.setVelocityX(this.body.velocity.x * 0.9);
    this.body.setVelocityY(this.body.velocity.y + 400 * (delta / 1000));
    this.setAlpha(Math.max(0, this.alpha - delta / 900));
    this.setRotation(this.rotation + 0.03);
  }

  // ==========================================================================
  // ACTIONS
  // ==========================================================================

  protected abstract performBasicAttack(): void;
  protected abstract performSpecial(): void;
  protected abstract performUltimate(): void;

  protected startAttack(duration = 260): void {
    this.state = 'attack';
    this.stateTimer = duration;
    this.attackCooldown = this.config.attackCooldown;
    this.playAnim(`${this.heroId}_attack`);
  }

  protected startSpecial(duration = 700): void {
    this.state = 'special';
    this.stateTimer = duration;
    this.specialCooldown = Math.round(this.config.specialCooldown * this.cooldownMultiplier);
    this.playAnim(`${this.heroId}_attack`);
  }

  getAttackDamage(): number {
    const base = Math.round(this.config.attackDamage * this.damageMultiplier);
    if (this.isCounterWindowActive()) {
      return Math.round(base * this.counterDamageBonus);
    }
    return base;
  }

  protected startUltimate(duration = 1100): void {
    this.state = 'ultimate';
    this.stateTimer = duration;
    this.ultimateCooldown = this.config.ultimateCooldown;
    this.setVelocityX(0);
    this.playAnim(`${this.heroId}_attack`);
  }

  /** Damage every enemy inside a rectangle (used by melee attacks). */
  protected hitBox(
    width: number,
    height: number,
    damage: number,
    knockback = 220,
    offsetX = 0,
  ): void {
    const facing = this.facingDirection === 'right' ? 1 : -1;
    const rect = new Phaser.Geom.Rectangle(
      this.x + offsetX * facing - (facing > 0 ? 0 : width),
      this.y - height - 12,
      width,
      height,
    );
    const launchScale = this.isCounterWindowActive() ? this.counterKnockbackScale : 1;
    this.level.damageEnemiesInRect(rect, damage, knockback * launchScale, this.x);
  }

  protected nearestEnemy(maxRange = 900): EnemyLike | null {
    let nearest: EnemyLike | null = null;
    let best = maxRange;
    for (const enemy of this.level.getActiveEnemies()) {
      const distance = Phaser.Math.Distance.Between(
        this.x,
        this.y,
        enemy.x,
        enemy.y,
      );
      if (distance < best) {
        best = distance;
        nearest = enemy;
      }
    }
    return nearest;
  }

  // ==========================================================================
  // DAMAGE
  // ==========================================================================

  takeDamage(amount: number, fromX?: number): void {
    if (this.isInvulnerable || this.isDead) return;

    this.aerialExtensionUsed = false;
    // AEGIS PROTOCOL tradeoff: the retaliation window costs post-hit i-frames.
    const applied = Math.max(1, Math.round(amount * this.damageIntakeScale));
    this.health -= applied;
    this.isHurting = true;
    this.isInvulnerable = true;
    this.invulnerableTimer = this.counterEnabled ? 600 : 900;
    if (this.counterEnabled) {
      this.counterWindowUntil = this.scene.time.now + this.counterWindowMs;
    }
    this.state = 'hurt';
    this.stateTimer = 220;
    this.setTint(0xff7070);

    const direction = fromX === undefined ? -1 : this.x < fromX ? -1 : 1;
    this.setVelocityX(direction * 220);
    this.setVelocityY(-260);

    // Reset combo on hurt
    (this.level as any).progression?.onHurt();

    Effects.damageText(this.scene, this.x, this.y - 90, applied, '#ff5a5a');
    this.level.shake(0.006, 140);
    this.level.juice?.flash(0xff0000, 120);
    this.level.juice?.addTrauma(0.35);

    ((this.scene as any).audio?.hurt?.());

    if (this.health <= 0) {
      this.health = 0;
      this.die();
    }
  }

  heal(amount: number): void {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  die(): void {
    if (this.isDead) return;
    this.aerialExtensionUsed = false;
    this.isDead = true;
    this.health = 0;
    this.state = 'dead';
    this.isFlying = false;
    this.setTint(0xff4040);
    Effects.explosion(this.scene, this.x, this.y - 40, 0xff5a3a, 90);
    this.level.shake(0.02, 400);
    this.level.juice?.slowMo(0.5, 900);
    this.level.juice?.flash(0xffffff, 200);
  }

  /** Retire the old actor without running death effects or leaving physics/listeners behind. */
  retireForSwitch(): void {
    this.isFlying = false;
    this.isHurting = false;
    this.isInvulnerable = false;
    this.invulnerableTimer = 0;
    this.state = 'idle';
    this.stateTimer = 0;
    this.setVelocity(0, 0);
    this.body.enable = false;
    this.anims.stop();
    this.scene.tweens.killTweensOf(this);
    this.removeAllListeners();
    this.destroy();
  }

  getHealthPercentage(): number {
    return (this.health / this.maxHealth) * 100;
  }

  getEnergyPercentage(): number {
    return (this.energy / this.maxEnergy) * 100;
  }

  getUltimateProgress(): number {
    return 1 - this.ultimateCooldown / this.config.ultimateCooldown;
  }

  getUltimateRemaining(): number {
    return Math.max(0, this.ultimateCooldown);
  }

  getSpecialProgress(): number {
    return 1 - this.specialCooldown / this.config.specialCooldown;
  }

  protected playAnim(key: string): void {
    if (this.anims.exists(key)) {
      this.play(key, true);
    }
  }
}
