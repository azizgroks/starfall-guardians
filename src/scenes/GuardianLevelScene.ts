/**
 * GuardianLevelScene - Shared level base for Guardians platformer.
 * 
 * This scene provides:
 * - Procedural platform generation
 * - Character selection integration
 * - Proper physics setup for Guardians heroes
 * - Standard enemy management
 * - Victory/Game Over conditions
 * 
 * Unlike BaseLevelScene, this uses procedurally generated platforms
 * rather than a tilemap from Tiled.
 */

import Phaser from 'phaser';
import gameConfig from '../gameConfig.json';
import { LevelManager } from '../LevelManager';
import * as utils from '../utils';
import { InputManager } from '../game/InputManager';
import { GameJuice } from '../game/GameJuice';
import { Projectile } from '../game/Projectile';
import { GuardianHero } from '../characters/GuardianHero';
import { Arc } from '../characters/Arc';
import { Tempest } from '../characters/Tempest';
import { Bulwark } from '../characters/Bulwark';
import { HERO_CONFIGS, type HeroId, resolveHeroId } from '../game/heroConfig';
import {
  Swarmer,
  SentinelDrone,
  Ripper,
} from '../characters/Enemies';
import type { BaseEnemy, ComboOpening } from '../characters/BaseEnemy';
import { Tyrant } from '../characters/Tyrant';
import type { LevelApi, EnemyLike, ProjectileOptions } from '../game/LevelApi';
import { tileKey, type TileVariant } from '../pixelart/tiles';
import { AudioSynth } from '../game/AudioSynth';
import { Music } from '../game/Music';
import { TouchControls } from '../game/TouchControls';
import { Progression } from '../game/Progression';
import { storage } from '../game/storage';
import { getQuality, getShakeEnabled, prefersReducedMotion } from '../game/Quality';
import { CONTENT } from '../game/content';

// Mulberry32 seeded PRNG for deterministic platform layouts
export function mulberry32(seed: number): () => number {
  return function(): number {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export interface LevelTheme {
  name: string;
  backgroundColor: number;
  platformColor: number;
  enemyTypes: ('swarmer' | 'sentinel' | 'ripper')[];
  spawnRate: number;
  bossType?: 'tyrant';
}

export interface LevelConfig {
  theme: LevelTheme;
  width: number;
  height: number;
  platforms: PlatformConfig[];
  backgroundPattern: () => Phaser.GameObjects.Image;
}

export interface PlatformConfig {
  x: number;
  y: number;
  width: number;
  height?: number;
  isGround?: boolean;
  isPlatform?: boolean;
}

export interface EncounterTemplate {
  name: string;
  priorityHint: string;
  spawns: readonly {
    type: LevelTheme['enemyTypes'][number];
    offsetX: number;
    offsetY: number;
  }[];
}

/** Fixed grammars keep restarts reproducible and make every role combination readable. */
export const ENCOUNTER_GRAMMAR: readonly EncounterTemplate[] = [
  {
    name: 'SHIELD LINE',
    priorityHint: 'BREAK GUARD OR FLANK → SUPPRESSOR',
    spawns: [
      { type: 'sentinel', offsetX: 0, offsetY: 0 },
      { type: 'swarmer', offsetX: 150, offsetY: 0 },
    ],
  },
  {
    name: 'CROSSDIVE',
    priorityHint: 'DODGE THE DIVE → PUNISH THE SUPPRESSOR',
    spawns: [
      { type: 'ripper', offsetX: 30, offsetY: -130 },
      { type: 'swarmer', offsetX: 190, offsetY: 0 },
    ],
  },
  {
    name: 'BREAKAWAY',
    priorityHint: 'BREAK THE SHIELD → DIVE → SUPPRESSOR',
    spawns: [
      { type: 'sentinel', offsetX: 0, offsetY: 0 },
      { type: 'swarmer', offsetX: 150, offsetY: 0 },
      { type: 'ripper', offsetX: 280, offsetY: -150 },
    ],
  },
];

/** Constructor shape of the concrete hero classes (base constructor is protected). */
export type HeroConstructor = new (
  scene: Phaser.Scene,
  x: number,
  y: number,
  level: LevelApi,
  controls: InputManager,
) => GuardianHero;

export abstract class GuardianLevelScene extends Phaser.Scene implements LevelApi {
  public player!: GuardianHero;
  public heroId: HeroId = 'arc';
  public progression!: Progression;

  public enemies: BaseEnemy[] = [];
  public boss: Tyrant | null = null;
  public projectiles: Projectile[] = [];

  public playerBullets: Phaser.Physics.Arcade.Group;
  public enemyBullets: Phaser.Physics.Arcade.Group;

  public enemiesGroup!: Phaser.Physics.Arcade.Group;
  public enemyMeleeTriggers: Phaser.GameObjects.Group;

  public decorations: Phaser.GameObjects.Group;

  public background!: Phaser.GameObjects.Image;

  public gameCompleted: boolean = false;
  public levelNumber: number = 1;

  public audio!: AudioSynth;
  public music!: Music;

  protected parallaxLayers: { sprite: Phaser.GameObjects.TileSprite; factor: number }[] = [];

  public controls: InputManager;
  public juice!: GameJuice;
  private respawnTimer = 800;
  private gameOver = false;
  private playerWasAirborne = false;
  private switchCooldownRemaining = 0;
  private trackedPlayerHealth = 0;
  private readonly heroOrder: HeroId[] = ['arc', 'tempest', 'bulwark'];
  private livesText?: Phaser.GameObjects.Text;
  private comboHintText?: Phaser.GameObjects.Text;
  public currentEnemies: EnemyLike[] = [];
  public touchControls?: TouchControls;

  protected groundLayer!: Phaser.Physics.Arcade.StaticGroup;
  protected coinGroup!: Phaser.GameObjects.Group;
  protected liveCoins: Phaser.GameObjects.Sprite[] = [];

  protected levelLayout: PlatformConfig[] = [];

  protected abstract getLevelConfig(): LevelConfig;
  protected abstract createBackground(): void;
  protected abstract getSpawnPlatforms(): PlatformConfig[];

  /** Hooks the level subclasses override (collision wiring / events). */
  protected setupCustomCollisions(): void {
    this.physics.add.overlap(
      this.playerBullets,
      this.enemiesGroup,
      (bullet: any, enemy: BaseEnemy) => {
        if (!bullet.active || enemy.isDead) return;
        const finisher = bullet.heroId === 'arc' && bullet.attackKind === 'basic' &&
          !enemy.isHurting && enemy.consumeComboOpening('guardBreak');
        const damage = (bullet.damage || 25) + (finisher ? 24 : 0);
        const healthBefore = enemy.health;
        enemy.takeDamage(damage, bullet);
        const damaged = enemy.health < healthBefore;
        const killed = damaged && (enemy.isDead || enemy.health <= 0);
        if (damaged) {
          const action = finisher ? 'pulseFinisher' : bullet.attackKind ?? 'basic';
          const combatAction = `${bullet.heroId ?? this.heroId}:${action}`;
          this.progression.recordCombatAction(combatAction);
          this.onHeroCombatAction(combatAction);
          this.juice.combatFeedback(
            killed ? 'kill' : damage >= 30 ? 'heavy' : 'light',
            enemy.x,
            enemy.y - 30,
            { hero: bullet.heroId ?? this.heroId, damage, killed, target: enemy },
          );
        } else if (!enemy.isDead) {
          this.juice.combatFeedback('block', enemy.x, enemy.y - 30, {
            hero: bullet.heroId ?? this.heroId,
            target: enemy,
          });
        }
        bullet.destroy();
        if (finisher && damaged) {
          this.juice.popup(enemy.x, enemy.y - 76, 'PULSE FINISHER', '#49d6ff');
        }
      },
    );

    this.physics.add.overlap(
      this.player,
      this.enemyBullets,
      (player: any, bullet: any) => {
        if (!bullet.active || player.isInvulnerable || player.isDead) return;
        const owner = bullet.owner as BaseEnemy | undefined;
        if (
          owner && (!owner.active || owner.isDead
            || !this.cameras.main.worldView.contains(owner.x, owner.y))
        ) {
          bullet.destroy();
          return;
        }
        const damage = bullet.damage || 15;
        const healthBefore = player.health as number;
        player.takeDamage(damage);
        bullet.destroy();
        const centerY = player.y - (player.body?.height ? player.body.height / 2 : 0);
        if (player.health < healthBefore) {
          this.juice.combatFeedback('playerDamage', player.x, centerY, {
            hero: this.heroId,
            damage,
            target: player,
          });
        } else if (!player.isDead) {
          this.juice.combatFeedback('block', player.x, centerY, {
            hero: this.heroId,
            target: player,
          });
        }
      },
    );
  }

  protected onEnemyKilled(enemy: any): void {
    void enemy;
    /* overridden by levels */
  }

  protected onHeroCombatAction(action: string): void {
    void action;
    /* overridden by levels with hero-specific objectives */
  }

  protected onPlayerDeath(): void {
    this.scene.launch('GameOverUIScene', {
      currentLevelKey: this.scene.key,
      progression: this.progression,
    });
  }

  protected onLevelComplete(): void {
    /* overridden by levels */
  }

  /** Spawn the level's fixed enemies (Level3 spawns Tyrant here). */
  protected createEnemies(): void {
    /* overridden by levels */
  }

  /** True once any enemy or boss has ever spawned. */
  protected hasSpawnedAny = false;
  private triggerWaveSpawned = false;
  private triggerWaveEnemies: BaseEnemy[] = [];
  private exitReached = false;
  private readonly activeEnemyAttackers = new Set<BaseEnemy>();
  private encounterCycle = 0;
  private encounterIntroObjects: Phaser.GameObjects.GameObject[] = [];
  private narrativePlayed = new Set<string>();
  private narrativeAttempts = new Map<string, number>();
  private narrativeClock = 0;
  private narrativeOpeningDelay = 250;
  private narrativeSafePlayed = false;

  /** Floating damage number above a target. */
  public showDamageNumber(x: number, y: number, value: number, color = '#ffd35e'): void {
    this.juice.popup(x, y, value, color);
  }

  constructor(key: string) {
    super({ key });
    this.controls = null as any;
  }

  init(data?: { levelNumber?: number }): void {
    this.levelNumber = data?.levelNumber ?? 1;
    this.gameCompleted = false;
    this.gameOver = false;
    this.playerWasAirborne = false;
    this.switchCooldownRemaining = 0;
    this.livesText = undefined;
    this.comboHintText = undefined;
    this.hasSpawnedAny = false;
    this.triggerWaveSpawned = false;
    this.triggerWaveEnemies = [];
    this.exitReached = false;
    this.activeEnemyAttackers.clear();
    this.encounterCycle = 0;
    this.encounterIntroObjects = [];
    this.narrativePlayed.clear();
    this.narrativeAttempts.clear();
    this.narrativeClock = 0;
    this.narrativeOpeningDelay = this.levelNumber === 1 ? 250 : Number.POSITIVE_INFINITY;
    this.narrativeSafePlayed = false;
    this.enemies = [];
    this.currentEnemies = [];
    this.boss = null;
    this.projectiles = [];
    this.liveCoins = [];
    this.parallaxLayers = [];
    this.respawnTimer = this.getRespawnDelay();
  }

  protected getRespawnDelay(): number {
    return 800;
  }

  preload(): void {
    this.generateParallaxTextures();
  }

  create(): void {
    const config = this.getLevelConfig();
    const theme = config.theme;

    // Background
    this.cameras.main.setBackgroundColor(theme.backgroundColor);
    if (prefersReducedMotion()) {
      const camera = this.cameras.main;
      camera.flash = () => camera;
    }
    this.createBackground();

    // Groups
    this.enemiesGroup = this.physics.add.group();
    this.enemyMeleeTriggers = this.add.group();
    this.decorations = this.add.group();
    this.playerBullets = this.physics.add.group();
    this.enemyBullets = this.physics.add.group();
    this.coinGroup = this.add.group();
    this.groundLayer = this.physics.add.staticGroup();

    // Setup input before the player is created (the hero reads it on update)
    this.controls = new InputManager(this);

    // Create player based on selection
    this.createPlayer();

    // Central juice hub (hit-stop, shake, flashes, particles, popups).
    // Textures are generated in preload, so 'fx_bolt' exists here.
    this.juice = new GameJuice(this);

    // Progression system (score, combo, coins, checkpoint)
    this.progression = new Progression();
    this.progression.startLevel();
    this.trackedPlayerHealth = this.player.health;

    // Cache the platform layout ONCE per level start (deterministic)
    this.levelLayout = this.getSpawnPlatforms();

    // Create platforms from cached layout
    this.createPlatforms(this.levelLayout);

    // Setup physics using cached layout
    this.setupPhysics();
    this.physics.add.collider(this.enemiesGroup, this.groundLayer);

    // Spawn the level's fixed enemies (Tyrant on Level 3) BEFORE wiring
    // collisions, so boss-dependent overlaps exist when they are created.
    this.createEnemies();
    this.enemies.forEach((enemy, index) => enemy.setEncounterIntro(700 + index * 160));
    if (this.enemies.length > 0) {
      this.showEncounterIntroduction(
        'HOSTILE FORMATION',
        'WATCH THE TELEGRAPH • KEEP AN ESCAPE ROUTE',
        this.enemies,
      );
    }
    if (this.enemies.length > 0 || this.boss) {
      this.hasSpawnedAny = true;
    }

    // Wire bullet/enemy/player collisions (never ran before this fix).
    this.setupCustomCollisions();
    this.createExitGate();

    // Mid-level checkpoint flag (respawn point on death).
    this.createCheckpointMarker();

    // Create hidden relics on platforms
    this.createRelics();

    // Spawn enemies
    this.spawnInitialEnemies();

    // Launch UI
    this.scene.launch('UIScene', { gameSceneKey: this.scene.key });
    this.createLivesHUD();

    // Camera
    this.cameras.main.setBounds(0, 0, config.width, config.height);
    this.cameras.main.startFollow(this.player);
    this.cameras.main.setFollowOffset(0, -120);
    this.cameras.main.setLerp(0.1, 0.1);
    this.cameras.main.setDeadzone(80, 60);

    // Audio and Music (synthesized, no files)
    this.audio = this.registry.get('audio') as AudioSynth;
    this.music = this.registry.get('music') as Music;
    this.setupAudioUnlock();

    // Touch controls (only on touch devices or ?touch=1 for testing)
    const urlParams = new URLSearchParams(window.location.search);
    const forceTouch = urlParams.get('touch') === '1';
    if (this.sys.game.device.input.touch || forceTouch) {
      this.touchControls = new TouchControls(this, this.controls);
      this.touchControls.create();
      this.touchControls.show();

      // Show touch hint in HUD
      const uiScene = this.scene.get('UIScene') as any;
      if (uiScene.uiContainer) {
        const hint = this.add.text(16, 16, 'Touch: left thumb = move, right buttons = jump/attack/special', {
          fontSize: '14px',
          color: '#ffffff',
          backgroundColor: 'rgba(0,0,0,0.5)',
          padding: { x: 6, y: 2 },
        });
        hint.setDepth(1000);
        hint.setData('touchHint', true);
        uiScene.uiContainer.add(hint);
      }
    }

    this.input.keyboard?.on('keydown', this.handleHeroSwitchKeyDown);

    // Auto-pause on visibility change
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleSceneShutdown);
  }

  update(time: number, delta: number): void {
    if (!this.player) return;
    this.trackDamageTaken();
    this.updateNarrative(delta);

    // Juice clocks run while dead, but gameplay and physics stay frozen together.
    this.juice.update(delta);
    if (this.juice.isFrozen()) return;

    if (this.gameCompleted) return;
    if (this.player.isDead) {
      this.comboHintText?.setVisible(false);
      if (this.gameOver) return;
      this.respawnTimer -= delta;
      if (this.respawnTimer <= 0) {
        this.respawnTimer = this.getRespawnDelay();
        this.progression.deaths += 1;
        this.progression.livesLeft = Math.max(0, this.progression.livesLeft - 1);
        this.updateLivesHUD();
        if (this.progression.livesLeft > 0) {
          this.respawnPlayer();
        } else {
          this.gameOver = true;
          this.onPlayerDeath();
        }
      }
      return;
    }
    this.respawnTimer = this.getRespawnDelay();
    this.switchCooldownRemaining = Math.max(0, this.switchCooldownRemaining - delta);

    this.progression.advanceMissionTime(delta);

    // Scroll parallax layers
    for (const layer of this.parallaxLayers) {
      layer.sprite.tilePositionX = this.cameras.main.scrollX * layer.factor;
    }

    // Lookahead: camera sits ahead of the hero's facing direction.
    this.cameras.main.setFollowOffset(
      this.player.facingDirection === 'left' ? -48 : 48,
      -120,
    );

    // Switch to boss theme if boss exists
    if (this.boss && !this.boss.isDead) {
      this.updateMusicForBoss();
    }

    // Update player
    this.player.update(delta);

    const playerBody = this.player.body as Phaser.Physics.Arcade.Body | null;
    if (playerBody) {
      const grounded = playerBody.blocked.down || playerBody.touching.down;
      if (grounded && this.playerWasAirborne) {
        this.juice.burst(this.player.x, playerBody.bottom, 0xc9b18c, 6);
      }
      this.playerWasAirborne = !grounded;
    }

    // Update progression timers
    this.progression.updateComboTimer(delta);

    // Update live coins (magnet toward player)
    this.updateCoins(delta);
    this.updateTriggerWave();

    // Update enemies
    for (const enemy of [...this.enemies]) {
      if (enemy.y > this.physics.world.bounds.height + 100) {
        enemy.destroy();
        this.enemies = this.enemies.filter(e => e !== enemy);
        if (this.boss === enemy) this.boss = null;
        continue;
      }
      if (enemy.isDead) {
        this.onEnemyDeath(enemy);
        this.enemies = this.enemies.filter(e => e !== enemy);
        continue;
      }
      enemy.update(delta);
    }

    // Bosses are tracked separately from regular-enemy kill and win logic.
    if (this.boss) {
      if (this.boss.y > this.physics.world.bounds.height + 100) {
        this.boss.destroy();
        this.boss = null;
      } else if (!this.boss.isDead) {
        this.boss.update(delta);
      }
    }

    this.updateComboHint();

    // Update projectiles
    for (const proj of [...this.projectiles]) {
      if (!proj.update(delta)) {
        this.projectiles = this.projectiles.filter(p => p !== proj);
      }
    }

    // Check win condition
    this.checkWinCondition();

    // End of level fall check
    if (this.player.y > this.scale.height + 200 && !this.player.isDead) {
      this.player.die();
    }
  }

  private narrativeAttemptAllowed(key: string, cooldown = 750): boolean {
    const previous = this.narrativeAttempts.get(key);
    if (previous !== undefined && this.narrativeClock - previous < cooldown) return false;
    this.narrativeAttempts.set(key, this.narrativeClock);
    return true;
  }

  private emitNarrativeLine(
    key: string,
    line: { readonly speaker: string; readonly text: string },
  ): boolean {
    if (this.narrativePlayed.has(key) || !this.scene.isActive('UIScene')) return false;
    if (!this.narrativeAttemptAllowed(key)) return false;
    this.narrativePlayed.add(key);
    this.events.emit('narrative:line', {
      id: `${this.scene.key}:${key}`,
      speaker: line.speaker,
      text: line.text,
    });
    return true;
  }

  private isNarrativeSafeMoment(): boolean {
    const view = this.cameras.main.worldView;
    for (const enemy of [...this.enemies, this.boss]) {
      if (!enemy?.active || enemy.isDead || !view.contains(enemy.x, enemy.y)) continue;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y) < 560) {
        return false;
      }
    }
    const bullets = this.enemyBullets.getChildren() as Phaser.GameObjects.Sprite[];
    return !bullets.some(bullet => bullet.active &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, bullet.x, bullet.y) < 420
    );
  }

  private updateNarrative(delta: number): void {
    this.narrativeClock += delta;

    if (!this.player.isDead && !this.gameCompleted) {
      if (Number.isFinite(this.narrativeOpeningDelay)) {
        this.narrativeOpeningDelay -= delta;
        if (this.narrativeOpeningDelay <= 0) {
          CONTENT.narrative.opening.forEach((line, index) => {
            this.emitNarrativeLine(`opening:${index}`, line);
          });
          if (CONTENT.narrative.opening.every((_, index) =>
            this.narrativePlayed.has(`opening:${index}`)
          )) {
            this.narrativeOpeningDelay = Number.POSITIVE_INFINITY;
          }
        }
      }

      const worldWidth = this.physics.world.bounds.width;
      const requiredX = this.isBossLevel() ? 0 : worldWidth * 0.35;
      if (
        !this.narrativeSafePlayed && this.narrativeClock >= 1800
        && this.player.x >= requiredX
        && this.narrativeAttemptAllowed('safe-moment:retry', 1000)
        && this.isNarrativeSafeMoment()
      ) {
        const levelKey = `level${Phaser.Math.Clamp(this.levelNumber, 1, 3)}` as
          keyof typeof CONTENT.narrative.safeMoments;
        CONTENT.narrative.safeMoments[levelKey].forEach((line, index) => {
          this.emitNarrativeLine(`safe:${levelKey}:${index}`, line);
        });
        this.narrativeSafePlayed = CONTENT.narrative.safeMoments[levelKey]
          .every((_, index) => this.narrativePlayed.has(`safe:${levelKey}:${index}`));
      }
    }

    const boss = this.boss;
    if (!boss) return;
    const tyrant = CONTENT.narrative.tyrant;
    this.emitNarrativeLine('tyrant:arrival', tyrant.arrival);
    const healthPercent = boss.getHealthPercentage?.() ??
      (boss.maxHealth > 0 ? boss.health / boss.maxHealth * 100 : 100);
    if (healthPercent <= 50 || boss.isDead) {
      this.emitNarrativeLine('tyrant:phase-two', tyrant.phaseTwo);
    }
    if (boss.isDead) {
      this.emitNarrativeLine('tyrant:defeated', tyrant.defeated);
      CONTENT.narrative.ending.forEach((line, index) => {
        this.emitNarrativeLine(`ending:${index}`, line);
      });
    }
  }

  private trackDamageTaken(): void {
    const health = Math.max(0, this.player.health);
    if (health < this.trackedPlayerHealth) {
      this.progression.recordDamage(this.trackedPlayerHealth - health);
    }
    this.trackedPlayerHealth = health;
  }

  // ============================================================================
  // LEVEL SETUP
  // ============================================================================

  createPlayer(): void {
    const selectedCharacter = this.registry.get('selectedCharacter') as string | undefined;
    this.heroId = resolveHeroId(selectedCharacter);

    const HeroClass = this.getHeroClass(this.heroId);
    const config = HERO_CONFIGS[this.heroId];

    this.player = new HeroClass(
      this,
      100,
      this.scale.height - 150,
      this,
      this.controls,
    );

    this.player.setCollideWorldBounds(true);
  }

  getHeroClass(id: HeroId): HeroConstructor {
    switch (id) {
      case 'arc': return Arc;
      case 'tempest': return Tempest;
      case 'bulwark': return Bulwark;
      default: return Arc;
    }
  }

  getSwitchCooldownRemaining(): number {
    return this.switchCooldownRemaining;
  }

  /**
   * Swap synchronously: actions and hurt/flight states are interrupted, while
   * position, velocity, resources, action cooldowns and damage i-frames carry over.
   */
  switchHero(id: HeroId): boolean {
    const previous = this.player;
    if (
      !previous?.active ||
      previous.isDead ||
      this.gameOver ||
      this.gameCompleted ||
      !this.scene.isActive() ||
      this.juice.isFrozen() ||
      this.switchCooldownRemaining > 0 ||
      id === this.heroId
    ) {
      return false;
    }

    this.trackDamageTaken();
    const previousBody = previous.body;
    const velocityX = previousBody.velocity.x;
    const velocityY = previousBody.velocity.y;
    const blockedDown = previousBody.blocked.down;
    const touchingDown = previousBody.touching.down;
    const healthRatio = previous.health / previous.maxHealth;
    const energyRatio = previous.energy / previous.maxEnergy;
    const invulnerableTime = Math.max(
      previous.isInvulnerable ? previous.invulnerableTimer : 0,
      gameConfig.switchConfig.invulnerableTime.value,
    );

    const HeroClass = this.getHeroClass(id);
    const next = new HeroClass(this, previous.x, previous.y, this, this.controls);
    next.setPosition(previous.x, previous.y);
    next.setCollideWorldBounds(previousBody.collideWorldBounds);
    next.setVelocity(velocityX, velocityY);
    next.body.blocked.down = blockedDown;
    next.body.touching.down = touchingDown;
    next.facingDirection = previous.facingDirection;
    next.setFlipX(previous.flipX);
    next.health = Math.max(1, Math.round(next.maxHealth * healthRatio));
    next.energy = next.maxEnergy * energyRatio;
    next.attackCooldown = previous.attackCooldown;
    next.specialCooldown = previous.specialCooldown;
    next.ultimateCooldown = previous.ultimateCooldown;
    next.slowTimer = previous.slowTimer;
    next.isInvulnerable = invulnerableTime > 0;
    next.invulnerableTimer = invulnerableTime;
    next.setTint(0x9fd8ff);

    // Keep every existing player collider/overlap, including level-specific ones.
    for (const collider of this.physics.world.colliders.getActive()) {
      if (collider.object1 === previous) collider.object1 = next;
      if (collider.object2 === previous) collider.object2 = next;
    }

    this.player = next;
    this.heroId = id;
    this.trackedPlayerHealth = next.health;
    this.registry.set('selectedCharacter', id);
    for (const enemy of [...this.enemies, this.boss]) {
      enemy?.setTarget(next);
    }
    this.cameras.main.startFollow(next);
    this.cameras.main.setLerp(0.1, 0.1);
    this.playerWasAirborne = !(blockedDown || touchingDown);
    this.switchCooldownRemaining = gameConfig.switchConfig.cooldown.value;
    previous.retireForSwitch();
    this.juice.burst(next.x, next.y - 40, 0x9fd8ff, 8);
    return true;
  }

  private handleHeroSwitchKeyDown = (event: KeyboardEvent): void => {
    if (event.code === 'Tab') event.preventDefault();
    if (event.repeat) return;

    const directHeroes: Partial<Record<string, HeroId>> = {
      Digit1: 'arc', Numpad1: 'arc',
      Digit2: 'tempest', Numpad2: 'tempest',
      Digit3: 'bulwark', Numpad3: 'bulwark',
    };
    const directHero = directHeroes[event.code];
    if (directHero) {
      this.switchHero(directHero);
      return;
    }
    if (event.code !== 'Tab') return;

    const currentIndex = this.heroOrder.indexOf(this.heroId);
    const nextIndex = (currentIndex + 1) % this.heroOrder.length;
    this.switchHero(this.heroOrder[nextIndex]);
  };

  createPlatforms(platforms: PlatformConfig[]): void {
    platforms.forEach(p => {
      this.createPlatform(p.x, p.y, p.width, p.height || 20, p.isGround);
    });
  }

  createPlatform(x: number, y: number, width: number, height: number, isGround: boolean = true): void {
    const tileSize = 16;
    const topVariant: TileVariant = isGround ? 'grass_top' : 'stone_top';
    const fillVariant: TileVariant = isGround ? 'dirt_fill' : 'stone_fill';
    const shadowVariant: TileVariant = 'shadow_strip';

    const halfHeight = height / 2;
    const shadowHeight = 4;

    // Top row - top variant
    for (let tx = 0; tx < width; tx += tileSize) {
      const tile = this.add.image(x + tx - width / 2 + tileSize / 2, y - halfHeight + tileSize / 2, tileKey(topVariant));
      tile.setOrigin(0.5, 0.5);
    }

    // Fill area
    const fillAreaHeight = height - tileSize + shadowHeight;
    for (let fy = 0; fy < fillAreaHeight; fy += tileSize) {
      for (let tx = 0; tx < width; tx += tileSize) {
        const tile = this.add.image(x + tx - width / 2 + tileSize / 2, y - halfHeight + tileSize + fy + tileSize / 2, tileKey(fillVariant));
        tile.setOrigin(0.5, 0.5);
      }
    }

    // Shadow strip at bottom
    for (let sx = 0; sx < width; sx += tileSize) {
      const shadow = this.add.image(x + sx - width / 2 + tileSize / 2, y - shadowHeight / 2, tileKey(shadowVariant));
      shadow.setOrigin(0.5, 0.5);
      shadow.setAlpha(0.3);
    }

    // Create physics body
    this.createInteractivePlatform(x, y, width, height, isGround);
  }

  createInteractivePlatform(x: number, y: number, width: number, height: number, isGround: boolean): Phaser.GameObjects.Rectangle {
    const platform = this.add.rectangle(x, y, width, height, 0x555555);
    platform.setOrigin(0.5, 1);
    // add.existing returns the GameObject, not the body — read it off the object.
    this.physics.add.existing(platform, true);
    const body = platform.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(width, height);
    body.setOffset(-width / 2, 0);
    // Add to groundLayer for collision with player and enemies
    this.groundLayer.add(platform);
    return platform;
  }

  setupPhysics(): void {
    this.physics.world.setBounds(0, 0, this.scale.width, this.scale.height, true, true, true, false);

    // Player collides with platforms
    this.physics.add.collider(this.player, this.groundLayer);

    // Enemy collides with platforms
    this.enemies.forEach(enemy => {
      this.physics.add.collider(enemy, this.groundLayer);
    });
  }

  // ============================================================================
  // ENEMY SPAWNING
  // ============================================================================

  spawnInitialEnemies(): void {
    this.time.delayedCall(1400, () => {
      if (this.boss || this.enemies.length > 0 || this.gameCompleted) return;
      this.spawnEncounter(this.levelNumber - 1);
    });
  }

  /** Spawn one deterministic composition; later calls cycle through the grammar. */
  spawnEncounter(templateIndex = this.encounterCycle, originX?: number): BaseEnemy[] {
    const index = Phaser.Math.Wrap(templateIndex, 0, ENCOUNTER_GRAMMAR.length);
    const template = ENCOUNTER_GRAMMAR[index];
    const bounds = this.physics.world.bounds;
    const width = Math.max(...template.spawns.map(spawn => spawn.offsetX));
    const minX = bounds.left + 80;
    const maxX = Math.max(minX, bounds.right - width - 80);
    const preferredX = originX ?? this.player.x + 400;
    const origins = [
      preferredX,
      this.player.x + 280,
      this.player.x - width - 280,
    ].map(origin => Phaser.Math.Clamp(origin, minX, maxX));
    const nearestMember = (origin: number) => Math.min(
      ...template.spawns.map(spawn => Math.abs(origin + spawn.offsetX - this.player.x)),
    );
    const safeOrigins = origins.filter(origin => nearestMember(origin) >= 240);
    const candidates = safeOrigins.length > 0 ? safeOrigins : origins;
    const groundY = this.levelLayout.find(platform => platform.isGround)?.y
      ?? this.scale.height - 50;
    const view = this.cameras.main.worldView;
    const visibleOrigins = candidates.filter(origin => template.spawns.every(spawn =>
      view.contains(origin + spawn.offsetX, groundY - 100 + spawn.offsetY)
    ));
    const choices = visibleOrigins.length > 0 ? visibleOrigins : candidates;
    const x = choices.reduce((best, origin) =>
      Math.abs(origin - preferredX) < Math.abs(best - preferredX) ? origin : best
    );
    const members = template.spawns.map((spawn, spawnIndex) => {
      const enemy = this.spawnRandomEnemy(
        x + spawn.offsetX,
        groundY - 100 + spawn.offsetY,
        spawn.type,
      );
      enemy.setEncounterIntro(760 + spawnIndex * 180);
      return enemy;
    });

    const sentinel = members.find(enemy => enemy instanceof SentinelDrone);
    const suppressor = members.find(enemy => enemy instanceof Swarmer);
    if (sentinel instanceof SentinelDrone && suppressor instanceof Swarmer) {
      sentinel.setProtectedAlly(suppressor);
    }
    this.encounterCycle = (index + 1) % ENCOUNTER_GRAMMAR.length;
    this.showEncounterIntroduction(template.name, template.priorityHint, members);
    return members;
  }

  /** A single committed attacker always leaves the opposite direction open. */
  requestEnemyAttack(enemy: BaseEnemy): boolean {
    for (const attacker of this.activeEnemyAttackers) {
      if (!attacker.active || attacker.isDead) this.activeEnemyAttackers.delete(attacker);
    }
    const player = this.player;
    const view = this.cameras.main.worldView;
    if (
      !enemy.active || enemy.isDead || !enemy.isEncounterReady()
      || !player?.active || player.isDead
      || !view.contains(enemy.x, enemy.y) || !view.contains(player.x, player.y)
    ) {
      this.activeEnemyAttackers.delete(enemy);
      return false;
    }
    if (this.activeEnemyAttackers.has(enemy)) return true;
    if (this.activeEnemyAttackers.size >= 1) return false;
    this.activeEnemyAttackers.add(enemy);
    return true;
  }

  releaseEnemyAttack(enemy: BaseEnemy): void {
    this.activeEnemyAttackers.delete(enemy);
  }

  getConcurrentEnemyAttackerCount(): number {
    for (const attacker of this.activeEnemyAttackers) {
      if (!attacker.active || attacker.isDead) this.activeEnemyAttackers.delete(attacker);
    }
    return this.activeEnemyAttackers.size;
  }

  private showEncounterIntroduction(
    name: string,
    priorityHint: string,
    enemies: BaseEnemy[],
  ): void {
    if (enemies.length === 0) return;
    const centerX = enemies.reduce((sum, enemy) => sum + enemy.x, 0) / enemies.length;
    const topY = Math.min(...enemies.map(enemy => enemy.y)) - 100;
    const view = this.cameras.main.worldView;
    const label = this.add.text(
      Phaser.Math.Clamp(centerX, view.left + 220, view.right - 220),
      Math.max(view.top + 50, topY),
      `${name}\n${priorityHint}`,
      {
        fontSize: '16px',
        color: '#dff8ff',
        backgroundColor: 'rgba(4,12,28,0.82)',
        padding: { x: 10, y: 6 },
        align: 'center',
      },
    ).setOrigin(0.5).setDepth(900);
    this.encounterIntroObjects.push(label);
    this.time.delayedCall(1900, () => this.releaseIntroObject(label));

    for (const enemy of enemies) {
      const ring = this.add.circle(enemy.x, enemy.y - 20, 46, 0x66ddff, 0.08)
        .setStrokeStyle(3, 0xbbefff, 0.9)
        .setDepth(enemy.depth + 2);
      this.encounterIntroObjects.push(ring);
      this.tweens.add({
        targets: ring,
        alpha: 0,
        scale: 1.35,
        duration: 900,
        onComplete: () => this.releaseIntroObject(ring),
      });
    }
  }

  private releaseIntroObject(object: Phaser.GameObjects.GameObject): void {
    object.destroy();
    this.encounterIntroObjects = this.encounterIntroObjects.filter(item => item !== object);
  }

  spawnRandomEnemy(
    spawnX?: number,
    spawnY?: number,
    forcedType?: LevelTheme['enemyTypes'][number],
  ): BaseEnemy {
    const config = this.getLevelConfig();
    const theme = config.theme;
    const enemyType = forcedType ?? Phaser.Math.RND.pick(theme.enemyTypes);

    let enemy: BaseEnemy;
    const x = spawnX ?? Phaser.Math.Between(this.scale.width / 2, this.scale.width - 100);
    const y = spawnY ?? this.scale.height - 150;

    switch (enemyType) {
      case 'swarmer':
        enemy = new Swarmer(this, x, y);
        break;
      case 'sentinel':
        enemy = new SentinelDrone(this, x, y);
        break;
      case 'ripper':
        enemy = new Ripper(this, x, y);
        break;
      default:
        enemy = new Swarmer(this, x, y);
    }

    this.enemies.push(enemy);
    this.enemiesGroup.add(enemy);
    this.hasSpawnedAny = true;
    enemy.setTarget(this.player);
    enemy.setEncounterIntro();
    return enemy;
  }

  // ============================================================================
  // LEVEL API IMPLEMENTATION
  // ============================================================================

  getActiveEnemies(): EnemyLike[] {
    this.currentEnemies = [...this.enemies];
    if (this.boss) {
      this.currentEnemies.push(this.boss);
    }
    return this.currentEnemies.filter(e => e && !e.isDead);
  }

  damageEnemiesInRect(
    rect: Phaser.Geom.Rectangle,
    damage: number,
    knockback: number,
    fromX: number,
  ): void {
    const comboOpening = (rect as Phaser.Geom.Rectangle & {
      comboOpening?: ComboOpening;
    }).comboOpening;
    let juggleAvailable = comboOpening === 'launch' &&
      this.heroId === 'tempest' && this.player.state === 'special';

    [...this.enemies, this.boss].forEach(enemy => {
      if (!enemy || enemy.isDead) return;

      const centerX = enemy.x;
      const centerY = enemy.y - (enemy.body?.height ? enemy.body.height / 2 : 0);

      if (rect.contains(centerX, centerY)) {
        const juggle = juggleAvailable && !enemy.isHurting &&
          enemy.consumeComboOpening('launch');
        if (juggle) juggleAvailable = false;
        const dealtDamage = damage + (juggle ? 22 : 0);
        const healthBefore = enemy.health;
        enemy.takeDamage(dealtDamage, { x: fromX });
        const damaged = enemy.health < healthBefore;
        if (damaged) {
          const action = juggle ? 'skyJuggle' : this.player.state;
          const combatAction = `${this.heroId}:${action}`;
          this.progression.recordCombatAction(combatAction);
          this.onHeroCombatAction(combatAction);
        }
        const killed = damaged && (enemy.isDead || enemy.health <= 0);
        const event = !damaged ? 'block' : killed ? 'kill' : dealtDamage >= 30 ? 'heavy' : 'light';
        this.juice.combatFeedback(event, centerX, centerY, {
          hero: this.heroId,
          direction: centerX > fromX ? 1 : -1,
          damage: damaged ? dealtDamage : 0,
          killed,
          target: enemy,
        });
        if (juggle) {
          enemy.clearComboOpening();
          this.juice.popup(centerX, centerY - 66, 'SKY JUGGLE', '#9fd8ff');
        }
        if (enemy.body) {
          const dir = centerX > fromX ? 1 : -1;
          enemy.body.setVelocityX(dir * knockback);
          // Only the consumed combo opening launches; ordinary hits cannot chain-juggle.
          if (juggle) enemy.body.setVelocityY(-480);
        }
      }
    });
  }

  damagePlayersInRect(rect: Phaser.Geom.Rectangle, damage: number): void {
    if (!this.player || this.player.isDead) return;

    const playerCenterX = this.player.x;
    const playerCenterY = this.player.y - (this.player.body?.height ? this.player.body.height / 2 : 0);

    if (rect.contains(playerCenterX, playerCenterY)) {
      const healthBefore = this.player.health;
      const wasInvulnerable = this.player.isInvulnerable;
      if (this.player.takeDamage) {
        this.player.takeDamage(damage);
      }
      if (this.player.health < healthBefore) {
        this.juice.combatFeedback('playerDamage', playerCenterX, playerCenterY, {
          hero: this.heroId,
          damage,
          target: this.player,
        });
      } else if (!wasInvulnerable && !this.player.isDead) {
        this.juice.combatFeedback('block', playerCenterX, playerCenterY, {
          hero: this.heroId,
          target: this.player,
        });
      }
    }
  }

  spawnProjectile(options: ProjectileOptions): void {
    const proj = new Projectile(this, options);
    const source = options as ProjectileOptions & {
      heroId?: HeroId;
      attackKind?: 'basic' | 'ultimate' | 'other';
    };
    this.projectiles.push(proj);

    if (options.fromPlayer) {
      (proj as any).heroId = source.heroId ?? this.heroId;
      (proj as any).attackKind = source.attackKind ??
        (this.player.state === 'attack' ? 'basic' : 'other');
      this.playerBullets.add(proj);
    } else {
      this.enemyBullets.add(proj);
    }
  }

  addScore(amount: number): void {
    // Score tracking (placeholder)
  }

  shake(intensity: number = 0.01, duration: number = 200): void {
    if (getQuality() !== 'high' || !getShakeEnabled()) return;
    this.cameras.main.shake(duration, intensity);
  }

  // ============================================================================
  // AUDIO
  // ============================================================================

  private unlockAndPlay?: () => void;

  private handleVisibilityChange = (): void => {
    if (document.hidden && this.scene.isActive()) {
      this.scene.pause();
      const pauseScene = this.scene.manager.getScene('PauseUIScene');
      if (pauseScene) {
        this.scene.launch('PauseUIScene', { currentLevelKey: this.scene.key });
      }
    }
  };

  private handleMuteKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'm' || event.key === 'M') {
      this.toggleMute();
      this.addMuteHint();
    }
  };

  private handleSceneShutdown = (): void => {
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.input.keyboard?.off('keydown', this.handleHeroSwitchKeyDown);
    if (this.unlockAndPlay) {
      window.removeEventListener('pointerdown', this.unlockAndPlay);
    }
    window.removeEventListener('keydown', this.handleMuteKeyDown);
    this.unlockAndPlay = undefined;
    this.switchCooldownRemaining = 0;
    this.activeEnemyAttackers.clear();
    for (const object of this.encounterIntroObjects) object.destroy();
    this.encounterIntroObjects = [];
    this.triggerWaveEnemies = [];
    for (const enemy of [...this.enemies, this.boss]) {
      enemy?.clearComboOpening();
    }
    this.comboHintText = undefined;
    this.music.stop();
  };

  protected setupAudioUnlock(): void {
    this.unlockAndPlay = () => {
      void this.audio.resume().then(() => {
        if (!this.scene.isActive()) return;
        this.music.startLevel();
        this.addMuteHint();
      });
    };

    window.addEventListener('pointerdown', this.unlockAndPlay, { once: true });
    window.addEventListener('keydown', this.handleMuteKeyDown);
  }

  toggleMute(): void {
    const currentlyMuted = storage.get('starfall.audio.muted') === 'true';
    this.audio.setMuted(!currentlyMuted);
    this.music.setMuted(!currentlyMuted);
    storage.set('starfall.audio.muted', String(!currentlyMuted));
  }

  addMuteHint(): void {
    const hud = (this.scene as any).uiScene?.uiContainer;
    if (hud) {
      let hint = hud.getChildren().find((c: any) => (c as any).text === 'M: Mute');
      if (!hint) {
        hint = this.add.text(16, 16, 'M: Mute', {
          fontSize: '14px',
          color: '#ffffff',
          backgroundColor: 'rgba(0,0,0,0.5)',
          padding: { x: 6, y: 2 },
        });
        hint.setDepth(1000);
        hint.setData('muteHint', true);
        hud.add(hint);
      }
      hint.setVisible(!this.audio.muted);
    }
  }

  protected updateMusicForBoss(): void {
    if (this.boss && !this.boss.isDead && !this.gameCompleted) {
      this.music.startBoss();
    } else if (this.gameCompleted) {
      this.music.stop();
    } else if (this.music['bpm'] === 126) {
      this.music.startLevel();
    }
  }

  // ============================================================================
  // WIN CONDITIONS
  // ============================================================================

  private isBossLevel(): boolean {
    return this.getLevelConfig().theme.bossType === 'tyrant';
  }

  private createExitGate(): void {
    if (this.isBossLevel()) return;

    const config = this.getLevelConfig();
    const groundY = this.levelLayout.find(platform => platform.isGround)?.y ?? config.height - 150;
    const gateX = config.width - 120;
    const gate = this.physics.add.image(gateX, groundY - 48, tileKey('stone_top'));
    gate.setScale(4, 6);
    gate.setTint(config.theme.platformColor);
    gate.setDepth(50);
    (gate.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    gate.setImmovable(true);

    this.add.text(gateX, groundY - 116, 'EXIT', {
      fontSize: '18px',
      color: '#9fd8ff',
      backgroundColor: 'rgba(0,0,0,0.65)',
      padding: { x: 8, y: 4 },
    }).setOrigin(0.5).setDepth(51);

    this.physics.add.overlap(this.player, gate, () => {
      if (!this.areTriggerWavesCleared()) return;
      this.exitReached = true;
      this.checkWinCondition();
    });
  }

  private updateTriggerWave(): void {
    if (this.isBossLevel() || this.triggerWaveSpawned) return;

    const worldWidth = this.physics.world.bounds.width;
    const midpoint = worldWidth / 2;
    if (this.player.x < midpoint) return;

    this.triggerWaveSpawned = true;
    this.triggerWaveEnemies.push(...this.enemies.filter(enemy => !enemy.isDead));
    const members = this.spawnEncounter(this.encounterCycle, midpoint + 180);
    this.triggerWaveEnemies.push(...members);
    this.juice.popup(this.player.x, this.player.y - 80, 'INCOMING FORMATION', '#ffdd44');
  }

  private areTriggerWavesCleared(): boolean {
    return this.triggerWaveSpawned && this.triggerWaveEnemies.every(
      enemy => enemy.isDead || !this.enemies.includes(enemy),
    );
  }

  checkWinCondition(): void {
    if (this.gameCompleted) return;
    if (this.isBossLevel()) {
      if (!this.boss?.isDead) return;
    } else if (!this.exitReached || !this.areTriggerWavesCleared()) {
      return;
    }

    this.gameCompleted = true;
    this.updateMusicForBoss();
    this.activeEnemyAttackers.clear();
    this.enemyBullets.clear(true, true);
    this.playerBullets.clear(true, true);
    for (const projectile of this.projectiles) projectile.destroy();
    this.projectiles = [];
    this.comboHintText?.setVisible(false);
    this.trackDamageTaken();
    const missionStats = this.progression.completeMission();
    this.progression.recordRelics(this.scene.key);
    this.progression.recordLevelComplete(this.scene.key, missionStats.timeMs, missionStats);
    this.time.delayedCall(500, () => {
      if (!this.scene.isActive()) return;
      const relicsThisLevel = this.progression.relicsThisLevel;
      const levelKey = this.scene.key;
      const saveData = Progression.load();
      const relicsRecord = saveData.relics[levelKey] ?? 0;
      const relicsCount = Math.max(relicsThisLevel, relicsRecord);
      if (LevelManager.isLastLevel(this.scene.key)) {
        this.scene.launch('GameCompleteUIScene', { currentLevelKey: this.scene.key, progression: this.progression, relicsCount });
      } else {
        this.scene.launch('VictoryUIScene', {
          currentLevelKey: this.scene.key,
          progression: this.progression,
          relicsCount,
          missionStats,
        });
      }
    });
  }

  // ============================================================================
  // PROGRESSION & COIN SYSTEM
  // ============================================================================

  protected onEnemyDeath(enemy: any): void {
    if (!enemy || enemy.rewardsGiven) return;
    enemy.rewardsGiven = true;

    // Track kills in progression
    this.progression.onKill();

    // Show combo popup when combo >= 5
    const combo = this.progression.combo;
    if (combo >= 5) {
      const multiplier = this.progression.getMultiplier();
      this.juice.popup(enemy.x, enemy.y - 30, `+${100 * multiplier} x${multiplier}`);
    }

    // 50% chance to drop a coin
    if (Math.random() < 0.5) {
      this.spawnCoin(enemy.x, enemy.y);
    }

    // Call subclass hook
    this.onEnemyKilled(enemy);
  }

  protected spawnCoin(x: number, y: number): void {
    // Create coin sprite (gold circle using fx_bolt texture tinted gold)
    const coin = this.physics.add.sprite(x, y - 20, 'fx_bolt') as Phaser.GameObjects.Sprite;
    coin.setTint(0xffd700);
    coin.setScale(1.5);
    coin.setOrigin(0.5);
    coin.setDepth(100);
    const coinBody = coin.body as Phaser.Physics.Arcade.Body | null;
    coinBody?.setAllowGravity(false);
    coinBody?.setVelocity(0, 0);

    // Set a unique ID for this coin
    (coin as any).coinId = Date.now() + Math.random();

    this.coinGroup.add(coin);
    this.liveCoins.push(coin);

    // Cap live coins at 12 (oldest removed first)
    if (this.liveCoins.length > 12) {
      const oldest = this.liveCoins.shift()!;
      oldest.destroy();
    }
  }

  protected updateCoins(delta: number): void {
    const player = this.player;
    if (!player) return;

    for (let i = this.liveCoins.length - 1; i >= 0; i--) {
      const coin = this.liveCoins[i];
      if (!coin.active) {
        this.liveCoins.splice(i, 1);
        continue;
      }

      // Magnet: if within 48px of player, accelerate toward player
      const dist = Phaser.Math.Distance.Between(coin.x, coin.y, player.x, player.y);
      if (dist < 48) {
        const dx = player.x - coin.x;
        const dy = player.y - coin.y;
        const speed = 200;
        const vx = (dx / dist) * speed;
        const vy = (dy / dist) * speed;
        (coin.body as Phaser.Physics.Arcade.Body).setVelocity(vx, vy);
      }

      // Check for overlap with player to collect
      if (Phaser.Geom.Intersects.RectangleToRectangle(
        player.getBounds(),
        { x: coin.x, y: coin.y, width: 12, height: 12 } as Phaser.Geom.Rectangle
      )) {
        this.collectCoin(coin);
        this.liveCoins.splice(i, 1);
      }
    }
  }

  protected collectCoin(coin: Phaser.GameObjects.Sprite): void {
    this.progression.addCoins(1);
    this.juice.popup(coin.x, coin.y - 20, '+1');
    (this.scene as any).audio?.coin?.(this.progression.combo);
    coin.destroy();
  }

  protected createCheckpointMarker(): Phaser.GameObjects.Image | undefined {
    const platforms = this.levelLayout;
    if (platforms.length === 0) return undefined;

    // Get middle platform (middle platform from cached layout)
    const midIndex = Math.floor(platforms.length / 2);
    const midPlatform = platforms[midIndex];

    // Physics image (not a plain image) so the overlap below actually fires,
    // with gravity off so the flag floats above its platform.
    const flag = this.physics.add.image(midPlatform.x, midPlatform.y - 40, 'fx_bolt');
    (flag.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    flag.setTint(0x00ff00);
    flag.setScale(2);
    flag.setDepth(50);
    flag.setData('checkpointCollected', false);

    // Add glow effect
    this.tweens.add({
      targets: flag,
      alpha: { start: 0.5, end: 1, repeat: -1, yoyo: true },
      duration: 800,
    });

    // Check for overlap with player to set checkpoint
    this.physics.add.overlap(
      this.player,
      flag,
      (player: any, marker: any) => {
        if (marker.getData('checkpointCollected')) return;

        marker.setData('checkpointCollected', true);
        marker.setTint(0xffffff);

        const prog = (this.scene as any).progression;
        if (prog) {
          prog.setCheckpoint(midPlatform.x, midPlatform.y - 40);
        }

        // Play checkpoint audio
        (this.scene as any).audio?.checkpoint?.();

        // Show 'CHECKPOINT' popup
        this.juice?.popup(midPlatform.x, midPlatform.y - 60, 'CHECKPOINT', '#00ff00');
      },
    );

    return flag;
  }

  /**
   * Create hidden relics on platforms
   * 3 relics per level: first, second-to-last, and last platforms
   */
  protected createRelics(): void {
    const platforms = this.levelLayout;
    if (platforms.length < 3) return;

    const relicPositions = [0, platforms.length - 2, platforms.length - 1];

    relicPositions.forEach((idx, relicNum) => {
      const platform = platforms[idx];
      const relic = this.physics.add.image(platform.x, platform.y - 40, 'fx_bolt');
      (relic.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      relic.setTint(0x66ffff);
      relic.setScale(2);
      relic.setDepth(50);
      relic.setData('relicIndex', relicNum + 1);
      relic.setData('collected', false);

      // Pulsing tween for glow effect
      this.tweens.add({
        targets: relic,
        scale: { start: 2, end: 2.3 },
        alpha: { start: 0.7, end: 0.3 },
        duration: 1200,
        repeat: -1,
        yoyo: true,
        ease: 'Sine.easeInOut',
      });

      // Check for overlap with player to collect
      this.physics.add.overlap(
        this.player,
        relic,
        (player: any, marker: any) => {
          if (marker.getData('collected')) return;

          marker.setData('collected', true);
          marker.setVisible(false);

          const prog = (this.scene as any).progression;
          if (prog) {
            prog.relicsThisLevel += 1;
            const collected = prog.relicsThisLevel;
            const total = 3;
            prog.addCoins(0); // trigger any audio if needed
          }

          // Play checkpoint audio for collect
          (this.scene as any).audio?.checkpoint?.();

          // Cyan burst effect
          this.juice?.burst(marker.x, marker.y, 0x66ffff, 12);

          // Show RELIC 1/3 style popup
          const idx = marker.getData('relicIndex');
          this.juice?.popup(marker.x, marker.y - 60, `RELIC ${idx}/3`, '#66ffff');
        },
      );
    });
  }

  private createLivesHUD(): void {
    this.livesText = this.add.text(16, 64, '', {
      fontSize: '18px',
      color: '#ffffff',
      backgroundColor: 'rgba(0,0,0,0.5)',
      padding: { x: 6, y: 3 },
    }).setScrollFactor(0).setDepth(1000);
    this.comboHintText = this.add.text(16, 98, '', {
      fontSize: '15px',
      color: '#ffffff',
      backgroundColor: 'rgba(0,0,0,0.72)',
      padding: { x: 6, y: 3 },
    }).setScrollFactor(0).setDepth(1000).setVisible(false);

    const uiScene = this.scene.get('UIScene') as any;
    if (uiScene.uiContainer) {
      uiScene.uiContainer.add(this.livesText);
      uiScene.uiContainer.add(this.comboHintText);
    }
    this.updateLivesHUD();
  }

  protected updateLivesHUD(): void {
    this.livesText?.setText(`LIVES x${this.progression.livesLeft}`);
  }

  private updateComboHint(): void {
    const openings = new Set<ComboOpening>();
    for (const enemy of [...this.enemies, this.boss]) {
      const opening = enemy?.getComboOpening();
      if (opening) openings.add(opening);
    }

    const hints: string[] = [];
    if (openings.has('launch')) {
      hints.push('LAUNCHED → [2] TEMPEST + [K]: SKY JUGGLE');
    }
    if (openings.has('guardBreak')) {
      hints.push('GUARD BREAK → [1] ARC + [J]: PULSE FINISHER');
    }
    this.comboHintText?.setText(hints.join('\n')).setVisible(hints.length > 0);
  }

  protected respawnPlayer(): void {
    // Get checkpoint position or use default spawn
    const checkpoint = this.progression.checkpoint;
    const spawnX = checkpoint?.x ?? 100;
    const spawnY = checkpoint?.y ?? this.scale.height - 150;

    // Reset health to full
    this.player.health = this.player.maxHealth;
    this.trackedPlayerHealth = this.player.health;
    this.updateLivesHUD();

    // Position at checkpoint
    this.player.setPosition(spawnX, spawnY);
    this.player.setVelocity(0, 0);
    this.player.isDead = false;
    this.player.isInvulnerable = true;
    this.player.invulnerableTimer = 1000;
    this.player.state = 'idle';
    this.player.isHurting = false;
    this.player.setAlpha(1);
    this.player.setRotation(0);
    this.switchCooldownRemaining = 0;
    this.playerWasAirborne = false;

    // The regular invulnerability timer clears this tint, including after a switch.
    this.player.setTint(0x88ff88);
  }

  // ============================================================================
  // ABSTRACT METHODS (implement in subclasses)
  // ============================================================================

  abstract setupMapSize(): void;
  abstract createDecorations(): void;

  protected abstract generateParallaxTextures(): void;

  protected createParallaxLayer(key: string, factor: number): void {
    if (getQuality() === 'low') return;
    const levelWidth = this.getLevelConfig().width;
    const sprite = this.add.tileSprite(0, 0, levelWidth, this.scale.height, key);
    sprite.setOrigin(0, 0);
    sprite.setDepth(-100);
    this.parallaxLayers.push({ sprite, factor });
  }
}