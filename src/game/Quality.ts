import { storage } from './storage';
import {
  applyGamepadCapture,
  applyKeyboardCapture,
  BINDINGS_CHANGED_EVENT,
  describeGamepadButton,
  describeKeyboardCode,
  GamepadMenuController,
  isBindableKey,
  mergeGamepadBindings,
  mergeKeyboardBindings,
  readGamepadSnapshot,
  ACTION_LABELS,
  type ActionBindings,
  type GameAction,
  type GamepadBindings,
  type InputDevice,
} from './InputManager';
import { Progression } from './Progression';

export type Quality = 'high' | 'medium' | 'low';

export interface FeedbackIntensity {
  shake: number;
  flash: number;
  particles: number;
}

const STORAGE_KEY = 'starfall.quality';
const SHAKE_STORAGE_KEY = 'starfall.shake.enabled';
const FEEDBACK_STORAGE_KEYS = {
  shake: 'starfall.feedback.shake',
  flash: 'starfall.feedback.flash',
  particles: 'starfall.feedback.particles',
} as const;
const DEFAULT_QUALITY: Quality = 'high';

export function getQuality(): Quality {
  const stored = storage.get(STORAGE_KEY);
  if (stored === 'high' || stored === 'medium' || stored === 'low') {
    return stored;
  }
  return DEFAULT_QUALITY;
}

export function setQuality(q: Quality): void {
  storage.set(STORAGE_KEY, q);
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function getShakeEnabled(): boolean {
  return !prefersReducedMotion() && storage.get(SHAKE_STORAGE_KEY) !== 'false';
}

export function setShakeEnabled(enabled: boolean): void {
  storage.set(SHAKE_STORAGE_KEY, String(enabled));
}

function clampScale(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function getStoredScale(key: string): number {
  const stored = storage.get(key);
  if (stored === null || stored === '') return 1;
  const value = Number(stored);
  return Number.isFinite(value) ? clampScale(value) : 1;
}

export function getFeedbackIntensity(): FeedbackIntensity {
  const reducedMotion = prefersReducedMotion();
  return {
    shake: getShakeEnabled() ? getStoredScale(FEEDBACK_STORAGE_KEYS.shake) : 0,
    flash: reducedMotion ? 0 : getStoredScale(FEEDBACK_STORAGE_KEYS.flash),
    particles: getStoredScale(FEEDBACK_STORAGE_KEYS.particles) * (reducedMotion ? 0.5 : 1),
  };
}

export function setFeedbackIntensity(intensity: Partial<FeedbackIntensity>): void {
  for (const key of ['shake', 'flash', 'particles'] as const) {
    const value = intensity[key];
    if (value !== undefined && Number.isFinite(value)) {
      storage.set(FEEDBACK_STORAGE_KEYS[key], String(clampScale(value)));
    }
  }
}

// ===========================================================================
// UI scale (Phase 27): HUD readability setting shared by every DOM overlay.
// ===========================================================================

const UI_SCALE_STORAGE_KEY = 'starfall.ui.scale';

/** Supported scales: corner-anchored, so every button stays reachable. */
export const UI_SCALES: number[] = [0.85, 1, 1.15, 1.3];

export function getUiScale(): number {
  const stored = storage.get(UI_SCALE_STORAGE_KEY);
  const value = stored === null ? Number.NaN : Number(stored);
  return UI_SCALES.includes(value) ? value : 1;
}

export function setUiScale(scale: number): void {
  if (UI_SCALES.includes(scale)) {
    storage.set(UI_SCALE_STORAGE_KEY, String(scale));
  }
}

// ===========================================================================
// Settings panel (Phase 27): one shared DOM UI for remapping, feedback
// intensity and UI scale. Bindings persist via Progression, feedback via the
// starfall.feedback.* keys — this panel adds no storage of its own.
// ===========================================================================

export interface SettingsPanelHandle {
  element: HTMLElement;
  isOpen(): boolean;
  isCapturing(): boolean;
  open(): void;
  close(): void;
  destroy(): void;
}

const SETTINGS_STYLE_ID = 'starfall-settings-style';

const SETTINGS_CSS = `
.starfall-settings { position: fixed; inset: 0; z-index: 2200; display: flex; align-items: center; justify-content: center; background: rgba(2, 6, 18, 0.82); color: #e2e8f0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.starfall-settings[hidden] { display: none; }
.starfall-settings__panel { width: min(560px, calc(100vw - 32px)); max-height: min(86vh, 760px); overflow-y: auto; padding: 20px 24px; border: 1px solid #426078; background: rgba(3, 10, 24, 0.97); }
.starfall-settings h3 { margin: 0 0 10px; font-size: 18px; letter-spacing: 3px; color: #67e8f9; }
.starfall-settings h4 { margin: 16px 0 6px; padding-bottom: 4px; font-size: 12px; letter-spacing: 2px; color: #94a3b8; border-bottom: 1px solid #24354f; }
.starfall-settings__row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 3px 0; font-size: 13px; }
.starfall-settings button { min-width: 96px; padding: 6px 12px; font: inherit; font-size: 13px; text-align: center; color: #e2e8f0; background: #16233f; border: 1px solid #426078; cursor: pointer; }
.starfall-settings button:hover { border-color: #67e8f9; }
.starfall-settings button:focus-visible, .starfall-settings button.gp-focus { outline: 2px solid #67e8f9; outline-offset: 1px; }
.starfall-settings button.capturing { border-color: #fbbf24; color: #fbbf24; }
.starfall-settings button.off { color: #94a3b8; }
.starfall-settings__actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.starfall-settings__status { min-height: 18px; margin: 12px 0 0; font-size: 12px; color: #fbbf24; }
`;

function feedbackLabel(value: number): string {
  if (value <= 0) return 'OFF';
  if (value < 1) return 'REDUCED';
  return 'FULL';
}

export function createSettingsPanel(
  options: { onChange?: () => void } = {},
): SettingsPanelHandle {
  if (!document.getElementById(SETTINGS_STYLE_ID)) {
    const style = document.createElement('style');
    style.id = SETTINGS_STYLE_ID;
    style.textContent = SETTINGS_CSS;
    document.head.appendChild(style);
  }

  const root = document.createElement('div');
  root.className = 'starfall-settings';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Game settings');

  const bindRow = (device: InputDevice): string => (Object.keys(ACTION_LABELS) as GameAction[])
    .map((action) => `
      <div class="starfall-settings__row">
        <span>${ACTION_LABELS[action]}</span>
        <button type="button" data-device="${device}" data-action="${action}" aria-label="Rebind ${ACTION_LABELS[action]} (${device})"></button>
      </div>
    `).join('');

  root.innerHTML = `
    <div class="starfall-settings__panel">
      <h3>SETTINGS</h3>
      <div class="starfall-settings__row"><span>SCREEN SHAKE</span><button type="button" data-setting="shake"></button></div>
      <div class="starfall-settings__row"><span>HIT FLASH</span><button type="button" data-setting="flash"></button></div>
      <div class="starfall-settings__row"><span>UI SCALE</span><button type="button" data-setting="uiScale"></button></div>
      <h4>KEYBOARD BINDINGS</h4>
      ${bindRow('keyboard')}
      <div class="starfall-settings__actions"><button type="button" data-setting="kbReset">RESET KEYBOARD</button></div>
      <h4>GAMEPAD BINDINGS</h4>
      ${bindRow('gamepad')}
      <div class="starfall-settings__actions"><button type="button" data-setting="padReset">RESET GAMEPAD</button></div>
      <div class="starfall-settings__actions"><button type="button" data-setting="close">CLOSE</button></div>
      <p class="starfall-settings__status" aria-live="polite"></p>
    </div>
  `;
  document.body.appendChild(root);

  const statusEl = root.querySelector('.starfall-settings__status') as HTMLElement;
  const buttons = (): HTMLElement[] => Array.from(root.querySelectorAll('button'));

  let isPanelOpen = false;
  let capture: { device: InputDevice; action: GameAction } | null = null;
  let raf = 0;
  let captureArmedAt = 0;
  let prevPadButtons: number[] = [];
  const padNav = new GamepadMenuController(
    () => mergeGamepadBindings(Progression.getGamepadBindings()),
  );

  const currentKeyboard = (): ActionBindings =>
    mergeKeyboardBindings(Progression.getKeyboardBindings());
  const currentGamepad = (): GamepadBindings =>
    mergeGamepadBindings(Progression.getGamepadBindings());

  const notify = (): void => {
    window.dispatchEvent(new CustomEvent(BINDINGS_CHANGED_EVENT));
    options.onChange?.();
  };

  const setStatus = (text: string): void => {
    statusEl.textContent = text;
  };

  const refresh = (): void => {
    const kb = currentKeyboard();
    const pad = currentGamepad();
    for (const button of buttons()) {
      const action = button.dataset.action as GameAction | undefined;
      const device = button.dataset.device as InputDevice | undefined;
      if (action && device === 'keyboard') {
        button.textContent = kb[action].map(describeKeyboardCode).join(' / ');
      }
      if (action && device === 'gamepad') {
        button.textContent = pad[action].map(describeGamepadButton).join(' / ');
      }
      button.classList.toggle(
        'capturing',
        capture?.action === action && capture?.device === device,
      );
    }
    const intensity = getFeedbackIntensity();
    const shakeButton = root.querySelector('button[data-setting="shake"]');
    if (shakeButton) {
      shakeButton.textContent = `SHAKE ${feedbackLabel(intensity.shake)}`;
      shakeButton.classList.toggle('off', intensity.shake <= 0);
    }
    const flashButton = root.querySelector('button[data-setting="flash"]');
    if (flashButton) {
      flashButton.textContent = `FLASH ${feedbackLabel(intensity.flash)}`;
      flashButton.classList.toggle('off', intensity.flash <= 0);
    }
    const scaleButton = root.querySelector('button[data-setting="uiScale"]');
    if (scaleButton) scaleButton.textContent = `${Math.round(getUiScale() * 100)}%`;
  };

  const cycleFeedback = (kind: 'shake' | 'flash'): void => {
    const current = getFeedbackIntensity()[kind];
    const next = current <= 0 ? 0.5 : current < 1 ? 1 : 0;
    if (kind === 'shake') {
      setShakeEnabled(next > 0);
      setFeedbackIntensity({ shake: next });
    } else {
      setFeedbackIntensity({ flash: next });
    }
    if (prefersReducedMotion()) {
      setStatus('OS REDUCED MOTION IS ON — SHAKE AND FLASH STAY SUPPRESSED');
    }
    refresh();
    options.onChange?.();
  };

  const cycleUiScale = (): void => {
    const index = UI_SCALES.indexOf(getUiScale());
    const next = UI_SCALES[(Math.max(index, 0) + 1) % UI_SCALES.length];
    setUiScale(next);
    refresh();
    options.onChange?.();
  };

  const beginCapture = (device: InputDevice, action: GameAction): void => {
    capture = { device, action };
    captureArmedAt = performance.now() + 300;
    setStatus(device === 'keyboard'
      ? `PRESS A KEY FOR ${ACTION_LABELS[action]} — ESC CANCELS`
      : `PRESS A GAMEPAD BUTTON FOR ${ACTION_LABELS[action]} — ESC CANCELS`);
    refresh();
  };

  const cancelCapture = (): void => {
    capture = null;
    setStatus('');
    refresh();
  };

  const handleKeydown = (event: KeyboardEvent): void => {
    if (!isPanelOpen) return;
    if (capture?.device === 'keyboard') {
      if (event.code === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        cancelCapture();
        return;
      }
      if (event.code === 'Tab') return; // never captured: keep focus navigation alive
      if (!isBindableKey(event.code)) return;
      event.preventDefault();
      event.stopPropagation();
      const target = capture.action;
      Progression.setKeyboardBindings(
        applyKeyboardCapture(currentKeyboard(), target, event.code),
      );
      capture = null;
      setStatus(`${ACTION_LABELS[target]} BOUND TO ${describeKeyboardCode(event.code)}`);
      refresh();
      notify();
      return;
    }
    if (event.code === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };

  const moveFocus = (dir: number): void => {
    const list = buttons();
    if (list.length === 0) return;
    const current = list.indexOf(document.activeElement as HTMLElement);
    const next = current < 0 ? 0 : (current + dir + list.length) % list.length;
    list.forEach((button, index) => button.classList.toggle('gp-focus', index === next));
    list[next].focus();
  };

  const tick = (): void => {
    if (!isPanelOpen) return;
    raf = requestAnimationFrame(tick);
    const now = performance.now();
    const snapshot = readGamepadSnapshot();
    const pressed: number[] = [];
    if (snapshot) {
      snapshot.buttons.forEach((down, index) => { if (down) pressed.push(index); });
    }
    const fresh = pressed.filter((button) => !prevPadButtons.includes(button));
    prevPadButtons = pressed;

    if (capture?.device === 'gamepad') {
      if (now < captureArmedAt || fresh.length === 0) return;
      const target = capture.action;
      Progression.setGamepadBindings(
        applyGamepadCapture(currentGamepad(), target, fresh[0]),
      );
      capture = null;
      setStatus(`${ACTION_LABELS[target]} BOUND TO ${describeGamepadButton(fresh[0])}`);
      refresh();
      notify();
      return;
    }

    const state = padNav.poll(now);
    if (state.up || state.left) moveFocus(-1);
    if (state.down || state.right) moveFocus(1);
    if (state.confirm) (document.activeElement as HTMLElement | null)?.click();
    if (state.back) {
      if (capture) cancelCapture();
      else close();
    }
  };

  function open(): void {
    if (isPanelOpen) return;
    isPanelOpen = true;
    root.hidden = false;
    capture = null;
    prevPadButtons = [];
    window.addEventListener('keydown', handleKeydown, true);
    raf = requestAnimationFrame(tick);
    refresh();
    setStatus('');
    buttons()[0]?.focus();
  }

  function close(): void {
    if (!isPanelOpen) return;
    isPanelOpen = false;
    root.hidden = true;
    capture = null;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', handleKeydown, true);
  }

  root.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest('button');
    if (!button) return;
    const action = button.dataset.action as GameAction | undefined;
    const device = button.dataset.device as InputDevice | undefined;
    if (action && device) {
      if (capture?.action === action && capture.device === device) {
        cancelCapture();
      } else {
        beginCapture(device, action);
      }
      return;
    }
    switch (button.dataset.setting) {
      case 'shake': cycleFeedback('shake'); break;
      case 'flash': cycleFeedback('flash'); break;
      case 'uiScale': cycleUiScale(); break;
      case 'kbReset':
        Progression.setKeyboardBindings(mergeKeyboardBindings({}));
        setStatus('KEYBOARD BINDINGS RESET');
        refresh();
        notify();
        break;
      case 'padReset':
        Progression.setGamepadBindings(mergeGamepadBindings({}));
        setStatus('GAMEPAD BINDINGS RESET');
        refresh();
        notify();
        break;
      case 'close': close(); break;
    }
  });

  return {
    element: root,
    isOpen: () => isPanelOpen,
    isCapturing: () => capture !== null,
    open,
    close,
    destroy: () => {
      close();
      root.remove();
    },
  };
}