import Phaser from 'phaser';
import * as utils from '../utils';
import {
  BINDINGS_CHANGED_EVENT,
  GamepadMenuController,
  mergeGamepadBindings,
} from '../game/InputManager';
import { Progression } from '../game/Progression';
import { createSettingsPanel, type SettingsPanelHandle } from '../game/Quality';

/**
 * Pause UI Scene - STANDARD TEMPLATE
 *
 * Displays when game is paused (ESC key or pause button).
 * Provides options to resume game or return to menu.
 *
 * Features:
 * - Semi-transparent overlay
 * - Resume game button
 * - Back to menu button
 * - Keyboard shortcuts (ESC/Space/Enter to resume)
 */
export class PauseUIScene extends Phaser.Scene {
  private currentLevelKey: string = 'Level1Scene';
  private uiContainer: Phaser.GameObjects.DOMElement | null = null;
  private settingsPanel: SettingsPanelHandle | null = null;
  private menuButtons: HTMLButtonElement[] = [];
  private menuFocus = 0;
  private gamepadFrame = 0;
  private settingsWasOpen = false;
  private readonly padNav = new GamepadMenuController(
    () => mergeGamepadBindings(Progression.getGamepadBindings()),
  );

  constructor() {
    super({ key: 'PauseUIScene' });
  }

  init(data: { currentLevelKey?: string }): void {
    this.currentLevelKey = data.currentLevelKey || 'Level1Scene';
  }

  create(): void {
    this.createPauseUI();
    this.settingsPanel = createSettingsPanel();
    this.setupInputs();
    this.gamepadFrame = requestAnimationFrame(this.pollGamepad);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
  }

  /**
   * Create the pause menu UI using DOM elements
   */
  private createPauseUI(): void {
    // IMPORTANT: pointer-events-auto is required for buttons to be clickable
    const pauseHTML = `
      <div id="pause-overlay" class="starfall-results fixed inset-0 bg-black bg-opacity-80 items-center z-[2000] pointer-events-auto" role="dialog" aria-modal="true" aria-labelledby="pause-title">
        <div class="starfall-results__panel text-center min-w-[320px]">
          <div class="starfall-results__fracture" aria-hidden="true"></div>
          <p class="starfall-results__eyebrow">✦ MISSION SUSPENDED</p>
          <h2 id="pause-title" class="starfall-results__title mb-8">GAME PAUSED</h2>

          <div class="starfall-results__buttons">
            <button id="resume-btn" class="starfall-results__button starfall-results__button--primary w-full pointer-events-auto">
              CONTINUE GAME
            </button>
            <button id="settings-btn" class="starfall-results__button w-full pointer-events-auto">
              SETTINGS
            </button>
            <button id="menu-btn" class="starfall-results__button w-full pointer-events-auto">
              BACK TO MENU
            </button>
          </div>

          <p class="starfall-results__prompt mt-6">Press ESC or SPACE to resume</p>
        </div>
      </div>
    `;

    this.uiContainer = utils.initUIDom(this, pauseHTML);

    // Add button event listeners
    this.time.delayedCall(100, () => {
      const resumeBtn = document.getElementById('resume-btn');
      const settingsBtn = document.getElementById('settings-btn');
      const menuBtn = document.getElementById('menu-btn');
      this.menuButtons = [resumeBtn, settingsBtn, menuBtn]
        .filter((button): button is HTMLButtonElement => button instanceof HTMLButtonElement);

      resumeBtn?.addEventListener('click', () => this.resumeGame());
      settingsBtn?.addEventListener('click', () => this.settingsPanel?.open());
      menuBtn?.addEventListener('click', () => this.backToMenu());
      this.focusMenuButton(0);
    });
  }

  /**
   * Set up keyboard inputs for pause menu
   */
  private setupInputs(): void {
    this.input.keyboard?.on('keydown-ESC', () => {
      if (!this.settingsPanel?.isOpen()) this.resumeGame();
    });

    const activate = (): void => {
      if (this.settingsPanel?.isOpen()) return;
      const active = document.activeElement;
      if (active instanceof HTMLButtonElement && active.id !== 'resume-btn') return;
      this.resumeGame();
    };
    this.input.keyboard?.on('keydown-SPACE', activate);
    this.input.keyboard?.on('keydown-ENTER', activate);
    this.input.keyboard?.on('keydown-UP', () => this.moveMenuFocus(-1));
    this.input.keyboard?.on('keydown-DOWN', () => this.moveMenuFocus(1));
  }

  private moveMenuFocus(direction: number): void {
    if (this.settingsPanel?.isOpen()) return;
    this.focusMenuButton(this.menuFocus + direction);
  }

  private focusMenuButton(index: number): void {
    if (this.menuButtons.length === 0) return;
    this.menuFocus = (index + this.menuButtons.length) % this.menuButtons.length;
    this.menuButtons[this.menuFocus].focus();
  }

  private readonly pollGamepad = (time: number): void => {
    this.gamepadFrame = requestAnimationFrame(this.pollGamepad);
    if (this.settingsPanel?.isOpen()) {
      this.settingsWasOpen = true;
      this.padNav.poll(time);
      return;
    }
    if (this.settingsWasOpen) {
      this.settingsWasOpen = false;
      window.dispatchEvent(new CustomEvent(BINDINGS_CHANGED_EVENT));
      const settingsIndex = this.menuButtons.findIndex((button) => button.id === 'settings-btn');
      this.focusMenuButton(Math.max(0, settingsIndex));
    }

    const state = this.padNav.poll(time);
    if (state.up || state.left) this.moveMenuFocus(-1);
    if (state.down || state.right) this.moveMenuFocus(1);
    if (state.confirm) this.menuButtons[this.menuFocus]?.click();
    if (state.back) this.resumeGame();
  };

  private shutdown(): void {
    cancelAnimationFrame(this.gamepadFrame);
    this.settingsPanel?.destroy();
    this.settingsPanel = null;
    this.menuButtons = [];
    this.settingsWasOpen = false;
  }

  /**
   * Resume the game
   */
  private resumeGame(): void {
    // Resume the level scene
    this.scene.resume(this.currentLevelKey);

    // Stop this pause scene
    this.scene.stop();
  }

  /**
   * Return to main menu
   */
  private backToMenu(): void {
    // Stop the level scene
    this.scene.stop(this.currentLevelKey);

    // Stop the UI scene
    this.scene.stop('UIScene');

    // Stop all sounds
    this.sound.stopAll();

    // Stop this pause scene
    this.scene.stop();

    // Go to title screen
    this.scene.start('TitleScreen');
  }
}
