/**
 * Preloader Scene - Load all game assets before starting
 * This file is a STANDARD TEMPLATE - do not modify the structure
 * Only modify the asset pack path if needed
 */
import * as utils from '../utils';
import { buildAllTextures } from '../pixelart/TextureFactory';
import { generateTileTextures } from '../pixelart/tiles';

export class Preloader extends Phaser.Scene {
  constructor() {
    super('Preloader');
  }

  preload(): void {
    // Show loading progress bar
    this.setupLoadingProgressUI(this);

    // Build all procedural textures BEFORE any scene uses them
    utils.createBulletTextures(this);

    // Create enemy textures
    this.generateEnemyTextures();

    // Create level background textures (referenced by the level scenes)
    this.generateBackgroundTextures();

    generateTileTextures(this);
    buildAllTextures(this);
  }

  private generateBackgroundTextures(): void {
    const w = 1024;
    const h = 576;

    // Ruined city: purple night sky + building silhouettes
    const city = this.add.graphics();
    city.fillGradientStyle(0x1a1033, 0x1a1033, 0x4a2a6b, 0x4a2a6b, 1);
    city.fillRect(0, 0, w, h);
    city.fillStyle(0x0d0819, 1);
    const buildings = [0, 90, 210, 300, 430, 560, 680, 790, 900];
    const heights = [260, 380, 300, 430, 340, 400, 280, 360, 310];
    buildings.forEach((x, i) => {
      city.fillRect(x, h - heights[i], 110, heights[i]);
    });
    city.fillStyle(0xffcc44, 0.8);
    for (let i = 0; i < 40; i++) {
      city.fillRect(20 + ((i * 97) % 980), 220 + ((i * 53) % 220), 6, 8);
    }
    city.generateTexture('city_bg', w, h);
    city.destroy();

    // SkyFortress: steel-blue sky + deck lines
    const heli = this.add.graphics();
    heli.fillGradientStyle(0x2a3a4a, 0x2a3a4a, 0x5a7a9a, 0x5a7a9a, 1);
    heli.fillRect(0, 0, w, h);
    heli.fillStyle(0x1a2530, 1);
    heli.fillRect(0, h - 140, w, 140);
    heli.fillStyle(0xffcc44, 1);
    for (let x = 40; x < w; x += 120) {
      heli.fillRect(x, h - 140, 60, 6);
    }
    heli.fillStyle(0x888888, 1);
    heli.fillRect(80, 120, 200, 40);
    heli.fillRect(700, 90, 160, 60);
    heli.generateTexture('heli_bg', w, h);
    heli.destroy();

    // Dead Moon: orange alien sky + rocky spires
    const deadmoon = this.add.graphics();
    deadmoon.fillGradientStyle(0x3a0a2a, 0x3a0a2a, 0xc65a1a, 0xc65a1a, 1);
    deadmoon.fillRect(0, 0, w, h);
    deadmoon.fillStyle(0xffdd88, 1);
    deadmoon.fillCircle(820, 110, 55);
    deadmoon.fillStyle(0x2a0a1a, 1);
    const rocks = [0, 140, 300, 470, 620, 780, 920];
    const rockH = [220, 320, 260, 380, 300, 350, 240];
    rocks.forEach((x, i) => {
      deadmoon.fillTriangle(x, h, x + 55, h - rockH[i], x + 110, h);
    });
    deadmoon.generateTexture('deadmoon_bg', w, h);
    deadmoon.destroy();
  }

  create(): void {
    this.scene.start('TitleScreen');
  }

  private generateEnemyTextures(): void {
    const size = 12 * 4;
    const graphics = this.add.graphics();

    // Swarmer soldier
    for (let i = 0; i < 6; i++) {
      graphics.clear();
      graphics.fillStyle(0x444444);
      graphics.fillCircle(size / 2, size / 2 + (i % 3 - 1) * 2, size / 2);
      graphics.fillStyle(0x6666ff);
      graphics.fillCircle(size / 2, size / 2, size / 4);
      graphics.generateTexture(`swarmer_idle_${i}`, size, size);
    }

    // Sentinel
    for (let i = 0; i < 4; i++) {
      graphics.clear();
      graphics.fillStyle(0x888888);
      graphics.fillCircle(size / 2, size / 2, size / 2);
      graphics.fillStyle(0xff0000);
      graphics.fillCircle(size / 2, size / 2, size / 4);
      graphics.generateTexture(`sentinel_idle_${i}`, size, size);
    }

    // Ripper
    for (let i = 0; i < 4; i++) {
      graphics.clear();
      graphics.fillStyle(0xffff00);
      graphics.fillCircle(size / 2, size / 2, size / 2);
      graphics.fillStyle(0xff8800);
      graphics.fillCircle(size / 2, size / 2, size / 4);
      graphics.generateTexture(`ripper_idle_${i}`, size, size);
    }

    // Tyrant
    for (let i = 0; i < 4; i++) {
      graphics.clear();
      graphics.fillStyle(0x555555);
      graphics.fillCircle(size * 1.2, size * 1.2, size * 1.2);
      graphics.fillStyle(0xff0000);
      graphics.fillCircle(size * 1.2, size * 1.2, size / 2);
      graphics.generateTexture(`tyrant_idle_${i}`, size * 1.2, size * 1.2);
    }

    graphics.destroy();

    // FX textures
    this.generateFxTextures();
  }

  private generateFxTextures(): void {
    const graphics = this.add.graphics();

    // Laser bolt
    graphics.clear();
    graphics.fillStyle(0x49d6ff);
    graphics.fillRect(0, 0, 8, 2);
    graphics.generateTexture('fx_laser', 8, 2);

    // Lightning bolt
    graphics.clear();
    graphics.lineStyle(6, 0x9fd8ff);
    graphics.beginPath();
    graphics.moveTo(0, 0);
    graphics.lineTo(0, -40);
    graphics.strokePath();
    graphics.generateTexture('fx_lightning', 4, 40);

    // Explosion
    graphics.clear();
    graphics.fillStyle(0xff6b35);
    graphics.fillCircle(20, 20, 20);
    graphics.generateTexture('fx_explosion', 20, 20);

    // Bullet
    graphics.clear();
    graphics.fillStyle(0xffff00);
    graphics.fillCircle(4, 4, 4);
    graphics.generateTexture('fx_bolt', 4, 4);

    graphics.destroy();
  }

  private setupLoadingProgressUI(scene: Phaser.Scene): void {
    const cam = scene.cameras.main;
    const width = cam.width;
    const height = cam.height;

    const barWidth = Math.floor(width * 0.6);
    const barHeight = 20;
    const x = Math.floor((width - barWidth) / 2);
    const y = Math.floor(height * 0.5);

    const progressBox = scene.add.graphics();
    progressBox.fillStyle(0x222222, 0.8);
    progressBox.fillRect(x - 4, y - 4, barWidth + 8, barHeight + 8);

    const progressBar = scene.add.graphics();

    const loadingText = scene.add
      .text(width / 2, y - 20, 'Loading...', {
        fontSize: '20px',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5);

    const onProgress = (value: number): void => {
      progressBar.clear();
      progressBar.fillStyle(0xffffff, 1);
      progressBar.fillRect(x, y, barWidth * value, barHeight);
    };

    const onComplete = (): void => {
      cleanup();
    };

    scene.load.on('progress', onProgress);
    scene.load.once('complete', onComplete);

    const cleanup = (): void => {
      scene.load.off('progress', onProgress);
      progressBar.destroy();
      progressBox.destroy();
      loadingText.destroy();
    };
  }
}
