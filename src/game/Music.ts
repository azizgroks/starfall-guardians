/**
 * Original STARFALL GUARDIANS score. One fixed-tempo transport schedules
 * 16-step bars; layer changes crossfade only on the following bar boundary.
 */

import type { AudioSynth } from './AudioSynth';

type Step = string;
type MusicLayer = 'explore' | 'combat' | 'boss';
type Voice = 'lead' | 'bass' | 'hats';
type Pattern = Partial<Record<Voice, readonly Step[]>>;

const BPM = 96;
const STEPS_PER_BAR = 16;
const SCHEDULER_INTERVAL_MS = 25;
const LOOK_AHEAD_SECONDS = 0.1;
const CROSSFADE_SECONDS = 0.18;
const COMBAT_HOLD_MS = 4000;

const SCORE: Record<MusicLayer, Pattern> = {
  explore: {
    lead: [
      'D5', '.', '.', 'A5', '.', 'F5', '.', '.',
      'E5', '.', 'G5', '.', '.', 'A4', '.', '.',
    ],
    bass: [
      'D3', '.', '.', '.', 'A2', '.', '.', '.',
      'F3', '.', '.', '.', 'C3', '.', '.', '.',
    ],
    hats: [
      '.', '.', '.', '.', 'A5', '.', '.', '.',
      '.', '.', '.', '.', 'A5', '.', '.', '.',
    ],
  },
  combat: {
    lead: [
      'D5', '.', 'F5', 'G5', '.', 'A5', 'C6', '.',
      'G5', '.', 'F5', 'E5', '.', 'D5', 'A4', '.',
    ],
    bass: [
      'D3', '.', 'D3', '.', 'F3', '.', 'C3', '.',
      'D3', '.', 'A2', '.', 'C3', '.', 'A2', '.',
    ],
    hats: [
      'A5', '.', 'A5', 'A5', 'A5', '.', 'A5', 'A5',
      'A5', '.', 'A5', 'A5', 'A5', '.', 'A5', 'A5',
    ],
  },
  boss: {
    lead: [
      'D5', '.', '.', 'Ds5', '.', 'A5', '.', 'Gs5',
      'F5', '.', 'E5', '.', 'Ds5', '.', 'A4', '.',
    ],
    bass: [
      'D2', '.', '.', 'D3', '.', '.', 'Ds2', '.',
      'C3', '.', '.', 'A2', '.', 'Gs2', '.', '.',
    ],
    hats: [
      'A5', '.', 'A5', '.', 'A5', 'A5', '.', 'A5',
      'A5', '.', 'A5', '.', 'A5', 'A5', '.', 'A5',
    ],
  },
};

// A single additional phase voice, layered over the unchanged boss transport.
const BOSS_PHASE: Pattern = {
  lead: [
    'D6', '.', '.', '.', 'C6', '.', 'A5', '.',
    'Ds6', '.', '.', '.', 'D6', '.', 'Gs5', '.',
  ],
};

const NOTE_FREQUENCIES: Record<string, number> = {
  C2: 65.41, Cs2: 69.30, D2: 73.42, Ds2: 77.78, E2: 82.41, F2: 87.31, Fs2: 92.50, G2: 98.00, Gs2: 103.83, A2: 110.00, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, Ds3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Gs3: 207.65, A3: 220.00, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Ds4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Ds5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Gs5: 830.61, A5: 880.00, B5: 987.77,
  C6: 1046.50, Cs6: 1108.73, D6: 1174.66, Ds6: 1244.51, E6: 1318.51, F6: 1396.91, Fs6: 1479.98, G6: 1567.98, Gs6: 1661.22, A6: 1760.00, B6: 1975.53,
};

export class Music {
  private intervalId: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;
  private playing = false;
  private activeLayer: MusicLayer = 'explore';
  private requestedLayer: MusicLayer = 'explore';
  private bossPhase = false;
  private requestedBossPhase = false;
  private lastCombatAt = 0;
  private activeSources = new Set<AudioScheduledSourceNode>();
  private layerGains = new Map<MusicLayer, GainNode>();
  private removeActivityListener: () => void;

  private get ctx(): AudioContext | null {
    return this.synth.ctx;
  }

  private get musicBus(): GainNode | null {
    return this.synth.getMusicBus();
  }

  constructor(private synth: AudioSynth) {
    this.removeActivityListener = synth.onActivity(activity => {
      if (activity === 'combat') this.setCombat(true);
    });
  }

  private ensureLayerGains(): boolean {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus) return false;

    for (const layer of Object.keys(SCORE) as MusicLayer[]) {
      if (this.layerGains.has(layer)) continue;
      const gain = ctx.createGain();
      gain.gain.value = layer === this.activeLayer ? 1 : 0;
      gain.connect(bus);
      this.layerGains.set(layer, gain);
    }
    return true;
  }

  private trackSource(source: AudioScheduledSourceNode, nodes: AudioNode[]): void {
    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      source.disconnect();
      nodes.forEach(node => node.disconnect());
    };
  }

  private scheduleNote(
    frequency: number,
    duration: number,
    when: number,
    layer: MusicLayer,
    bass: boolean,
  ): void {
    const ctx = this.ctx;
    const bus = this.layerGains.get(layer);
    if (!ctx || !bus || frequency <= 0) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = bass ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(frequency, when);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(bass ? 0.22 : 0.16, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(when);
    osc.stop(when + duration + 0.01);
    this.trackSource(osc, [gain]);
  }

  private scheduleHat(when: number, layer: MusicLayer): void {
    const ctx = this.ctx;
    const bus = this.layerGains.get(layer);
    const buffer = this.synth.getNoiseBuffer();
    if (!ctx || !bus || !buffer) return;

    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = buffer;
    filter.type = 'highpass';
    filter.frequency.value = 7000;
    gain.gain.setValueAtTime(0.1, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.035);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    source.start(when, Math.random() * 0.9, 0.04);
    this.trackSource(source, [filter, gain]);
  }

  private schedulePattern(pattern: Pattern, step: number, when: number, layer: MusicLayer): void {
    const stepDuration = 60 / BPM / 4;
    for (const voice of ['lead', 'bass'] as const) {
      const note = pattern[voice]?.[step] ?? '.';
      if (note === '.') continue;
      const frequency = NOTE_FREQUENCIES[note] ?? 440;
      this.scheduleNote(frequency, stepDuration * (voice === 'bass' ? 2.5 : 1.5), when, layer, voice === 'bass');
    }
    if ((pattern.hats?.[step] ?? '.') !== '.') this.scheduleHat(when, layer);
  }

  private applyRequestedTransition(when: number): void {
    const previousLayer = this.activeLayer;
    this.activeLayer = this.requestedLayer;
    this.bossPhase = this.activeLayer === 'boss' && this.requestedBossPhase;
    if (previousLayer === this.activeLayer) return;

    for (const [layer, gain] of this.layerGains) {
      gain.gain.cancelScheduledValues(when);
      gain.gain.setValueAtTime(layer === previousLayer ? 1 : 0, when);
      gain.gain.linearRampToValueAtTime(layer === this.activeLayer ? 1 : 0, when + CROSSFADE_SECONDS);
    }
  }

  private schedulerCallback = (): void => {
    if (!this.playing || !this.ensureLayerGains()) return;
    const ctx = this.ctx!;
    const stepDuration = 60 / BPM / 4;

    // Skip missed steps without moving the audio-clock grid or bunching notes.
    if (this.nextStepTime < ctx.currentTime) {
      const missed = Math.floor((ctx.currentTime - this.nextStepTime) / stepDuration) + 1;
      this.nextStepTime += missed * stepDuration;
      this.stepIndex += missed;
    }

    while (this.nextStepTime < ctx.currentTime + LOOK_AHEAD_SECONDS) {
      const step = this.stepIndex % STEPS_PER_BAR;
      if (step === 0) {
        if (this.activeLayer === 'combat' && Date.now() - this.lastCombatAt > COMBAT_HOLD_MS) {
          this.requestedLayer = 'explore';
        }
        this.applyRequestedTransition(this.nextStepTime);
      }

      this.schedulePattern(SCORE[this.activeLayer], step, this.nextStepTime, this.activeLayer);
      if (this.activeLayer === 'boss' && this.bossPhase) {
        this.schedulePattern(BOSS_PHASE, step, this.nextStepTime, 'boss');
      }
      this.nextStepTime += stepDuration;
      this.stepIndex++;
    }
  };

  private startScheduler(): void {
    if (this.intervalId !== null) clearInterval(this.intervalId);
    this.playing = true;
    this.stepIndex = 0;
    this.nextStepTime = (this.ctx?.currentTime ?? 0) + 0.05;
    this.schedulerCallback();
    this.intervalId = window.setInterval(this.schedulerCallback, SCHEDULER_INTERVAL_MS);
  }

  startLevel(): void {
    this.requestedBossPhase = false;
    this.lastCombatAt = 0;
    this.requestedLayer = 'explore';
    if (this.playing) return;
    this.activeLayer = 'explore';
    this.bossPhase = false;
    this.startScheduler();
  }

  startBoss(): void {
    this.requestedBossPhase = false;
    this.requestedLayer = 'boss';
    if (this.playing) return;
    this.activeLayer = 'boss';
    this.bossPhase = false;
    this.startScheduler();
  }

  setCombat(active: boolean): void {
    if (!this.playing || this.requestedLayer === 'boss' || this.activeLayer === 'boss') return;
    if (active) this.lastCombatAt = Date.now();
    this.requestedLayer = active ? 'combat' : 'explore';
  }

  setBossPhase(phase: number): void {
    this.requestedBossPhase = phase > 1;
  }

  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.playing = false;
    this.requestedLayer = 'explore';
    this.requestedBossPhase = false;
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // A source may already have ended during scene shutdown.
      }
    }
    this.activeSources.clear();
    for (const gain of this.layerGains.values()) gain.disconnect();
    this.layerGains.clear();
  }

  setMuted(muted: boolean): void {
    const bus = this.musicBus;
    if (bus) bus.gain.value = muted ? 0 : 0.3;
  }

  destroy(): void {
    this.removeActivityListener();
    this.stop();
  }
}
