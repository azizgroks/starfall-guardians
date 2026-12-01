/**
 * AudioSynth - Original procedural score, combat/UI cues, and ambience.
 * No recordings or external audio files are used.
 */

type WaveType = 'sine' | 'square' | 'sawtooth' | 'triangle';
export type CombatFeedbackKind = 'light' | 'heavy' | 'block' | 'kill' | 'playerDamage';
export type AudioActivity = 'combat' | 'ui' | 'ambience';

export class AudioSynth {
  public ctx: AudioContext | null = null;
  public muted: boolean = false;
  private unlocked: boolean = false;
  private resumePromise: Promise<void> | null = null;
  private activityListeners = new Set<(activity: AudioActivity) => void>();

  private masterGain!: GainNode;
  private compressor!: DynamicsCompressorNode;

  private sfxGain!: GainNode;
  private musicGain!: GainNode;

  // Reused white noise buffer (1 second). The buffer is shared, but every
  // noise() call creates a FRESH AudioBufferSourceNode — a source can only
  // be started once, so reusing one node across calls throws at runtime.
  private noiseBuffer: AudioBuffer | null = null;

  // One-time unlock listener
  private unlockListener?: () => void;

  constructor() {
    this.createUnlockListener();
  }

  private createUnlockListener(): void {
    if (this.unlockListener) return;

    const unlock = () => {
      if (this.unlocked) return;
      void this.resume().then(() => {
        this.removeUnlockListener();
      }).catch(() => {
        // Keep both listeners installed so a later gesture can retry.
      });
    };

    this.unlockListener = unlock;
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
  }

  private removeUnlockListener(): void {
    if (!this.unlockListener) return;
    window.removeEventListener('pointerdown', this.unlockListener);
    window.removeEventListener('keydown', this.unlockListener);
    this.unlockListener = undefined;
  }

  private createMasterBus(): void {
    if (!this.ctx || this.masterGain) return;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.6;

    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.01;
    this.compressor.release.value = 0.05;

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.75;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.3;

    this.sfxGain.connect(this.masterGain);
    this.musicGain.connect(this.masterGain);
    this.masterGain.connect(this.compressor);
    this.compressor.connect(this.ctx.destination);
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;

    const length = this.ctx.sampleRate * 1; // 1 second buffer
    this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);

    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  private ensureContext(): boolean {
    if (this.muted || !this.ctx || !this.unlocked) return false;
    return true;
  }

  private ensureGainNode(type: 'sfx' | 'music'): GainNode | null {
    if (!this.ensureContext()) return null;
    return type === 'sfx' ? this.sfxGain : this.musicGain;
  }

  onActivity(listener: (activity: AudioActivity) => void): () => void {
    this.activityListeners.add(listener);
    return () => this.activityListeners.delete(listener);
  }

  private emitActivity(activity: AudioActivity): void {
    for (const listener of this.activityListeners) listener(activity);
  }

  // ==========================================================================
  // BASIC OSCILLATOR HELPERS
  // ==========================================================================

  private tone(
    type: WaveType,
    f0: number,
    f1: number,
    attack: number,
    decay: number,
    gain: number,
    delay: number = 0,
  ): void {
    if (!this.ensureContext()) return;

    const ctx = this.ctx!;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    const targetGain = this.ensureGainNode('sfx');

    osc.type = type;
    osc.frequency.setValueAtTime(f0, start);
    if (f1 !== f0) {
      osc.frequency.exponentialRampToValueAtTime(f1, start + decay);
    }

    gainNode.gain.setValueAtTime(0, start);
    gainNode.gain.linearRampToValueAtTime(gain, start + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.001, start + attack + decay);

    if (targetGain) {
      gainNode.connect(targetGain);
    } else {
      gainNode.connect(this.masterGain);
    }

    osc.connect(gainNode);
    osc.onended = () => {
      osc.disconnect();
      gainNode.disconnect();
    };
    osc.start(start);
    osc.stop(start + attack + decay + 0.02);
  }

  private noise(
    dur: number,
    filterType: BiquadFilterType,
    f0: number,
    f1: number,
    level: number = 0.7,
  ): void {
    if (!this.ensureContext()) return;
    if (!this.noiseBuffer) return;

    const ctx = this.ctx!;
    const now = ctx.currentTime;

    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(level, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) {
      filter.frequency.exponentialRampToValueAtTime(f1, now + dur);
    }

    source.connect(gain);
    gain.connect(filter);
    filter.connect(this.ensureGainNode('sfx') ?? this.masterGain);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      filter.disconnect();
    };

    source.start(now, Math.random() * Math.max(0, 1 - dur), dur);
  }

  // ==========================================================================
  // SFX RECIPES
  // ==========================================================================

  playCombatFeedback(kind: CombatFeedbackKind, intensity: number = 1): void {
    if (!this.ensureContext()) return;
    const level = Math.min(1, Math.max(0.25, intensity));
    this.emitActivity('combat');

    switch (kind) {
      case 'light':
        this.noise(0.065, 'lowpass', 2600, 300, 0.28 * level);
        this.tone('triangle', 190, 90, 0.003, 0.065, 0.3 * level);
        break;
      case 'heavy':
        this.noise(0.18, 'lowpass', 2200, 100, 0.5 * level);
        this.tone('sine', 130, 42, 0.005, 0.2, 0.48 * level);
        break;
      case 'block':
        this.noise(0.09, 'highpass', 1800, 5200, 0.25 * level);
        this.tone('square', 740, 390, 0.002, 0.11, 0.2 * level);
        break;
      case 'kill':
        this.noise(0.13, 'bandpass', 900, 180, 0.3 * level);
        this.tone('triangle', 260, 620, 0.004, 0.16, 0.3 * level);
        break;
      case 'playerDamage':
        this.noise(0.14, 'lowpass', 1600, 160, 0.38 * level);
        this.tone('sawtooth', 220, 75, 0.004, 0.17, 0.36 * level);
        break;
    }
  }

  punch(): void {
    this.playCombatFeedback('light');
  }

  laser(): void {
    if (!this.ensureContext()) return;
    this.emitActivity('combat');
    this.tone('sawtooth', 1200, 200, 0.005, 0.08, 0.3);
  }

  explosion(): void {
    if (!this.ensureContext()) return;
    this.emitActivity('combat');
    this.noise(0.3, 'lowpass', 3000, 100, 0.6);
    this.tone('sine', 120, 30, 0.01, 0.25, 0.5);
  }

  coin(combo: number = 0): void {
    if (!this.ensureContext()) return;
    const freq = 700 * Math.pow(2, combo / 12);
    this.tone('square', freq, freq, 0.005, 0.08, 0.3);
  }

  jump(): void {
    if (!this.ensureContext()) return;
    this.tone('square', 300, 600, 0.005, 0.12, 0.35);
  }

  land(): void {
    if (!this.ensureContext()) return;
    this.noise(0.055, 'lowpass', 700, 120, 0.18);
  }

  hurt(): void {
    this.playCombatFeedback('playerDamage');
  }

  roar(): void {
    if (!this.ensureContext()) return;
    this.emitActivity('combat');
    this.tone('sawtooth', 110, 60, 0.02, 1.18, 0.5);
    this.noise(1.2, 'lowpass', 3000, 100, 0.55);
  }

  uiClick(): void {
    if (!this.ensureContext()) return;
    this.emitActivity('ui');
    this.tone('sine', 800, 800, 0.002, 0.048, 0.2);
  }

  checkpoint(): void {
    if (!this.ensureContext()) return;
    this.emitActivity('ui');
    this.tone('sine', 880, 880, 0.005, 0.1, 0.22);
    this.tone('sine', 1175, 1175, 0.005, 0.12, 0.22, 0.09);
  }

  ambience(): void {
    if (!this.ensureContext()) return;
    this.emitActivity('ambience');
    this.noise(0.7, 'bandpass', 500, 900, 0.035);
    this.tone('sine', 96, 104, 0.18, 0.65, 0.04);
  }

  // ==========================================================================
  // MUTE CONTROL
  // ==========================================================================

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.sfxGain) this.sfxGain.gain.value = muted ? 0 : 0.75;
    if (this.musicGain) this.musicGain.gain.value = muted ? 0 : 0.3;
  }

  // ==========================================================================
  // AUDIOCONTEXT LIFECYCLE
  // ==========================================================================

  init(): void {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  resume(): Promise<void> {
    if (this.resumePromise) return this.resumePromise;
    if (this.unlocked && this.ctx?.state === 'running') return Promise.resolve();

    this.init();
    const ctx = this.ctx;
    if (!ctx) return Promise.resolve();

    this.resumePromise = ctx.resume().then(() => {
      this.unlocked = true;
      this.createMasterBus();
      if (!this.noiseBuffer) this.createNoiseBuffer();
      this.setMuted(this.muted);
    }).finally(() => {
      this.resumePromise = null;
    });
    return this.resumePromise;
  }

  suspend(): Promise<void> {
    if (!this.ctx || this.ctx.state !== 'running') return Promise.resolve();
    return this.ctx.suspend();
  }

  /** Bus for music (null until the context is unlocked and the bus exists). */
  getMusicBus(): GainNode | null {
    return this.musicGain ?? null;
  }

  getNoiseBuffer(): AudioBuffer | null {
    return this.noiseBuffer;
  }

  /** Master bus (null until the context is unlocked and the bus exists). */
  getMasterBus(): GainNode | null {
    return this.masterGain ?? null;
  }

  destroy(): void {
    this.removeUnlockListener();
    this.activityListeners.clear();
    if (this.masterGain) this.masterGain.disconnect();
    if (this.compressor) this.compressor.disconnect();
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
    this.noiseBuffer = null;
    this.unlocked = false;
  }
}