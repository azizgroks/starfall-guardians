/**
 * InputManager - unified keyboard handling for the whole game.
 *
 * Reads raw DOM keyboard events (which give us stable `event.code` values)
 * and exposes action based helpers with edge detection, so the hero code can
 * simply ask for "jump just pressed" or "attack held".
 */

import { Progression } from './Progression';

export type GameAction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'jump'
  | 'attack'
  | 'special'
  | 'ultimate'
  | 'pause';

export type InputDevice = 'keyboard' | 'gamepad';
export type GamepadButton = number;
export type ActionBindings = Record<GameAction, string[]>;
export type GamepadBindings = Record<GameAction, GamepadButton[]>;

export const DEFAULT_KEYBOARD_BINDINGS: ActionBindings = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  jump: ['Space', 'KeyW', 'ArrowUp'],
  attack: ['KeyJ', 'ShiftLeft', 'ShiftRight'],
  special: ['KeyK', 'KeyE'],
  ultimate: ['KeyL', 'KeyQ'],
  pause: ['Escape'],
};

export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  left: [14],
  right: [15],
  up: [12],
  down: [13],
  jump: [0],
  attack: [2],
  special: [1],
  ultimate: [3],
  pause: [9],
};

export const cloneKeyboardBindings = (): ActionBindings => Object.fromEntries(
  Object.entries(DEFAULT_KEYBOARD_BINDINGS).map(([action, codes]) => [action, [...codes]]),
) as ActionBindings;

export const cloneGamepadBindings = (): GamepadBindings => Object.fromEntries(
  Object.entries(DEFAULT_GAMEPAD_BINDINGS).map(([action, buttons]) => [action, [...buttons]]),
) as GamepadBindings;

const cloneKeyboard = (bindings: ActionBindings): ActionBindings => Object.fromEntries(
  Object.entries(bindings).map(([action, codes]) => [action, [...codes]]),
) as ActionBindings;

const cloneGamepad = (bindings: GamepadBindings): GamepadBindings => Object.fromEntries(
  Object.entries(bindings).map(([action, buttons]) => [action, [...buttons]]),
) as GamepadBindings;

/** Dispatched on `window` whenever persisted bindings change (settings UI). */
export const BINDINGS_CHANGED_EVENT = 'starfall.bindings.changed';

export const ACTION_LABELS: Record<GameAction, string> = {
  left: 'MOVE LEFT',
  right: 'MOVE RIGHT',
  up: 'MOVE UP',
  down: 'MOVE DOWN',
  jump: 'JUMP',
  attack: 'ATTACK',
  special: 'SPECIAL',
  ultimate: 'ULTIMATE',
  pause: 'PAUSE',
};

const NON_BINDABLE_CODES = new Set(['Tab', 'Escape', 'CapsLock', 'NumLock', 'ScrollLock']);

export function isBindableKey(code: string): boolean {
  return code.length > 0 && code !== 'Undefined' && !NON_BINDABLE_CODES.has(code);
}

const KEY_LABELS: Record<string, string> = {
  Space: 'SPACE',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ShiftLeft: 'L-SHIFT',
  ShiftRight: 'R-SHIFT',
  ControlLeft: 'L-CTRL',
  ControlRight: 'R-CTRL',
  AltLeft: 'L-ALT',
  AltRight: 'R-ALT',
  Enter: 'ENTER',
  Escape: 'ESC',
  Tab: 'TAB',
  Backspace: 'BKSP',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
};

export function describeKeyboardCode(code: string): string {
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  return code;
}

export const GAMEPAD_BUTTON_LABELS: readonly string[] = [
  'A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT',
  'BACK', 'START', 'L-STICK', 'R-STICK',
  'DPAD UP', 'DPAD DOWN', 'DPAD LEFT', 'DPAD RIGHT',
];

export function describeGamepadButton(button: GamepadButton): string {
  return GAMEPAD_BUTTON_LABELS[button] ?? `BUTTON ${button}`;
}

const START_BUTTON_FALLBACK = DEFAULT_GAMEPAD_BINDINGS.pause[0] ?? 9;

/**
 * Fills defaults from the saved partial and re-adds the fixed pause fallbacks
 * (Escape on keyboard, Start on gamepad) so remapping can never strand the
 * player without pause/menu access.
 */
export function mergeKeyboardBindings(partial: Partial<ActionBindings>): ActionBindings {
  const next = cloneKeyboardBindings();
  for (const [action, codes] of Object.entries(partial)) {
    const clean = (codes ?? []).filter(isBindableKey);
    if (clean.length > 0) next[action as GameAction] = clean;
  }
  if (!next.pause.includes('Escape')) next.pause.push('Escape');
  return next;
}

export function mergeGamepadBindings(partial: Partial<GamepadBindings>): GamepadBindings {
  const next = cloneGamepadBindings();
  for (const [action, buttons] of Object.entries(partial)) {
    if (buttons && buttons.length > 0) next[action as GameAction] = [...buttons];
  }
  if (!next.pause.includes(START_BUTTON_FALLBACK)) next.pause.push(START_BUTTON_FALLBACK);
  return next;
}

/** Binds `code` as the action's key, resolving conflicts (last bind wins). */
export function applyKeyboardCapture(
  bindings: ActionBindings,
  action: GameAction,
  code: string,
): ActionBindings {
  const next = cloneKeyboard(bindings);
  for (const other of Object.keys(next) as GameAction[]) {
    if (other !== action) next[other] = next[other].filter((candidate) => candidate !== code);
  }
  next[action] = action === 'pause' ? [code, 'Escape'] : [code];
  return next;
}

/** Binds `button` as the action's gamepad button, resolving conflicts. */
export function applyGamepadCapture(
  bindings: GamepadBindings,
  action: GameAction,
  button: GamepadButton,
): GamepadBindings {
  const next = cloneGamepad(bindings);
  for (const other of Object.keys(next) as GameAction[]) {
    if (other !== action) next[other] = next[other].filter((candidate) => candidate !== button);
  }
  next[action] = action === 'pause' && button !== START_BUTTON_FALLBACK
    ? [button, START_BUTTON_FALLBACK]
    : [button];
  return next;
}

export interface GamepadSnapshot {
  id: string;
  buttons: boolean[];
  axes: [number, number];
}

/** Reads the first connected gamepad via the DOM API (no Phaser config needed). */
export function readGamepadSnapshot(): GamepadSnapshot | null {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
  for (const pad of navigator.getGamepads()) {
    if (!pad || !pad.connected) continue;
    return {
      id: pad.id,
      buttons: pad.buttons.map((gamepadButton) => gamepadButton.pressed || gamepadButton.value > 0.5),
      axes: [pad.axes[0] ?? 0, pad.axes[1] ?? 0],
    };
  }
  return null;
}

export interface GamepadMenuState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  confirm: boolean;
  back: boolean;
}

const MENU_AXIS_IDS = { up: 100, down: 101, left: 102, right: 103 } as const;
const MENU_AXIS_THRESHOLD = 0.5;
const MENU_REPEAT_DELAY_MS = 400;
const MENU_REPEAT_INTERVAL_MS = 170;

/**
 * Polls the bound gamepad buttons for menu navigation. Directional inputs
 * auto-repeat; confirm/back fire on the initial press only. The first poll
 * only seeds state so a held button (e.g. the one that opened a menu) never
 * double-activates.
 */
export class GamepadMenuController {
  private prevDown = new Set<number>();
  private seeded = false;
  private nextRepeat = new Map<number, number>();

  constructor(private readonly getBindings: () => GamepadBindings) {}

  poll(now: number): GamepadMenuState {
    const state: GamepadMenuState = {
      up: false, down: false, left: false, right: false, confirm: false, back: false,
    };
    const down = new Set<number>();
    const snapshot = readGamepadSnapshot();
    if (snapshot) {
      snapshot.buttons.forEach((pressed, button) => { if (pressed) down.add(button); });
      if (snapshot.axes[0] < -MENU_AXIS_THRESHOLD) down.add(MENU_AXIS_IDS.left);
      if (snapshot.axes[0] > MENU_AXIS_THRESHOLD) down.add(MENU_AXIS_IDS.right);
      if (snapshot.axes[1] < -MENU_AXIS_THRESHOLD) down.add(MENU_AXIS_IDS.up);
      if (snapshot.axes[1] > MENU_AXIS_THRESHOLD) down.add(MENU_AXIS_IDS.down);
    }
    if (!this.seeded) {
      this.seeded = true;
      this.prevDown = down;
      return state;
    }

    const first = (id: number): boolean => down.has(id) && !this.prevDown.has(id);
    const repeat = (id: number): boolean => {
      if (first(id)) {
        this.nextRepeat.set(id, now + MENU_REPEAT_DELAY_MS);
        return true;
      }
      if (!down.has(id)) {
        this.nextRepeat.delete(id);
        return false;
      }
      const due = this.nextRepeat.get(id);
      if (due !== undefined && now >= due) {
        this.nextRepeat.set(id, now + MENU_REPEAT_INTERVAL_MS);
        return true;
      }
      return false;
    };

    const bound = (action: GameAction): number => this.getBindings()[action][0] ?? -99;
    state.up = repeat(bound('up')) || repeat(MENU_AXIS_IDS.up);
    state.down = repeat(bound('down')) || repeat(MENU_AXIS_IDS.down);
    state.left = repeat(bound('left')) || repeat(MENU_AXIS_IDS.left);
    state.right = repeat(bound('right')) || repeat(MENU_AXIS_IDS.right);
    state.confirm = first(bound('jump'));
    state.back = first(bound('pause')) || first(bound('special'));
    this.prevDown = down;
    return state;
  }
}

const BLOCKED_CODES = new Set([
  'Space',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
]);

const GAMEPAD_AXIS_THRESHOLD = 0.5;
// Virtual button ids for stick-driven direction input (negative = never a real index).
const AXIS_LEFT = -1;
const AXIS_RIGHT = -2;
const AXIS_UP = -3;
const AXIS_DOWN = -4;
const PAD_AXIS_FOR_ACTION: Partial<Record<GameAction, GamepadButton>> = {
  left: AXIS_LEFT,
  right: AXIS_RIGHT,
  up: AXIS_UP,
  down: AXIS_DOWN,
};

export class InputManager {
  private down = new Set<string>();
  private justDown = new Set<string>();
  private justUp = new Set<string>();
  private enabled = true;
  private bindings: ActionBindings = cloneKeyboardBindings();
  private gamepadBindings: GamepadBindings = cloneGamepadBindings();
  private padDown = new Set<GamepadButton>();
  private padJustDown = new Set<GamepadButton>();
  private padJustUp = new Set<GamepadButton>();
  private activeDevice: InputDevice = 'keyboard';

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (BLOCKED_CODES.has(event.code)) event.preventDefault();
    this.activeDevice = 'keyboard';
    if (!this.enabled) return;
    if (!this.down.has(event.code)) this.justDown.add(event.code);
    this.down.add(event.code);
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    if (this.down.has(event.code)) this.justUp.add(event.code);
    this.down.delete(event.code);
  };

  /** Reloads persisted bindings when the settings UI changes them. */
  private handleBindingsChanged = (): void => {
    try {
      const saved = Progression.load();
      this.bindings = mergeKeyboardBindings(saved.keyboardBindings);
      this.gamepadBindings = mergeGamepadBindings(saved.gamepadBindings);
    } catch {
      // Storage unavailable: keep the current bindings.
    }
  };

  private pollGamepad = (): void => {
    const snapshot = readGamepadSnapshot();
    const pressed = new Set<GamepadButton>();
    if (snapshot) {
      snapshot.buttons.forEach((down, button) => { if (down) pressed.add(button); });
      if (snapshot.axes[0] < -GAMEPAD_AXIS_THRESHOLD) pressed.add(AXIS_LEFT);
      if (snapshot.axes[0] > GAMEPAD_AXIS_THRESHOLD) pressed.add(AXIS_RIGHT);
      if (snapshot.axes[1] < -GAMEPAD_AXIS_THRESHOLD) pressed.add(AXIS_UP);
      if (snapshot.axes[1] > GAMEPAD_AXIS_THRESHOLD) pressed.add(AXIS_DOWN);
      if (pressed.size > 0) this.activeDevice = 'gamepad';
    }
    for (const button of pressed) {
      if (!this.padDown.has(button)) this.padJustDown.add(button);
    }
    for (const button of this.padDown) {
      if (!pressed.has(button)) this.padJustUp.add(button);
    }
    this.padDown = pressed;
  };

  constructor(scene: Phaser.Scene) {
    const keyboard = scene.input.keyboard;
    if (keyboard) {
      keyboard.on('keydown', this.handleKeyDown as (event: KeyboardEvent) => void);
      keyboard.on('keyup', this.handleKeyUp as (event: KeyboardEvent) => void);
    }
    try {
      const saved = Progression.load();
      this.bindings = mergeKeyboardBindings(saved.keyboardBindings);
      this.gamepadBindings = mergeGamepadBindings(saved.gamepadBindings);
    } catch {
      // Storage unavailable: play with the default bindings.
    }
    if (typeof window !== 'undefined') {
      window.addEventListener(BINDINGS_CHANGED_EVENT, this.handleBindingsChanged);
    }
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.pollGamepad);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy(scene));
  }

  /** Suspend input (used while a full screen UI is up). */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.down.clear();
      this.justDown.clear();
    }
  }

  getBindings(): ActionBindings {
    return Object.fromEntries(
      Object.entries(this.bindings).map(([action, codes]) => [action, [...codes]]),
    ) as ActionBindings;
  }

  setBindings(bindings: Partial<ActionBindings>): void {
    const next = cloneKeyboardBindings();
    for (const [action, codes] of Object.entries(bindings)) {
      if (codes && codes.length > 0) next[action as GameAction] = [...codes];
    }
    this.bindings = next;
  }

  resetBindings(): void {
    this.bindings = cloneKeyboardBindings();
  }

  getGamepadBindings(): GamepadBindings {
    return cloneGamepad(this.gamepadBindings);
  }

  setGamepadBindings(bindings: Partial<GamepadBindings>): void {
    const next = cloneGamepadBindings();
    for (const [action, buttons] of Object.entries(bindings)) {
      if (buttons && buttons.length > 0) next[action as GameAction] = [...buttons];
    }
    this.gamepadBindings = next;
  }

  resetGamepadBindings(): void {
    this.gamepadBindings = cloneGamepadBindings();
  }

  /** Last physical input source seen (keyboard key or gamepad button/stick). */
  getActiveDevice(): InputDevice {
    return this.activeDevice;
  }

  private padHas(action: GameAction, buttons: Set<GamepadButton>): boolean {
    if (this.gamepadBindings[action].some((button) => buttons.has(button))) return true;
    const axis = PAD_AXIS_FOR_ACTION[action];
    return axis !== undefined && buttons.has(axis);
  }

  isDown(action: GameAction): boolean {
    return this.bindings[action].some((code) => this.down.has(code))
      || this.padHas(action, this.padDown);
  }

  justPressed(action: GameAction): boolean {
    return this.bindings[action].some((code) => this.justDown.has(code))
      || this.padHas(action, this.padJustDown);
  }

  justReleased(action: GameAction): boolean {
    return this.bindings[action].some((code) => this.justUp.has(code))
      || this.padHas(action, this.padJustUp);
  }

  setActionDown(action: GameAction, down: boolean): void {
    const code = this.bindings[action][0];
    if (down) {
      if (!this.down.has(code)) this.justDown.add(code);
      this.down.add(code);
    } else {
      if (this.down.has(code)) this.justUp.add(code);
      this.down.delete(code);
    }
  }

  /** Called at the end of every frame to clear one-shot flags. */
  endFrame(): void {
    this.justDown.clear();
    this.justUp.clear();
    this.padJustDown.clear();
    this.padJustUp.clear();
  }

  private destroy(scene: Phaser.Scene): void {
    const keyboard = scene.input.keyboard;
    if (keyboard) {
      keyboard.off('keydown', this.handleKeyDown as (event: KeyboardEvent) => void);
      keyboard.off('keyup', this.handleKeyUp as (event: KeyboardEvent) => void);
    }
    scene.events.off(Phaser.Scenes.Events.UPDATE, this.pollGamepad);
    if (typeof window !== 'undefined') {
      window.removeEventListener(BINDINGS_CHANGED_EVENT, this.handleBindingsChanged);
    }
  }
}
