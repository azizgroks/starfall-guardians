/**
 * Progression - run state and persistent save data for the platformer.
 * Tracks combo counter, coins, checkpoint, deaths, and best scores/times.
 */

import { storage } from './storage';
import type { ActionBindings, GamepadBindings } from './InputManager';

export interface UpgradeInfo {
  id: string;
  name: string;
  description: string;
  maxLevel: number;
  costPerLevel: number[];
}

export type Difficulty = 'easy' | 'normal' | 'hard';

export type Grade = 'S' | 'A' | 'B' | 'C';

export interface SaveData {
  version: 3;
  bestScore: Record<string, number>;
  bestTime: Record<string, number>;
  bestGrade: Record<string, Grade>;
  totalCoins: number;
  relics: Record<string, number>;
  deaths: number;
  upgrades: Record<string, number>;
  difficulty: Difficulty;
  completedLevels: Record<string, boolean>;
  sidegrades: SidegradeState;
  lore: Record<string, boolean>;
  keyboardBindings: Partial<ActionBindings>;
  gamepadBindings: Partial<GamepadBindings>;
}

export interface MissionObjectiveResult {
  id: string;
  label: string;
  detail: string;
  current: number;
  target: number;
  status: 'active' | 'complete' | 'failed';
  reward: string;
  rewardId?: string;
  sidegradeId?: string;
  newlyUnlocked?: boolean;
}

export interface MissionStats {
  timeMs: number;
  damageTaken: number;
  variety: number;
  actions: string[];
  objectives?: MissionObjectiveResult[];
}

export interface RankMeasure {
  id: 'time' | 'damage' | 'variety';
  points: number;
  maxPoints: number;
  requirement: string;
}

export interface MissionResult {
  grade: Grade;
  score: number;
  measures: RankMeasure[];
}

export interface RetrySnapshot {
  livesLeft: number;
  deaths: number;
  score: number;
  coins: number;
  relicsThisLevel: number;
  levelStartTime: number;
  missionTimeMs: number;
  damageTaken: number;
  combatActions: string[];
  checkpoint: { x: number; y: number } | null;
}

type SaveDataV1 = Omit<SaveData, 'version' | 'completedLevels'> & { version: 1 };

type SaveDataV2 = Omit<SaveData, 'version' | 'keyboardBindings' | 'gamepadBindings'> & {
  version: 2;
  keyboardBindings?: Partial<ActionBindings>;
  gamepadBindings?: Partial<GamepadBindings>;
};

export const DIFFICULTY: Record<Difficulty, { enemyHp: number; enemyDamage: number; tyrantCooldown: number; telegraph: number }> = {
  easy: { enemyHp: 0.75, enemyDamage: 0.75, tyrantCooldown: 1.25, telegraph: 1.25 },
  normal: { enemyHp: 1, enemyDamage: 1, tyrantCooldown: 1, telegraph: 1 },
  hard: { enemyHp: 1.5, enemyDamage: 1.35, tyrantCooldown: 0.8, telegraph: 0.85 },
};

export const UPGRADES: Record<string, UpgradeInfo> = {
  maxHP: {
    id: 'maxHP',
    name: 'MAX HP',
    description: '+20 max HP per level',
    maxLevel: 3,
    costPerLevel: [30, 60, 100],
  },
  damage: {
    id: 'damage',
    name: 'DAMAGE',
    description: '+15% hero damage per level',
    maxLevel: 3,
    costPerLevel: [40, 80, 120],
  },
  cooldown: {
    id: 'cooldown',
    name: 'COOLDOWN',
    description: '-20% special cooldown per level',
    maxLevel: 3,
    costPerLevel: [35, 70, 110],
  },
  energy: {
    id: 'energy',
    name: 'ENERGY',
    description: '+25 max energy per level',
    maxLevel: 3,
    costPerLevel: [25, 50, 90],
  },
  doubleJump: {
    id: 'doubleJump',
    name: 'DOUBLE JUMP',
    description: 'Unlock double jump ability',
    maxLevel: 1,
    costPerLevel: [150],
  },
};

// ===========================================================================
// Sidegrade nodes (Phase 16 pilot): tradeoff modules, one branch choice each.
// Owned nodes persist in the save; only a limited number may be equipped.
// ===========================================================================

export interface SidegradeVariant {
  id: string;
  name: string;
  description: string;
}

export interface SidegradeNode {
  id: string;
  name: string;
  description: string;
  cost: number;
  /** Deterministic, always-visible unlock requirement (null = none). */
  prereq: { levelKey: string; text: string } | null;
  /** Exactly one variant may be active per node; variants exclude each other. */
  variants: [SidegradeVariant, SidegradeVariant];
}

export const SIDEGRADE_NODES: Record<string, SidegradeNode> = {
  aegis: {
    id: 'aegis',
    name: 'AEGIS PROTOCOL',
    description: 'After taking a hit: short retaliation window boosts damage, but post-hit invulnerability drops 900ms to 600ms.',
    cost: 60,
    prereq: null,
    variants: [
      { id: 'wide', name: 'WIDE WINDOW', description: 'Window 3.6s, damage x1.25' },
      { id: 'launch', name: 'COUNTER LAUNCH', description: 'Window 1.5s, damage x1.60, knockback x1.6' },
    ],
  },
  tempo: {
    id: 'tempo',
    name: 'TEMPO CORE',
    description: 'Special cooldown x0.8, but max HP x0.85. Choose speed or deeper cooldown cuts.',
    cost: 50,
    prereq: null,
    variants: [
      { id: 'fleet', name: 'FLEET FRAME', description: 'Walk speed x1.25' },
      { id: 'cycle', name: 'QUICK CYCLE', description: 'Special cooldown x0.6 total' },
    ],
  },
  titan: {
    id: 'titan',
    name: 'TITAN RIG',
    description: 'Incoming damage cut, but jump power lowered and the aerial attack-extension is disabled.',
    cost: 70,
    prereq: { levelKey: 'Level1Scene', text: 'CLEAR RUINED CITY' },
    variants: [
      { id: 'bulwark', name: 'BULWARK PLATE', description: 'Incoming x0.65, jump x0.80' },
      { id: 'plate', name: 'LIGHT PLATE', description: 'Incoming x0.80, jump x0.92' },
    ],
  },
};

export const MAX_EQUIPPED_SIDEGRADES = 2;

export interface SidegradeState {
  owned: Record<string, boolean>;
  equipped: Record<string, string>;
}

const SAVE_KEY = 'starfall.save.v2';
const LEGACY_SAVE_KEY = 'starfall.save.v1';

export class Progression {
  public combo = 0;
  public comboTimer = 0;
  public coins = 0;
  public checkpoint: { x: number; y: number } | null = null;
  public deaths = 0;
  public livesLeft = 3;
  public levelStartTime = 0;
  public score = 0;
  public relicsThisLevel = 0;
  public missionTimeMs = 0;
  public damageTaken = 0;

  private readonly combatActions = new Set<string>();
  private completedMissionStats: MissionStats | null = null;
  private missionObjectives: MissionObjectiveResult[] = [];
  private initialObjectives: MissionObjectiveResult[] = [];
  private checkpointObjectives: MissionObjectiveResult[] = [];
  private saveData: SaveData;

  constructor() {
    this.saveData = Progression.load();
  }

  private static copyObjectives(objectives: MissionObjectiveResult[]): MissionObjectiveResult[] {
    return objectives.map(objective => ({ ...objective }));
  }

  /** Drops unknown/illegal sidegrade entries so a save always restores deterministically. */
  private static normalizeSidegrades(value: unknown): SidegradeState {
    const state: SidegradeState = { owned: {}, equipped: {} };
    if (!value || typeof value !== 'object') return state;

    const raw = value as Partial<SidegradeState>;
    if (raw.owned && typeof raw.owned === 'object') {
      for (const id of Object.keys(raw.owned)) {
        if (SIDEGRADE_NODES[id] && raw.owned[id]) state.owned[id] = true;
      }
    }
    if (raw.equipped && typeof raw.equipped === 'object') {
      for (const [id, variantId] of Object.entries(raw.equipped)) {
        const node = SIDEGRADE_NODES[id];
        if (node && state.owned[id] && node.variants.some((v) => v.id === variantId)) {
          state.equipped[id] = variantId;
        }
      }
    }
    // Enforce the equip cap deterministically (insertion order, highest first).
    const overflow = Object.keys(state.equipped).slice(MAX_EQUIPPED_SIDEGRADES);
    for (const id of overflow) {
      delete state.equipped[id];
    }
    return state;
  }

  private static normalizeLore(value: unknown): Record<string, boolean> {
    if (!value || typeof value !== 'object') return {};
    return Object.fromEntries(
      Object.entries(value).filter(([, unlocked]) => unlocked === true),
    );
  }

  static load(): SaveData {
    const raw = storage.get(SAVE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as SaveData | SaveDataV2;
        if (parsed.version === 3) {
          return {
            ...parsed,
            completedLevels: parsed.completedLevels ?? {},
            sidegrades: Progression.normalizeSidegrades(parsed.sidegrades),
            lore: Progression.normalizeLore(parsed.lore),
          };
        }
        if (parsed.version === 2) {
          const migrated: SaveData = {
            ...parsed,
            version: 3,
            keyboardBindings: parsed.keyboardBindings ?? {},
            gamepadBindings: parsed.gamepadBindings ?? {},
            completedLevels: parsed.completedLevels ?? {},
            sidegrades: Progression.normalizeSidegrades(parsed.sidegrades),
            lore: Progression.normalizeLore(parsed.lore),
          };
          Progression.save(migrated);
          return migrated;
        }
      } catch {
        // Try a legacy save before returning defaults.
      }
    }

    const legacyRaw = storage.get(LEGACY_SAVE_KEY);
    if (legacyRaw) {
      try {
        const parsed = JSON.parse(legacyRaw) as SaveDataV1;
        if (parsed.version === 1) {
          const completedLevels: Record<string, boolean> = {};
          for (const [levelKey, time] of Object.entries(parsed.bestTime)) {
            if (time > 0) completedLevels[levelKey] = true;
          }
          const migrated: SaveData = {
            ...parsed,
            version: 3,
            keyboardBindings: {},
            gamepadBindings: {},
            completedLevels,
            sidegrades: Progression.normalizeSidegrades(undefined),
            lore: Progression.normalizeLore(parsed.lore),
          };
          Progression.save(migrated);
          return migrated;
        }
      } catch {
        // Ignore malformed saves and return defaults.
      }
    }

    return {
      version: 3,
      bestScore: {},
      bestTime: {},
      bestGrade: {},
      totalCoins: 0,
      relics: {},
      deaths: 0,
      upgrades: {},
      difficulty: 'normal',
      completedLevels: {},
      sidegrades: { owned: {}, equipped: {} },
      lore: {},
      keyboardBindings: {},
      gamepadBindings: {},
    };
  }

  static save(data: SaveData): void {
    storage.set(SAVE_KEY, JSON.stringify(data));
  }

  save(): void {
    Progression.save(this.saveData);
  }

  getMultiplier(): number {
    return Math.min(1 + Math.floor(this.combo / 5), 8);
  }

  getMissionResult(stats: MissionStats): MissionResult {
    const seconds = stats.timeMs / 1000;
    const timePoints = seconds <= 120 ? 40 : seconds <= 180 ? 30 : seconds <= 300 ? 20 : 10;
    const damagePoints = stats.damageTaken === 0 ? 40 : stats.damageTaken <= 50 ? 30 : stats.damageTaken <= 100 ? 20 : 10;
    const varietyPoints = stats.variety >= 6 ? 20 : stats.variety >= 4 ? 15 : stats.variety >= 2 ? 10 : 5;
    const score = timePoints + damagePoints + varietyPoints;
    return {
      grade: score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 55 ? 'B' : 'C',
      score,
      measures: [
        { id: 'time', points: timePoints, maxPoints: 40, requirement: '≤2:00 40 · ≤3:00 30 · ≤5:00 20 · otherwise 10' },
        { id: 'damage', points: damagePoints, maxPoints: 40, requirement: '0 HP 40 · ≤50 HP 30 · ≤100 HP 20 · otherwise 10' },
        { id: 'variety', points: varietyPoints, maxPoints: 20, requirement: '6 actions 20 · 4 actions 15 · 2 actions 10 · otherwise 5' },
      ],
    };
  }

  getGradeFor(timeMs: number, deaths: number): Grade {
    const seconds = timeMs / 1000;
    if (seconds < 120 && deaths === 0) return 'S';
    if (seconds < 180 && deaths <= 1) return 'A';
    if (seconds < 300) return 'B';
    return 'C';
  }

  advanceMissionTime(delta: number): void {
    if (!this.completedMissionStats && Number.isFinite(delta) && delta > 0) {
      this.missionTimeMs += delta;
    }
  }

  recordDamage(amount: number): void {
    if (!this.completedMissionStats && Number.isFinite(amount) && amount > 0) {
      this.damageTaken += amount;
    }
  }

  recordCombatAction(action: string): void {
    if (!this.completedMissionStats && action) this.combatActions.add(action);
  }

  setMissionObjectives(objectives: MissionObjectiveResult[]): void {
    if (this.completedMissionStats) return;
    this.missionObjectives = Progression.copyObjectives(objectives);
    if (this.initialObjectives.length === 0) {
      this.initialObjectives = Progression.copyObjectives(objectives);
    }
  }

  restoreMissionObjectives(): MissionObjectiveResult[] {
    const source = this.checkpoint ? this.checkpointObjectives : this.initialObjectives;
    this.missionObjectives = Progression.copyObjectives(source);
    return Progression.copyObjectives(source);
  }

  getMissionStats(): MissionStats {
    if (this.completedMissionStats) {
      return {
        ...this.completedMissionStats,
        actions: [...this.completedMissionStats.actions],
        objectives: this.completedMissionStats.objectives
          ? Progression.copyObjectives(this.completedMissionStats.objectives)
          : undefined,
      };
    }
    return {
      timeMs: Math.round(this.missionTimeMs),
      damageTaken: this.damageTaken,
      variety: this.combatActions.size,
      actions: [...this.combatActions].sort(),
      objectives: this.missionObjectives.length > 0
        ? Progression.copyObjectives(this.missionObjectives)
        : undefined,
    };
  }

  completeMission(): MissionStats {
    if (!this.completedMissionStats) this.completedMissionStats = this.getMissionStats();
    return this.getMissionStats();
  }

  onKill(): void {
    this.combo++;
    this.comboTimer = 3000;
    this.score += 100 * this.getMultiplier();
  }

  onHurt(): void {
    this.combo = 0;
  }

  addCoins(n: number): void {
    this.coins += n;
  }

  setCheckpoint(x: number, y: number): void {
    this.checkpoint = { x, y };
    this.checkpointObjectives = Progression.copyObjectives(this.missionObjectives);
  }

  createRetrySnapshot(): RetrySnapshot {
    return {
      livesLeft: this.livesLeft,
      deaths: this.deaths,
      score: this.score,
      coins: this.coins,
      relicsThisLevel: this.relicsThisLevel,
      levelStartTime: this.levelStartTime,
      missionTimeMs: this.missionTimeMs,
      damageTaken: this.damageTaken,
      combatActions: [...this.combatActions].sort(),
      checkpoint: this.checkpoint ? { ...this.checkpoint } : null,
    };
  }

  restoreRetrySnapshot(snapshot: RetrySnapshot): void {
    this.livesLeft = snapshot.livesLeft;
    this.deaths = snapshot.deaths;
    this.score = snapshot.score;
    this.coins = snapshot.coins;
    this.relicsThisLevel = snapshot.relicsThisLevel;
    this.levelStartTime = snapshot.levelStartTime;
    this.missionTimeMs = snapshot.missionTimeMs;
    this.damageTaken = snapshot.damageTaken;
    this.combatActions.clear();
    for (const action of snapshot.combatActions) this.combatActions.add(action);
    this.completedMissionStats = null;
    this.combo = 0;
    this.comboTimer = 0;
    this.checkpoint = snapshot.checkpoint ? { ...snapshot.checkpoint } : null;
  }

  recordLevelComplete(levelKey: string, timeMs: number, stats?: MissionStats): void {
    const currentBest = this.saveData.bestScore[levelKey] ?? 0;
    if (this.score > currentBest) {
      this.saveData.bestScore[levelKey] = this.score;
    }

    const currentBestTime = this.saveData.bestTime[levelKey] ?? Infinity;
    if (timeMs < currentBestTime) {
      this.saveData.bestTime[levelKey] = timeMs;
    }

    const resultStats = stats ?? { ...this.getMissionStats(), timeMs };
    const grade = this.getMissionResult(resultStats).grade;
    const currentBestGrade = this.saveData.bestGrade[levelKey];
    if (!currentBestGrade || this.isGradeBetter(grade, currentBestGrade)) {
      this.saveData.bestGrade[levelKey] = grade;
    }

    this.saveData.totalCoins += this.coins;
    this.saveData.deaths += this.deaths;
    this.saveData.completedLevels[levelKey] = true;
    this.unlockObjectiveRewards(resultStats);
    this.save();
  }

  private unlockObjectiveRewards(stats: MissionStats): void {
    for (const objective of stats.objectives ?? []) {
      objective.newlyUnlocked = false;
      if (objective.status !== 'complete') continue;
      if (objective.sidegradeId && SIDEGRADE_NODES[objective.sidegradeId]) {
        if (!this.saveData.sidegrades.owned[objective.sidegradeId]) {
          this.saveData.sidegrades.owned[objective.sidegradeId] = true;
          objective.newlyUnlocked = true;
        }
      } else if (objective.rewardId && !this.saveData.lore[objective.rewardId]) {
        this.saveData.lore[objective.rewardId] = true;
        objective.newlyUnlocked = true;
      }
      const completed = this.completedMissionStats?.objectives?.find(item => item.id === objective.id);
      if (completed) completed.newlyUnlocked = objective.newlyUnlocked;
    }
  }

  private isGradeBetter(newGrade: 'S' | 'A' | 'B' | 'C', current: 'S' | 'A' | 'B' | 'C'): boolean {
    const order: { S: 1; A: 2; B: 3; C: 4 } = { S: 1, A: 2, B: 3, C: 4 };
    return order[newGrade] < order[current];
  }

  getBest(levelKey: string): { score: number; time: number; grade: string } {
    return {
      score: this.saveData.bestScore[levelKey] ?? 0,
      time: this.saveData.bestTime[levelKey] ?? 0,
      grade: this.saveData.bestGrade[levelKey] ?? 'C',
    };
  }

  startLevel(): void {
    this.combo = 0;
    this.coins = 0;
    this.checkpoint = null;
    this.deaths = 0;
    this.livesLeft = 3;
    this.levelStartTime = Date.now();
    this.score = 0;
    this.relicsThisLevel = 0;
    this.missionTimeMs = 0;
    this.damageTaken = 0;
    this.combatActions.clear();
    this.completedMissionStats = null;
    this.comboTimer = 0;
    this.missionObjectives = [];
    this.initialObjectives = [];
    this.checkpointObjectives = [];
  }

  static getDifficulty(): Difficulty {
    try {
      const data = Progression.load();
      return data.difficulty ?? 'normal';
    } catch {
      return 'normal';
    }
  }

  static setDifficulty(d: Difficulty): void {
    try {
      const data = Progression.load();
      data.difficulty = d;
      Progression.save(data);
    } catch {
      // ignore errors
    }
  }

  // =========================================================================
  // Input bindings (Phase 27): persisted inside the v3 save so remapped
  // controls survive reloads and the existing migration path.
  // =========================================================================

  static getKeyboardBindings(): Partial<ActionBindings> {
    try {
      return Progression.load().keyboardBindings ?? {};
    } catch {
      return {};
    }
  }

  static setKeyboardBindings(bindings: Partial<ActionBindings>): void {
    try {
      const data = Progression.load();
      data.keyboardBindings = bindings;
      Progression.save(data);
    } catch {
      // Storage unavailable; bindings stay session-only.
    }
  }

  static getGamepadBindings(): Partial<GamepadBindings> {
    try {
      return Progression.load().gamepadBindings ?? {};
    } catch {
      return {};
    }
  }

  static setGamepadBindings(bindings: Partial<GamepadBindings>): void {
    try {
      const data = Progression.load();
      data.gamepadBindings = bindings;
      Progression.save(data);
    } catch {
      // Storage unavailable; bindings stay session-only.
    }
  }

  getDifficulty(): Difficulty {
    try {
      return this.saveData.difficulty ?? 'normal';
    } catch {
      return 'normal';
    }
  }

  recordRelics(levelKey: string): void {
    const existing = this.saveData.relics[levelKey] ?? 0;
    if (this.relicsThisLevel > existing) {
      this.saveData.relics[levelKey] = this.relicsThisLevel;
      this.save();
    }
  }

  updateComboTimer(delta: number): void {
    if (this.comboTimer > 0) {
      this.comboTimer -= delta;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
      }
    }
  }

  getUpgradeLevel(id: string): number {
    return this.saveData.upgrades[id] ?? 0;
  }

  buyUpgrade(id: string): boolean {
    const info = UPGRADES[id];
    if (!info) return false;

    const currentLevel = this.getUpgradeLevel(id);
    if (currentLevel >= info.maxLevel) return false;

    const cost = info.costPerLevel[currentLevel];
    if (this.saveData.totalCoins < cost) return false;

    this.saveData.totalCoins -= cost;
    this.saveData.upgrades[id] = currentLevel + 1;
    this.save();
    return true;
  }

  // =========================================================================
  // SIDEGRADES (Phase 16): buy once, equip with a branch choice, cap of 2.
  // =========================================================================

  /** Equipped loadout as nodeId -> variantId, read-only copy. */
  static getEquippedLoadout(data: SaveData = Progression.load()): Record<string, string> {
    return { ...data.sidegrades.equipped };
  }

  getSidegradeState(): SidegradeState {
    return {
      owned: { ...this.saveData.sidegrades.owned },
      equipped: { ...this.saveData.sidegrades.equipped },
    };
  }

  getEquippedSidegradeCount(): number {
    return Object.keys(this.saveData.sidegrades.equipped).length;
  }

  isSidegradePrereqMet(id: string): boolean {
    const node = SIDEGRADE_NODES[id];
    if (!node || !node.prereq) return true;
    return this.saveData.completedLevels[node.prereq.levelKey] === true;
  }

  canBuySidegrade(id: string): { ok: boolean; reason: 'unknown' | 'owned' | 'prereq' | 'coins' } {
    const node = SIDEGRADE_NODES[id];
    if (!node) return { ok: false, reason: 'unknown' };
    if (this.saveData.sidegrades.owned[id]) return { ok: false, reason: 'owned' };
    if (!this.isSidegradePrereqMet(id)) return { ok: false, reason: 'prereq' };
    if (this.saveData.totalCoins < node.cost) return { ok: false, reason: 'coins' };
    return { ok: true, reason: 'unknown' };
  }

  buySidegrade(id: string): boolean {
    if (!this.canBuySidegrade(id).ok) return false;

    const node = SIDEGRADE_NODES[id];
    this.saveData.totalCoins -= node.cost;
    this.saveData.sidegrades.owned[id] = true;
    this.save();
    return true;
  }

  canEquipSidegrade(
    id: string,
    variantId: string,
  ): { ok: boolean; reason: 'unknown' | 'notOwned' | 'badVariant' | 'capacity' } {
    const node = SIDEGRADE_NODES[id];
    if (!node) return { ok: false, reason: 'unknown' };
    if (!this.saveData.sidegrades.owned[id]) return { ok: false, reason: 'notOwned' };
    if (!node.variants.some((v) => v.id === variantId)) return { ok: false, reason: 'badVariant' };

    const equipped = this.saveData.sidegrades.equipped;
    const isSameNodeActive = equipped[id] !== undefined;
    if (!isSameNodeActive && this.getEquippedSidegradeCount() >= MAX_EQUIPPED_SIDEGRADES) {
      return { ok: false, reason: 'capacity' };
    }
    return { ok: true, reason: 'unknown' };
  }

  /** Equip, switch variant, or toggle off if the variant is already active. */
  equipSidegrade(id: string, variantId: string): boolean {
    if (!this.canEquipSidegrade(id, variantId).ok) return false;

    const equipped = this.saveData.sidegrades.equipped;
    if (equipped[id] === variantId) {
      delete equipped[id];
    } else {
      equipped[id] = variantId;
    }
    this.save();
    return true;
  }

  unequipSidegrade(id: string): void {
    delete this.saveData.sidegrades.equipped[id];
    this.save();
  }
}