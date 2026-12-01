/**
 * Level2SkyFortress - STARHOLD FLIGHT DECKS, the Guardians' airborne carrier.
 *
 * Theme: Original Starfall sky-carrier with gantry catwalks and engine housing.
 * Landmark arc: THE GANTRY RUN -> CATWALK SPLITS -> VENT RUN -> THE ENGINE SPINE.
 * Enemies: Sentinel bots (flying drones) and rippers.
 * Boss: None - ends at the exit gate after the trigger wave is cleared.
 */

import { GuardianLevelScene, type LevelConfig, type PlatformConfig } from './GuardianLevelScene';
import { drawFracturedStar, STARFALL_ENVIRONMENTS } from '../pixelart/palette';

const KIT = STARFALL_ENVIRONMENTS.starhold;

export class Level2SkyFortress extends GuardianLevelScene {
  private ambientVapors: Phaser.GameObjects.Rectangle[] = [];
  private ambientBeacons: Phaser.GameObjects.Arc[] = [];
  private ambientTime = 0;

  constructor() {
    super('Level2Scene');
    this.levelNumber = 2;
  }

  getLevelConfig(): LevelConfig {
    return {
      theme: {
        name: 'Starhold Decks',
        backgroundColor: KIT.sky,
        platformColor: KIT.metal,
        enemyTypes: ['sentinel', 'ripper'],
        spawnRate: 3500,
      },
      width: 4000,
      height: 900,
      platforms: [],
      backgroundPattern: () => this.createBackgroundPattern(),
    };
  }

  protected override generateParallaxTextures(): void {
    const width = this.scale.width * 2;
    const height = this.scale.height;
    const sky = this.add.graphics();
    sky.fillStyle(KIT.sky).fillRect(0, 0, width, height);
    sky.fillStyle(KIT.far, 0.28).fillRect(0, height * 0.52, width, height * 0.48);
    for (let i = 0; i < 22; i++) {
      const x = (i * 211 + 70) % width;
      const y = 80 + (i * 67) % Math.floor(height * 0.62);
      sky.lineStyle(i % 3 === 0 ? 3 : 1, KIT.edge, 0.1 + (i % 3) * 0.04);
      sky.lineBetween(x, y, x + 90 + i % 4 * 35, y - 8);
    }
    sky.generateTexture('parallax_sky_level2', width, height);
    sky.destroy();

    const hull = this.add.graphics();
    for (let i = 0; i < 7; i++) {
      const x = i * 390 - 130;
      const y = height - 270 - (i % 2) * 54;
      hull.fillStyle(KIT.far).fillRect(x, y, 330, 220);
      hull.fillTriangle(x - 90, y + 70, x, y, x, y + 150);
      hull.fillStyle(KIT.near, 0.72).fillRect(x + 24, y + 24, 250, 10);
      hull.lineStyle(2, KIT.metal, 0.65);
      for (let rib = 0; rib < 5; rib++) {
        hull.lineBetween(x + 30 + rib * 58, y + 50, x + 8 + rib * 58, y + 190);
      }
    }
    hull.generateTexture('parallax_hull_level2', width, height);
    hull.destroy();

    const engine = this.add.graphics();
    engine.lineStyle(8, KIT.near, 0.72);
    for (let i = 0; i < 13; i++) {
      const x = 30 + i * 205;
      engine.strokeRect(x, height - 210, 124, 176);
      engine.lineStyle(2, KIT.glow, 0.16);
      engine.lineBetween(x + 18, height - 180, x + 106, height - 180);
      engine.lineBetween(x + 18, height - 90, x + 106, height - 90);
      engine.lineStyle(8, KIT.near, 0.72);
    }
    engine.generateTexture('parallax_engine_level2', width, height);
    engine.destroy();
  }

  createBackground(): void {
    this.createParallaxLayer('parallax_sky_level2', 0.2);
    this.createParallaxLayer('parallax_hull_level2', 0.5);
    this.createParallaxLayer('parallax_engine_level2', 0.8);
  }

  createBackgroundPattern(): Phaser.GameObjects.Image {
    return this.add.image(this.scale.width / 2, this.scale.height / 2, 'parallax_sky_level2')
      .setAlpha(0.3)
      .setScrollFactor(0);
  }

  getSpawnPlatforms(): PlatformConfig[] {
    const platforms: PlatformConfig[] = [];
    const deckY = 700;

    // Main deck
    platforms.push({ x: this.scale.width / 2, y: deckY, width: this.scale.width * 1.5, isGround: true });

    // THE GANTRY RUN - opening hop rhythm along the forward deck
    for (const gx of [300, 520, 740, 960]) {
      platforms.push({ x: gx, y: deckY - 30, width: 140, isGround: false });
    }

    // Hull seam plates - solid anchor pads between sections
    for (const sx of [1180, 2050, 2800]) {
      platforms.push({ x: sx, y: deckY - 10, width: 80, isGround: true });
    }

    // THE CATWALK SPLITS - low road hugs the deck, high road buys firing angles
    for (const lx of [1300, 1550, 1800]) {
      platforms.push({ x: lx, y: deckY - 30, width: 170, isGround: false });
    }
    for (const hx of [1400, 1650, 1900]) {
      platforms.push({ x: hx, y: 420, width: 150, isGround: false });
    }

    // THE VENT RUN - narrow maintenance pads demanding precise jumps
    for (const vx of [2200, 2360, 2520, 2680]) {
      platforms.push({ x: vx, y: deckY - 30, width: 110, isGround: false });
    }

    // THE ENGINE SPINE - climbing housing caps up to the exit gate
    for (const [px, py] of [[2900, 560], [3060, 470], [3220, 380]]) {
      platforms.push({ x: px, y: py, width: 130, isGround: false });
    }

    // Signal masts - solid perches overlooking the mid-deck
    for (const [mx, my] of [[1100, 330], [1980, 260], [2760, 350]]) {
      platforms.push({ x: mx, y: my, width: 100, height: 15, isGround: true });
    }

    return platforms;
  }

  setupMapSize(): void {
    // Handled by config
  }

  createDecorations(): void {
    this.ambientVapors = [];
    this.ambientBeacons = [];
    this.ambientTime = 0;
    const spine = this.add.graphics().setDepth(-30);
    spine.lineStyle(24, KIT.near, 0.95).strokeCircle(3160, 310, 176);
    spine.lineStyle(4, KIT.metal, 0.9).strokeCircle(3160, 310, 137);
    spine.lineStyle(2, KIT.edge, 0.4).strokeCircle(3160, 310, 106);
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      spine.lineStyle(9, KIT.metal, 0.65);
      spine.lineBetween(
        3160 + Math.cos(angle) * 112, 310 + Math.sin(angle) * 112,
        3160 + Math.cos(angle) * 168, 310 + Math.sin(angle) * 168,
      );
    }
    drawFracturedStar(spine, 3160, 310, 55, KIT.glow, 0.48);
    this.decorations.add(spine);

    const sail = this.add.graphics().setDepth(-30);
    sail.fillStyle(KIT.near, 0.9).fillTriangle(540, 610, 674, 126, 734, 610);
    sail.fillStyle(KIT.sky).fillTriangle(608, 502, 670, 246, 692, 530);
    sail.lineStyle(3, KIT.metal, 0.8).lineBetween(674, 126, 734, 610);
    drawFracturedStar(sail, 666, 302, 31, KIT.accent, 0.5);
    this.decorations.add(sail);

    const deckProps = this.add.graphics().setDepth(-8);
    for (let i = 0; i < 12; i++) {
      const x = 300 + i * 310;
      const y = i % 2 === 0 ? 780 : 805;
      deckProps.fillStyle(KIT.near).fillRect(x - 25, y - 8, 50, 16);
      deckProps.lineStyle(2, KIT.accent, 0.58).strokeRect(x - 18, y - 4, 36, 8);
      deckProps.lineStyle(1, KIT.glow, 0.35).lineBetween(x - 12, y + 12, x + 12, y + 12);
    }
    for (let i = 0; i < 6; i++) {
      const x = 420 + i * 560;
      const y = i % 2 === 0 ? 640 : 700;
      deckProps.fillStyle(KIT.metal, 0.78).fillRect(x - 31, y - 22, 62, 44);
      deckProps.lineStyle(2, KIT.edge, 0.42).strokeRect(x - 27, y - 18, 54, 36);
      deckProps.lineBetween(x - 22, y + 14, x + 22, y - 14);
      deckProps.fillStyle(KIT.accent, 0.7).fillRect(x - 4, y - 3, 8, 6);
    }
    this.decorations.add(deckProps);

    const signs: Array<[number, number, string]> = [
      [640, 560, '>> GANTRY RUN <<'],
      [1600, 330, '>> CATWALK SPLITS <<'],
      [2440, 560, '>> VENT RUN <<'],
      [3100, 300, '>> THE ENGINE SPINE <<'],
      [3720, 560, '>> STARHOLD EXIT GATE <<'],
      [840, 188, 'STARHOLD // PRISM DOCK 07'],
    ];
    for (const [sx, sy, label] of signs) {
      const screen = this.add.text(sx, sy, label, {
        fontFamily: 'Rajdhani, Inter, sans-serif', fontSize: '12px', color: '#8bd8e8',
        backgroundColor: 'rgba(7,26,45,0.76)', padding: { x: 6, y: 3 },
      }).setOrigin(0.5).setDepth(label.startsWith('>>') ? 0 : -12);
      this.decorations.add(screen);
    }

    for (let i = 0; i < 16; i++) {
      const vapor = this.add.rectangle((i * 263 + 90) % 4000, 120 + (i * 97) % 500, 36 + i % 4 * 18, 2, KIT.edge, 0.12)
        .setDepth(-16)
        .setData('drift', 18 + i % 5 * 5);
      this.ambientVapors.push(vapor);
      this.decorations.add(vapor);
    }
    for (let i = 0; i < 7; i++) {
      const beacon = this.add.circle(260 + i * 560, 610, 3, KIT.accent, 0.5).setDepth(-7);
      this.ambientBeacons.push(beacon);
      this.decorations.add(beacon);
    }
  }

  override update(time: number, delta: number): void {
    super.update(time, delta);
    if (this.juice.isFrozen()) return;
    this.ambientTime += delta;
    for (const vapor of this.ambientVapors) {
      vapor.x -= Number(vapor.getData('drift')) * delta / 1000;
      if (vapor.x < -80) vapor.x = 4080;
    }
    this.ambientBeacons.forEach((beacon, index) => {
      beacon.setAlpha(0.25 + (Math.sin(this.ambientTime / 420 + index) + 1) * 0.16);
    });
  }

  setupPhysics(): void {
    this.physics.world.setBounds(0, 0, 4000, 900, true, true, true, false);

    // Player collisions
    this.physics.add.collider(this.player, this.groundLayer);

    // Enemy collisions
    this.enemies.forEach(enemy => {
      this.physics.add.collider(enemy, this.groundLayer);
    });
  }

  protected override setupCustomCollisions(): void {
    super.setupCustomCollisions();

    // Bullet ground collision
    this.physics.add.collider(this.playerBullets, this.groundLayer, (bullet: any) => {
      bullet.destroy();
    });

    this.physics.add.collider(this.enemyBullets, this.groundLayer, (bullet: any) => {
      bullet.destroy();
    });
  }

  protected override onEnemyKilled(enemy: any): void {
    this.addScore(150);
  }

  protected override onLevelComplete(): void {
    this.scene.launch('VictoryUIScene', { currentLevelKey: this.scene.key });
  }
}