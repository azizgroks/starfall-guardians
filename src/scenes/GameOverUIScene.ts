import Phaser from 'phaser';
import * as utils from '../utils.js';
import { LevelManager } from '../LevelManager.js';
import type { Progression } from '../game/Progression.js';

/**
 * Game Over UI Scene - Death/Failure Screen
 * This file is a STANDARD TEMPLATE
 *
 * Displayed when player dies or fails the level.
 * Restarts current level on Enter/Space/Click.
 *
 * CALLER CONTRACT (when launching this scene):
 *   this.scene.launch('GameOverUIScene', { currentLevelKey: this.scene.key });
 *   OR: { gameSceneKey: this.scene.key }  (both accepted)
 *
 * Fallback: LevelManager.getFirstLevelScene() when no key passed.
 * Requires: LevelManager.LEVEL_ORDER populated, TitleScreen registered.
 *
 * TODO for AI: Customize createDOMUI() to match game theme
 */
export class GameOverUIScene extends Phaser.Scene {
  private currentLevelKey: string | null;
  public progression: Progression | null;
  private isRestarting: boolean;
  private uiContainer: Phaser.GameObjects.DOMElement | null;
  private enterKey?: Phaser.Input.Keyboard.Key;
  private spaceKey?: Phaser.Input.Keyboard.Key;

  constructor() {
    super({
      key: 'GameOverUIScene',
    });
    this.currentLevelKey = null;
    this.progression = null;
    this.isRestarting = false;
    this.uiContainer = null;
  }

  /**
   * Receive game scene key from caller.
   * Accepts currentLevelKey or gameSceneKey (callers may use either).
   * Fallback: LevelManager.getFirstLevelScene() for robustness.
   */
  init(data?: { currentLevelKey?: string; gameSceneKey?: string; progression?: Progression }): void {
    this.currentLevelKey =
      data?.currentLevelKey ??
      data?.gameSceneKey ??
      LevelManager.getFirstLevelScene();
    this.progression = data?.progression ?? null;
    this.isRestarting = false;
  }

  create(): void {
    // Create DOM UI
    this.createDOMUI();
    // Setup input controls
    this.setupInputs();
  }

  /**
   * TODO: Customize the game over screen appearance
   * Keep the overall structure but modify:
   * - Colors and styles (typically red/dark theme)
   * - Animations
   * - Text content
   */
  createDOMUI(): void {
    const uiHTML = `
      <div id="game-over-container" class="starfall-results fixed inset-0 bg-black bg-opacity-80 items-center pointer-events-none z-[1000]" role="dialog" aria-modal="true" aria-labelledby="game-over-title">
        <div class="starfall-results__panel text-center pointer-events-auto">
          <div class="starfall-results__fracture" aria-hidden="true"></div>
          <p class="starfall-results__eyebrow">✦ GUARDIAN SIGNAL LOST</p>
          <h2 id="game-over-title" class="starfall-results__title">GAME OVER</h2>
          <p id="failure-text" class="starfall-results__subtitle">The mission ends here. Recalibrate and return to the starfall.</p>
          <div class="starfall-results__buttons justify-center">
            <button id="restart-btn" type="button" class="starfall-results__button starfall-results__button--primary pointer-events-auto">↻ RESTART MISSION</button>
          </div>
          <p id="press-enter-text" class="starfall-results__prompt mt-6 animate-pulse">PRESS ENTER / SPACE OR CLICK TO RESTART</p>
        </div>
      </div>
    `;

    // Add DOM element to scene - MUST use utils.initUIDom
    this.uiContainer = utils.initUIDom(this, uiHTML);
  }

  /**
   * Standard input setup - pointer always works; keyboard if available
   */
  setupInputs(): void {
    this.input.off('pointerdown');
    this.input.on('pointerdown', () => this.restartGame());

    if (this.input.keyboard) {
      this.enterKey = this.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.ENTER,
      );
      this.spaceKey = this.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.SPACE,
      );
      this.enterKey.on('down', () => this.restartGame());
      this.spaceKey.on('down', () => this.restartGame());
    }
  }

  /**
   * Restart current level - robust against missing/invalid scene key.
   * Stops BGM (backgroundMusic or bgm) before restart.
   */
  restartGame(): void {
    if (this.isRestarting) return;
    this.isRestarting = true;

    let keyToRestart =
      this.currentLevelKey ?? LevelManager.getFirstLevelScene();
    if (!keyToRestart) {
      this.safeReturnToTitleOrFirstLevel();
      return;
    }

    const sceneExists = !!this.scene.get(keyToRestart);
    if (!sceneExists) {
      const fallback = LevelManager.getFirstLevelScene();
      if (fallback && this.scene.get(fallback)) {
        keyToRestart = fallback;
      } else {
        this.safeReturnToTitleOrFirstLevel();
        return;
      }
    }

    this.stopBgmAndCleanup(keyToRestart);
    this.scene.stop('UIScene');
    this.scene.stop(keyToRestart);
    this.scene.start(keyToRestart);
  }

  /** Stop BGM (supports both backgroundMusic and bgm property names) */
  private stopBgmAndCleanup(sceneKey: string): void {
    const scene = this.scene.get(sceneKey) as unknown as
      | Record<string, unknown>
      | undefined;
    const bgm = scene?.backgroundMusic ?? scene?.bgm;
    if (bgm && typeof (bgm as { stop?: () => void }).stop === 'function') {
      (bgm as { stop: () => void }).stop();
    }
    this.input.off('pointerdown');
    if (this.enterKey) this.enterKey.off('down');
    if (this.spaceKey) this.spaceKey.off('down');
  }

  /** Fallback when no valid level to restart - go to TitleScreen or first level */
  private safeReturnToTitleOrFirstLevel(): void {
    const firstLevel = LevelManager.getFirstLevelScene();
    const target = this.scene.get('TitleScreen')
      ? 'TitleScreen'
      : firstLevel && this.scene.get(firstLevel)
        ? firstLevel
        : null;
    if (!target) {
      console.error(
        'GameOverUIScene: No TitleScreen or level scene found. Cannot restart.',
      );
      this.isRestarting = false;
      return;
    }
    this.input.off('pointerdown');
    if (this.enterKey) this.enterKey.off('down');
    if (this.spaceKey) this.spaceKey.off('down');
    this.scene.stop('UIScene');
    this.scene.stop('GameOverUIScene');
    this.scene.start(target);
  }

  update(): void {
    // Game Over UI scene doesn't need special update logic
  }
}
