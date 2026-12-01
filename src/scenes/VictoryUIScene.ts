import Phaser from 'phaser';
import * as utils from '../utils.js';
import { LevelManager } from '../LevelManager.js';
import type { MissionStats, Progression } from '../game/Progression.js';

type VictoryData = {
  currentLevelKey?: string;
  progression?: Progression;
  relicsCount?: number;
  missionStats?: MissionStats;
};

function formatTime(timeMs: number): string {
  const totalSeconds = Math.floor(timeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

const HERO_NAMES: Record<string, string> = { arc: 'ARC', tempest: 'TEMPEST', bulwark: 'BULWARK' };
const ACTION_NAMES: Record<string, string> = {
  attack: 'BASIC', basic: 'BASIC', special: 'SPECIAL', ultimate: 'ULTIMATE', other: 'POWER',
  pulseFinisher: 'PULSE FINISHER', skyJuggle: 'SKY JUGGLE',
};

function formatAction(action: string): string {
  const separator = action.indexOf(':');
  const hero = action.slice(0, separator);
  const kind = action.slice(separator + 1);
  return `${HERO_NAMES[hero] ?? hero.toUpperCase()} ${ACTION_NAMES[kind] ?? kind.toUpperCase()}`;
}

function getGuardianPortrait(scene: Phaser.Scene, heroId: string): string | null {
  const textureKeys = scene.textures.getTextureKeys();
  const candidates = [
    `${heroId}_portrait`, `portrait_${heroId}`, `${heroId}_idle`,
    `hero_${heroId}`, `player_${heroId}`, heroId,
  ];
  const textureKey = candidates.find(key => scene.textures.exists(key))
    ?? textureKeys.find(key => key.toLowerCase().includes(heroId));
  if (!textureKey) return null;

  const source = scene.textures.get(textureKey).getSourceImage() as
    | HTMLImageElement
    | HTMLCanvasElement
    | null;
  if (!source) return null;
  return 'src' in source ? source.currentSrc || source.src || null : source.toDataURL('image/png');
}

export class VictoryUIScene extends Phaser.Scene {
  private currentLevelKey: string | null = null;
  private progression: Progression | null = null;
  private relicsCount = 0;
  private missionStats: MissionStats | null = null;
  private uiContainer: Phaser.GameObjects.DOMElement | null = null;
  private enterKey?: Phaser.Input.Keyboard.Key;
  private replayKey?: Phaser.Input.Keyboard.Key;
  private transitioning = false;

  constructor() {
    super({ key: 'VictoryUIScene' });
  }

  init(data: VictoryData): void {
    this.currentLevelKey = data.currentLevelKey ?? null;
    this.progression = data.progression ?? null;
    this.relicsCount = data.relicsCount ?? 0;
    this.missionStats = data.missionStats ?? null;
    this.transitioning = false;
  }

  create(): void {
    this.createDOMUI();
    this.setupInputs();
  }

  createDOMUI(): void {
    const best = this.progression && this.currentLevelKey
      ? this.progression.getBest(this.currentLevelKey)
      : null;
    const stats = this.missionStats ?? this.progression?.getMissionStats() ?? {
      timeMs: best?.time ?? 0,
      damageTaken: 0,
      variety: 0,
      actions: [],
    };
    const result = this.progression?.getMissionResult(stats);
    const grade = result?.grade ?? best?.grade ?? 'C';
    const coins = this.progression?.coins ?? 0;
    const values = { time: formatTime(stats.timeMs), damage: `${stats.damageTaken} HP`, variety: `${stats.variety}` };
    const selectedHero = this.registry.get('selectedCharacter') as unknown;
    const lastAction = stats.actions[stats.actions.length - 1] ?? '';
    const actionHero = lastAction.includes(':') ? lastAction.slice(0, lastAction.indexOf(':')) : '';
    const guardianId = typeof selectedHero === 'string' && HERO_NAMES[selectedHero]
      ? selectedHero
      : HERO_NAMES[actionHero] ? actionHero : 'arc';
    const guardianName = HERO_NAMES[guardianId];
    const guardianPortrait = getGuardianPortrait(this, guardianId);
    const measureRows = result?.measures.map(measure => `
      <div class="starfall-results__measure">
        <div class="starfall-results__measure-heading">
          <span>${measure.id.toUpperCase()}</span>
          <strong id="victory-${measure.id}">${values[measure.id]}</strong>
        </div>
        <p>${measure.requirement}</p>
        <span class="starfall-results__points">+${measure.points} / ${measure.maxPoints} PTS</span>
      </div>
    `).join('') ?? '';
    const actions = stats.actions.length > 0
      ? stats.actions.map(formatAction).join(' · ')
      : 'NO SUCCESSFUL HITS RECORDED';
    const objectiveRows = stats.objectives?.map(objective => {
      const complete = objective.status === 'complete';
      const rewardState = !complete ? 'NOT EARNED'
        : objective.newlyUnlocked ? 'NEW UNLOCK' : 'ALREADY UNLOCKED';
      return `
        <article class="starfall-results__objective" data-status="${objective.status}">
          <div class="starfall-results__objective-heading">
            <span><b aria-hidden="true">${complete ? '◆' : '◇'}</b> ${objective.label}</span>
            <strong>${objective.status.toUpperCase()} · ${objective.current}/${objective.target}</strong>
          </div>
          <p>${objective.detail}</p>
          <div class="starfall-results__reward"><span>REWARD // ${objective.reward}</span><strong>${rewardState}</strong></div>
        </article>
      `;
    }).join('') ?? '';

    const uiHTML = `
      <div id="victory-container" class="starfall-results fixed top-0 left-0 w-full h-full pointer-events-none z-[1000] font-retro overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="victory-title">
        <section class="starfall-results__panel pointer-events-auto" aria-label="Mission debrief">
          <div class="starfall-results__fracture" aria-hidden="true"></div>
          <p class="starfall-results__eyebrow">GUARDIAN ARCHIVE // MISSION DEBRIEF</p>
          <h1 id="victory-title" class="starfall-results__title">STARFALL SECURED</h1>
          <p id="subtitle" class="starfall-results__subtitle">Guardian signal stable. The Starless breach is sealed.</p>

          <div id="victory-stats" class="starfall-results__stats">
            <div class="starfall-results__summary">
              <figure class="starfall-results__guardian">
                <div class="starfall-results__portrait">
                  ${guardianPortrait
                    ? `<img src="${guardianPortrait}" alt="Portrait of ${guardianName}, mission Guardian" />`
                    : '<span class="starfall-results__portrait-fallback" aria-hidden="true">✦</span>'}
                </div>
                <figcaption><span>MISSION GUARDIAN</span><strong>${guardianName}</strong></figcaption>
              </figure>
              <div class="starfall-results__summary-main">
                <div class="starfall-results__rank">
                  <span>MISSION RANK</span>
                  <strong id="victory-grade" aria-label="Mission rank ${grade}">${grade}</strong>
                  <b>SCORE ${result?.score ?? 0}/100</b>
                </div>
                <p class="starfall-results__rank-key">RANK KEY // S ≥ 90 · A ≥ 75 · B ≥ 55 · C &lt; 55</p>
                <dl class="starfall-results__readouts">
                  <div><dt>MISSION TIME</dt><dd id="victory-time">${values.time}</dd></div>
                  <div><dt>COINS BANKED</dt><dd id="victory-coins">${coins}</dd></div>
                  <div><dt>RELICS ATTUNED</dt><dd id="victory-relics">${this.relicsCount}/3</dd></div>
                  <div><dt>SAVED BEST</dt><dd id="victory-best">${best?.grade ?? grade}</dd></div>
                </dl>
              </div>
            </div>

            <section class="starfall-results__section" aria-labelledby="victory-measures-title">
              <h2 id="victory-measures-title">RANK MEASURES <span>POINTS EARNED / AVAILABLE</span></h2>
              <div class="starfall-results__measure-grid">${measureRows}</div>
            </section>
            <section class="starfall-results__section" aria-labelledby="victory-variety-title">
              <h2 id="victory-variety-title">COMBAT VARIETY</h2>
              <p class="starfall-results__actions">CREDITED ACTIONS // ${actions}</p>
              <p class="starfall-results__note">Only the first successful hit with each action adds variety. Repeats and misses add none.</p>
            </section>
            ${objectiveRows ? `
              <section class="starfall-results__section" aria-labelledby="victory-objectives-title">
                <h2 id="victory-objectives-title">OBJECTIVES <span>STATUS · PROGRESS · REWARD</span></h2>
                ${objectiveRows}
              </section>
            ` : ''}
          </div>

          <div id="button-container" class="starfall-results__buttons pointer-events-auto">
            <button id="next-btn" type="button" class="starfall-results__button starfall-results__button--primary pointer-events-auto" aria-keyshortcuts="Enter">NEXT <span aria-hidden="true">→</span></button>
            <button id="replay-btn" type="button" class="starfall-results__button pointer-events-auto" aria-keyshortcuts="R"><span aria-hidden="true">↻</span> REPLAY</button>
            <button id="shop-btn" type="button" class="starfall-results__button pointer-events-auto"><span aria-hidden="true">✦</span> SHOP</button>
          </div>
          <p class="starfall-results__prompt">TAB / SHIFT+TAB = FOCUS <span>·</span> ENTER = NEXT <span>·</span> R = REPLAY</p>
        </section>
      </div>
    `;

    this.uiContainer = utils.initUIDom(this, uiHTML);
  }

  setupInputs(): void {
    this.input.off('pointerdown');
    this.enterKey = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.ENTER,
    );
    this.enterKey.on('down', () => this.goToNextLevel());
    this.replayKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.replayKey.on('down', () => this.goToReplay());

    if (!this.uiContainer) return;
    const domElement = (this.uiContainer as any).element as HTMLElement | null;
    const nextButton = domElement?.querySelector<HTMLButtonElement>('#next-btn');
    const replayButton = domElement?.querySelector<HTMLButtonElement>('#replay-btn');
    const shopButton = domElement?.querySelector<HTMLButtonElement>('#shop-btn');
    nextButton?.addEventListener('click', () => this.goToNextLevel());
    replayButton?.addEventListener('click', () => this.goToReplay());
    shopButton?.addEventListener('click', () => this.goToShop());
  }

  private cleanupInputs(): void {
    this.input.off('pointerdown');
    this.enterKey?.off('down');
    this.replayKey?.off('down');
  }

  goToReplay(): void {
    if (this.transitioning || !this.currentLevelKey) return;
    this.transitioning = true;
    this.cleanupInputs();
    const levelKey = this.currentLevelKey;
    this.scene.stop('UIScene');
    this.scene.stop(levelKey);
    this.scene.start(levelKey);
  }

  goToNextLevel(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cleanupInputs();

    const nextLevelKey = LevelManager.getNextLevelScene(this.currentLevelKey!);
    if (!nextLevelKey) {
      this.scene.stop('UIScene');
      if (this.currentLevelKey) this.scene.stop(this.currentLevelKey);
      this.scene.start('GameCompleteUIScene', {
        currentLevelKey: this.currentLevelKey,
      });
      return;
    }

    const currentScene = this.currentLevelKey
      ? this.scene.get(this.currentLevelKey) as any
      : null;
    currentScene?.backgroundMusic?.stop();

    this.scene.stop('UIScene');
    if (this.currentLevelKey) this.scene.stop(this.currentLevelKey);
    this.scene.start(nextLevelKey);
  }

  private goToShop(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cleanupInputs();

    this.scene.stop('UIScene');
    if (this.currentLevelKey) this.scene.stop(this.currentLevelKey);
    this.scene.start('ShopScene', {
      currentLevelKey: this.currentLevelKey,
      progression: this.progression,
      relicsCount: this.relicsCount,
    } satisfies VictoryData);
  }
}
