import Phaser from 'phaser';
import { LevelManager } from '../LevelManager';
import { Progression, type Difficulty } from '../game/Progression';
import {
  createSettingsPanel,
  getQuality,
  getShakeEnabled,
  getUiScale,
  prefersReducedMotion,
  setQuality,
  setShakeEnabled,
  type Quality,
  type SettingsPanelHandle,
} from '../game/Quality';
import { GamepadMenuController, mergeGamepadBindings } from '../game/InputManager';
import { CONTENT } from '../game/content';

const MUTE_STORAGE_KEY = 'starfall_guardians_muted';

interface TitleMenuItem {
  setFocused(on: boolean): void;
  activate(): void;
}

/**
 * Title Screen Scene - Game start screen
 */
export class TitleScreen extends Phaser.Scene {
  // UI elements
  public uiContainer!: Phaser.GameObjects.DOMElement;

  // Input controls - HTML event handlers
  public keydownHandler?: (event: KeyboardEvent) => void;
  public clickHandler?: (event: Event) => void;

  // Audio
  public backgroundMusic!: Phaser.Sound.BaseSound;

  // State flags
  public isStarting: boolean = false;

  // Difficulty buttons
  public difficultyButtons: Phaser.GameObjects.Container[] = [];
  public currentDifficulty: Difficulty = 'normal';

  // Quality buttons
  public qualityButtons: Phaser.GameObjects.Container[] = [];
  public currentQuality: Quality = 'high';

  public shakeButton?: Phaser.GameObjects.Container;
  public shakeEnabled = true;
  private reducedMotion = false;

  public muteButton?: Phaser.GameObjects.Container;
  public muted = false;

  // Settings overlay + gamepad menu navigation
  private settingsPanel: SettingsPanelHandle | null = null;
  private padNav = new GamepadMenuController(
    () => mergeGamepadBindings(Progression.getGamepadBindings()),
  );
  private menuItems: TitleMenuItem[] = [];
  private menuFocus = -1;

  constructor() {
    super({
      key: 'TitleScreen',
    });
    this.isStarting = false;
  }

  init(): void {
    // Reset start flag
    this.isStarting = false;
    // Load current difficulty from save data
    try {
      this.currentDifficulty = Progression.getDifficulty();
    } catch {
      this.currentDifficulty = 'normal';
    }
    // Load current quality from localStorage
    try {
      this.currentQuality = getQuality();
    } catch {
      this.currentQuality = 'high';
    }
    this.reducedMotion = prefersReducedMotion();
    try {
      this.shakeEnabled = getShakeEnabled();
    } catch {
      this.shakeEnabled = !this.reducedMotion;
    }
    try {
      this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
  }

  create(): void {
    // Initialize sounds
    this.initializeSounds();
    this.sound.mute = this.muted;

    // Create background
    this.createBackground();
    this.createHeroShowcase();

    // Create DOM UI
    this.createDOMUI();

    // Set up input controls
    this.setupInputs();

    // Create difficulty buttons
    this.createDifficultyButtons();

    // Create quality buttons
    this.createQualityButtons();

    this.createShakeToggle();
    this.createMuteToggle();

    this.buildMenuItems();
    this.applyUiScale();

    // Play background music
    this.playBackgroundMusic();

    // Listen for scene shutdown to cleanup event listeners
    this.events.once('shutdown', () => {
      this.cleanupEventListeners();
      this.settingsPanel?.destroy();
      this.settingsPanel = null;
    });
  }

  /**
   * Create the title screen background using a Phaser image.
   */
  createBackground(): void {
    const cam = this.cameras.main;
    const background = this.add.graphics();
    background.fillStyle(0x080b1c, 1);
    background.fillRect(0, 0, cam.width, cam.height);
    background.fillStyle(0x111b38, 1);
    background.fillRect(0, cam.height * 0.56, cam.width, cam.height * 0.44);

    const centerX = cam.width / 2;
    const centerY = cam.height * 0.28;
    background.lineStyle(2, 0x67e8f9, 0.16);
    for (let index = 0; index < 10; index += 1) {
      const angle = -Math.PI / 2 + index * Math.PI / 5;
      const inner = index % 2 === 0 ? 56 : 28;
      const outer = index % 2 === 0 ? 150 : 72;
      background.lineBetween(
        centerX + Math.cos(angle) * inner,
        centerY + Math.sin(angle) * inner,
        centerX + Math.cos(angle + 0.12) * outer,
        centerY + Math.sin(angle + 0.12) * outer,
      );
    }
    background.lineStyle(1, 0xfbbf24, 0.28);
    background.lineBetween(centerX - 18, centerY - 145, centerX + 12, centerY - 28);
    background.lineBetween(centerX + 12, centerY - 28, centerX - 8, centerY + 16);
    background.lineBetween(centerX - 8, centerY + 16, centerX + 30, centerY + 142);

    const buildings = this.add.graphics();
    const buildingX = [0, 150, 400, 650, 900, 1150, 1400, 1650, 1900, 2150, 2400, 2650, 2900];
    for (const bx of buildingX) {
      const width = Phaser.Math.Between(100, 180);
      const height = Phaser.Math.Between(80, 180);
      buildings.fillStyle(0x151d33, 1);
      buildings.fillRect(bx, cam.height - height, width, height);
      buildings.fillStyle(0x5f78a5, 0.45);
      for (let wx = 10; wx < width - 10; wx += 16) {
        for (let ly = 20; ly < height - 20; ly += 18) {
          buildings.fillRect(bx + wx, cam.height - height + ly, 5, 8);
        }
      }
    }
    buildings.setDepth(-1);
  }

  createHeroShowcase(): void {
    const cam = this.cameras.main;
    const heroes = [
      { id: 'arc', name: 'ARC', role: 'Swift ranged striker' },
      { id: 'tempest', name: 'TEMPEST', role: 'Agile aerial controller' },
      { id: 'bulwark', name: 'BULWARK', role: 'Armored close-range power' },
    ];
    const textureKeys = this.textures.getTextureKeys();
    const y = cam.height * 0.28;
    const spacing = Math.min(260, cam.width / 4);

    this.add.text(cam.width / 2, y - 78, 'GUARDIAN SIGNALS  //  03', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#67e8f9',
    }).setOrigin(0.5);

    heroes.forEach((hero, index) => {
      const x = cam.width / 2 + (index - 1) * spacing;
      const frame = this.add.graphics();
      frame.fillStyle(0x080b1c, 0.82);
      frame.fillRect(x - 58, y - 58, 116, 116);
      frame.lineStyle(2, 0x38547a, 1);
      frame.strokeRect(x - 58, y - 58, 116, 116);
      frame.lineStyle(3, 0x67e8f9, 1);
      frame.lineBetween(x - 58, y - 34, x - 58, y - 58);
      frame.lineBetween(x - 58, y - 58, x - 34, y - 58);
      frame.lineStyle(2, 0xfbbf24, 1);
      frame.lineBetween(x + 30, y + 58, x + 58, y + 58);
      frame.lineBetween(x + 58, y + 58, x + 58, y + 30);

      const candidates = [
        `${hero.id}_portrait`,
        `portrait_${hero.id}`,
        `${hero.id}_idle`,
        `hero_${hero.id}`,
        `player_${hero.id}`,
        hero.id,
      ];
      const textureKey = candidates.find(key => this.textures.exists(key))
        ?? textureKeys.find(key => key.toLowerCase().includes(hero.id));

      if (textureKey) {
        const portrait = this.add.image(x, y, textureKey);
        portrait.setScale(Math.min(96 / portrait.width, 96 / portrait.height));
      }

      this.add.text(x, y + 72, `0${index + 1}  ${hero.name}`, {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#ffffff',
        stroke: '#080b1c',
        strokeThickness: 4,
      }).setOrigin(0.5);
      this.add.text(x, y + 96, hero.role, {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#cbd5e1',
        stroke: '#080b1c',
        strokeThickness: 3,
      }).setOrigin(0.5);
    });
  }

  /**
   * Create DOM UI for title screen
   */
  createDOMUI(): void {
    const uiHTML = `
      <div id="title-screen-container" class="fixed top-0 left-0 w-full h-full pointer-events-none z-[1000] font-retro" style="image-rendering: pixelated; background-color: transparent;">
        <header id="game-title-container" class="starfall-title-lockup absolute top-4 left-0 w-full text-center pointer-events-none">
          <div class="starfall-sigil" aria-hidden="true"><i></i><b></b></div>
          <p class="starfall-eyebrow">ORIGINAL GUARDIAN INITIATIVE</p>
          <h1 class="starfall-wordmark">${CONTENT.title}</h1>
          <div class="starfall-subtitle"><span></span>DEAD MOON STRIKE<span></span></div>
        </header>

        <div class="absolute left-1/2 flex flex-col items-center" style="top: 46%; transform: translateX(-50%);">
          <button id="start-btn" type="button" class="starfall-primary pointer-events-auto">
            <span aria-hidden="true">✦</span> START
          </button>
          <div id="press-enter-text" class="starfall-prompt pointer-events-none">
            PRESS ENTER TO START
          </div>
          <button id="level-select-btn" type="button" class="starfall-secondary pointer-events-auto">
            LEVEL SELECT
          </button>
          <button id="settings-btn" type="button" class="starfall-secondary pointer-events-auto">
            SETTINGS
          </button>
        </div>

        <style>
          @keyframes titleBlink {
            from { opacity: 0.45; }
            to { opacity: 1; }
          }
        </style>
      </div>
    `;

    this.uiContainer = this.add.dom(0, 0, 'div', 'width: 100%; height: 100%;').setHTML(uiHTML);
    this.uiContainer.setOrigin(0, 0);
    this.uiContainer.setScrollFactor(0);
    (this.uiContainer.node as HTMLElement).style.pointerEvents = 'none';
  }

  /**
   * Setup input controls
   */
  setupInputs(): void {
    const handleUIClick = (event: Event) => {
      const target = event.target as HTMLElement;
      const button = target.closest('button');
      if (!button) return;

      if (button.id === 'start-btn') {
        event.preventDefault();
        this.startGame();
      } else if (button.id === 'level-select-btn') {
        event.preventDefault();
        this.scene.start('LevelSelectScene');
      } else if (button.id === 'settings-btn') {
        event.preventDefault();
        this.openSettings();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (this.settingsPanel?.isOpen()) return;
      if (event.code === 'Enter') {
        event.preventDefault();
        this.startGame();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    this.uiContainer.node.addEventListener('click', handleUIClick);

    this.keydownHandler = handleKeyDown;
    this.clickHandler = handleUIClick;
  }

  /**
   * Open the shared settings panel (same panel the pause menu uses).
   */
  private openSettings(): void {
    if (!this.settingsPanel) {
      this.settingsPanel = createSettingsPanel();
    }
    this.settingsPanel.open();
  }

  /**
   * Collect the title menu buttons for gamepad navigation.
   */
  private buildMenuItems(): void {
    const root = this.uiContainer.node as HTMLElement;
    const ids = ['start-btn', 'level-select-btn', 'settings-btn'];
    this.menuItems = ids
      .map((id) => root.querySelector<HTMLButtonElement>(`#${id}`))
      .filter((button): button is HTMLButtonElement => button instanceof HTMLButtonElement)
      .map((button) => ({
        setFocused: (on: boolean): void => {
          button.classList.toggle('gp-focus', on);
          if (on) button.focus();
        },
        activate: (): void => {
          button.click();
        },
      }));
    this.menuFocus = -1;
  }

  private moveMenuFocus(direction: number): void {
    if (this.menuItems.length === 0) return;
    const next = this.menuFocus < 0
      ? (direction > 0 ? 0 : this.menuItems.length - 1)
      : (this.menuFocus + direction + this.menuItems.length) % this.menuItems.length;
    if (this.menuFocus >= 0) this.menuItems[this.menuFocus].setFocused(false);
    this.menuFocus = next;
    this.menuItems[this.menuFocus].setFocused(true);
  }

  /**
   * Apply the saved UI scale to the title container.
   */
  private applyUiScale(): void {
    const scale = getUiScale();
    const node = this.uiContainer.node as HTMLElement;
    node.style.setProperty('--starfall-ui-scale', String(scale));
    const container = node.firstElementChild as HTMLElement | null;
    if (container) container.style.setProperty('zoom', String(scale));
  }

  /**
   * Initialize sounds
   */
  initializeSounds(): void {
    // Title screen music (optional)
    // this.backgroundMusic = this.sound.add("title_music", {
    //   volume: 0.4,
    //   loop: true,
    // });
  }

  playBackgroundMusic(): void {
    // Play the initialized background music
    if (this.backgroundMusic) {
      this.backgroundMusic.play();
    }
  }

  /**
   * Create difficulty selection buttons
   */
  createDifficultyButtons(): void {
    const cam = this.cameras.main;
    const yBase = cam.height / 2 + 150;

    this.add.text(cam.width / 2, yBase - 30, 'DIFFICULTY', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    const difficulties: Difficulty[] = ['easy', 'normal', 'hard'];
    const labels = { easy: 'EASY', normal: 'NORMAL', hard: 'HARD' };

    difficulties.forEach((diff, i) => {
      const x = cam.width / 2 + (i - 1) * 150;
      const container = this.createDifficultyButton(x, yBase, labels[diff], diff);
      this.difficultyButtons.push(container);
    });

    this.updateDifficultyHighlight();
  }

  createDifficultyButton(x: number, y: number, label: string, difficulty: Difficulty): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    const bg = this.add.rectangle(0, 0, 120, 40, 0x444444, 0.8);
    bg.setStrokeStyle(2, 0xaaaaaa);
    container.add(bg);

    const text = this.add.text(0, 0, label, {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#cccccc',
    });
    text.setOrigin(0.5, 0.5);
    container.add(text);

    // Store references in container data
    container.setData('bg', bg);
    container.setData('text', text);
    container.setData('difficulty', difficulty);

    container.setInteractive({
      hitArea: new Phaser.Geom.Rectangle(-60, -20, 120, 40),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    container.on('pointerdown', () => {
      this.selectDifficulty(difficulty);
    });
    container.on('pointerover', () => {
      if (difficulty !== this.currentDifficulty) {
        bg.setStrokeStyle(2, 0xffffff);
      }
    });
    container.on('pointerout', () => {
      bg.setStrokeStyle(2, 0xaaaaaa);
    });

    return container;
  }

  selectDifficulty(difficulty: Difficulty): void {
    this.currentDifficulty = difficulty;
    Progression.setDifficulty(difficulty);
    this.updateDifficultyHighlight();
  }

  updateDifficultyHighlight(): void {
    this.difficultyButtons.forEach(btn => {
      const bg = btn.getData('bg') as Phaser.GameObjects.Rectangle;
      const text = btn.getData('text') as Phaser.GameObjects.Text;
      const diff = btn.getData('difficulty') as Difficulty;

      if (diff === this.currentDifficulty) {
        bg.setFillStyle(0xffd700); // gold
        text.setColor('#ffffff');
      } else {
        bg.setFillStyle(0x444444); // grey
        text.setColor('#cccccc');
      }
    });
  }

  /**
   * Create quality selection buttons
   */
  createQualityButtons(): void {
    const cam = this.cameras.main;
    const yBase = cam.height / 2 + 230;

    this.add.text(cam.width / 2, yBase - 30, 'QUALITY', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    const qualities: Quality[] = ['low', 'medium', 'high'];
    const labels = { high: 'HIGH', medium: 'MEDIUM', low: 'LOW' };

    qualities.forEach((q, i) => {
      const x = cam.width / 2 + (i - 1) * 150;
      const container = this.createQualityButton(x, yBase, labels[q], q);
      this.qualityButtons.push(container);
    });

    this.updateQualityHighlight();
  }

  createQualityButton(x: number, y: number, label: string, quality: Quality): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);

    const bg = this.add.rectangle(0, 0, 120, 40, 0x444444, 0.8);
    bg.setStrokeStyle(2, 0xaaaaaa);
    container.add(bg);

    const text = this.add.text(0, 0, label, {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#cccccc',
    });
    text.setOrigin(0.5, 0.5);
    container.add(text);

    container.setData('bg', bg);
    container.setData('text', text);
    container.setData('quality', quality);

    container.setInteractive({
      hitArea: new Phaser.Geom.Rectangle(-60, -20, 120, 40),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    container.on('pointerdown', () => {
      this.selectQuality(quality);
    });
    container.on('pointerover', () => {
      if (quality !== this.currentQuality) {
        bg.setStrokeStyle(2, 0xffffff);
      }
    });
    container.on('pointerout', () => {
      bg.setStrokeStyle(2, 0xaaaaaa);
    });

    return container;
  }

  selectQuality(quality: Quality): void {
    this.currentQuality = quality;
    setQuality(quality);
    this.updateQualityHighlight();
  }

  updateQualityHighlight(): void {
    this.qualityButtons.forEach(btn => {
      const bg = btn.getData('bg') as Phaser.GameObjects.Rectangle;
      const text = btn.getData('text') as Phaser.GameObjects.Text;
      const q = btn.getData('quality') as Quality;

      if (q === this.currentQuality) {
        bg.setFillStyle(0xffd700); // gold
        text.setColor('#ffffff');
      } else {
        bg.setFillStyle(0x444444); // grey
        text.setColor('#cccccc');
      }
    });
  }

  createShakeToggle(): void {
    const cam = this.cameras.main;
    const container = this.add.container(cam.width / 2 - 110, cam.height / 2 + 310);
    const bg = this.add.rectangle(0, 0, 180, 40, 0x444444, 0.8);
    bg.setStrokeStyle(2, 0xaaaaaa);
    const text = this.add.text(0, 0, '', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#cccccc',
    }).setOrigin(0.5);
    container.add([bg, text]);
    container.setData('bg', bg);
    container.setData('text', text);
    container.setInteractive({
      hitArea: new Phaser.Geom.Rectangle(-90, -20, 180, 40),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    container.on('pointerdown', () => {
      if (this.reducedMotion) return;
      this.shakeEnabled = !this.shakeEnabled;
      setShakeEnabled(this.shakeEnabled);
      this.updateShakeToggle();
    });
    container.on('pointerover', () => {
      if (!this.reducedMotion) bg.setStrokeStyle(2, 0xffffff);
    });
    container.on('pointerout', () => {
      bg.setStrokeStyle(2, 0xaaaaaa);
    });
    this.shakeButton = container;
    this.updateShakeToggle();
  }

  updateShakeToggle(): void {
    if (!this.shakeButton) return;
    const bg = this.shakeButton.getData('bg') as Phaser.GameObjects.Rectangle;
    const text = this.shakeButton.getData('text') as Phaser.GameObjects.Text;
    text.setText(`SCREEN SHAKE: ${this.shakeEnabled ? 'ON' : 'OFF'}`);
    bg.setFillStyle(this.shakeEnabled ? 0xffd700 : 0x444444);
    text.setColor(this.shakeEnabled ? '#ffffff' : '#cccccc');
  }

  createMuteToggle(): void {
    const cam = this.cameras.main;
    const container = this.add.container(cam.width / 2 + 110, cam.height / 2 + 310);
    const bg = this.add.rectangle(0, 0, 180, 40, 0x444444, 0.8);
    bg.setStrokeStyle(2, 0xaaaaaa);
    const text = this.add.text(0, 0, '', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#cccccc',
    }).setOrigin(0.5);
    container.add([bg, text]);
    container.setData('bg', bg);
    container.setData('text', text);
    container.setInteractive({
      hitArea: new Phaser.Geom.Rectangle(-90, -20, 180, 40),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    container.on('pointerdown', () => {
      this.muted = !this.muted;
      this.sound.mute = this.muted;
      try {
        localStorage.setItem(MUTE_STORAGE_KEY, String(this.muted));
      } catch {
        // Storage may be unavailable; the sound setting still applies to this session.
      }
      this.updateMuteToggle();
    });
    container.on('pointerover', () => bg.setStrokeStyle(2, 0xffffff));
    container.on('pointerout', () => bg.setStrokeStyle(2, 0xaaaaaa));
    this.muteButton = container;
    this.updateMuteToggle();
  }

  updateMuteToggle(): void {
    if (!this.muteButton) return;
    const bg = this.muteButton.getData('bg') as Phaser.GameObjects.Rectangle;
    const text = this.muteButton.getData('text') as Phaser.GameObjects.Text;
    text.setText(`AUDIO: ${this.muted ? 'MUTED' : 'ON'}`);
    bg.setFillStyle(this.muted ? 0x444444 : 0xffd700);
    text.setColor(this.muted ? '#cccccc' : '#ffffff');
  }

  /**
   * Start game
   */
  startGame(): void {
    // Prevent multiple triggers
    if (this.isStarting) return;
    this.isStarting = true;

    // Play click sound
    // this.sound.play("ui_click", { volume: 0.3 });

    // Clean up event listeners
    this.cleanupEventListeners();

    // Stop background music
    if (this.backgroundMusic) {
      this.backgroundMusic.stop();
    }

    // Add transition effect
    this.cameras.main.fadeOut(500, 0, 0, 0);

    // Start character select after delay
    this.time.delayedCall(500, () => {
      this.scene.start('CharacterSelectScene');
    });
  }

  /**
   * Cleanup event listeners
   */
  cleanupEventListeners(): void {
    // Remove HTML event listeners
    if (this.keydownHandler) {
      document.removeEventListener('keydown', this.keydownHandler);
    }

    if (this.clickHandler && this.uiContainer && this.uiContainer.node) {
      this.uiContainer.node.removeEventListener('click', this.clickHandler);
    }
  }

  update(): void {
    if (this.settingsPanel?.isOpen()) {
      // Drain gamepad state so a held button never double-activates on close.
      this.padNav.poll(this.time.now);
      return;
    }
    const state = this.padNav.poll(this.time.now);
    if (state.up || state.left) this.moveMenuFocus(-1);
    else if (state.down || state.right) this.moveMenuFocus(1);
    if (state.confirm && this.menuFocus >= 0) this.menuItems[this.menuFocus].activate();
  }
}