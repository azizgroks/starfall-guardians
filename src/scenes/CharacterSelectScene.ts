import Phaser from 'phaser';
import { LevelManager } from '../LevelManager';
import { HERO_CONFIGS, HERO_ORDER, type HeroId } from '../game/heroConfig';
import { CONTENT } from '../game/content';

/** Registry class key per hero id (what createPlayer resolves). */
const CLASS_KEY: Record<HeroId, string> = {
  arc: 'Arc',
  tempest: 'Tempest',
  bulwark: 'Bulwark',
};

/**
 * Character data interface for selection screen
 */
export interface CharacterData {
  /** Display name shown on screen */
  name: string;
  /** Texture key for character preview image */
  previewKey: string;
  /** Description text (supports \n for line breaks) */
  description: string;
  /** Player class identifier - stored in registry for dynamic loading */
  playerClass: string;
}

/**
 * CharacterSelectScene - Character selection screen
 *
 * This scene allows players to choose their character before starting the game.
 * The selected character is stored in the Phaser registry for later retrieval.
 *
 * USAGE:
 *   1. Define your characters in the CHARACTERS array
 *   2. Register this scene in main.ts
 *   3. Navigate here from TitleScreen (or directly start here)
 *   4. In BaseLevelScene.createPlayer(), use registry.get('selectedCharacter')
 *
 * REGISTRY KEY: 'selectedCharacter' - contains the playerClass string
 */
export class CharacterSelectScene extends Phaser.Scene {
  // ============================================================================
  // STATE
  // ============================================================================

  /** Currently selected character index */
  protected selectedCharacterIndex: number = 0;

  /** Prevents double-selection during transition */
  protected isSelecting: boolean = false;

  /** Level chosen on the previous screen, if any. */
  protected selectedLevelKey?: string;

  /** Character data array - populated from getCharacters() */
  protected characters: CharacterData[] = [];

  // ============================================================================
  // UI ELEMENTS
  // ============================================================================

  /** Character preview sprites */
  protected characterSprites: Phaser.GameObjects.Image[] = [];

  /** Character name text objects */
  protected characterNames: Phaser.GameObjects.Text[] = [];

  /** Character description text objects */
  protected characterDescriptions: Phaser.GameObjects.Text[] = [];

  /** Selection highlight frames */
  protected selectionFrames: Phaser.GameObjects.Graphics[] = [];

  /** Default border graphics */
  protected characterBorders: Phaser.GameObjects.Graphics[] = [];

  /** Interactive zones for mouse input */
  protected characterZones: Phaser.GameObjects.Zone[] = [];

  /** Title text */
  protected titleText?: Phaser.GameObjects.Text;

  /** Control hints text */
  protected controlsText?: Phaser.GameObjects.Text;

  // ============================================================================
  // INPUT
  // ============================================================================

  protected cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  protected aKey!: Phaser.Input.Keyboard.Key;
  protected dKey!: Phaser.Input.Keyboard.Key;
  protected enterKey!: Phaser.Input.Keyboard.Key;
  protected spaceKey!: Phaser.Input.Keyboard.Key;

  // ============================================================================
  // AUDIO
  // ============================================================================

  protected backgroundMusic?: Phaser.Sound.BaseSound;

  // ============================================================================
  // CHARACTERS
  // ============================================================================

  protected getCharacters(): CharacterData[] {
    // Names, taglines and descriptions come from gameConfig.json via
    // HERO_CONFIGS — the single source of truth (see content.ts).
    return HERO_ORDER.map((id: HeroId) => {
      const cfg = HERO_CONFIGS[id];
      return {
        name: cfg.name,
        previewKey: `${id}_idle_0`,
        description: `${cfg.tagline}\n${cfg.description}`,
        playerClass: CLASS_KEY[id],
      };
    });
  }

  // ============================================================================
  // CONSTRUCTOR
  // ============================================================================

  constructor() {
    super({ key: 'CharacterSelectScene' });
  }

  init(data?: { levelKey?: string }): void {
    this.selectedCharacterIndex = 0;
    this.isSelecting = false;
    this.selectedLevelKey = data?.levelKey;

    // Clear arrays
    this.characterSprites = [];
    this.characterNames = [];
    this.characterDescriptions = [];
    this.selectionFrames = [];
    this.characterBorders = [];
    this.characterZones = [];
  }

  create(): void {
    // Cleanup any lingering UI scenes
    this.cleanupUIScenes();

    // Get character data
    this.characters = this.getCharacters();

    // Create UI elements
    this.createBackground();
    this.createTitle();
    this.createCharacterDisplay();
    this.createControlHints();

    // Setup input
    this.setupInputs();

    // Play music
    this.playBackgroundMusic();

    // Initial selection highlight
    this.updateSelection();
  }

  // ============================================================================
  // UI CLEANUP
  // ============================================================================

  protected cleanupUIScenes(): void {
    const scenesToStop = [
      'UIScene',
      'PauseUIScene',
      'VictoryUIScene',
      'GameOverUIScene',
      'GameCompleteUIScene',
    ];

    scenesToStop.forEach((sceneKey) => {
      try {
        if (this.scene.isActive(sceneKey)) {
          this.scene.stop(sceneKey);
        }
      } catch (error) {
        // Scene doesn't exist, ignore
      }
    });
  }

  // ============================================================================
  // UI CREATION
  // ============================================================================

  protected createBackground(): void {
    const { width, height } = this.cameras.main;

    // Dark gradient background
    this.add.rectangle(width / 2, height / 2, width, height, 0x0a0a2a);

    // Overlay for better text visibility
    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.4);
  }

  protected createTitle(): void {
    const { width } = this.cameras.main;

    this.titleText = this.add
      .text(width / 2, 60, CONTENT.title, {
        fontFamily: 'monospace',
        fontSize: '56px',
        color: '#ff0000',
        stroke: '#ffffff',
        strokeThickness: 6,
        align: 'center',
      })
      .setOrigin(0.5, 0.5);

    // Red glow effect
    this.titleText.setShadow(0, 0, '#ff0000', 10);
  }

  protected createCharacterDisplay(): void {
    const { width, height } = this.cameras.main;

    const characterY = height * 0.55;
    const spacing = width / (this.characters.length + 1);

    // Frame dimensions
    const frameWidth = 240;
    const frameHeight = 340;

    this.characters.forEach((character, index) => {
      const x = spacing * (index + 1);

      // Character preview sprite
      const sprite = this.add.image(x, characterY, character.previewKey);
      const scale = Math.min(180 / sprite.width, 260 / sprite.height);
      sprite.setScale(scale).setOrigin(0.5, 0.5);
      this.characterSprites.push(sprite);

      // Default border (gray)
      const border = this.add.graphics();
      border.lineStyle(3, 0x666666, 0.8);
      border.strokeRoundedRect(
        x - frameWidth / 2,
        characterY - frameHeight / 2,
        frameWidth,
        frameHeight,
        10,
      );
      this.characterBorders.push(border);

      // Character name
      const nameText = this.add
        .text(x, characterY + 160, character.name, {
          fontFamily: 'monospace',
          fontSize: '26px',
          color: '#ffffff',
          stroke: '#000000',
          strokeThickness: 4,
          align: 'center',
        })
        .setOrigin(0.5, 0.5);
      this.characterNames.push(nameText);

      // Character description
      const descText = this.add
        .text(x, characterY + 200, character.description, {
          fontFamily: 'monospace',
          fontSize: '12px',
          color: '#cccccc',
          stroke: '#000000',
          strokeThickness: 2,
          align: 'center',
          wordWrap: { width: 200 },
          lineSpacing: 4,
        })
        .setOrigin(0.5, 0.5);
      this.characterDescriptions.push(descText);

      // Selection highlight frame (hidden by default)
      const frame = this.add.graphics();
      frame.lineStyle(4, 0xff0000, 1);
      frame.strokeRoundedRect(
        x - frameWidth / 2,
        characterY - frameHeight / 2,
        frameWidth,
        frameHeight,
        10,
      );
      frame.setVisible(false);
      this.selectionFrames.push(frame);

      // Interactive zone for mouse input
      const zone = this.add
        .zone(x, characterY, frameWidth, frameHeight)
        .setInteractive();
      this.characterZones.push(zone);

      // Mouse events
      zone.on('pointerdown', () => {
        if (!this.isSelecting) {
          this.selectedCharacterIndex = index;
          this.updateSelection();
          this.confirmSelection();
        }
      });

      zone.on('pointerover', () => {
        if (!this.isSelecting && index !== this.selectedCharacterIndex) {
          this.showHoverEffect(index);
        }
      });

      zone.on('pointerout', () => {
        if (!this.isSelecting && index !== this.selectedCharacterIndex) {
          this.hideHoverEffect(index);
        }
      });
    });
  }

  protected createControlHints(): void {
    const { width, height } = this.cameras.main;

    this.controlsText = this.add
      .text(
        width / 2,
        height - 80,
        'A/D or Arrow Keys: Select    ENTER/SPACE: Confirm',
        {
          fontFamily: 'monospace',
          fontSize: '16px',
          color: '#ffffff',
          stroke: '#000000',
          strokeThickness: 3,
          align: 'center',
        },
      )
      .setOrigin(0.5, 0.5);

    // Blinking animation
    this.tweens.add({
      targets: this.controlsText,
      alpha: 0.5,
      duration: 1000,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  // ============================================================================
  // INPUT SETUP
  // ============================================================================

  protected setupInputs(): void {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.aKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.dKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.enterKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.spaceKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
  }

  // ============================================================================
  // AUDIO
  // ============================================================================

  protected playBackgroundMusic(): void {
    // Play character select music
    // this.backgroundMusic = this.sound.add("select_music", { volume: 0.5, loop: true });
    // this.backgroundMusic?.play();
  }

  protected playSelectSound(): void {
    // this.sound.play("ui_select", { volume: 0.3 });
  }

  protected playConfirmSound(): void {
    // this.sound.play("ui_confirm", { volume: 0.3 });
  }

  // ============================================================================
  // SELECTION LOGIC
  // ============================================================================

  protected updateSelection(): void {
    const { width } = this.cameras.main;
    const spacing = width / (this.characters.length + 1);
    const frameWidth = 240;
    const frameHeight = 340;
    const characterY = this.cameras.main.height * 0.55;

    // Update all characters
    this.characters.forEach((_, index) => {
      const x = spacing * (index + 1);
      const isSelected = index === this.selectedCharacterIndex;

      // Selection frame visibility
      this.selectionFrames[index].setVisible(isSelected);

      // Border styling
      const border = this.characterBorders[index];
      border.clear();

      if (isSelected) {
        // Selected: red border
        border.lineStyle(5, 0xff0000, 1);
        border.strokeRoundedRect(
          x - frameWidth / 2,
          characterY - frameHeight / 2,
          frameWidth,
          frameHeight,
          10,
        );

        // Sprite highlight
        this.characterSprites[index].setTint(0xffaaaa);
        const baseScale = Math.min(
          180 / this.characterSprites[index].width,
          260 / this.characterSprites[index].height,
        );
        this.characterSprites[index].setScale(baseScale * 1.1);

        // Name highlight
        this.characterNames[index].setColor('#ff5555');
        this.characterNames[index].setShadow(0, 0, '#ffffff', 4);
      } else {
        // Not selected: gray border
        border.lineStyle(3, 0x666666, 0.8);
        border.strokeRoundedRect(
          x - frameWidth / 2,
          characterY - frameHeight / 2,
          frameWidth,
          frameHeight,
          10,
        );

        // Sprite normal
        this.characterSprites[index].clearTint();
        const baseScale = Math.min(
          180 / this.characterSprites[index].width,
          260 / this.characterSprites[index].height,
        );
        this.characterSprites[index].setScale(baseScale);

        // Name normal
        this.characterNames[index].setColor('#ffffff');
        this.characterNames[index].setShadow(0, 0, '#000000', 0);
      }
    });
  }

  protected showHoverEffect(index: number): void {
    const { width } = this.cameras.main;
    const spacing = width / (this.characters.length + 1);
    const x = spacing * (index + 1);
    const frameWidth = 240;
    const frameHeight = 340;
    const characterY = this.cameras.main.height * 0.55;

    // Brighten border
    const border = this.characterBorders[index];
    border.clear();
    border.lineStyle(4, 0xaaaaaa, 1);
    border.strokeRoundedRect(
      x - frameWidth / 2,
      characterY - frameHeight / 2,
      frameWidth,
      frameHeight,
      10,
    );

    // Slight scale and tint
    const sprite = this.characterSprites[index];
    const baseScale = Math.min(
      180 / sprite.width,
      260 / sprite.height,
    );
    sprite.setScale(baseScale * 1.05);
    sprite.setTint(0xf0f0f0);

    // Name brighten
    this.characterNames[index].setColor('#f0f0f0');
  }

  protected hideHoverEffect(index: number): void {
    const { width } = this.cameras.main;
    const spacing = width / (this.characters.length + 1);
    const x = spacing * (index + 1);
    const frameWidth = 240;
    const frameHeight = 340;
    const characterY = this.cameras.main.height * 0.55;

    // Restore border
    const border = this.characterBorders[index];
    border.clear();
    border.lineStyle(3, 0x666666, 0.8);
    border.strokeRoundedRect(
      x - frameWidth / 2,
      characterY - frameHeight / 2,
      frameWidth,
      frameHeight,
      10,
    );

    // Restore sprite
    const sprite = this.characterSprites[index];
    const baseScale = Math.min(
      180 / sprite.width,
      260 / sprite.height,
    );
    sprite.setScale(baseScale);
    sprite.clearTint();

    // Restore name
    this.characterNames[index].setColor('#ffffff');
  }

  protected confirmSelection(): void {
    if (this.isSelecting) return;
    this.isSelecting = true;

    this.playConfirmSound();

    const selectedCharacter = this.characters[this.selectedCharacterIndex];

    // Stop background music
    if (this.backgroundMusic) {
      this.backgroundMusic.stop();
    }

    // *** CRITICAL: Store selected character in registry ***
    this.registry.set('selectedCharacter', selectedCharacter.playerClass);

    // Selection animation
    const selectedSprite = this.characterSprites[this.selectedCharacterIndex];
    this.tweens.add({
      targets: selectedSprite,
      scaleX: selectedSprite.scaleX * 1.2,
      scaleY: selectedSprite.scaleY * 1.2,
      duration: 300,
      yoyo: true,
      onComplete: () => {
        // Fade out and start first level
        this.cameras.main.fadeOut(500, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => {
          const targetLevel = this.selectedLevelKey ?? LevelManager.getFirstLevelScene();
          if (targetLevel) {
            this.scene.start(targetLevel);
          }
        });
      },
    });

    // Show confirmation text
    const { width, height } = this.cameras.main;
    const confirmText = this.add
      .text(width / 2, height - 150, `${selectedCharacter.name} SELECTED!`, {
        fontFamily: 'monospace',
        fontSize: '24px',
        color: '#ff5555',
        stroke: '#ffffff',
        strokeThickness: 3,
        align: 'center',
      })
      .setOrigin(0.5, 0.5);

    // Flash effect
    this.tweens.add({
      targets: confirmText,
      alpha: 0.3,
      duration: 150,
      yoyo: true,
      repeat: 3,
    });
  }

  // ============================================================================
  // UPDATE LOOP
  // ============================================================================

  update(): void {
    if (this.isSelecting) return;

    // Left/Right selection
    if (
      Phaser.Input.Keyboard.JustDown(this.cursors.left) ||
      Phaser.Input.Keyboard.JustDown(this.aKey)
    ) {
      this.selectedCharacterIndex =
        (this.selectedCharacterIndex - 1 + this.characters.length) %
        this.characters.length;
      this.updateSelection();
      this.playSelectSound();
    } else if (
      Phaser.Input.Keyboard.JustDown(this.cursors.right) ||
      Phaser.Input.Keyboard.JustDown(this.dKey)
    ) {
      this.selectedCharacterIndex =
        (this.selectedCharacterIndex + 1) % this.characters.length;
      this.updateSelection();
      this.playSelectSound();
    }

    // Confirm selection
    if (
      Phaser.Input.Keyboard.JustDown(this.enterKey) ||
      Phaser.Input.Keyboard.JustDown(this.spaceKey)
    ) {
      this.confirmSelection();
    }
  }
}