import { browserStorage, type StorageLike } from "../options";
import type { InputBindings, KeyBindingAction } from "./keybindings";

// Browser "standard" mapping. Labels describe the Xbox-style positions.
export const PAD = {
  A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7,
  Back: 8, Start: 9, LS: 10, RS: 11, Up: 12, Down: 13, Left: 14, Right: 15,
} as const;

export const GAMEPAD_ACTIONS = ["jump", "dash", "grab", "crouchDash"] as const;
export type GamepadAction = typeof GAMEPAD_ACTIONS[number];
export type GamepadBindings = Readonly<Record<GamepadAction, readonly number[]>>;

export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  jump: [PAD.A, PAD.Y],
  dash: [PAD.X, PAD.B],
  grab: [PAD.LB, PAD.RB, PAD.LT, PAD.RT],
  crouchDash: [],
};

const fixed = {
  left: [PAD.Left], right: [PAD.Right], up: [PAD.Up], down: [PAD.Down],
  confirm: [PAD.A], cancel: [PAD.B, PAD.X], pause: [PAD.Start],
};

export function withGamepadBindings(base: InputBindings, buttons: GamepadBindings): InputBindings {
  const bindings = { ...base };
  const extra = { ...fixed, ...buttons };
  for (const action of Object.keys(extra) as KeyBindingAction[]) {
    bindings[action] = [...base[action], ...extra[action]];
  }
  return bindings;
}

const names = Object.fromEntries(Object.entries(PAD).map(([name, index]) => [index, name]));

export function buttonName(button: number) {
  return names[button];
}

export function canBindButton(button: number) {
  return Number.isInteger(button) && button >= 0 && button < PAD.Up && button !== PAD.Start;
}

const STORAGE_KEY = "celeste-lite.gamepad";

export function loadGamepadBindings(storage: StorageLike | null = browserStorage()): GamepadBindings {
  const bindings = { ...DEFAULT_GAMEPAD_BINDINGS };
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? "null");
    for (const action of GAMEPAD_ACTIONS) {
      const buttons = saved?.[action];
      if (Array.isArray(buttons) && buttons.every(canBindButton)) {
        bindings[action] = [...new Set<number>(buttons)];
      }
    }
  } catch {
    // The controller remains usable when local storage is unavailable.
  }
  return bindings;
}

export function saveGamepadBindings(bindings: GamepadBindings, storage: StorageLike | null = browserStorage()) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    // Keep the current bindings for this session.
  }
}
