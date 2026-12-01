import Phaser from 'phaser';
import { LevelManager } from '../LevelManager';
import { Progression } from '../game/Progression';

const LEVEL_NAMES: Record<string, string> = {
  Level1Scene: 'Level 1',
  Level2Scene: 'Level 2',
  Level3Scene: 'Level 3',
};

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export class LevelSelectScene extends Phaser.Scene {
  private progression: Progression;
  private cardContainers: Phaser.GameObjects.Container[] = [];

  constructor() {
    super({
      key: 'LevelSelectScene',
    });
    this.progression = new Progression();
  }

  init(): void {
    // Initialize progression instance
    this.progression = new Progression();
  }

  create(): void {
    const cam = this.cameras.main;

    // Background
    const bg = this.add.rectangle(cam.width / 2, cam.height / 2, cam.width, cam.height, 0x0a0a2a);
    bg.setDepth(-1);

    // Title
    const title = this.add.text(cam.width / 2, 60, 'LEVEL SELECT', {
      fontFamily: 'monospace',
      fontSize: '32px',
      color: '#ffffff',
    });
    title.setOrigin(0.5, 0.5);

    // Create level cards
    const levels = LevelManager.LEVEL_ORDER;
    levels.forEach((levelKey, index) => {
      this.createLevelCard(levelKey, index);
    });

    // Back button
    this.createBackButton(cam);
  }

  private createLevelCard(levelKey: string, index: number): void {
    const cam = this.cameras.main;
    const container = this.add.container(cam.width / 2 + (index - 1) * 180, cam.height / 2 - 60);

    const levelName = LEVEL_NAMES[levelKey] ?? levelKey;
    const best = this.progression.getBest(levelKey);
    const saveData = Progression.load();

    // Locking logic
    let isLocked = false;
    if (index > 0) {
      const prevKey = LevelManager.LEVEL_ORDER[index - 1];
      isLocked = saveData.completedLevels[prevKey] !== true;
    }

    // Card background
    const bgColor = isLocked ? 0x555555 : 0x222244;
    const bg = this.add.rectangle(0, 0, 160, 200, bgColor, 0.9);
    bg.setStrokeStyle(2, isLocked ? 0x777777 : 0xaaaaaa);
    container.add(bg);

    // Level name
    const nameText = this.add.text(0, -70, levelName, {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: isLocked ? '#aaaaaa' : '#ffffff',
    });
    nameText.setOrigin(0.5, 0.5);
    container.add(nameText);

    // Best grade
    const gradeText = this.add.text(0, -30, `Grade: ${best.grade}`, {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: isLocked ? '#aaaaaa' : '#ffd700',
    });
    gradeText.setOrigin(0.5, 0.5);
    container.add(gradeText);

    // Best time
    const timeText = this.add.text(0, 10, `Time: ${best.time > 0 ? formatTime(best.time) : '—'}`, {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: isLocked ? '#aaaaaa' : '#88ccff',
    });
    timeText.setOrigin(0.5, 0.5);
    container.add(timeText);

    // Relics
    const relics = saveData.relics[levelKey] ?? 0;
    const relicText = this.add.text(0, 50, `◆ ${relics}/3`, {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: isLocked ? '#aaaaaa' : '#aaaa00',
    });
    relicText.setOrigin(0.5, 0.5);
    container.add(relicText);

    // Locked overlay
    if (isLocked) {
      const overlay = this.add.rectangle(0, 0, 160, 200, 0x000000, 0.6);
      overlay.setOrigin(0.5, 0.5);
      container.add(overlay);

      const lockedText = this.add.text(0, 0, 'LOCKED', {
        fontFamily: 'monospace',
        fontSize: '24px',
        color: '#ff5555',
        fontStyle: 'bold',
      });
      lockedText.setOrigin(0.5, 0.5);
      container.add(lockedText);
    }

    // Make card interactive
    container.setInteractive({
      hitArea: new Phaser.Geom.Rectangle(-80, -100, 160, 200),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    container.setData('levelKey', levelKey);
    container.setData('locked', isLocked);

    container.on('pointerover', () => {
      if (!isLocked) {
        bg.setStrokeStyle(3, 0xffffff);
      }
    });
    container.on('pointerout', () => {
      if (!isLocked) {
        bg.setStrokeStyle(2, isLocked ? 0x777777 : 0xaaaaaa);
      }
    });
    container.on('pointerdown', () => {
      if (!isLocked) {
        this.scene.start('CharacterSelectScene', { levelKey });
      }
    });

    this.cardContainers.push(container);
  }

  private createBackButton(cam: Phaser.Cameras.Scene2D.Camera): void {
    const backBtn = this.add.container(cam.width - 80, 80);

    const bg = this.add.rectangle(0, 0, 100, 40, 0x444444, 0.8);
    bg.setStrokeStyle(2, 0xaaaaaa);
    backBtn.add(bg);

    const text = this.add.text(0, 0, 'BACK', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#cccccc',
    });
    text.setOrigin(0.5, 0.5);
    backBtn.add(text);

    backBtn.setInteractive({
      hitArea: new Phaser.Geom.Rectangle(-50, -20, 100, 40),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true,
    });

    backBtn.on('pointerover', () => {
      bg.setStrokeStyle(3, 0xffffff);
    });
    backBtn.on('pointerout', () => {
      bg.setStrokeStyle(2, 0xaaaaaa);
    });
    backBtn.on('pointerdown', () => {
      this.scene.start('TitleScreen');
    });
  }

  update(): void {
    // No update logic needed
  }
}