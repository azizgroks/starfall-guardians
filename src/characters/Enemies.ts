/**
 * The Starless Host - Ward, Stiletto, and Lancer combat roles.
 * Class and texture names remain stable for encounter and animation compatibility.
 */

import Phaser from 'phaser';
import { BaseEnemy, type EnemyConfig } from './BaseEnemy';
import { Projectile } from '../game/Projectile';
import { ensureStarfallEnemyArt } from '../pixelart/characterArt';

function drawDangerDiamond(graphics: Phaser.GameObjects.Graphics, x: number, y: number, radius: number): void {
  graphics.lineBetween(x, y - radius, x + radius, y);
  graphics.lineBetween(x + radius, y, x, y + radius);
  graphics.lineBetween(x, y + radius, x - radius, y);
  graphics.lineBetween(x - radius, y, x, y - radius);
}

function drawInwardChevron(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  angle: number,
  size: number,
): void {
  const pointX = x + Math.cos(angle) * size;
  const pointY = y + Math.sin(angle) * size;
  graphics.lineBetween(x, y, pointX, pointY);
  graphics.lineBetween(x, y, pointX - Math.sin(angle) * size, pointY + Math.cos(angle) * size);
}

// ============================================================================
// STARLESS LANCER (SUPPRESSOR)
// ============================================================================

/**
 * Starless Lancer - a long-rifle suppressor grown around a falling-star core.
 * Ranged shooter with basic pursuit AI.
 */
export class Swarmer extends BaseEnemy {
  private static nextShotId = 1;
  private attackState: 'hold' | 'aim' | 'fire' | 'recover' | 'relocate' = 'hold';
  private stateTime = 0;
  private aimX = 0;
  private aimY = 0;
  private relocationDirection = 0;
  private relocationCount = 0;
  private protector: SentinelDrone | null = null;
  private readonly telegraph: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    ensureStarfallEnemyArt(scene);
    super(scene, x, y, {
      textureKey: 'swarmer_idle_0',
      displayName: 'STARLESS LANCER',
      displayHeight: 80,
      bodyWidthFactor: 0.75,
      bodyHeightFactor: 0.85,
      verticalVisualOffset: 40,
      stats: { maxHealth: 45, speed: 90, damage: 15 },
      ai: { type: 'custom', detectionRange: 460, giveUpDistance: 540 },
      combat: {
        hasMelee: false,
        hasRanged: true,
        rangedKey: 'fx_laser',
        rangedRange: 460,
        rangedCooldown: 2200,
      },
    });
    this.facingDirection = 'right';
    this.telegraph = scene.add.graphics().setDepth(180);
  }

  static resetEncounterState(): void {
    Swarmer.nextShotId = 1;
  }

  setProtector(protector: SentinelDrone | null): void {
    this.protector = protector;
  }

  public override takeDamage(damage: number, source?: number | { x: number }): void {
    if (this.isDead || !this.active || damage <= 0) return;
    const sourceX = typeof source === 'number' ? source : source?.x;
    if (this.protector?.canProtect(this, sourceX)) {
      this.protector.takeDamage(damage, sourceX);
      return;
    }
    super.takeDamage(damage, sourceX);
  }

  protected override dealContactDamage(): void {
    // Suppressors damage only through their committed, telegraphed shots.
  }

  public update(delta: number): void {
    if (this.isDead || !this.active || !this.body) return;
    if (this.scene.sys.isPaused()) {
      this.setVelocityX(0);
      return;
    }
    if (!this.encounterUpdateAllowed()) {
      this.telegraph.clear();
      this.playAnimation('swarmer_idle');
      return;
    }

    // Suppress the legacy instant ranged behavior; this class owns the committed shot.
    this.isAttacking = true;
    super.update(delta);
    if (this.isDead || !this.active) return;
    if (!this.isOnScreen()) Projectile.retireOwned(this);

    const step = Math.min(Math.max(delta, 0), 50);
    this.stateTime += step;
    const player = (this.scene as any).player;
    const hasPlayer = player?.active && player.body && !player.isDead;

    if (!hasPlayer) {
      Projectile.retireAll(this.scene);
      if (this.attackState !== 'hold') this.enterState('hold');
      this.halt();
      this.telegraph.clear();
      this.playAnimation('swarmer_idle');
      return;
    }

    switch (this.attackState) {
      case 'hold':
        this.halt();
        this.telegraph.clear();
        if (this.stateTime >= 320 && Math.abs(player.x - this.x) < 90 && this.body.onFloor()) {
          this.relocationDirection = this.chooseRelocation(player.x);
          this.enterState('relocate');
        } else if (
          this.stateTime >= 320 && this.canAcquire(player) && this.requestAttackSlot()
        ) {
          this.aimX = player.x;
          this.aimY = player.y - 24;
          this.enterState('aim');
          this.drawTelegraph(0xffcc55, 0.8);
        }
        break;

      case 'aim':
        this.halt();
        if (!this.isOnScreen() || !this.isOnScreen(player.x, player.y)) {
          this.enterState('recover');
          break;
        }
        // Track briefly, then commit so every hero can dodge the final firing line.
        if (this.stateTime < 420) {
          this.aimX = player.x;
          this.aimY = player.y - 24;
        }
        this.face(this.aimX - this.x);
        this.drawTelegraph(this.stateTime < 420 ? 0xffcc55 : 0xff5566, 0.9);
        if (this.stateTime >= 720) this.fireCommittedShot(player);
        break;

      case 'fire':
        this.halt();
        this.drawTelegraph(0xff7766, 0.35);
        if (this.stateTime >= 120) this.enterState('recover');
        break;

      case 'recover':
        this.halt();
        this.telegraph.clear();
        if (this.stateTime >= 780) {
          this.relocationDirection = this.chooseRelocation(player.x);
          this.enterState('relocate');
        }
        break;

      case 'relocate':
        this.telegraph.clear();
        if (this.stateTime >= 480 || !this.relocate()) this.enterState('hold');
        break;
    }

    this.isAttacking = this.attackState === 'aim' || this.attackState === 'fire';
    this.setFlipX(this.facingDirection === 'left');
    if (!this.body.onFloor()) {
      this.playAnimation('swarmer_jump');
    } else {
      this.playAnimation(Math.abs(this.body.velocity.x) > 20 ? 'swarmer_run' : 'swarmer_idle');
    }
    if (this.attackState === 'aim') this.setTexture('swarmer_anticipation');
    else if (this.attackState === 'fire') this.setTexture('swarmer_active');
    else if (this.attackState === 'recover') this.setTexture('swarmer_recovery');
  }

  protected override onDamageTaken(damage: number): void {
    if (damage <= 0 || this.isDead) return;
    // Any hero can interrupt a wind-up; recovery is the shared punish window.
    if (this.body.onFloor()) this.armComboOpening('launch', 1000);
    else this.clearComboOpening();
    this.enterState('recover');
  }

  public override die(): void {
    if (this.isDead) return;
    this.cancelAttack();
    Projectile.retireOwned(this);
    super.die();
  }

  public override destroy(fromScene?: boolean): void {
    this.cancelAttack();
    Projectile.retireOwned(this);
    this.telegraph?.destroy();
    super.destroy(fromScene);
  }

  private enterState(state: typeof this.attackState): void {
    this.attackState = state;
    this.stateTime = 0;
    this.isHurting = false;
    this.isAttacking = state === 'aim' || state === 'fire';
    if (!this.isAttacking) this.releaseAttackSlot();
    this.telegraph.clear();
    if (state === 'recover') this.setTint(0xff9966);
    else this.clearTint();
  }

  private fireCommittedShot(player: any): void {
    const facing = this.facingDirection === 'right' ? 1 : -1;
    const x = this.x + facing * 30;
    const y = this.y - 30;
    const dx = this.aimX - x;
    const dy = this.aimY - y;
    const distance = Math.hypot(dx, dy);
    if (
      player?.active && !player.isDead && distance > 1 && distance <= 520
      && this.isOnScreen() && this.hasClearPath(x, y, this.aimX, this.aimY)
    ) {
      const speed = 360;
      this.scene.events.emit('spawnProjectile', {
        x,
        y,
        vx: dx / distance * speed,
        vy: dy / distance * speed,
        damage: this.damage,
        texture: 'fx_laser',
        tint: 0xff3366,
        scale: 1,
        width: 32,
        height: 12,
        life: 2600,
        fromPlayer: false,
        owner: this,
        projectileId: Swarmer.nextShotId++,
      });
      this.attackSound?.play();
    }
    this.enterState('fire');
  }

  private canAcquire(player: any): boolean {
    const distance = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
    return distance >= 90 && distance <= 460
      && Math.abs(player.y - this.y) <= 180
      && this.body.onFloor()
      && this.isOnScreen() && this.isOnScreen(player.x, player.y)
      && this.hasClearPath(this.x, this.y - 30, player.x, player.y - 24);
  }

  private chooseRelocation(playerX: number): number {
    const dx = playerX - this.x;
    if (Math.abs(dx) < 170) return dx >= 0 ? -1 : 1;
    if (Math.abs(dx) > 340) return Math.sign(dx);
    this.relocationCount += 1;
    return this.relocationCount % 2 === 0 ? 1 : -1;
  }

  private relocate(): boolean {
    const direction = this.relocationDirection;
    if (!this.body.onFloor() || direction === 0 || !this.hasGroundAhead(direction)) {
      this.halt();
      return false;
    }
    const blocked = direction < 0
      ? this.body.blocked.left || this.body.touching.left
      : this.body.blocked.right || this.body.touching.right;
    const bounds = this.scene.physics.world.bounds;
    const nextX = this.body.center.x + direction * (this.body.halfWidth + 12);
    if (blocked || (bounds.width > 0 && (nextX < bounds.left || nextX > bounds.right))) {
      this.halt();
      return false;
    }
    this.face(direction);
    this.setVelocityX(direction * this.speed * 0.75);
    return true;
  }

  private hasGroundAhead(direction: number): boolean {
    const ahead = this.body.center.x + direction * (this.body.halfWidth + 16);
    return this.scene.physics.overlapRect(ahead - 3, this.body.bottom, 6, 20, true, true)
      .some((body) => body !== this.body && body.enable && body.immovable);
  }

  private hasClearPath(fromX: number, fromY: number, toX: number, toY: number): boolean {
    const distance = Math.hypot(toX - fromX, toY - fromY);
    const steps = Math.max(1, Math.ceil(distance / 12));
    for (let i = 1; i <= steps; i += 1) {
      const x = Phaser.Math.Linear(fromX, toX, i / steps);
      const y = Phaser.Math.Linear(fromY, toY, i / steps);
      if (this.scene.physics.overlapRect(x - 2, y - 2, 4, 4, true, true)
        .some((body) => body !== this.body && body.enable && body.immovable)) {
        return false;
      }
    }
    return true;
  }

  private drawTelegraph(color: number, alpha: number): void {
    const facing = this.facingDirection === 'right' ? 1 : -1;
    const x = this.x + facing * 30;
    const y = this.y - 30;
    this.telegraph.clear();
    for (const [width, stroke, opacity] of [[6, 0x101522, 0.9], [2, color, alpha]]) {
      this.telegraph.lineStyle(width, stroke, opacity);
      this.telegraph.lineBetween(x, y, this.aimX, this.aimY);
      drawDangerDiamond(this.telegraph, x, y, 9);
      drawDangerDiamond(this.telegraph, this.aimX, this.aimY, 16);
      drawInwardChevron(this.telegraph, this.aimX - 26, this.aimY, 0, 8);
      drawInwardChevron(this.telegraph, this.aimX + 26, this.aimY, Math.PI, 8);
      drawInwardChevron(this.telegraph, this.aimX, this.aimY - 26, Math.PI / 2, 8);
      drawInwardChevron(this.telegraph, this.aimX, this.aimY + 26, -Math.PI / 2, 8);
    }
  }

  private face(dx: number): void {
    if (dx > 1) this.facingDirection = 'right';
    else if (dx < -1) this.facingDirection = 'left';
  }

  private halt(): void {
    this.setVelocityX(0);
  }

  private isOnScreen(x = this.x, y = this.y): boolean {
    return Number.isFinite(x) && Number.isFinite(y)
      && this.scene.cameras.main.worldView.contains(x, y);
  }

  private cancelAttack(): void {
    this.releaseAttackSlot();
    this.protector?.setProtectedAlly(null);
    this.protector = null;
    this.attackState = 'hold';
    this.stateTime = 0;
    this.isAttacking = false;
    this.telegraph?.clear();
  }
}

// ============================================================================
// STARLESS WARD (SHIELD)
// ============================================================================

/**
 * Starless Ward - a ground defender whose visible slab defines its guard arc.
 * Frontal pressure, heavy hits, or attacks from behind all provide counterplay.
 */
export class SentinelDrone extends BaseEnemy {
  private shieldState:
    | 'advance'
    | 'anticipation'
    | 'active'
    | 'recovery'
    | 'guardBreak'
    | 'punish' = 'advance';
  private stateTime = 0;
  private guard = 36;
  private attackHasHit = false;
  private navigationLock = 0;
  private shield: Phaser.GameObjects.Rectangle;
  private formationLink: Phaser.GameObjects.Graphics;
  private protectedAlly: Swarmer | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    ensureStarfallEnemyArt(scene);
    super(scene, x, y, {
      textureKey: 'sentinel_idle_0',
      displayName: 'STARLESS WARD',
      displayHeight: 90,
      bodyWidthFactor: 0.7,
      bodyHeightFactor: 0.8,
      verticalVisualOffset: 30,
      stats: { maxHealth: 90, speed: 72, damage: 20 },
      ai: { type: 'custom', detectionRange: 430, giveUpDistance: 650 },
    });
    this.facingDirection = 'right';
    this.shield = scene.add.rectangle(x, y, 14, 66, 0x303852, 0.78)
      .setStrokeStyle(3, 0xffd166, 0.95)
      .setDepth(180);
    this.formationLink = scene.add.graphics().setDepth(181);
    this.updateShield();
  }

  setProtectedAlly(ally: Swarmer | null): void {
    if (this.protectedAlly && this.protectedAlly !== ally) {
      this.protectedAlly.setProtector(null);
    }
    this.protectedAlly = ally;
    ally?.setProtector(this);
    if (!ally && this.formationLink?.active) this.formationLink.clear();
  }

  isFormationIntact(ally = this.protectedAlly): boolean {
    return Boolean(
      ally && this.active && !this.isDead && ally.active && !ally.isDead
      && this.isEncounterReady()
      && this.shieldState !== 'guardBreak' && this.shieldState !== 'punish'
      && Math.abs(ally.x - this.x) <= 210 && Math.abs(ally.y - this.y) <= 90,
    );
  }

  /** Only hits crossing the visible shield are intercepted; flanks always work. */
  canProtect(ally: Swarmer, sourceX?: number): boolean {
    if (ally !== this.protectedAlly || !this.isFormationIntact(ally)) return false;
    const originX = sourceX ?? (this.scene as any).player?.x;
    if (!Number.isFinite(originX)) return false;
    const sourceSide = Math.sign(originX - this.x);
    const allySide = Math.sign(ally.x - this.x);
    return sourceSide === this.facingSign() && sourceSide === -allySide;
  }

  public update(delta: number): void {
    if (this.isDead || !this.active || !this.body) return;
    if (!this.encounterUpdateAllowed()) {
      this.halt();
      this.playAnimation('sentinel_idle');
      this.updateShield();
      return;
    }

    const step = Math.min(Math.max(delta, 0), 50);
    this.stateTime += step;
    this.navigationLock = Math.max(0, this.navigationLock - step);
    this.isAttacking = this.shieldState === 'anticipation' || this.shieldState === 'active';
    this.setFlipX(this.facingDirection === 'left');
    this.updateShield();

    const player = (this.scene as any).player;
    if (!player?.active || !player.body || player.isDead) {
      this.halt();
      this.playAnimation('sentinel_idle');
      return;
    }

    const dx = player.x - this.x;
    const distance = Math.abs(dx);
    const inFront = Math.sign(dx || this.facingSign()) === this.facingSign();

    switch (this.shieldState) {
      case 'advance':
        this.face(dx);
        if (distance <= 92 && Math.abs(player.y - this.y) < 80 && inFront) {
          if (this.requestAttackSlot()) this.enterState('anticipation');
          this.halt();
        } else {
          this.advance(dx);
        }
        break;
      case 'anticipation':
        this.halt();
        this.shield.setFillStyle(0xffcc55, 0.65);
        if (this.stateTime >= 420) this.enterState('active');
        break;
      case 'active':
        this.halt();
        this.shield.setFillStyle(0xff6655, 0.7);
        if (!this.attackHasHit && this.stateTime >= 90 && this.stateTime <= 260) {
          this.tryShieldBash(player);
        }
        if (this.stateTime >= 280) this.enterState('recovery');
        break;
      case 'recovery':
        this.halt();
        if (this.stateTime >= 520) {
          this.guard = Math.min(36, this.guard + 12);
          this.enterState('advance');
        }
        break;
      case 'guardBreak':
        this.halt();
        if (this.stateTime >= 120) this.clearTint();
        if (this.stateTime >= 180) this.enterState('punish');
        break;
      case 'punish':
        this.halt();
        if (this.stateTime >= 1400) {
          this.guard = 36;
          this.clearComboOpening();
          this.enterState('advance');
        }
        break;
    }

    this.playAnimation(
      this.shieldState === 'advance' && Math.abs(this.body.velocity.x) > 10
        ? 'sentinel_walk'
        : 'sentinel_idle',
    );
    if (this.shieldState === 'anticipation') this.setTexture('sentinel_anticipation');
    else if (this.shieldState === 'active') this.setTexture('sentinel_active');
    else if (this.shieldState === 'recovery') this.setTexture('sentinel_recovery');
    else if (this.shieldState === 'guardBreak' || this.shieldState === 'punish') {
      this.setTexture('sentinel_guard_break');
    }
    this.updateShield();
  }

  public override takeDamage(damage: number, source?: number | { x: number }): void {
    if (this.isDead || !this.active || damage <= 0) return;

    const player = (this.scene as any).player;
    const sourceX = (typeof source === 'number' ? source : source?.x) ?? player?.x;
    const fromBehind = sourceX !== undefined
      && Math.sign(sourceX - this.x) !== this.facingSign();
    const guarding = this.shieldState === 'advance'
      || this.shieldState === 'anticipation'
      || this.shieldState === 'active'
      || this.shieldState === 'recovery';

    if (guarding && !fromBehind) {
      this.guard -= damage;
      this.emitGuardImpact(damage >= 25 ? 0xffdd66 : 0x88eeff);
      if (this.guard > 0 && damage < 25) return;
      this.breakGuard();
      return;
    }

    super.takeDamage(damage);
  }

  public override die(): void {
    if (this.isDead) return;
    this.releaseAttackSlot();
    this.setProtectedAlly(null);
    this.shield.destroy();
    this.formationLink.destroy();
    super.die();
  }

  public override destroy(fromScene?: boolean): void {
    this.releaseAttackSlot();
    this.setProtectedAlly(null);
    this.shield?.destroy();
    this.formationLink?.destroy();
    super.destroy(fromScene);
  }

  private enterState(state: typeof this.shieldState): void {
    this.shieldState = state;
    this.stateTime = 0;
    this.attackHasHit = false;
    this.isHurting = false;
    this.isAttacking = state === 'anticipation' || state === 'active';
    if (!this.isAttacking) this.releaseAttackSlot();
    this.shield.setFillStyle(0x303852, 0.78);
  }

  private breakGuard(): void {
    this.guard = 0;
    this.enterState('guardBreak');
    this.armComboOpening('guardBreak', 1800);
    this.setTint(0xffdd66);
    const juice = (this.scene as any).juice;
    juice?.burst?.(this.x, this.y - 20, 0xffdd66, 8);
    juice?.popup?.(
      this.x,
      this.y - 55,
      this.protectedAlly ? 'ECLIPSE BROKEN — LANCER EXPOSED' : 'WARD FRACTURED',
    );
  }

  private tryShieldBash(player: any): void {
    const view = this.scene.cameras.main.worldView;
    if (!view.contains(this.x, this.y) || !view.contains(player.x, player.y)) {
      this.enterState('recovery');
      return;
    }
    const facing = this.facingSign();
    const dx = (player.x - this.x) * facing;
    if (dx < 0 || dx > 104 || Math.abs(player.y - this.y) > 70) return;
    this.attackHasHit = true;
    if (!player.isInvulnerable && !player.isDead) player.takeDamage(this.damage);
  }

  private advance(dx: number): void {
    const direction = Math.sign(dx);
    if (Math.abs(dx) > 520 || this.navigationLock > 0 || !this.body.onFloor()) {
      this.halt();
      return;
    }
    const ally = this.protectedAlly;
    if (
      ally && this.isFormationIntact(ally) && Math.abs(ally.x - this.x) >= 150
      && direction === Math.sign(this.x - ally.x)
    ) {
      this.halt();
      return;
    }
    const blockedAhead = direction < 0
      ? this.body.blocked.left || this.body.touching.left
      : direction > 0 && (this.body.blocked.right || this.body.touching.right);
    if (blockedAhead) {
      this.halt();
      this.navigationLock = 220;
      return;
    }
    if (Math.abs(dx) <= 76 || !this.hasGroundAhead(direction)) {
      this.halt();
      return;
    }
    this.setVelocityX(direction * this.speed);
  }

  private hasGroundAhead(direction: number): boolean {
    if (direction === 0) return false;
    const ahead = this.body.center.x + direction * (this.body.halfWidth + 18);
    return this.scene.physics.overlapRect(ahead - 3, this.body.bottom, 6, 18, true, true)
      .some((body) => body !== this.body && body.enable);
  }

  private face(dx: number): void {
    if (dx !== 0 && this.shieldState === 'advance') {
      this.facingDirection = dx > 0 ? 'right' : 'left';
    }
  }

  private facingSign(): number {
    return this.facingDirection === 'right' ? 1 : -1;
  }

  private halt(): void {
    this.setVelocityX(0);
  }

  private updateShield(): void {
    if (!this.shield?.active) return;
    const raised = this.shieldState !== 'guardBreak' && this.shieldState !== 'punish';
    this.shield.setVisible(raised);
    this.shield.setPosition(this.x + this.facingSign() * 35, this.y - 8);
    this.formationLink.clear();
    if (raised) {
      this.formationLink.lineStyle(5, 0x101522, 0.9);
      drawDangerDiamond(this.formationLink, this.shield.x, this.shield.y, 9);
      this.formationLink.lineStyle(2, 0xffd166, 0.95);
      drawDangerDiamond(this.formationLink, this.shield.x, this.shield.y, 9);
    }
    const ally = this.protectedAlly;
    if (ally && this.canProtect(ally)) {
      this.formationLink.lineStyle(2, 0xf0627b, 0.65);
      this.formationLink.lineBetween(this.shield.x, this.shield.y, ally.x, ally.y - 30);
      drawDangerDiamond(this.formationLink, ally.x, ally.y - 30, 42);
    }
  }

  private emitGuardImpact(color: number): void {
    const juice = (this.scene as any).juice;
    juice?.burst?.(this.shield.x, this.shield.y, color, 4);
  }
}

// ============================================================================
// STARLESS STILETTO (DIVER)
// ============================================================================

/**
 * Starless Stiletto - a serrated flier that folds into a needle before diving.
 * Weak individually but dangerous in groups.
 */
export class Ripper extends BaseEnemy {
  private diveState: 'hover' | 'aim' | 'dive' | 'recovery' | 'return' = 'hover';
  private stateTime = 0;
  private readonly homeX: number;
  private readonly homeY: number;
  private diveX = 0;
  private diveY = 0;
  private diveOriginX = 0;
  private diveOriginY = 0;
  private telegraph: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    ensureStarfallEnemyArt(scene);
    const config: EnemyConfig = {
      textureKey: 'ripper_idle_0',
      displayName: 'STARLESS STILETTO',
      displayHeight: 60,
      bodyWidthFactor: 0.6,
      bodyHeightFactor: 0.7,
      verticalVisualOffset: 20,
      hasGravity: false,
      stats: {
        maxHealth: 30,
        speed: 140,
        damage: 12,
      },
      ai: {
        type: 'custom',
        detectionRange: 360,
        giveUpDistance: 480,
      },
    };

    super(scene, x, y, config);
    this.homeX = x;
    this.homeY = y;
    this.body.setAllowGravity(false);
    this.facingDirection = 'right';
    this.telegraph = scene.add.graphics().setDepth(180);
  }

  public update(delta: number): void {
    if (this.isDead || !this.active || !this.body) return;
    if (this.scene.sys.isPaused()) {
      this.setVelocity(0, 0);
      return;
    }
    if (!this.encounterUpdateAllowed()) {
      this.telegraph.clear();
      this.playAnimation('ripper_idle');
      return;
    }

    const step = Math.min(Math.max(delta, 0), 50);
    this.stateTime += step;
    this.isAttacking = this.diveState === 'aim' || this.diveState === 'dive';
    this.keepInsideArena();

    const player = (this.scene as any).player;
    const hasPlayer = player?.active && player.body && !player.isDead;

    switch (this.diveState) {
      case 'hover':
        this.telegraph.clear();
        this.playAnimation(Math.abs(this.body.velocity.x) > 30 ? 'ripper_fly' : 'ripper_idle');
        if (!hasPlayer || !this.isOnScreen()) {
          this.setVelocity(0, 0);
          break;
        }
        this.flyToward(player.x, player.y - 145, this.speed);
        if (
          this.stateTime >= 650
          && Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y) <= 390
          && this.isOnScreen(player.x, player.y)
          && this.hasClearPath(this.x, this.y, player.x, player.y)
          && this.requestAttackSlot()
        ) {
          this.diveX = player.x;
          this.diveY = player.y;
          this.diveOriginX = this.x;
          this.diveOriginY = this.y;
          this.enterState('aim');
        }
        break;

      case 'aim':
        this.setVelocity(0, 0);
        this.playAnimation('ripper_idle');
        this.drawTelegraph(0xffcc55, 0.85);
        if (!this.isOnScreen() || !this.hasClearPath(this.x, this.y, this.diveX, this.diveY)) {
          this.enterState('return');
        } else if (this.stateTime >= 520) {
          this.attackSound?.play();
          this.enterState('dive');
        }
        break;

      case 'dive': {
        this.playAnimation('ripper_dash');
        this.drawTelegraph(0xff6655, 0.45);
        const distance = Phaser.Math.Distance.Between(this.x, this.y, this.diveX, this.diveY);
        const travel = 460 * step / 1000;
        const nextX = this.x + (this.diveX - this.diveOriginX) / Math.max(1, Phaser.Math.Distance.Between(this.diveOriginX, this.diveOriginY, this.diveX, this.diveY)) * travel;
        const nextY = this.y + (this.diveY - this.diveOriginY) / Math.max(1, Phaser.Math.Distance.Between(this.diveOriginX, this.diveOriginY, this.diveX, this.diveY)) * travel;
        const hitGeometry = !this.body.blocked.none || this.body.touching.left
          || this.body.touching.right || this.body.touching.up || this.body.touching.down;
        if (
          !this.isOnScreen()
          || hitGeometry
          || distance <= Math.max(24, travel)
          || this.stateTime >= 800
          || !this.hasClearPath(this.x, this.y, nextX, nextY)
        ) {
          this.enterState('recovery');
          break;
        }
        const angle = Phaser.Math.Angle.Between(this.diveOriginX, this.diveOriginY, this.diveX, this.diveY);
        this.setVelocity(Math.cos(angle) * 460, Math.sin(angle) * 460);
        if (this.isOnScreen(player?.x, player?.y)) this.dealContactDamage();
        break;
      }

      case 'recovery':
        this.setVelocity(0, 0);
        this.telegraph.clear();
        this.playAnimation('ripper_idle');
        if (this.stateTime >= 700) this.enterState('return');
        break;

      case 'return':
        this.telegraph.clear();
        this.playAnimation('ripper_fly');
        this.flyToward(this.homeX, this.homeY, this.speed * 1.25);
        if (
          Phaser.Math.Distance.Between(this.x, this.y, this.homeX, this.homeY) < 24
          || this.stateTime >= 2200
        ) {
          this.enterState('hover');
        }
        break;
    }

    const facingX = this.diveState === 'aim' || this.diveState === 'dive'
      ? this.diveX
      : hasPlayer ? player.x : this.homeX;
    if (Math.abs(facingX - this.x) > 2) {
      this.facingDirection = facingX > this.x ? 'right' : 'left';
    }
    this.setFlipX(this.facingDirection === 'left');
    if (this.diveState === 'aim' || this.diveState === 'dive') {
      this.setTexture(this.diveState === 'aim' ? 'ripper_anticipation' : 'ripper_active');
      const angle = Phaser.Math.Angle.Between(this.x, this.y, this.diveX, this.diveY);
      this.setRotation(angle + Math.PI / 2);
    } else {
      this.setRotation(0);
      if (this.diveState === 'recovery') this.setTexture('ripper_recovery');
    }
  }

  protected override onDamageTaken(damage: number): void {
    void damage;
    if (this.diveState !== 'return') this.enterState('recovery');
  }

  public override die(): void {
    if (this.isDead) return;
    this.cancelDive();
    super.die();
  }

  public override destroy(fromScene?: boolean): void {
    this.cancelDive();
    this.telegraph?.destroy();
    super.destroy(fromScene);
  }

  private enterState(state: typeof this.diveState): void {
    this.diveState = state;
    this.stateTime = 0;
    this.isAttacking = state === 'aim' || state === 'dive';
    if (!this.isAttacking) this.releaseAttackSlot();
    this.setVelocity(0, 0);
    this.clearTint();
    this.telegraph.clear();
    if (state === 'aim') this.setTint(0xffcc55);
    if (state === 'dive') this.setTint(0xffff88);
    if (state === 'recovery') this.setTint(0xff9966);
  }

  private cancelDive(): void {
    this.releaseAttackSlot();
    this.diveState = 'return';
    this.stateTime = 0;
    this.isAttacking = false;
    this.setVelocity(0, 0);
    this.telegraph?.clear();
  }

  private drawTelegraph(color: number, alpha: number): void {
    this.telegraph.clear();
    for (const [width, stroke, opacity] of [[7, 0x101522, 0.9], [3, color, alpha]]) {
      this.telegraph.lineStyle(width, stroke, opacity);
      this.telegraph.lineBetween(this.diveOriginX, this.diveOriginY, this.diveX, this.diveY);
      drawDangerDiamond(this.telegraph, this.diveOriginX, this.diveOriginY, 16);
      drawDangerDiamond(this.telegraph, this.diveX, this.diveY, 22);
      drawInwardChevron(this.telegraph, this.diveX - 30, this.diveY, 0, 9);
      drawInwardChevron(this.telegraph, this.diveX + 30, this.diveY, Math.PI, 9);
      drawInwardChevron(this.telegraph, this.diveX, this.diveY - 30, Math.PI / 2, 9);
      drawInwardChevron(this.telegraph, this.diveX, this.diveY + 30, -Math.PI / 2, 9);
    }
  }

  private flyToward(x: number, y: number, speed: number): void {
    const dx = x - this.x;
    const dy = y - this.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 16) {
      this.setVelocity(0, Math.sin(this.stateTime / 180) * 12);
      return;
    }

    const vx = dx / distance * speed;
    const vy = dy / distance * speed;
    const travel = Math.min(distance, speed / 30);
    const nextX = this.x + dx / distance * travel;
    const nextY = this.y + dy / distance * travel;
    if (this.hasClearPath(this.x, this.y, nextX, nextY)) {
      this.setVelocity(vx, vy);
    } else if (this.hasClearPath(this.x, this.y, this.x + Math.sign(dx) * travel, this.y)) {
      this.setVelocity(Math.sign(dx) * speed, 0);
    } else if (this.hasClearPath(this.x, this.y, this.x, this.y + Math.sign(dy) * travel)) {
      this.setVelocity(0, Math.sign(dy) * speed);
    } else {
      this.setVelocity(0, 0);
    }
  }

  private hasClearPath(fromX: number, fromY: number, toX: number, toY: number): boolean {
    const distance = Math.hypot(toX - fromX, toY - fromY);
    const steps = Math.max(1, Math.ceil(distance / 12));
    for (let i = 1; i <= steps; i += 1) {
      const x = Phaser.Math.Linear(fromX, toX, i / steps);
      const y = Phaser.Math.Linear(fromY, toY, i / steps);
      const blocked = this.scene.physics.overlapRect(x - 3, y - 3, 6, 6, true, true)
        .some((body) => body !== this.body && body.enable && body.immovable);
      if (blocked) return false;
    }
    return true;
  }

  private isOnScreen(x = this.x, y = this.y): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const view = this.scene.cameras.main.worldView;
    return view.contains(x, y);
  }

  private keepInsideArena(): void {
    const bounds = this.scene.physics.world.bounds;
    if (bounds.width <= 0 || bounds.height <= 0) return;
    const minX = bounds.left + this.body.halfWidth;
    const maxX = bounds.right - this.body.halfWidth;
    const minY = bounds.top + this.body.halfHeight;
    const maxY = bounds.bottom - this.body.halfHeight;
    if (this.x < minX || this.x > maxX || this.y < minY || this.y > maxY) {
      this.setPosition(
        Phaser.Math.Clamp(this.x, minX, maxX),
        Phaser.Math.Clamp(this.y, minY, maxY),
      );
      this.setVelocity(0, 0);
      if (this.diveState === 'aim' || this.diveState === 'dive') this.enterState('return');
    }
  }
}

// ============================================================================
// UTILITY: Enemy factory function
// ============================================================================

/**
 * Create an enemy by type string.
 * @param scene - The scene to create the enemy in
 * @param type - Enemy type: 'swarmer', 'sentinel', 'ripper'
 * @param x - X position
 * @param y - Y position
 */
export function createEnemy(
  scene: Phaser.Scene,
  type: 'swarmer' | 'sentinel' | 'ripper',
  x: number,
  y: number,
): BaseEnemy {
  switch (type) {
    case 'swarmer':
      return new Swarmer(scene, x, y);
    case 'sentinel':
      return new SentinelDrone(scene, x, y);
    case 'ripper':
      return new Ripper(scene, x, y);
    default:
      throw new Error(`Unknown enemy type: ${type}`);
  }
}