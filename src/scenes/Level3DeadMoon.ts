/**
 * Level3DeadMoon - THE HOLLOW MOON, Tyrant's crater arena.
 *
 * Theme: Crater floor ringed by the HOLLOW RING monoliths and shattered obelisks.
 * Enemies: None - pure Tyrant boss fight.
 * Boss: Tyrant with Starfall powers.
 */

import { GuardianLevelScene, type LevelConfig, type PlatformConfig } from './GuardianLevelScene';
import { Tyrant } from '../characters/Tyrant';
import type { RetrySnapshot } from '../game/Progression';
import { drawFracturedStar, STARFALL_ENVIRONMENTS } from '../pixelart/palette';

const KIT = STARFALL_ENVIRONMENTS.hollowMoon;

interface Level3SceneData {
  levelNumber?: number;
  bossRetry?: boolean;
  retrySnapshot?: RetrySnapshot;
}

export class Level3DeadMoon extends GuardianLevelScene {
  public bossArenaX: number = 0;
  public bossArenaFloorY: number = 0;
  public bossArenaWidth: number = 0;
  private originalCameraBounds: Phaser.Geom.Rectangle | null = null;
  private retrySnapshot: RetrySnapshot | null = null;
  private ambientShards: Phaser.GameObjects.Rectangle[] = [];
  private ambientTime = 0;

  constructor() {
    super('Level3Scene');
    this.levelNumber = 3;
  }

  override init(data?: Level3SceneData): void {
    super.init({ ...data, levelNumber: 3 });
    this.retrySnapshot = data?.bossRetry ? data.retrySnapshot ?? null : null;
    this.originalCameraBounds = null;
  }

  override create(): void {
    super.create();
    if (this.retrySnapshot) this.progression.restoreRetrySnapshot(this.retrySnapshot);
    this.progression.setCheckpoint(this.player.x, this.player.y);
    this.retrySnapshot = null;
    this.updateLivesHUD();
    this.configureBossCamera();
  }

  protected override getRespawnDelay(): number {
    return 120;
  }

  protected override respawnPlayer(): void {
    this.retryBoss();
  }

  protected override onPlayerDeath(): void {
    this.progression.livesLeft = 1;
    this.updateLivesHUD();
    this.retryBoss();
  }

  public retryBoss(): void {
    const retrySnapshot = this.progression.createRetrySnapshot();
    this.scene.stop('UIScene');
    this.scene.restart({
      levelNumber: 3,
      bossRetry: true,
      retrySnapshot,
    } satisfies Level3SceneData);
  }

  getLevelConfig(): LevelConfig {
    return {
      theme: {
        name: 'The Hollow Moon',
        backgroundColor: KIT.sky,
        platformColor: KIT.metal,
        enemyTypes: [],
        spawnRate: 0,
        bossType: 'tyrant',
      },
      width: 4500,
      height: 1000,
      platforms: [],
      backgroundPattern: () => this.createBackgroundPattern(),
    };
  }

  protected override generateParallaxTextures(): void {
    const width = this.scale.width * 2;
    const height = this.scale.height;
    const sky = this.add.graphics();
    sky.fillStyle(KIT.sky).fillRect(0, 0, width, height);
    sky.fillStyle(KIT.far, 0.22).fillCircle(width * 0.56, height * 0.3, 250);
    sky.lineStyle(2, KIT.edge, 0.12).strokeCircle(width * 0.56, height * 0.3, 214);
    for (let i = 0; i < 60; i++) {
      const x = (i * 173 + 23) % width;
      const y = (i * 97 + 37) % Math.floor(height * 0.65);
      sky.fillStyle(i % 9 === 0 ? KIT.edge : KIT.metal, i % 9 === 0 ? 0.58 : 0.32);
      sky.fillRect(x, y, i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1);
    }
    sky.generateTexture('parallax_sky_level3', width, height);
    sky.destroy();

    const mountains = this.add.graphics();
    mountains.fillStyle(KIT.far);
    for (let i = 0; i < 18; i++) {
      const x = i * 155 - 80;
      const peak = height - 170 - (i * 61) % 210;
      mountains.fillTriangle(x, height, x + 88, peak, x + 190, height);
      mountains.fillStyle(KIT.near, 0.32);
      mountains.fillTriangle(x + 88, peak, x + 112, height, x + 154, height);
      mountains.fillStyle(KIT.far);
    }
    mountains.generateTexture('parallax_mountain_level3', width, height);
    mountains.destroy();

    const ruins = this.add.graphics();
    for (let i = 0; i < 14; i++) {
      const x = 30 + i * 193;
      const h = 80 + (i * 43) % 150;
      ruins.fillStyle(KIT.near, 0.78).fillRect(x, height - h, 42 + i % 3 * 13, h);
      ruins.fillTriangle(x - 8, height - h, x + 24, height - h - 52, x + 51, height - h);
      ruins.lineStyle(2, KIT.edge, 0.2);
      ruins.lineBetween(x + 15, height - h + 24, x + 34, height - 28);
    }
    ruins.generateTexture('parallax_ruin_level3', width, height);
    ruins.destroy();
  }

  createBackground(): void {
    this.createParallaxLayer('parallax_sky_level3', 0.2);
    this.createParallaxLayer('parallax_mountain_level3', 0.5);
    this.createParallaxLayer('parallax_ruin_level3', 0.8);
  }

  createBackgroundPattern(): Phaser.GameObjects.Image {
    return this.add.image(this.scale.width / 2, this.scale.height / 2, 'parallax_sky_level3')
      .setAlpha(0.3)
      .setScrollFactor(0);
  }

  private initializeBossArena(): void {
    this.bossArenaX = this.scale.width / 2 + 200;
    this.bossArenaFloorY = 800 - 40;
    this.bossArenaWidth = this.scale.width;
  }

  getSpawnPlatforms(): PlatformConfig[] {
    const platforms: PlatformConfig[] = [];
    const arenaY = 800;

    this.initializeBossArena();
    const arenaWidth = this.bossArenaWidth;

    // CLOSED arena floor (no pits) - main arena with walls
    const leftX = this.bossArenaX - arenaWidth / 2;
    const rightX = this.bossArenaX + arenaWidth / 2;

    // Ground (closed floor)
    platforms.push({ x: leftX, y: arenaY, width: arenaWidth, isGround: true });

    // Central platform (boss arena center)
    platforms.push({
      x: this.bossArenaX,
      y: arenaY - 100,
      width: 400,
      isGround: false,
    });

    // THE HOLLOW RING - monolith tiers ringing the crater, mirrored left/right
    const ring: Array<[number, number, number]> = [
      [leftX + 260, 620, 200],
      [rightX - 260, 620, 200],
      [leftX + 520, 440, 180],
      [this.bossArenaX, 440, 180],
      [rightX - 520, 440, 180],
    ];
    for (const [px, py, pw] of ring) {
      platforms.push({ x: px, y: py, width: pw, isGround: false });
    }

    // Shattered obelisks - broken stumps rising from the crater floor
    const obelisks: Array<[number, number, number, number]> = [
      [leftX + 140, 720, 44, 80],
      [rightX - 140, 720, 44, 80],
      [leftX + 420, 700, 36, 64],
      [rightX - 420, 700, 36, 64],
    ];
    for (const [px, py, pw, ph] of obelisks) {
      platforms.push({ x: px, y: py, width: pw, height: ph, isGround: true });
    }

    return platforms;
  }

  setupMapSize(): void {
    // Handled by config
  }

  createDecorations(): void {
    this.initializeBossArena();
    this.ambientShards = [];
    this.ambientTime = 0;
    const leftX = this.bossArenaX - this.bossArenaWidth / 2;
    const ring = this.add.graphics().setDepth(-30);
    ring.lineStyle(34, KIT.near, 0.95);
    ring.beginPath().arc(this.bossArenaX, 338, 228, 0.22, Math.PI * 1.42).strokePath();
    ring.beginPath().arc(this.bossArenaX, 338, 228, Math.PI * 1.58, Math.PI * 1.94).strokePath();
    ring.lineStyle(3, KIT.edge, 0.4);
    ring.beginPath().arc(this.bossArenaX, 338, 201, 0.22, Math.PI * 1.42).strokePath();
    ring.beginPath().arc(this.bossArenaX, 338, 201, Math.PI * 1.58, Math.PI * 1.94).strokePath();
    ring.lineStyle(16, KIT.metal, 0.7);
    ring.lineBetween(this.bossArenaX - 192, 470, leftX + 160, 790);
    ring.lineBetween(this.bossArenaX + 192, 470, leftX + this.bossArenaWidth - 160, 790);
    drawFracturedStar(ring, this.bossArenaX, 338, 68, KIT.glow, 0.32);
    this.decorations.add(ring);

    const relics = this.add.graphics().setDepth(-12);
    for (let i = 0; i < 8; i++) {
      const x = leftX + 120 + (i / 7) * (this.bossArenaWidth - 240);
      const y = i % 2 === 0 ? 560 : 640;
      relics.lineStyle(2, KIT.metal, 0.68).strokeRect(x - 13, y - 18, 26, 36);
      relics.lineBetween(x - 18, y + 22, x + 18, y + 22);
      drawFracturedStar(relics, x, y, 9, KIT.edge, 0.52);
    }
    this.decorations.add(relics);

    const label = this.add.text(this.bossArenaX, 94, 'HOLLOW RING // SEPULCHER OF THE LAST STAR', {
      fontFamily: 'Rajdhani, Inter, sans-serif', fontSize: '13px', color: '#b38ac7',
      backgroundColor: 'rgba(16,9,29,0.72)', padding: { x: 8, y: 3 },
    }).setOrigin(0.5).setDepth(-12).setAlpha(0.8);
    this.decorations.add(label);

    for (let i = 0; i < 22; i++) {
      const homeY = 130 + (i * 83) % 480;
      const shard = this.add.rectangle(leftX + 60 + (i * 137) % (this.bossArenaWidth - 120), homeY, 3 + i % 3 * 2, 8 + i % 4 * 3, i % 5 === 0 ? KIT.edge : KIT.metal, 0.25)
        .setRotation(Math.PI / 4)
        .setDepth(-15)
        .setData({ homeY, phase: i * 0.71, turn: i % 2 === 0 ? 0.00008 : -0.00006 });
      this.ambientShards.push(shard);
      this.decorations.add(shard);
    }
  }

  override update(time: number, delta: number): void {
    super.update(time, delta);
    if (this.juice.isFrozen()) return;
    this.ambientTime += delta;
    for (const shard of this.ambientShards) {
      shard.y = Number(shard.getData('homeY'))
        + Math.sin(this.ambientTime / 1700 + Number(shard.getData('phase'))) * 15;
      shard.rotation += Number(shard.getData('turn')) * delta;
    }
  }

  setupPhysics(): void {
    const leftX = this.bossArenaX - this.bossArenaWidth / 2;
    this.physics.world.setBounds(leftX, 0, this.bossArenaWidth, 1000, true, true, true, false);

    // Player collisions
    this.player.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.groundLayer);
  }

  protected override setupCustomCollisions(): void {
    super.setupCustomCollisions();

    // Boss melee hits player
    if (this.boss?.melee?.meleeTrigger) {
      this.physics.add.overlap(
        this.player,
        this.boss.melee.meleeTrigger,
        (player: any, trigger: any) => {
          if (this.boss?.isAttacking || this.player.isInvulnerable || this.player.isDead) return;
          player.takeDamage(this.boss.damage);
          this.showDamageNumber(player.x, player.y, this.boss.damage, '#ff5555');
        },
      );
    }

    // Bullet ground collision
    this.physics.add.collider(this.playerBullets, this.groundLayer, (bullet: any) => {
      bullet.destroy();
    });

    this.physics.add.collider(this.enemyBullets, this.groundLayer, (bullet: any) => {
      bullet.destroy();
    });
  }

  protected override onEnemyKilled(enemy: any): void {
    // Boss doesn't get killed by normal attacks
  }

  createPlayer(): void {
    this.initializeBossArena();
    super.createPlayer();

    // Spawn inside the visible left side of the arena.
    this.player.x = this.bossArenaX - this.bossArenaWidth * 0.35;
    this.player.y = this.bossArenaFloorY + 30;
  }

  protected override createEnemies(): void {
    this.boss = new Tyrant(this, this.scale.width / 2 + 200, this.scale.height - 250, this);
    this.enemiesGroup.add(this.boss);
  }

  protected override createCheckpointMarker(): Phaser.GameObjects.Image | undefined {
    this.progression.setCheckpoint(this.player.x, this.player.y);
    return undefined;
  }

  private configureBossCamera(): void {
    const config = this.getLevelConfig();
    const leftX = this.bossArenaX - this.bossArenaWidth / 2;
    this.originalCameraBounds = new Phaser.Geom.Rectangle(0, 0, config.width, config.height);
    this.cameras.main.setBounds(leftX, 0, this.bossArenaWidth, config.height);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setFollowOffset(0, -120);
    this.cameras.main.setDeadzone(80, 60);
    this.cameras.main.setScroll(leftX, 0);
  }

  protected override onLevelComplete(): void {
    if (this.originalCameraBounds) {
      this.cameras.main.setBounds(
        this.originalCameraBounds.x,
        this.originalCameraBounds.y,
        this.originalCameraBounds.width,
        this.originalCameraBounds.height,
      );
    }
  }
}