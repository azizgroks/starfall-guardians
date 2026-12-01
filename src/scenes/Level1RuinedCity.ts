/**
 * Level1RuinedCity - a city in ruins City under alien invasion.
 *
 * Theme: Urban combat with broken buildings, rubble platforms.
 * Enemies: Swarmer soldiers (ranged shooters).
 * Boss: None - ends at the exit gate after the trigger wave is cleared.
 *
 * Phase 13 showcase - SKYLINE GAPS (fall hazard) mechanical arc:
 *   1. INTRO  x0-1080:    flat approach, one survivable pit (a rubble floor
 *                         catches the fall) and signage, zero enemies - the
 *                         lesson before the leap.
 *   2. DEV    x1080-1890: first lethal gap, then a lone suppressor past the
 *                         safe crossing and a crossdive team punishing the
 *                         second gap.
 *   3. TEST   x1890-3500: role-gated gauntlet over the widest gap - a ripper
 *                         diving the crossing, a sentinel shield line on the
 *                         far landing (flank low through the rubble floor) -
 *                         plus a high skybridge express route for Arc/Tempest.
 * Baseline rule: every required hop is <=130px edge-to-edge over flat ground
 * (inside Bulwark's ~190px reach); only the optional skybridge rises >120px
 * per hop, which mobile heroes alone can clear.
 *
 * Phase 14 climax - THE COLLAPSING SPAN (x3040-3290): the gap lesson returns
 * as a timed twist. Two ledges hold ~750ms once the hero lands, drop into
 * the void (35/10/35px hops, flat landings) and re-form ~1.6s later, so the
 * beat is a retryable rhythm, never a softlock. A checkpoint on the span
 * landing (x2790) front-runs the shield line + span combination; retries
 * re-form the span instantly and never duplicate triggers, actors or
 * rewards, and control is never taken from the player.
 */

import { GuardianLevelScene, type LevelConfig, type PlatformConfig } from './GuardianLevelScene';
import type { MissionObjectiveResult } from '../game/Progression';
import { drawFracturedStar, STARFALL_ENVIRONMENTS } from '../pixelart/palette';

const KIT = STARFALL_ENVIRONMENTS.causeway;

/** One crumbling ledge of the Phase 14 climax span. */
interface SpanLedge {
  rect: Phaser.GameObjects.Rectangle;
  tiles: Phaser.GameObjects.Image[];
  tileHomes: number[];
  warning: Phaser.GameObjects.Graphics;
  homeY: number;
  width: number;
  state: 'idle' | 'fusing' | 'fallen';
  fuseMs: number;
  reformMs: number;
}

export class Level1RuinedCity extends GuardianLevelScene {
  constructor() {
    super('Level1Scene');
    this.levelNumber = 1;
  }

  getLevelConfig(): LevelConfig {
    return {
      theme: {
        name: 'Vesper Causeway',
        backgroundColor: KIT.sky,
        platformColor: KIT.metal,
        enemyTypes: ['swarmer', 'ripper'],
        spawnRate: 4000,
      },
      width: 3500,
      height: 800,
      platforms: [],
      backgroundPattern: () => this.createBackgroundPattern(),
    };
  }

  protected override generateParallaxTextures(): void {
    const width = this.scale.width * 2;
    const height = this.scale.height;
    const sky = this.add.graphics();
    sky.fillStyle(KIT.sky).fillRect(0, 0, width, height);
    sky.fillStyle(KIT.far, 0.34).fillRect(0, height * 0.42, width, height * 0.58);
    for (let i = 0; i < 72; i++) {
      const x = (i * 137 + 41) % width;
      const y = (i * 83 + 29) % Math.floor(height * 0.58);
      sky.fillStyle(i % 7 === 0 ? KIT.edge : KIT.metal, i % 7 === 0 ? 0.65 : 0.4);
      sky.fillRect(x, y, i % 7 === 0 ? 2 : 1, 1);
    }
    sky.generateTexture('parallax_sky_level1', width, height);
    sky.destroy();

    const skyline = this.add.graphics();
    for (let i = 0; i < 15; i++) {
      const x = 30 + i * 173;
      const w = 92 + (i % 4) * 19;
      const h = 120 + (i * 47) % 210;
      const y = height - h;
      skyline.fillStyle(KIT.far).fillRect(x, y, w, h);
      skyline.fillTriangle(x - 8, y, x + w * 0.38, y - 52 - (i % 3) * 18, x + w * 0.56, y);
      skyline.fillStyle(KIT.near, 0.7);
      for (let wy = y + 28; wy < height - 24; wy += 32) {
        skyline.fillRect(x + 14, wy, 3, 11);
        skyline.fillRect(x + w - 22, wy + 8, 3, 8);
      }
      skyline.lineStyle(2, KIT.metal, 0.6);
      skyline.lineBetween(x + w * 0.58, y + 8, x + w * 0.42, y + h * 0.48);
    }
    skyline.generateTexture('parallax_silhouette_level1', width, height);
    skyline.destroy();

    const near = this.add.graphics();
    near.lineStyle(9, KIT.near, 0.9);
    for (let i = 0; i < 8; i++) {
      const x = i * 340 - 90;
      near.strokeRect(x, height - 170 - (i % 2) * 45, 280, 150);
      near.lineStyle(2, KIT.edge, 0.22);
      near.lineBetween(x + 24, height - 140, x + 236, height - 250);
      near.lineStyle(9, KIT.near, 0.9);
    }
    near.generateTexture('parallax_near_level1', width, height);
    near.destroy();
  }

  createBackground(): void {
    this.createParallaxLayer('parallax_sky_level1', 0.2);
    this.createParallaxLayer('parallax_silhouette_level1', 0.5);
    this.createParallaxLayer('parallax_near_level1', 0.8);
  }

  createBackgroundPattern(): Phaser.GameObjects.Image {
    return this.add.image(this.scale.width / 2, this.scale.height / 2, 'parallax_sky_level1')
      .setAlpha(0.3)
      .setScrollFactor(0);
  }

  /**
   * Phase 13 greybox blockout for the SKYLINE GAPS arc, extended in Phase 14
   * with the climax span. Deterministic and hand-placed (no RNG) so every
   * beat reads identically on every attempt.
   *
   * Required route (all heroes, flat landings):
   *   G1 0-1000 | survivable pit 1000-1080 (rubble floor) | G2 1080-1780 |
   *   lethal pit 1780-1890 | G3 1890-2600 | widest pit 2600-2730 (rubble
   *   flank floor) | G4a 2730-3040 (span checkpoint) | collapsing span
   *   3040-3290 (two ledges, 35/10/35px hops) | G4b 3290-3500 (exit gate).
   * Express route (Arc/Tempest: 170-180px hops with a 120px rise):
   *   steps -> skybridge 1900 / 2170 / 2450 / 2720, dropping past the final pit.
   *
   * Array order matters: index 7 hosts the mid-level checkpoint marker and
   * index 0 plus the last two entries host the level relics, so the span
   * ledges are inserted early (and G4b mid-list) to keep those slots stable.
   */
  getSpawnPlatforms(): PlatformConfig[] {
    const groundY = 650;
    return [
      // INTRO - flat approach plus the survivable teaching pit.
      { x: 500, y: groundY, width: 1000, isGround: true },
      { x: 1040, y: 720, width: 70, isGround: true },
      // DEVELOPMENT + TEST road; the old G4 is split around the climax span.
      { x: 1430, y: groundY, width: 700, isGround: true },
      { x: 2245, y: groundY, width: 710, isGround: true },
      { x: 2885, y: groundY, width: 310, isGround: true },
      // CLIMAX ledges (single source of truth in SPAN_LEDGES).
      ...Level1RuinedCity.SPAN_LEDGES.map(ledge => ({ ...ledge, isGround: true })),
      { x: 1700, y: 540, width: 90 },
      { x: 3395, y: groundY, width: 210, isGround: true },
      { x: 1560, y: 590, width: 90 },
      // Skybridge express route - from the third link onward the rise exceeds
      // Bulwark's 165px jump, gating the shortcut to Arc/Tempest.
      { x: 1900, y: 470, width: 90 },
      { x: 2170, y: 350, width: 100 },
      { x: 2450, y: 350, width: 100 },
      { x: 2720, y: 320, width: 100 },
      // Low flank floor inside the widest pit (relic reward for the low road).
      { x: 2665, y: 720, width: 90, isGround: true },
    ];
  }

  /**
   * The gap arc opens with zero pressure, so the timed opening encounter is
   * replaced by progress sensors that pace one enemy role per beat of the arc.
   */
  override spawnInitialEnemies(): void {
    // DEVELOPMENT: a lone suppressor watches the steps after the safe pit.
    this.addProgressTrigger(1250, () => {
      this.spawnRandomEnemy(1620, 620, 'swarmer');
    });
    // DEVELOPMENT: a crossdive team punishes mistimed crossings of pit 2.
    this.addProgressTrigger(1450, () => {
      this.spawnEncounter(1, 2050);
    });
    // TEST: a shield line guards the far landing of the widest pit - with the
    // Phase 14 span checkpoint at 2790, this difficult combination sits
    // between the flag and the set piece, never on the respawn point.
    this.addProgressTrigger(2200, () => {
      this.spawnEncounter(0, 2950);
    });
    // TEST: a ripper dives the widest-pit crossing itself, clear of the span
    // landing and checkpoint zone.
    this.addProgressTrigger(2600, () => {
      this.spawnRandomEnemy(2620, 460, 'ripper');
    });
  }

  /** One-shot full-height sensor line that fires `onFire` when the player passes x. */
  private addProgressTrigger(x: number, onFire: () => void): void {
    const sensor = this.add.zone(x, 400, 60, 800);
    this.physics.add.existing(sensor, true);
    let fired = false;
    this.physics.add.overlap(this.player, sensor, () => {
      if (fired || this.gameCompleted) return;
      fired = true;
      onFire();
    });
  }

  // ==========================================================================
  // PHASE 14 CLIMAX - THE COLLAPSING SPAN
  // ==========================================================================

  /** Fuse after the hero lands, then void time before the ledge re-forms. */
  private static readonly SPAN_FUSE_MS = 750;
  private static readonly SPAN_IMMINENT_MS = 80;
  private static readonly SPAN_REFORM_MS = 1600;
  private static readonly SPAN_LEDGES: { x: number; y: number; width: number }[] = [
    { x: 3120, y: 640, width: 90 },
    { x: 3215, y: 615, width: 80 },
  ];

  private spanLedges: SpanLedge[] = [];
  private climaxBannerShown = false;
  private static readonly SKY_LINKS = [
    { x: 1900, y: 470 },
    { x: 2170, y: 350 },
    { x: 2450, y: 350 },
    { x: 2720, y: 320 },
  ];
  private objectiveText?: Phaser.GameObjects.Text;
  private skyRouteLandings = new Set<number>();
  private skyRouteFailed = false;
  private arcFinisherUsed = false;
  private arcChallengeFailed = false;
  private ambientMotes: Phaser.GameObjects.Arc[] = [];
  private ambientTime = 0;

  override update(time: number, delta: number): void {
    super.update(time, delta);
    this.updateCollapsingSpan(delta);
    this.updateOptionalObjectives();
    this.updateEnvironment(delta);
  }

  private updateEnvironment(delta: number): void {
    if (this.juice.isFrozen()) return;
    this.ambientTime += delta;
    for (const mote of this.ambientMotes) {
      mote.x += Number(mote.getData('drift')) * delta / 1000;
      mote.y = Number(mote.getData('homeY')) + Math.sin(this.ambientTime / 1300 + mote.x / 90) * 7;
      if (mote.x > 3520) mote.x = -20;
    }
  }

  private setupOptionalObjectives(): void {
    this.skyRouteLandings.clear();
    this.skyRouteFailed = false;
    this.arcFinisherUsed = false;
    this.arcChallengeFailed = false;
    this.objectiveText = this.add.text(16, 132, '', {
      fontFamily: 'Rajdhani, Inter, sans-serif',
      fontSize: '14px',
      color: '#c8edff',
      backgroundColor: 'rgba(0,0,0,0.82)',
      padding: { x: 6, y: 4 },
    }).setScrollFactor(0).setDepth(1000);

    Level1RuinedCity.SKY_LINKS.forEach((link, index) => {
      const sensor = this.add.zone(link.x, link.y - 30, 100, 56);
      this.physics.add.existing(sensor, true);
      this.physics.add.overlap(this.player, sensor, () => {
        const body = this.player.body as Phaser.Physics.Arcade.Body;
        if (
          this.gameCompleted || this.player.isDead || this.skyRouteFailed
          || index !== this.skyRouteLandings.size || body.velocity.y < 0
        ) return;
        this.skyRouteLandings.add(link.x);
        this.refreshOptionalObjectives();
        this.juice.popup(link.x, link.y - 70, `SKY LINK ${index + 1}/4`, '#9fd8ff');
      });
    });
    this.refreshOptionalObjectives();
  }

  private updateOptionalObjectives(): void {
    if (this.gameCompleted || this.player.isDead) return;
    if (
      this.skyRouteLandings.size > 0
      && this.skyRouteLandings.size < Level1RuinedCity.SKY_LINKS.length
      && !this.skyRouteFailed && this.player.y > 610
    ) {
      this.skyRouteFailed = true;
      this.refreshOptionalObjectives();
      this.juice.popup(this.player.x, this.player.y - 80, 'SKY ROUTE FAILED - RETRY FROM CHECKPOINT', '#ff9b84');
    }
    if (!this.arcFinisherUsed && !this.arcChallengeFailed && this.player.x >= 2790) {
      this.arcChallengeFailed = true;
      this.refreshOptionalObjectives();
    }
  }

  protected override onHeroCombatAction(action: string): void {
    if (action !== 'arc:pulseFinisher' || this.arcFinisherUsed || this.arcChallengeFailed) return;
    this.arcFinisherUsed = true;
    this.refreshOptionalObjectives();
    this.juice.popup(this.player.x, this.player.y - 110, 'ARC CHALLENGE COMPLETE', '#49d6ff');
  }

  private refreshOptionalObjectives(): void {
    const skyComplete = this.skyRouteLandings.size === Level1RuinedCity.SKY_LINKS.length;
    const objectives: MissionObjectiveResult[] = [
      {
        id: 'ruined-city-skyline',
        label: 'SKYLINE SIGNAL',
        detail: 'Tag all four skybridge links in order. Falling to the lower route fails this attempt.',
        current: this.skyRouteLandings.size,
        target: Level1RuinedCity.SKY_LINKS.length,
        status: skyComplete ? 'complete' : this.skyRouteFailed ? 'failed' : 'active',
        reward: 'TITAN RIG sidegrade (direct unlock, no currency)',
        sidegradeId: 'titan',
      },
      {
        id: 'ruined-city-arc-pulse',
        label: 'ARC: FIRST LIGHT',
        detail: 'Switch to Arc [1] and land a Pulse Finisher before the span checkpoint.',
        current: this.arcFinisherUsed ? 1 : 0,
        target: 1,
        status: this.arcFinisherUsed ? 'complete' : this.arcChallengeFailed ? 'failed' : 'active',
        reward: 'LORE: Arc’s first light — “A signal is a promise someone will answer.”',
        rewardId: 'arc-first-light',
      },
    ];
    this.progression.setMissionObjectives(objectives);
    const lines = objectives.map(objective => {
      const state = objective.status === 'complete' ? 'DONE'
        : objective.status === 'failed' ? 'FAILED' : `${objective.current}/${objective.target}`;
      const rule = objective.id === 'ruined-city-skyline' ? 'IN ORDER · FALL = FAIL' : 'BEFORE THE SPAN';
      return `OPTIONAL ${objective.label}  ${state} · ${rule}`;
    });
    this.objectiveText?.setText(lines);
  }

  /**
   * Phase 14 checkpoint flow: keep the Phase 13 mid-level flag and add one on
   * the span landing, so the shield line + collapsing span stretch always
   * starts from a fresh flag.
   */
  protected override createCheckpointMarker(): Phaser.GameObjects.Image | undefined {
    super.createCheckpointMarker();
    return this.createSpanCheckpoint(2790);
  }

  private createSpanCheckpoint(x: number): Phaser.GameObjects.Image {
    const flagY = 650 - 40;
    const flag = this.physics.add.image(x, flagY, 'fx_bolt');
    (flag.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    flag.setTint(0x80d8e8);
    flag.setScale(1.25).setAlpha(0.65);
    flag.setDepth(50);
    flag.setData('checkpointCollected', false);
    const frame = this.add.graphics().setDepth(49);
    frame.lineStyle(2, 0x80d8e8, 0.9);
    frame.beginPath();
    frame.moveTo(x, flagY - 24);
    frame.lineTo(x + 18, flagY);
    frame.lineTo(x, flagY + 24);
    frame.lineTo(x - 18, flagY);
    frame.closePath();
    frame.strokePath();
    frame.lineStyle(1, 0xc8edff, 0.9);
    frame.beginPath();
    frame.moveTo(x, flagY - 10);
    frame.lineTo(x + 3, flagY - 3);
    frame.lineTo(x + 10, flagY);
    frame.lineTo(x + 3, flagY + 3);
    frame.lineTo(x, flagY + 10);
    frame.lineTo(x - 3, flagY + 3);
    frame.lineTo(x - 10, flagY);
    frame.lineTo(x - 3, flagY - 3);
    frame.closePath();
    frame.strokePath();
    this.tweens.add({
      targets: frame,
      alpha: { start: 0.65, end: 1, repeat: -1, yoyo: true },
      duration: 1200,
    });
    this.physics.add.overlap(this.player, flag, (player: any, marker: any) => {
      if (marker.getData('checkpointCollected') || this.gameCompleted) return;
      marker.setData('checkpointCollected', true);
      marker.setAlpha(0.3);
      this.tweens.killTweensOf(frame);
      frame.setAlpha(0.35);
      if (!this.arcFinisherUsed) this.arcChallengeFailed = true;
      this.refreshOptionalObjectives();
      this.progression.setCheckpoint(x, flagY);
      (this.audio as any)?.checkpoint?.();
      this.juice?.popup(x, flagY - 20, 'CHECKPOINT - THE SPAN', '#80d8e8');
    });
    return flag;
  }

  /**
   * Wires the span twist: each ledge arms a short fuse once the hero lands on
   * it, drops into the void, and re-forms shortly after - a timed retry
   * rhythm rather than a softlock. Every state change is visibly telegraphed
   * and control is never taken from the player.
   */
  private setupCollapsingSpan(): void {
    this.spanLedges = [];
    this.climaxBannerShown = false;
    for (const def of Level1RuinedCity.SPAN_LEDGES) {
      const rect = this.groundLayer.getChildren().find(
        child => child instanceof Phaser.GameObjects.Rectangle
          && Math.abs((child as Phaser.GameObjects.Rectangle).x - def.x) < 1,
      ) as Phaser.GameObjects.Rectangle | undefined;
      if (!rect) continue;
      const topY = def.y - 10;
      const tiles = this.children.list.filter(child => {
        if (!(child instanceof Phaser.GameObjects.Image)) return false;
        const image = child as Phaser.GameObjects.Image;
        return Math.abs(image.x - def.x) <= def.width / 2 + 8
          && image.y >= topY - 8
          && image.y <= def.y + 30;
      }) as Phaser.GameObjects.Image[];
      const ledge: SpanLedge = {
        rect,
        tiles,
        tileHomes: tiles.map(tile => tile.y),
        warning: this.add.graphics().setDepth(70),
        homeY: rect.y,
        width: def.width,
        state: 'idle',
        fuseMs: 0,
        reformMs: 0,
      };
      this.drawSpanWarning(ledge, 0);
      this.spanLedges.push(ledge);

      // Stand sensor above the ledge top arms the fuse on landing.
      const sensor = this.add.zone(def.x, topY - 16, def.width - 24, 26);
      this.physics.add.existing(sensor, true);
      this.physics.add.overlap(this.player, sensor, () => this.igniteSpanLedge(ledge));
    }
  }

  /** Contracting teeth supply a non-color cue while brackets retain the hit footprint. */
  private drawSpanWarning(ledge: SpanLedge, progress: number): void {
    const imminent = ledge.state === 'fusing'
      && ledge.fuseMs <= Level1RuinedCity.SPAN_IMMINENT_MS;
    const left = ledge.rect.x - ledge.width / 2 + 4;
    const right = ledge.rect.x + ledge.width / 2 - 4;
    const inset = (ledge.width / 2 - 16) * progress;
    const y = ledge.homeY - 20;
    const warning = ledge.warning.clear();
    warning.lineStyle(imminent ? 2 : 1, imminent ? 0xffffff : 0xe69a55, 1);
    warning.strokeRect(left, ledge.homeY - 13, right - left, 4);
    for (let x = left + 8 + inset; x <= right - 8 - inset; x += 14) {
      warning.beginPath();
      warning.moveTo(x - 5, y - 4);
      warning.lineTo(x, y + 2);
      warning.lineTo(x + 5, y - 4);
      warning.strokePath();
    }
    warning.setAlpha(imminent ? 1 : 0.55 + progress * 0.3);
  }

  private igniteSpanLedge(ledge: SpanLedge): void {
    if (ledge.state !== 'idle' || this.player.isDead || this.gameCompleted) return;
    ledge.state = 'fusing';
    ledge.fuseMs = Level1RuinedCity.SPAN_FUSE_MS;
    this.juice.burst(ledge.rect.x, ledge.rect.y - 20, 0x8a6a4a, 8);
    this.juice.popup(ledge.rect.x, ledge.rect.y - 46, 'CRACK!', '#ffaa44');
    if (!this.climaxBannerShown) {
      this.climaxBannerShown = true;
      this.showClimaxBanner('THE SPAN IS COLLAPSING - KEEP MOVING');
    }
  }

  /** Non-blocking banner: frames the beat, input stays live throughout. */
  private showClimaxBanner(message: string): void {
    const banner = this.add.text(this.scale.width / 2, 196, message, {
      fontFamily: 'Rajdhani, Inter, sans-serif',
      fontSize: '20px',
      color: '#ffd9a0',
      backgroundColor: 'rgba(20,8,4,0.82)',
      padding: { x: 14, y: 8 },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(950).setAlpha(0);
    this.tweens.add({
      targets: banner,
      alpha: 1,
      duration: 220,
      onComplete: () => {
        this.tweens.add({
          targets: banner,
          alpha: 0,
          delay: 1100,
          duration: 380,
          onComplete: () => banner.destroy(),
        });
      },
    });
  }

  /** Ticks fuses/re-form timers and applies the bounded low view over the void. */
  private updateCollapsingSpan(delta: number): void {
    if (this.juice.isFrozen() || !this.player || this.player.isDead) return;

    for (const ledge of this.spanLedges) {
      if (ledge.state === 'fusing') {
        ledge.fuseMs -= delta;
        if (ledge.fuseMs <= 0) {
          this.dropSpanLedge(ledge);
        } else {
          const progress = 1 - ledge.fuseMs / Level1RuinedCity.SPAN_FUSE_MS;
          this.drawSpanWarning(ledge, progress);
        }
      } else if (ledge.state === 'fallen') {
        ledge.reformMs -= delta;
        if (ledge.reformMs <= 0) this.raiseSpanLedge(ledge);
      }
    }

    // Framing: over the void the view tilts down so the ledges and the fall
    // line stay readable; the base scene re-asserts its own offset elsewhere.
    if (this.player.x > 3010 && this.player.x < 3330) {
      this.cameras.main.setFollowOffset(
        this.player.facingDirection === 'left' ? -48 : 48,
        30,
      );
    }
  }

  private dropSpanLedge(ledge: SpanLedge): void {
    ledge.state = 'fallen';
    ledge.reformMs = Level1RuinedCity.SPAN_REFORM_MS;
    ledge.warning.setVisible(false);
    (ledge.rect.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    this.juice.burst(ledge.rect.x, ledge.homeY, 0x8a6a4a, 12);
    this.juice.addTrauma(0.2);
    this.tweens.add({
      targets: [ledge.rect, ...ledge.tiles],
      y: '+=440',
      alpha: 0.15,
      duration: 460,
      ease: 'Quad.easeIn',
    });
  }

  private raiseSpanLedge(ledge: SpanLedge): void {
    // Hold the re-form while the hero occupies the slot it would grow into.
    const near = Math.abs(this.player.x - ledge.rect.x) < ledge.width / 2 + 60
      && Math.abs(this.player.y - ledge.homeY) < 120;
    if (near) {
      ledge.reformMs = 400;
      return;
    }
    this.resetSpanLedge(ledge);
  }

  /** Snap a ledge back to its intact state and fade it in at full solidity. */
  private resetSpanLedge(ledge: SpanLedge): void {
    this.tweens.killTweensOf([ledge.rect, ...ledge.tiles]);
    ledge.state = 'idle';
    ledge.rect.y = ledge.homeY;
    ledge.rect.setVisible(true);
    ledge.warning.setVisible(true);
    this.drawSpanWarning(ledge, 0);
    (ledge.rect.body as Phaser.Physics.Arcade.StaticBody).enable = true;
    ledge.tiles.forEach((tile, index) => {
      tile.y = ledge.tileHomes[index];
      tile.setVisible(true);
    });
    this.tweens.add({
      targets: [ledge.rect, ...ledge.tiles],
      alpha: 1,
      duration: 240,
    });
  }

  protected override respawnPlayer(): void {
    super.respawnPlayer();
    const objectives = this.progression.restoreMissionObjectives();
    const sky = objectives.find(objective => objective.id === 'ruined-city-skyline');
    const arc = objectives.find(objective => objective.id === 'ruined-city-arc-pulse');
    this.skyRouteLandings = new Set(
      Level1RuinedCity.SKY_LINKS.slice(0, sky?.current ?? 0).map(link => link.x),
    );
    this.skyRouteFailed = sky?.status === 'failed';
    this.arcFinisherUsed = arc?.status === 'complete';
    this.arcChallengeFailed = arc?.status === 'failed';
    this.refreshOptionalObjectives();
    // Re-form the span instantly so every retry starts from a clean, fully
    // telegraphed set piece - no half-collapsed state carries over.
    for (const ledge of this.spanLedges) {
      if (ledge.state !== 'idle') this.resetSpanLedge(ledge);
    }
  }

  setupMapSize(): void {
    // Map dimensions are handled by the config
  }

  createDecorations(): void {
    this.ambientMotes = [];
    this.ambientTime = 0;
    const landmark = this.add.graphics().setDepth(-30);
    landmark.fillStyle(KIT.near, 0.92);
    landmark.fillTriangle(450, 638, 552, 168, 624, 638);
    landmark.fillTriangle(574, 638, 672, 246, 704, 638);
    landmark.fillStyle(KIT.sky).fillTriangle(544, 420, 602, 292, 636, 486);
    landmark.lineStyle(5, KIT.metal, 0.8);
    landmark.lineBetween(552, 168, 624, 638);
    landmark.lineBetween(672, 246, 574, 638);
    landmark.lineStyle(2, KIT.edge, 0.45);
    landmark.lineBetween(490, 520, 674, 468);
    drawFracturedStar(landmark, 578, 272, 34, KIT.edge, 0.62);
    this.decorations.add(landmark);

    const relay = this.add.graphics().setDepth(-30);
    relay.lineStyle(12, KIT.near, 0.9);
    relay.strokeCircle(2380, 280, 112);
    relay.lineStyle(3, KIT.metal, 0.75);
    relay.strokeCircle(2380, 280, 76);
    relay.lineBetween(2260, 364, 2180, 630);
    relay.lineBetween(2488, 364, 2560, 630);
    drawFracturedStar(relay, 2380, 280, 43, KIT.accent, 0.45);
    this.decorations.add(relay);

    const rubble = this.add.graphics().setDepth(-8);
    for (let i = 0; i < 22; i++) {
      const x = 72 + i * 157;
      const y = i % 5 === 1 ? 704 : 632;
      rubble.fillStyle(KIT.metal, 0.62);
      rubble.fillTriangle(x - 13, y, x + 4, y - 13 - i % 3 * 5, x + 18, y);
      rubble.lineStyle(1, KIT.edge, 0.36);
      rubble.lineBetween(x + 3, y - 10, x + 10, y - 2);
    }
    this.decorations.add(rubble);

    const signs: Array<[number, number, string]> = [
      [310, 214, 'VESPER // CAUSEWAY 01'],
      [1450, 228, 'LUMEN RESERVOIR'],
      [2860, 208, 'RELAY OF THE LAST LIGHT'],
    ];
    for (const [x, y, label] of signs) {
      const sign = this.add.text(x, y, label, {
        fontFamily: 'Rajdhani, Inter, sans-serif', fontSize: '13px', color: '#72c8c8',
        backgroundColor: 'rgba(8,11,32,0.72)', padding: { x: 7, y: 3 },
      }).setOrigin(0.5).setDepth(-12).setAlpha(0.78);
      this.decorations.add(sign);
    }

    const guideSigns: Array<[number, number, string]> = [
      [930, 560, 'MIND THE GAP'],
      [1900, 410, 'SKY ROUTE'],
      [2540, 580, 'FLANK LOW'],
      [2980, 545, 'UNSTABLE SPAN'],
    ];
    for (const [sx, sy, label] of guideSigns) {
      const guide = this.add.text(sx, sy, label, {
        fontFamily: 'Rajdhani, Inter, sans-serif', fontSize: '16px', color: '#9fd8ff',
        backgroundColor: 'rgba(8,11,32,0.78)', padding: { x: 6, y: 3 },
      }).setOrigin(0.5);
      this.decorations.add(guide);
    }

    for (let i = 0; i < 24; i++) {
      const mote = this.add.circle((i * 149 + 60) % 3500, 150 + (i * 71) % 390, 1 + i % 2, KIT.glow, 0.24)
        .setDepth(-14)
        .setData({ drift: 4 + i % 5, homeY: 150 + (i * 71) % 390 });
      this.ambientMotes.push(mote);
      this.decorations.add(mote);
    }
  }

  setupPhysics(): void {
    this.physics.world.setBounds(0, 0, 3500, 800, true, true, true, false);

    // Player collisions
    this.physics.add.collider(this.player, this.groundLayer);

    // Enemy collisions
    this.enemies.forEach(enemy => {
      this.physics.add.collider(enemy, this.groundLayer);
    });

    // Phase 14: wire the collapsing span once the platforms exist.
    this.setupCollapsingSpan();
    this.setupOptionalObjectives();
  }

  protected override setupCustomCollisions(): void {
    super.setupCustomCollisions();

    // Enemy bullets hit ground
    this.physics.add.collider(this.playerBullets, this.groundLayer, (bullet: any) => {
      bullet.destroy();
    });

    this.physics.add.collider(this.enemyBullets, this.groundLayer, (bullet: any) => {
      bullet.destroy();
    });
  }

  protected override onEnemyKilled(enemy: any): void {
    this.addScore(100);
  }

  protected override onLevelComplete(): void {
    this.scene.launch('VictoryUIScene', { currentLevelKey: this.scene.key });
  }
}