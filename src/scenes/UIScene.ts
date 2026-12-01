import Phaser from 'phaser';
import * as utils from '../utils';
import {
  BINDINGS_CHANGED_EVENT,
  describeGamepadButton,
  describeKeyboardCode,
  mergeGamepadBindings,
  mergeKeyboardBindings,
  readGamepadSnapshot,
} from '../game/InputManager';
import { Progression } from '../game/Progression';

interface NarrativeLine {
  id: string;
  speaker: string;
  text: string;
}

interface ActiveNarrativeLine extends NarrativeLine {
  remaining: number;
}

/**
 * UI Scene - In-game HUD overlay
 * This file is a STANDARD TEMPLATE
 *
 * This scene runs parallel to the game scene and displays:
 * - Player health bar
 * - Boss health bar (optional)
 * - Pause button
 * - Controls hint
 *
 * TODO for AI: Customize the following:
 * 1. createDOMUI() - Modify HTML/CSS for your game's HUD
 * 2. Controls hint text - Update to match your game's controls
 */
export default class UIScene extends Phaser.Scene {
  public currentGameSceneKey: string | null;
  public uiContainer: Phaser.GameObjects.DOMElement | null;
  private portraitHero: string | null = null;
  private narrativeQueue: NarrativeLine[] = [];
  private activeNarrative: ActiveNarrativeLine | null = null;
  private narrativeSeen = new Set<string>();
  private transcript: NarrativeLine[] = [];

  constructor() {
    super({
      key: 'UIScene',
    });
    this.currentGameSceneKey = null;
    this.uiContainer = null;
  }

  /**
   * Receive game scene key from level scene
   * Called when level scene launches this UI scene
   */
  init(data: { gameSceneKey?: string }): void {
    this.currentGameSceneKey = data.gameSceneKey || null;
    this.narrativeQueue = [];
    this.activeNarrative = null;
    this.narrativeSeen.clear();
    this.transcript = [];
  }

  create(): void {
    // Create DOM UI
    this.createDOMUI();
    this.refreshControlsHint();

    // Setup pause button and ESC key
    this.setupPauseControls();
    const gameScene = this.currentGameSceneKey
      ? this.scene.get(this.currentGameSceneKey)
      : null;
    gameScene?.events.on('narrative:line', this.handleNarrativeLine);
    this.input.keyboard?.on('keydown-N', this.skipNarrativeLine);
    this.input.keyboard?.on('keydown-T', this.toggleTranscript);
    window.addEventListener(BINDINGS_CHANGED_EVENT, this.refreshControlsHint);
    window.addEventListener('gamepadconnected', this.refreshControlsHint);
    window.addEventListener('gamepaddisconnected', this.refreshControlsHint);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown);
  }

  /**
   * Rewrite the controls hint (and pause-button key) from the CURRENT
   * bindings, so a remap shows up immediately without a reload. Shows the
   * gamepad layout when a gamepad is connected, keyboard otherwise.
   */
  private refreshControlsHint = (): void => {
    const setRow = (id: string, text: string): void => {
      const row = document.getElementById(id);
      if (row) row.textContent = text;
    };
    try {
      if (readGamepadSnapshot()) {
        const pad = mergeGamepadBindings(Progression.getGamepadBindings());
        const label = (buttons: number[]): string => buttons.map(describeGamepadButton).join(' / ');
        setRow('hint-move', `${label(pad.left)} / ${label(pad.right)}: Move`);
        setRow('hint-jump', `${label(pad.jump)}: Jump`);
        setRow('hint-attack', `${label(pad.attack)}: Attack`);
        setRow('hint-special', `${label(pad.special)}: Special`);
        setRow('hint-ultimate', `${label(pad.ultimate)}: Ultimate`);
        setRow('hint-fly', `${label(pad.up)}: Fly (Arc)`);
        setRow('hint-pause', `${label(pad.pause)}: Pause`);
        const pauseKey = document.querySelector('#pause-btn .hud-key');
        if (pauseKey) pauseKey.textContent = describeGamepadButton(pad.pause[0] ?? 9);
        return;
      }
      const kb = mergeKeyboardBindings(Progression.getKeyboardBindings());
      const label = (codes: string[]): string => codes.map(describeKeyboardCode).join(' / ');
      setRow('hint-move', `${label(kb.left)} / ${label(kb.right)}: Move`);
      setRow('hint-jump', `${label(kb.jump)}: Jump`);
      setRow('hint-attack', `${label(kb.attack)}: Attack`);
      setRow('hint-special', `${label(kb.special)}: Special`);
      setRow('hint-ultimate', `${label(kb.ultimate)}: Ultimate`);
      setRow('hint-fly', `${label(kb.up)}: Fly (Arc)`);
      setRow('hint-pause', `${label(kb.pause)}: Pause`);
      const pauseKey = document.querySelector('#pause-btn .hud-key');
      if (pauseKey) pauseKey.textContent = describeKeyboardCode(kb.pause[0] ?? 'Escape');
    } catch {
      // Storage unavailable: keep the static hint text.
    }
  };

  /**
   * Setup pause button click and ESC key listener
   */
  private setupPauseControls(): void {
    // Wait for DOM to be ready
    this.time.delayedCall(100, () => {
      const pauseBtn = document.getElementById('pause-btn');
      if (pauseBtn) {
        pauseBtn.addEventListener('click', () => this.pauseGame());
      }
      document.getElementById('narrative-skip-btn')
        ?.addEventListener('click', this.skipNarrativeLine);
      document.getElementById('transcript-btn')
        ?.addEventListener('click', this.toggleTranscript);
    });

    // ESC key to pause
    this.input.keyboard?.on('keydown-ESC', () => {
      this.pauseGame();
    });
  }

  private handleNarrativeLine = (line: NarrativeLine): void => {
    if (!line?.id || !line.speaker || !line.text || this.narrativeSeen.has(line.id)) return;
    this.narrativeSeen.add(line.id);
    this.transcript.push(line);
    this.narrativeQueue.push(line);
    this.renderTranscript();
    if (!this.activeNarrative) this.showNextNarrativeLine();
  };

  private showNextNarrativeLine(): void {
    const next = this.narrativeQueue.shift();
    const subtitle = document.getElementById('narrative-subtitle');
    if (!next) {
      this.activeNarrative = null;
      subtitle?.classList.add('hidden');
      return;
    }

    this.activeNarrative = {
      ...next,
      remaining: Phaser.Math.Clamp(next.text.length * 58, 2400, 5200),
    };
    const speaker = document.getElementById('narrative-speaker');
    const text = document.getElementById('narrative-text');
    if (speaker) speaker.textContent = next.speaker;
    if (text) text.textContent = next.text;
    subtitle?.classList.remove('hidden');
  }

  private updateNarrative(delta: number): void {
    if (!this.activeNarrative || !this.currentGameSceneKey) return;
    if (!this.scene.isActive(this.currentGameSceneKey)) return;
    this.activeNarrative.remaining -= delta;
    if (this.activeNarrative.remaining <= 0) this.showNextNarrativeLine();
  }

  private skipNarrativeLine = (): void => {
    if (!this.activeNarrative) return;
    this.showNextNarrativeLine();
  };

  private toggleTranscript = (): void => {
    const transcript = document.getElementById('narrative-transcript');
    const button = document.getElementById('transcript-btn');
    if (!transcript || !button) return;
    const isOpen = transcript.classList.toggle('hidden') === false;
    button.setAttribute('aria-expanded', String(isOpen));
  };

  private renderTranscript(): void {
    const container = document.getElementById('narrative-transcript-lines');
    if (!container) return;
    container.replaceChildren();
    for (const line of this.transcript) {
      const row = document.createElement('p');
      row.dataset.narrativeId = line.id;
      const speaker = document.createElement('strong');
      speaker.textContent = `${line.speaker}: `;
      speaker.style.color = '#67e8f9';
      row.append(speaker, document.createTextNode(line.text));
      container.append(row);
    }
    container.scrollTop = container.scrollHeight;
  }

  private handleShutdown = (): void => {
    const gameScene = this.currentGameSceneKey
      ? this.scene.get(this.currentGameSceneKey)
      : null;
    gameScene?.events.off('narrative:line', this.handleNarrativeLine);
    this.input.keyboard?.off('keydown-N', this.skipNarrativeLine);
    this.input.keyboard?.off('keydown-T', this.toggleTranscript);
    window.removeEventListener(BINDINGS_CHANGED_EVENT, this.refreshControlsHint);
    window.removeEventListener('gamepadconnected', this.refreshControlsHint);
    window.removeEventListener('gamepaddisconnected', this.refreshControlsHint);
    document.getElementById('narrative-skip-btn')
      ?.removeEventListener('click', this.skipNarrativeLine);
    document.getElementById('transcript-btn')
      ?.removeEventListener('click', this.toggleTranscript);
  };

  /**
   * Pause the game and show pause menu
   */
  private pauseGame(): void {
    if (!this.currentGameSceneKey) return;

    // Check if game scene is active (not already paused)
    const gameScene = this.scene.get(this.currentGameSceneKey);
    if (!gameScene || !this.scene.isActive(this.currentGameSceneKey)) return;

    // Pause the game scene
    this.scene.pause(this.currentGameSceneKey);

    // Launch pause UI
    this.scene.launch('PauseUIScene', {
      currentLevelKey: this.currentGameSceneKey,
    });
  }

  /**
   * Create HUD elements:
   * - Player health bar
   * - Boss health bar (optional)
   * - Pause button
   * - Controls hint
   *
   * TODO: Customize controls hint for your game
   */
  createDOMUI(): void {
    const uiHTML = `
      <div id="ui-container" class="starfall-hud fixed top-0 left-0 w-full h-full pointer-events-none z-[1000] font-retro">
        <!-- Player Health Bar -->
        <section id="player-health-container" class="hud-player-panel absolute top-4 left-4" aria-label="Active Guardian status">
          <div class="hud-kicker"><span>ACTIVE GUARDIAN</span><span id="hero-channel">CHANNEL 01</span></div>
          <img id="player-portrait" class="hud-portrait hidden" alt="" />
          <div class="hud-fracture" aria-hidden="true"></div>
          <div class="flex items-center justify-between mb-1">
            <div id="player-name" class="hud-hero-name">PLAYER</div>
            <span id="health-text" class="hud-readout">HP --/--</span>
          </div>
          <div class="hud-meter hud-health-meter p-1 relative h-6" role="progressbar" aria-label="Health" aria-valuemin="0" aria-valuemax="100">
            <div id="player-health-fill" class="game-pixel-container-progress-fill-green-500 h-full transition-all duration-300" style="width: 100%;"></div>
          </div>
          <!-- Hero Switch Cooldown -->
          <div class="hud-cooldown-row">
            <span><b class="hud-key">TAB / 1-3</b> SWITCH</span>
            <span id="switch-status" class="hud-state">READY</span>
          </div>
          <!-- Ultimate Skill Cooldown -->
          <div class="hud-cooldown-row">
            <span><b class="hud-key">L/Q</b> ULT</span>
            <div class="hud-meter hud-meter-small flex-1" role="progressbar" aria-label="Ultimate charge" aria-valuemin="0" aria-valuemax="100">
              <div id="ultimate-fill" class="hud-meter-fill hud-ultimate-fill h-full" style="width: 100%;"></div>
            </div>
            <span id="ultimate-label" class="hud-state">READY</span>
          </div>
          <!-- Special Cooldown -->
          <div class="hud-cooldown-row">
            <span><b class="hud-key">K/E</b> SPECIAL</span>
            <div class="hud-meter hud-meter-small flex-1" role="progressbar" aria-label="Special charge" aria-valuemin="0" aria-valuemax="100">
              <div id="special-fill" class="hud-meter-fill hud-special-fill h-full" style="width: 100%;"></div>
            </div>
            <span id="special-label" class="hud-state">READY</span>
          </div>
          <!-- Arc Flight Energy -->
          <div id="energy-container" class="hud-cooldown-row hidden">
            <span><b class="hud-key">W/S</b> FLIGHT</span>
            <div class="hud-meter hud-meter-small flex-1" role="progressbar" aria-label="Flight energy" aria-valuemin="0" aria-valuemax="100">
              <div id="energy-fill" class="hud-meter-fill hud-energy-fill h-full" style="width: 100%;"></div>
            </div>
            <span id="energy-label" class="hud-state">100%</span>
          </div>
          <div class="hud-focus-row">
            <span>FOCUS</span>
            <div class="hud-meter hud-meter-small flex-1" role="progressbar" aria-label="Focus" aria-valuemin="0" aria-valuemax="100">
              <div id="focus-fill" class="hud-meter-fill hud-focus-fill h-full" style="width: 0%;"></div>
            </div>
            <span id="focus-text" class="hud-state">0/100</span>
          </div>
          <div class="hud-status-grid">
            <span id="lives-text">LIVES 0</span>
            <span id="coins-text">COINS 0</span>
            <span id="score-text">SCORE 0</span>
            <span id="combo-text">COMBO 0</span>
            <span id="rank-text" class="hud-rank">RANK —</span>
          </div>
          <div id="objective-text" class="hud-objective">
            <span class="hud-objective-label">OBJECTIVE //</span>
            <span id="objective-value">AWAITING MISSION DATA</span>
          </div>
        </section>

        <!-- Boss Health Bar (hidden by default) -->
        <section id="boss-health-container" class="hud-boss-panel absolute top-4 left-1/2 transform -translate-x-1/2 hidden" aria-label="Boss status">
          <div class="hud-boss-heading"><span>HOSTILE SIGNAL</span><span id="boss-phase-label">PHASE 1 / 3</span></div>
          <div class="flex items-center justify-between mb-1">
            <div id="boss-name" class="hud-boss-name">BOSS</div>
            <span id="boss-health-text" class="hud-readout">HP --/--</span>
          </div>
          <div class="hud-meter hud-boss-meter p-1 relative h-8" role="progressbar" aria-label="Boss health" aria-valuemin="0" aria-valuemax="100">
            <div id="boss-health-fill" class="game-pixel-container-progress-fill-red-500 h-full transition-all duration-300" style="width: 100%;"></div>
            <!-- Damage trail (drains slowly) -->
            <div id="boss-damage-trail" class="game-pixel-container-progress-fill-orange-500 h-2 absolute bottom-0 left-0 transition-all duration-200" style="width: 100%;"></div>
          </div>
          <!-- Phase pips include text and shape so state is not color-only. -->
          <div id="boss-phase-pips" class="hud-phase-pips" aria-label="Boss phase">
            <div id="phase-pip-1" class="hud-phase-pip" data-state="active">▶ I</div>
            <div id="phase-pip-2" class="hud-phase-pip" data-state="locked">II</div>
            <div id="phase-pip-3" class="hud-phase-pip" data-state="locked">III</div>
          </div>
        </section>

        <!-- Pause Button -->
        <button id="pause-btn" class="hud-pause absolute top-4 right-4 pointer-events-auto cursor-pointer" aria-label="Pause game">
          <span aria-hidden="true">Ⅱ</span> PAUSE <span class="hud-key">ESC</span>
        </button>

        <!-- Controls Hint (rows refresh from the current bindings) -->
        <div id="controls-hint" class="hud-controls absolute top-16 right-4 text-right text-xs leading-relaxed">
          <div class="hud-controls-title mb-1">FIELD CONTROLS</div>
          <div id="hint-move">A/D or Left/Right: Move</div>
          <div id="hint-jump">W/Space: Jump</div>
          <div id="hint-attack">J/Shift: Attack</div>
          <div id="hint-special">K/E: Special</div>
          <div id="hint-ultimate">L/Q: Ultimate</div>
          <div id="hint-fly">W/S: Fly (Arc)</div>
          <div>Tab / 1-3: Switch Hero</div>
          <div id="hint-pause">Esc: Pause</div>
          <div>M: Mute</div>
          <div>N: Skip subtitle / T: Transcript</div>
        </div>

        <section id="narrative-subtitle" class="absolute bottom-5 left-1/2 transform -translate-x-1/2 hidden" aria-live="polite" aria-atomic="true" style="width: min(620px, calc(100% - 32px)); padding: 10px 14px; border-left: 3px solid #67e8f9; background: rgba(3, 10, 24, 0.88); text-align: left; pointer-events: none;">
          <div id="narrative-speaker" class="hud-kicker" style="color: #67e8f9;"></div>
          <div id="narrative-text" class="text-sm leading-relaxed"></div>
          <button id="narrative-skip-btn" class="pointer-events-auto cursor-pointer text-xs mt-1" aria-label="Skip current subtitle">SKIP <span class="hud-key">N</span></button>
        </section>

        <button id="transcript-btn" class="absolute bottom-5 right-4 pointer-events-auto cursor-pointer text-xs" aria-controls="narrative-transcript" aria-expanded="false">LOG <span class="hud-key">T</span></button>
        <section id="narrative-transcript" class="absolute bottom-12 right-4 hidden pointer-events-auto text-left text-xs" aria-label="Mission transcript" style="width: min(420px, calc(100% - 32px)); max-height: 42vh; overflow-y: auto; padding: 12px; border: 1px solid #426078; background: rgba(3, 10, 24, 0.96);">
          <div class="hud-kicker mb-2">MISSION TRANSCRIPT</div>
          <div id="narrative-transcript-lines" class="leading-relaxed"></div>
        </section>
      </div>
    `;

    // Add DOM element to scene - MUST use utils.initUIDom
    this.uiContainer = utils.initUIDom(this, uiHTML);
    this.time.delayedCall(8000, () => {
      document.getElementById('controls-hint')?.classList.add('hidden');
    });
  }

  /**
   * Update UI elements based on game state
   * Called every frame
   */
  update(_time: number, delta: number): void {
    this.updateNarrative(delta);
    if (!this.currentGameSceneKey) return;

    // Get reference to the game scene
    const gameScene = this.scene.get(this.currentGameSceneKey) as any;
    if (!gameScene || !gameScene.player) return;

    // Update player health bar
    this.updatePlayerHealthBar(gameScene);
    this.updateHeroSwitch(gameScene);

    // Update boss health bar if boss exists
    this.updateBossHealthBar(gameScene);

    // Update ultimate skill cooldown display
    this.updateUltimateCooldown(gameScene);
    this.updateSpecialCooldown(gameScene);
    this.updateEnergyBar(gameScene);
    this.updateStatus(gameScene);
  }

  private updateHeroSwitch(gameScene: any): void {
    const playerName = document.getElementById('player-name');
    const switchStatus = document.getElementById('switch-status');
    const heroId = gameScene.player.heroId ?? gameScene.heroId ?? 'arc';
    const remaining = Math.max(0, gameScene.getSwitchCooldownRemaining?.() ?? 0);

    if (playerName) playerName.textContent = String(heroId).toUpperCase();
    if (switchStatus) {
      const ready = remaining <= 0;
      switchStatus.textContent = ready ? 'READY' : `WAIT ${(remaining / 1000).toFixed(1)}s`;
      switchStatus.style.color = ready ? '#86efac' : '#9ca3af';
    }
  }

  /**
   * Update player health bar display
   */
  private updatePlayerHealthBar(gameScene: any): void {
    const playerHealthFill = document.getElementById('player-health-fill');
    if (!playerHealthFill) return;

    const healthPercent = gameScene.player.getHealthPercentage?.() ?? 100;
    playerHealthFill.style.width = `${healthPercent}%`;

    // Change color based on health level
    playerHealthFill.className = 'h-full transition-all duration-300 ';
    if (healthPercent <= 25) {
      playerHealthFill.className +=
        'game-pixel-container-progress-fill-red-500';
    } else if (healthPercent <= 50) {
      playerHealthFill.className +=
        'game-pixel-container-progress-fill-yellow-500';
    } else {
      playerHealthFill.className +=
        'game-pixel-container-progress-fill-green-500';
    }

    // HP text (e.g. "75/100")
    const healthText = document.getElementById('health-text');
    if (healthText) {
      const current = gameScene.player.health ?? 0;
      const max = gameScene.player.maxHealth ?? current;
      healthText.textContent = `${Math.round(current)}/${Math.round(max)}`;
    }
  }

  /**
   * Update boss health bar display (if boss exists in scene)
   */
  private updateBossHealthBar(gameScene: any): void {
    const bossHealthContainer = document.getElementById(
      'boss-health-container',
    );
    const bossHealthFill = document.getElementById('boss-health-fill');
    const bossNameEl = document.getElementById('boss-name');

    // Check if boss exists in the game scene
    if (gameScene.boss && bossHealthContainer && bossHealthFill) {
      bossHealthContainer.classList.remove('hidden');
      const bossHealthPercent = gameScene.boss.getHealthPercentage?.() ?? 100;
      bossHealthFill.style.width = `${bossHealthPercent}%`;

      if (bossNameEl && gameScene.boss.displayName) {
        bossNameEl.textContent = gameScene.boss.displayName;
      }
    } else if (bossHealthContainer) {
      bossHealthContainer.classList.add('hidden');
    }
  }

  /** Update the hero's real ultimate cooldown, from 0 (used) to 1 (ready). */
  private updateUltimateCooldown(gameScene: any): void {
    const ultimateFill = document.getElementById('ultimate-fill');
    const ultimateLabel = document.getElementById('ultimate-label');
    if (!ultimateFill || !ultimateLabel) return;

    const player = gameScene.player;
    const pct = Phaser.Math.Clamp(player.getUltimateProgress?.() ?? 1, 0, 1);
    const remaining = player.getUltimateRemaining?.() ?? 0;
    ultimateFill.style.width = `${pct * 100}%`;

    if (pct >= 1) {
      ultimateLabel.textContent = 'READY';
      ultimateLabel.style.color = '#a78bfa';
    } else {
      ultimateLabel.textContent = `${(remaining / 1000).toFixed(1)}s`;
      ultimateLabel.style.color = '#666';
    }
  }

  private updateSpecialCooldown(gameScene: any): void {
    const specialFill = document.getElementById('special-fill');
    const specialLabel = document.getElementById('special-label');
    if (!specialFill || !specialLabel) return;

    const player = gameScene.player;
    const pct = Phaser.Math.Clamp(
      player.getSpecialProgress?.() ??
        player.special?.getCooldownProgress?.() ??
        1,
      0,
      1,
    );
    const remaining =
      player.getSpecialRemaining?.() ??
      player.special?.getCooldownRemaining?.() ??
      0;
    specialFill.style.width = `${pct * 100}%`;
    specialLabel.textContent = pct >= 1 ? 'READY' : `${(remaining / 1000).toFixed(1)}s`;
    specialLabel.style.color = pct >= 1 ? '#67e8f9' : '#666';
  }

  private updateEnergyBar(gameScene: any): void {
    const energyContainer = document.getElementById('energy-container');
    const energyFill = document.getElementById('energy-fill');
    const energyLabel = document.getElementById('energy-label');
    if (!energyContainer || !energyFill || !energyLabel) return;

    const player = gameScene.player;
    const selectedCharacter = this.registry.get('selectedCharacter');
    const isArc = [selectedCharacter, player.heroId, player.characterId].includes('arc');
    energyContainer.classList.toggle('hidden', !isArc);
    if (!isArc) return;

    const energy = player.getEnergy?.() ?? player.energy ?? player.flightEnergy ?? 0;
    const maxEnergy =
      player.getMaxEnergy?.() ?? player.maxEnergy ?? player.maxFlightEnergy ?? 100;
    const pct = maxEnergy > 0 ? Phaser.Math.Clamp(energy / maxEnergy, 0, 1) : 0;
    energyFill.style.width = `${pct * 100}%`;
    energyLabel.textContent = `${Math.round(pct * 100)}%`;
  }

  private updateStatus(gameScene: any): void {
    const livesText = document.getElementById('lives-text');
    const coinsText = document.getElementById('coins-text');
    const scoreText = document.getElementById('score-text');
    const comboText = document.getElementById('combo-text');

    if (livesText) {
      livesText.textContent =
        gameScene.livesText?.text ?? `LIVES: ${gameScene.lives ?? 0}`;
    }
    if (coinsText) {
      const coins = gameScene.coins ?? this.registry.get('coins') ?? 0;
      coinsText.textContent = `COINS: ${coins}`;
    }
    if (scoreText) {
      const score = gameScene.score ?? this.registry.get('score') ?? 0;
      scoreText.textContent = `SCORE: ${score}`;
    }
    if (comboText) {
      const combo =
        gameScene.comboCount ?? gameScene.combo?.count ?? gameScene.combo ?? 0;
      comboText.textContent = `COMBO: ${combo}`;
    }
  }
}
