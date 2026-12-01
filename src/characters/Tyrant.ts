/**
 * THE TYRANT — sovereign of the Starless Host.
 *
 * Boss phases based on health thresholds:
 * - 100% - 70%: Basic attacks only
 * - 70% - 35%: Summon adds, cooldown faster
 * - 35% - 0%: All attacks + arena hazards
 */

import Phaser from 'phaser';
import { CONTENT } from '../game/content';
import { Effects } from '../game/Effects';
import type { LevelApi, ProjectileOptions } from '../game/LevelApi';
import { BaseEnemy, type EnemyConfig } from './BaseEnemy';
import { Swarmer } from './Enemies';
import { DIFFICULTY, Progression } from '../game/Progression';
import gameConfig from '../gameConfig.json';
import * as utils from '../utils';

type TyrantState = 'IDLE' | 'TELEGRAPH' | 'ATTACK' | 'RECOVER' | 'PUNISH' | 'PHASE_TRANSITION';
type TyrantAttack = 'aimedShots' | 'radialRing' | 'groundSlam' | 'chargeDash' | 'summonAdds';

interface TyrantAttackProfile {
  name: string;
  anticipationMs: number;
  activeFrames: number;
  recoveryMs: number;
  punishWindowMs: number;
  dangerZone: string;
}

const TYRANT_ATTACK_PROFILES: Record<TyrantAttack, TyrantAttackProfile> = {
  aimedShots: {
    name: 'Starfall Lance',
    anticipationMs: 720,
    activeFrames: 12,
    recoveryMs: 360,
    punishWindowMs: 620,
    dangerZone: 'Three bright lances travel along the marked horizontal firing lane.',
  },
  radialRing: {
    name: 'Dead Moon Nova',
    anticipationMs: 900,
    activeFrames: 18,
    recoveryMs: 420,
    punishWindowMs: 700,
    dangerZone: 'Eight visible bolts leave a safe gap between adjacent radial paths.',
  },
  groundSlam: {
    name: 'Tyrant Quake',
    anticipationMs: 1040,
    activeFrames: 24,
    recoveryMs: 480,
    punishWindowMs: 760,
    dangerZone: 'The floor marker becomes a close-range shockwave; jump or leave its radius.',
  },
  chargeDash: {
    name: 'Voidbreaker Rush',
    anticipationMs: 820,
    activeFrames: 20,
    recoveryMs: 440,
    punishWindowMs: 720,
    dangerZone: 'The full dash lane is marked before the Tyrant crosses it.',
  },
  summonAdds: {
    name: 'Starfall Muster',
    anticipationMs: 960,
    activeFrames: 15,
    recoveryMs: 400,
    punishWindowMs: 680,
    dangerZone: 'No direct damage; marked arrival zones summon two Starfall swarmers.',
  },
};

// Follow-ups always pass through recovery and punish; patterns never stack active damage.
const PHASE_TWO_PATTERNS: readonly { name: string; attacks: readonly TyrantAttack[] }[] = [
  { name: 'ADAPTIVE MUSTER', attacks: ['summonAdds'] },
  { name: 'LANCE / RUSH', attacks: ['aimedShots', 'chargeDash'] },
  { name: 'QUAKE / NOVA', attacks: ['groundSlam', 'radialRing'] },
  { name: 'NOVA / LANCE', attacks: ['radialRing', 'aimedShots'] },
];

// The finale recombines the established moves once, without adding new mechanics.
const PHASE_THREE_PATTERN = {
  name: 'TYRANT ASCENDANT',
  attacks: ['groundSlam', 'chargeDash', 'radialRing', 'aimedShots'] as readonly TyrantAttack[],
};

const DANGER_DEPTH = 220;
const WEAK_POINT_DEPTH = 230;
const INTRO_DEPTH = 300;

export class Tyrant extends BaseEnemy {
  public displayName = 'THE TYRANT';

  private bossState: TyrantState = 'IDLE';
  private stateTimer = 0;

  private currentAttack: TyrantAttack | null = null;
  private attackCooldown = 1200;
  private attackFacing: 1 | -1 = 1;
  private attackTelegraphs: Phaser.GameObjects.GameObject[] = [];
  private dashStartX = 0;
  private dashEndX = 0;
  private summonSpawnXs: number[] = [];

  private openingAttackCount = 0;
  private observedTravel = 0;
  private observedAirborneMs = 0;
  private lastPlayerX: number | null = null;
  private lastPlayerY: number | null = null;
  private phaseTwoPattern = 0;
  private phaseTwoStep = 0;
  private twistDemonstrated = false;
  private attunedHero: unknown = null;
  private sameHeroHits = 0;

  private isTransitioning = false;
  private transitionPhase = 1;

  private spikeHazards: Phaser.GameObjects.Rectangle[] = [];
  private spikeTimer = 0;
  private spikeMarkers: Phaser.GameObjects.Rectangle[] = [];
  private combatObjects: Phaser.GameObjects.GameObject[] = [];
  private combatTimers: Phaser.Time.TimerEvent[] = [];
  private combatTweens: Phaser.Tweens.Tween[] = [];
  private summonedAdds: Swarmer[] = [];
  private weakPoint: Phaser.GameObjects.Container | null = null;
  private spawnIntroObjects: Phaser.GameObjects.GameObject[] = [];

  private levelApi: LevelApi;

  constructor(scene: Phaser.Scene, x: number, y: number, levelApi?: LevelApi) {
    const config: EnemyConfig = {
      textureKey: 'tyrant_idle_0',
      displayName: 'THE TYRANT',
      displayHeight: 160,
      bodyWidthFactor: 0.85,
      bodyHeightFactor: 0.9,
      verticalVisualOffset: 60,
      stats: {
        maxHealth: gameConfig.bossConfig.maxHealth.value,
        speed: 100,
        damage: 35,
      },
      ai: {
        type: 'chase',
        detectionRange: 600,
        giveUpDistance: 800,
      },
    };

    super(scene, x, y, config);
    this.isBoss = true;
    this.levelApi = levelApi ?? (this.scene as any);
    this.createWeakPointPresentation();
    this.createSpawnIntroduction();
    this.once('destroy', () => {
      this.clearSpawnIntroduction();
      this.weakPoint?.destroy();
      this.weakPoint = null;
    });
  }

  private createWeakPointPresentation(): void {
    const ring = this.scene.add.circle(0, 0, 19)
      .setFillStyle(0x000000, 0)
      .setStrokeStyle(2, 0xffffff, 0.95);
    const core = this.scene.add.rectangle(0, 0, 7, 7, 0xffd166)
      .setStrokeStyle(2, 0x171a2d, 1)
      .setRotation(Math.PI / 4);
    this.weakPoint = this.scene.add.container(this.x, this.y - 28, [ring, core])
      .setDepth(WEAK_POINT_DEPTH);
  }

  private createSpawnIntroduction(): void {
    const panelWidth = Math.min(560, this.scene.scale.width - 32);
    const centerX = this.scene.scale.width / 2;
    const centerY = 120;
    const left = centerX - panelWidth / 2;
    const textX = left + 112;
    const panel = this.scene.add.rectangle(centerX, centerY, panelWidth, 112, 0x090b16, 0.94)
      .setStrokeStyle(2, 0xf0627b, 1)
      .setScrollFactor(0)
      .setDepth(INTRO_DEPTH);
    const portrait = this.scene.add.image(left + 58, centerY, 'tyrant_portrait')
      .setDisplaySize(80, 80)
      .setScrollFactor(0)
      .setDepth(INTRO_DEPTH + 1);
    const title = this.scene.add.text(textX, centerY - 32, 'THE TYRANT', {
      color: '#ffffff',
      fontFamily: 'Rajdhani, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(INTRO_DEPTH + 1);
    const faction = this.scene.add.text(textX, centerY, 'STARLESS REGENT · SOVEREIGN OF THE HOST', {
      color: '#f0627b',
      fontFamily: 'Rajdhani, sans-serif',
      fontSize: '16px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(INTRO_DEPTH + 1);
    const declaration = this.scene.add.text(textX, centerY + 30, '“YOUR LAST LIGHT WILL BE MY CROWN.”', {
      color: '#d8d2c0',
      fontFamily: 'Inter, sans-serif',
      fontSize: '16px',
    }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(INTRO_DEPTH + 1);
    this.spawnIntroObjects = [panel, portrait, title, faction, declaration];
    this.addCombatTimer(2600, () => this.clearSpawnIntroduction());
  }

  private clearSpawnIntroduction(): void {
    for (const object of this.spawnIntroObjects) {
      if (object.active) object.destroy();
    }
    this.spawnIntroObjects = [];
  }

  private getPhase(): number {
    const pct = this.health / this.maxHealth;
    if (pct > 0.7) return 1;
    if (pct > 0.35) return 2;
    return 3;
  }

  private getAvailableAttacks(): TyrantAttack[] {
    const phase = this.getPhase();
    const base: TyrantAttack[] = ['aimedShots', 'radialRing', 'groundSlam', 'chargeDash'];
    if (phase >= 2) base.push('summonAdds');
    return base;
  }

  private getCurrentPattern(): { name: string; attacks: readonly TyrantAttack[] } {
    return this.getPhase() === 2
      ? PHASE_TWO_PATTERNS[this.phaseTwoPattern]
      : PHASE_THREE_PATTERN;
  }

  private selectPatternAttack(): TyrantAttack {
    return this.getCurrentPattern().attacks[this.phaseTwoStep];
  }

  private advancePattern(): boolean {
    const pattern = this.getCurrentPattern();
    this.phaseTwoStep += 1;
    if (this.phaseTwoStep < pattern.attacks.length) return true;
    this.phaseTwoStep = 0;
    this.phaseTwoPattern = this.getPhase() === 2
      ? (this.phaseTwoPattern + 1) % PHASE_TWO_PATTERNS.length
      : 0;
    return false;
  }

  private getActiveHeroToken(): unknown {
    const gameScene = this.scene as any;
    const player = gameScene.player;
    return player?.heroId ?? player?.heroKey ?? player?.characterId ?? player?.characterName
      ?? player?.currentCharacter ?? player?.currentHero ?? player?.hero?.id ?? player?.character?.id
      ?? gameScene.currentHeroKey ?? gameScene.currentHero ?? gameScene.activeHero ?? player;
  }

  private applyAdaptiveGuard(damage: number): number {
    const hero = this.getActiveHeroToken();
    const wasResisting = this.sameHeroHits >= 2;
    if (hero !== this.attunedHero) {
      this.attunedHero = hero;
      this.sameHeroHits = 0;
      if (wasResisting) Effects.banner(this.scene, 'ADAPTIVE GUARD BROKEN', '#66ffcc', 32);
      return damage;
    }

    this.sameHeroHits += 1;
    if (this.sameHeroHits < 2) return damage;
    if (this.sameHeroHits === 2) {
      Effects.banner(this.scene, 'ADAPTING — SWITCH HERO', '#ffcc66', 32);
    }
    return damage * gameConfig.bossConfig.phaseTwo.sameHeroDamageMultiplier.value;
  }

  private getCooldown(): number {
    const phase = this.getPhase();
    let base: number;
    if (phase === 1) base = 1250;
    else if (phase === 2) base = 1000;
    else base = 800;
    const mult = this.getCooldownMultiplier();
    return Math.floor(base * mult);
  }

  public takeDamage(damage: number): void {
    if (this.isDead || this.isTransitioning || (this.scene as any).gameCompleted) return;
    const prevPhase = this.getPhase();
    const appliedDamage = prevPhase === 2 ? this.applyAdaptiveGuard(damage) : damage;
    this.health -= appliedDamage;
    if (prevPhase < 3) {
      const threshold = prevPhase === 1 ? 0.7 : 0.35;
      this.health = Math.max(this.health, this.maxHealth * threshold);
    }
    this.isHurting = true;

    this.playHitEffect();

    this.addCombatTimer(100, () => {
      if (this.active && !this.isTransitioning && !this.isDead) {
        this.clearTint();
        this.isHurting = false;
      }
    });

    if (this.health <= 0) {
      this.die();
    } else {
      const newPhase = this.getPhase();
      if (newPhase > prevPhase) {
        this.enterPhaseTransition(newPhase);
      }
    }
  }

  private playHitEffect(): void {
    const juice = (this.scene as any).juice;
    if (juice) {
      juice.burst(this.x, this.y - 20, 0xffffff, 4);
      if (40 >= 25) juice.addTrauma(0.15);
    }

    const audio = (this.scene as any).audio;
    audio?.roar?.();

    this.setTint(0x8844ff);
  }

  private enterPhaseTransition(newPhase: number): void {
    if (this.isTransitioning || newPhase <= this.transitionPhase) return;
    this.transitionPhase = newPhase;
    this.isTransitioning = true;
    this.isAttacking = false;
    this.isHurting = false;
    this.bossState = 'PHASE_TRANSITION';
    this.stateTimer = 2000;
    this.currentAttack = null;
    this.phaseTwoPattern = 0;
    this.phaseTwoStep = 0;
    this.attunedHero = null;
    this.sameHeroHits = 0;
    this.twistDemonstrated = newPhase !== 2;
    this.setVelocity(0, 0);
    this.clearCombatArtifacts();
    this.spikeTimer = newPhase === 3 ? 2500 : 0;
    this.setMeleeEnabled(false);

    Effects.banner(
      this.scene,
      newPhase === 2 ? 'THE TYRANT ADAPTS' : 'FINAL FURY',
      newPhase === 2 ? '#ff8800' : '#ff4444',
      56,
    );

    const audio = (this.scene as any).audio;
    audio?.roar?.();

    this.setTint(0x441111);

    const juice = (this.scene as any).juice;
    if (juice) {
      juice.flash(0xff0000, 400);
      this.scene.cameras.main.shake(600, 0.04);
    }

    const music = (this.scene as any).music;
    if (music) {
      music.stop();
      music.startBoss();
    }
  }

  private handlePhaseTransition(delta: number): void {
    this.stateTimer -= Math.min(delta, 50);
    if (this.transitionPhase === 2 && !this.twistDemonstrated && this.stateTimer <= 1200) {
      this.twistDemonstrated = true;
      Effects.banner(this.scene, 'ADAPTIVE GUARD: SWITCH TO RESTORE DAMAGE', '#ffcc66', 32);
    }
    if (this.stateTimer <= 0) {
      this.isTransitioning = false;
      this.bossState = 'IDLE';
      this.stateTimer = 0;
      this.attackCooldown = this.getCooldown();
      this.setMeleeEnabled(true);
      this.clearTint();
      this.playAnimation('tyrant_idle_0');
    }
  }

  private getTelegraphMultiplier(): number {
    try {
      const data = Progression.load();
      return DIFFICULTY[data.difficulty ?? 'normal'].telegraph;
    } catch {
      return 1;
    }
  }

  private getCooldownMultiplier(): number {
    try {
      const data = Progression.load();
      return DIFFICULTY[data.difficulty ?? 'normal'].tyrantCooldown;
    } catch {
      return 1;
    }
  }

  private getAttackProfile(attack: TyrantAttack): TyrantAttackProfile {
    return TYRANT_ATTACK_PROFILES[attack];
  }

  private getArenaBounds(): { left: number; right: number } {
    const gameScene = this.scene as any;
    const centerX = gameScene.bossArenaX ?? this.scene.scale.width / 2;
    const width = gameScene.bossArenaWidth ?? 800;
    return { left: centerX - width / 2, right: centerX + width / 2 };
  }

  private clearAttackTelegraphs(): void {
    for (const telegraph of this.attackTelegraphs) {
      if (telegraph.active) telegraph.destroy();
    }
    this.attackTelegraphs = [];
  }

  private addCombatTimer(delay: number, callback: () => void): Phaser.Time.TimerEvent {
    const timer = this.scene.time.delayedCall(delay, () => {
      this.combatTimers = this.combatTimers.filter(item => item !== timer);
      callback();
    });
    this.combatTimers.push(timer);
    return timer;
  }

  private addCombatTween(config: Phaser.Types.Tweens.TweenBuilderConfig): Phaser.Tweens.Tween {
    const tween = this.scene.tweens.add(config);
    this.combatTweens.push(tween);
    return tween;
  }

  private addCombatObject<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.combatObjects.push(object);
    return object;
  }

  private setMeleeEnabled(enabled: boolean): void {
    const trigger = this.melee?.meleeTrigger;
    const body = trigger?.body as Phaser.Physics.Arcade.Body | null | undefined;
    if (body) body.enable = enabled;
  }

  private clearCombatArtifacts(): void {
    this.clearAttackTelegraphs();
    this.clearComboOpening();
    this.releaseAttackSlot();
    this.clearSpawnIntroduction();

    for (const timer of this.combatTimers) timer.remove(false);
    this.combatTimers = [];
    for (const tween of this.combatTweens) tween.destroy();
    this.combatTweens = [];
    this.scene.tweens.killTweensOf(this);

    for (const object of [...this.combatObjects, ...this.spikeHazards, ...this.spikeMarkers]) {
      if (object.active) object.destroy();
    }
    this.combatObjects = [];
    this.spikeHazards = [];
    this.spikeMarkers = [];
    this.spikeTimer = 0;
    this.summonSpawnXs = [];

    const gameScene = this.scene as any;
    for (const add of this.summonedAdds) {
      gameScene.releaseEnemyAttack?.(add);
      if (add.active) add.destroy();
    }
    gameScene.enemies = (gameScene.enemies ?? []).filter(
      (enemy: BaseEnemy) => !this.summonedAdds.includes(enemy as Swarmer),
    );
    this.summonedAdds = [];

    const oldProjectiles = new Set([
      ...(gameScene.enemyBullets?.getChildren?.() ?? []),
      ...(gameScene.playerBullets?.getChildren?.() ?? []),
    ]);
    gameScene.projectiles = (gameScene.projectiles ?? []).filter(
      (projectile: unknown) => !oldProjectiles.has(projectile),
    );
    gameScene.enemyBullets?.clear?.(true, true);
    gameScene.playerBullets?.clear?.(true, true);
    gameScene.audio?.stopAll?.();
  }

  private observeOpeningMovement(player: any, delta: number): void {
    if (!player || this.getPhase() !== 1 || this.openingAttackCount >= 3) return;

    if (this.lastPlayerX !== null && this.lastPlayerY !== null) {
      this.observedTravel += Phaser.Math.Distance.Between(
        this.lastPlayerX,
        this.lastPlayerY,
        player.x,
        player.y,
      );
    }
    if (player.body && !player.body.blocked.down && !player.body.touching.down) {
      this.observedAirborneMs += delta;
    }
    this.lastPlayerX = player.x;
    this.lastPlayerY = player.y;
  }

  private selectOpeningAttack(): TyrantAttack {
    const step = this.openingAttackCount;
    const travel = this.observedTravel;
    const airborne = this.observedAirborneMs;
    this.openingAttackCount += 1;
    this.observedTravel = 0;
    this.observedAirborneMs = 0;

    if (step === 0) return travel > 140 ? 'chargeDash' : 'aimedShots';
    if (step === 1) return airborne > 140 ? 'radialRing' : 'groundSlam';
    return travel > 100 ? 'chargeDash' : 'radialRing';
  }

  private updatePresentation(): void {
    const textureKey = this.bossState === 'TELEGRAPH' ? 'tyrant_anticipation'
      : this.bossState === 'ATTACK' ? 'tyrant_active'
        : this.bossState === 'RECOVER' ? 'tyrant_recovery'
          : this.bossState === 'PUNISH' ? 'tyrant_guard_break' : 'tyrant_idle_0';
    if (this.texture.key !== textureKey && this.scene.textures.exists(textureKey)) {
      this.setTexture(textureKey);
    }

    if (!this.weakPoint?.active) return;
    const vulnerable = this.bossState === 'PUNISH';
    this.weakPoint.setPosition(this.x, this.y - 28);
    this.weakPoint.setAlpha(vulnerable ? 1 : 0.72);
    this.weakPoint.setScale(vulnerable ? 1.08 + Math.sin(this.stateTimer * 0.025) * 0.1 : 1);
  }

  public update(delta: number): void {
    if (this.isDead || (this.scene as any).gameCompleted) return;
    this.updatePresentation();
    if (this.isTransitioning) {
      this.handlePhaseTransition(delta);
      return;
    }

    super.update(delta);
    if (this.isDead) return;

    const gameScene = this.scene as any;
    const player = gameScene.player;

    if (!this.encounterUpdateAllowed()) return;

    this.observeOpeningMovement(player, delta);
    this.attackCooldown -= delta;
    this.stateTimer -= delta;

    const telegraphMult = this.getTelegraphMultiplier();

    switch (this.bossState) {
      case 'IDLE':
        if (player && this.attackCooldown <= 0 && this.requestAttackSlot()) {
          const phase = this.getPhase();
          this.currentAttack = phase === 1 && this.openingAttackCount < 3
            ? this.selectOpeningAttack()
            : phase === 1
              ? Phaser.Math.RND.pick(this.getAvailableAttacks())
              : this.selectPatternAttack();
          if (phase > 1 && this.phaseTwoStep === 0) {
            Effects.banner(
              this.scene,
              this.getCurrentPattern().name,
              phase === 2 ? '#ffcc66' : '#ff6666',
              32,
            );
          }
          const profile = this.getAttackProfile(this.currentAttack);
          this.attackFacing = player.x >= this.x ? 1 : -1;
          this.bossState = 'TELEGRAPH';
          this.stateTimer = profile.anticipationMs * telegraphMult;
          this.isAttacking = true;
          this.playAnimation('tyrant_attack');
          this.telegraphAttack();
        }
        break;

      case 'TELEGRAPH':
        this.setVelocityX(0);
        if (this.currentAttack && this.stateTimer <= 0) {
          const profile = this.getAttackProfile(this.currentAttack);
          this.bossState = 'ATTACK';
          this.stateTimer = profile.activeFrames * 1000 / 60;
          this.executeAttack();
        }
        break;

      case 'ATTACK':
        if (this.currentAttack && this.stateTimer <= 0) {
          const profile = this.getAttackProfile(this.currentAttack);
          if (this.currentAttack === 'groundSlam') this.finishGroundSlam();
          this.bossState = 'RECOVER';
          this.stateTimer = profile.recoveryMs;
          this.isAttacking = false;
          this.setVelocityX(0);
        }
        break;

      case 'RECOVER':
        if (this.currentAttack && this.stateTimer <= 0) {
          const profile = this.getAttackProfile(this.currentAttack);
          this.bossState = 'PUNISH';
          this.stateTimer = profile.punishWindowMs;
          this.armComboOpening('guardBreak', profile.punishWindowMs);
          this.clearTint();
          const label = this.scene.add.text(this.x, this.y - 150, 'EXPOSED HEART · PUNISH', {
            color: '#ffffff',
            backgroundColor: '#171a2d',
            fontFamily: 'monospace',
            fontSize: '18px',
            fontStyle: 'bold',
          }).setOrigin(0.5).setDepth(DANGER_DEPTH);
          this.attackTelegraphs.push(label);
        }
        break;

      case 'PUNISH':
        if (this.stateTimer <= 0) {
          const hasFollowUp = this.getPhase() > 1 && this.advancePattern();
          this.bossState = 'IDLE';
          this.currentAttack = null;
          this.attackCooldown = hasFollowUp
            ? gameConfig.bossConfig.phaseTwo.followupGapMs.value
            : this.getCooldown();
          this.clearTint();
          this.clearComboOpening();
          this.clearAttackTelegraphs();
          this.releaseAttackSlot();
          this.playAnimation('tyrant_idle_0');
        }
        break;
    }

    this.updatePresentation();
    this.updateSpikeHazards(delta);
  }

  private getArenaFloorY(): number {
    const gameScene = this.scene as any;
    return gameScene.bossArenaFloorY ?? this.scene.scale.height - 200;
  }

  private telegraphAttack(): void {
    if (!this.currentAttack) return;

    const audio = (this.scene as any).audio;
    const glowColor = this.getGlowColor();
    const profile = this.getAttackProfile(this.currentAttack);
    const originX = this.x + this.attackFacing * 30;
    const originY = this.y - 40;
    this.clearAttackTelegraphs();
    this.clearTint();

    const label = this.scene.add.text(this.x, this.y - 150, profile.name.toUpperCase(), {
      color: '#ffffff',
      backgroundColor: '#171a2d',
      fontFamily: 'monospace',
      fontSize: '18px',
      fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(DANGER_DEPTH);
    label.setData('dangerZone', profile.dangerZone);
    this.attackTelegraphs.push(label);

    if (this.currentAttack === 'aimedShots') {
      for (const angle of [-0.22, 0, 0.22]) {
        const dx = Math.cos(angle) * this.attackFacing;
        const dy = Math.sin(angle);
        const length = 850;
        const lane = this.scene.add.rectangle(
          originX + dx * length / 2,
          originY + dy * length / 2,
          length,
          16,
          glowColor,
          0.3,
        ).setRotation(Math.atan2(dy, dx)).setDepth(DANGER_DEPTH);
        this.attackTelegraphs.push(lane);
      }
    } else if (this.currentAttack === 'radialRing') {
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const length = 650;
        const lane = this.scene.add.rectangle(
          this.x + Math.cos(angle) * length / 2,
          originY + Math.sin(angle) * length / 2,
          length,
          14,
          glowColor,
          0.24,
        ).setRotation(angle).setDepth(DANGER_DEPTH);
        this.attackTelegraphs.push(lane);
      }
    } else if (this.currentAttack === 'groundSlam') {
      const zone = this.scene.add.rectangle(
        this.x,
        this.getArenaFloorY(),
        320,
        24,
        glowColor,
        0.5,
      ).setDepth(DANGER_DEPTH);
      this.attackTelegraphs.push(zone);
      this.spikeMarkers.push(zone);
    } else if (this.currentAttack === 'chargeDash') {
      const bounds = this.getArenaBounds();
      this.dashStartX = this.x;
      this.dashEndX = Phaser.Math.Clamp(
        this.dashStartX + this.attackFacing * 600,
        bounds.left + 80,
        bounds.right - 80,
      );
      if (Math.abs(this.dashEndX - this.dashStartX) < 120) {
        this.attackFacing = this.attackFacing === 1 ? -1 : 1;
        this.dashEndX = Phaser.Math.Clamp(
          this.dashStartX + this.attackFacing * 600,
          bounds.left + 80,
          bounds.right - 80,
        );
      }
      const lane = this.scene.add.rectangle(
        (this.dashStartX + this.dashEndX) / 2,
        this.y - 20,
        Math.abs(this.dashEndX - this.dashStartX),
        120,
        glowColor,
        0.3,
      ).setDepth(DANGER_DEPTH);
      this.attackTelegraphs.push(lane);
    } else {
      const bounds = this.getArenaBounds();
      this.summonSpawnXs = [-60, 60].map(offset => Phaser.Math.Clamp(
        this.x + this.attackFacing * 200 + offset,
        bounds.left + 40,
        bounds.right - 40,
      ));
      for (const spawnX of this.summonSpawnXs) {
        const zone = this.scene.add.rectangle(
          spawnX,
          this.getArenaFloorY() - 40,
          70,
          80,
          glowColor,
          0.35,
        ).setDepth(DANGER_DEPTH);
        this.attackTelegraphs.push(zone);
      }
    }

    audio?.roar?.();
  }

  private getGlowColor(): number {
    switch (this.currentAttack) {
      case 'aimedShots': return 0x44aaff;
      case 'radialRing': return 0xff8800;
      case 'groundSlam': return 0xaa66ff;
      case 'chargeDash': return 0xff4444;
      case 'summonAdds': return 0x66ffcc;
      default: return 0xffffff;
    }
  }

  private executeAttack(): void {
    const attack = this.currentAttack;
    if (!attack) return;

    this.clearTint();
    this.clearAttackTelegraphs();
    const facing = this.attackFacing;
    const player = (this.scene as any).player;

    switch (attack) {
      case 'aimedShots':
        this.aimedShots(facing, player);
        break;
      case 'radialRing':
        this.radialRing();
        break;
      case 'groundSlam':
        this.groundSlam();
        break;
      case 'chargeDash':
        this.chargeDash(facing);
        break;
      case 'summonAdds':
        this.summonAdds(facing);
        break;
    }
  }

  protected override dealContactDamage(): void {
    if (this.bossState === 'ATTACK' && this.currentAttack === 'chargeDash') {
      super.dealContactDamage();
    }
  }

  private aimedShots(facing: number, player: any): void {
    const gameScene = this.scene as any;
    const audio = gameScene.audio;

    for (const angle of [-0.22, 0, 0.22]) {
      const dx = Math.cos(angle) * facing;
      const dy = Math.sin(angle);

      const options: ProjectileOptions = {
        x: this.x + facing * 30,
        y: this.y - 40,
        vx: dx * 700,
        vy: dy * 700,
        damage: 35,
        texture: 'fx_laser',
        tint: 0x44aaff,
        scale: 1.2,
        width: 40,
        height: 20,
        fromPlayer: false,
      };
      this.levelApi.spawnProjectile(options);
    }

    audio?.roar?.();
    this.playAnimation('tyrant_attack');
    gameScene.cameras.main.shake(0.006, 150);
  }

  private radialRing(): void {
    const gameScene = this.scene as any;
    const audio = gameScene.audio;
    const count = 8;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const options: ProjectileOptions = {
        x: this.x,
        y: this.y - 40,
        vx: Math.cos(angle) * 600,
        vy: Math.sin(angle) * 600,
        damage: 30,
        texture: 'fx_laser',
        tint: 0xff8800,
        scale: 1.0,
        width: 30,
        height: 30,
        fromPlayer: false,
      };
      this.levelApi.spawnProjectile(options);
    }

    audio?.roar?.();
    this.playAnimation('tyrant_attack');
    gameScene.cameras.main.shake(0.008, 200);
  }

  private groundSlam(): void {
    const gameScene = this.scene as any;
    const audio = gameScene.audio;
    const juice = gameScene.juice;

    this.setVelocity(0, -400);
    audio?.roar?.();
    juice?.addTrauma(0.2);
    this.playAnimation('tyrant_attack');
  }

  private finishGroundSlam(): void {
    this.setVelocity(0, 0);
    this.createShockwave();
  }

  private createShockwave(): void {
    const gameScene = this.scene as any;
    const player = gameScene.player;
    const juice = gameScene.juice;

    const radius = 160;
    const floorY = this.getArenaFloorY();
    const wave = this.addCombatObject(this.scene.add.circle(this.x, floorY, radius, 0xaa66ff, 0.6));
    wave.setDepth(DANGER_DEPTH);

    this.addCombatTween({
      targets: wave,
      scaleX: 1.25,
      scaleY: 1.25,
      alpha: 0,
      duration: 300,
      ease: 'Power2.easeOut',
      onComplete: () => wave.destroy(),
    });

    const playerDist = Phaser.Math.Distance.Between(this.x, floorY, player.x, player.y);
    if (playerDist < radius) {
      const dir = player.x > this.x ? 1 : -1;
      player.setVelocityX(dir * 500);
      player.setVelocityY(-300);
      const healthBefore = player.health;
      player.takeDamage(40);
      if (player.health < healthBefore) juice?.hitStop(80);
      juice?.burst(player.x, player.y, 0xffaa00, 12);
    }

    juice?.addTrauma(0.25);
  }

  private chargeDash(facing: number): void {
    const gameScene = this.scene as any;
    const audio = gameScene.audio;
    const juice = gameScene.juice;
    const duration = this.getAttackProfile('chargeDash').activeFrames * 1000 / 60;
    const dashSpeed = Math.abs(this.dashEndX - this.dashStartX) / (duration / 1000);

    this.addCombatTween({
      targets: this,
      x: this.dashEndX,
      duration,
      ease: 'Linear',
      onUpdate: () => {
        if (this.bossState === 'ATTACK') this.body.setVelocityX(facing * dashSpeed);
      },
      onComplete: () => {
        this.setVelocity(0, 0);
        audio?.roar?.();
      },
    });

    this.playAnimation('tyrant_attack');
    juice?.addTrauma(0.2);
  }

  private summonAdds(facing: number): void {
    const gameScene = this.scene as any;
    const audio = gameScene.audio;
    const juice = gameScene.juice;

    const spawnXs = this.summonSpawnXs.length === 2
      ? this.summonSpawnXs
      : [this.x + facing * 140, this.x + facing * 260];
    for (const spawnX of spawnXs) {
      const spawnY = this.getArenaFloorY() - 80;

      const swarmer = new Swarmer(this.scene as any, spawnX, spawnY);
      (gameScene as any).enemiesGroup.add(swarmer);
      (gameScene as any).enemies.push(swarmer);
      this.summonedAdds.push(swarmer);
      swarmer.setTarget((gameScene as any).player);
    }

    audio?.roar?.();
    Effects.banner(this.scene, CONTENT.boss.summonBanner, '#6666ff', 40);
    this.playAnimation('tyrant_attack');
    juice?.addTrauma(0.15);
  }

  private updateSpikeHazards(delta: number): void {
    const phase = this.getPhase();
    if (phase < 3) return;

    this.spikeTimer -= delta;

    if (this.spikeTimer <= 0) {
      this.spawnSpike();
      this.spikeTimer = 6500;
    }
  }

  private spawnSpike(): void {
    const gameScene = this.scene as any;
    const arenaX = gameScene.bossArenaX ?? this.scene.scale.width / 2;
    const arenaWidth = gameScene.bossArenaWidth ?? 800;
    const floorY = this.getArenaFloorY();

    const positions = [
      arenaX - arenaWidth * 0.4,
      arenaX - arenaWidth * 0.2,
      arenaX + arenaWidth * 0.2,
      arenaX + arenaWidth * 0.4,
    ];

    for (const posX of positions) {
      const spike = this.addCombatObject(
        this.scene.add.rectangle(posX, floorY + 40, 30, 60, 0xff3300, 0),
      );
      spike.setDepth(100);
      this.spikeHazards.push(spike);

      this.addCombatTween({
        targets: spike,
        y: floorY,
        alpha: 0.8,
        duration: 600,
        ease: 'Back.easeOut',
        onUpdate: (tween) => {
          spike.scale = 1 + (1 - tween.progress) * 0.5;
        },
        onComplete: () => {
          if (this.isDead || gameScene.gameCompleted || !spike.active) return;
          const player = gameScene.player;
          if (player && !player.isDead && Phaser.Math.Distance.Between(posX, floorY, player.x, player.y) < 50) {
            const healthBefore = player.health;
            player.takeDamage(60);
            if (player.health < healthBefore) gameScene.juice?.hitStop(80);
            gameScene.juice?.burst(player.x, player.y, 0xffaa00, 12);
          }
          this.addCombatTimer(1000, () => {
            if (!spike.active) return;
            this.addCombatTween({
              targets: spike,
              y: floorY + 40,
              alpha: 0,
              duration: 400,
              onComplete: () => spike.destroy(),
            });
          });
        },
      });
    }

    const flash = this.addCombatObject(
      this.scene.add.rectangle(arenaX, floorY, arenaWidth, 10, 0x8844ff, 0.3),
    );
    flash.setDepth(DANGER_DEPTH);
    this.addCombatTween({
      targets: flash,
      alpha: 0,
      duration: 600,
      onComplete: () => flash.destroy(),
    });
  }

  public die(): void {
    if (this.isDead) return;
    this.isDead = true;
    this.health = 0;
    this.isTransitioning = false;
    this.isAttacking = false;
    this.isHurting = false;
    this.currentAttack = null;
    this.setVelocity(0, 0);
    this.setMeleeEnabled(false);
    this.clearCombatArtifacts();
    this.clearTint();
    (this.scene as any).music?.stop?.();
    Effects.banner(this.scene, CONTENT.boss.defeatedBanner, '#ffff00', 56);

    const juice = (this.scene as any).juice;
    if (juice) {
      juice.burst(this.x, this.y, 0xffdd55, 20);
      juice.addTrauma(0.5);
    }

    Effects.explosion(this.scene, this.x, this.y, 0xff00ff, 120);
    this.scene.cameras.main.shake(0.03, 600);
    this.scene.cameras.main.flash(600, 255, 255, 255);

    this.scene.events.emit('removeHealthBar');

    super.die();
  }

  public getHealthPercentage(): number {
    return (this.health / this.maxHealth) * 100;
  }

  public getPhaseName(): string {
    const healthPct = this.health / this.maxHealth;
    if (healthPct >= 0.7) return 'Phase 1';
    if (healthPct >= 0.35) return 'Phase 2';
    return 'Phase 3';
  }
}