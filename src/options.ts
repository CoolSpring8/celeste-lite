import {
  DEFAULT_ASSIST_OPTIONS,
  type AirDashAssist,
  type AssistOptions,
} from "./assists";
import type { ScreenShakeAmount } from "./camera/CameraShake";
import {
  DEFAULT_KEY_BINDINGS,
  normalizeKeyBindings,
  type KeyBindings,
} from "./input/keybindings";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface GameOptions extends AssistOptions {
  screenShakeEffects: ScreenShakeAmount;
  dynamicHair: boolean;
  keyboardBindings: KeyBindings;
}

export const GAME_OPTIONS_STORAGE_KEY = "celeste-lite.options";

export const DEFAULT_GAME_OPTIONS: Readonly<GameOptions> = Object.freeze({
  screenShakeEffects: 50,
  dynamicHair: true,
  keyboardBindings: normalizeKeyBindings(DEFAULT_KEY_BINDINGS),
  ...DEFAULT_ASSIST_OPTIONS,
});

const memoryStorage = new Map<string, string>();

function fallbackStorage(): StorageLike {
  return {
    getItem(key: string): string | null {
      return memoryStorage.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      memoryStorage.set(key, value);
    },
  };
}

// Accessing the property itself can throw in embedded or private browser sessions.
export function browserStorage(): StorageLike | null {
  try {
    const storage = globalThis.localStorage;
    if (typeof storage?.getItem === "function" && typeof storage.setItem === "function") {
      return storage;
    }
  } catch {
    // The game can run with just the session's settings and room unlocks.
  }
  return null;
}

function normalizeGameOptions(value: Partial<GameOptions> | null | undefined): GameOptions {
  return {
    screenShakeEffects: normalizeScreenShake(value?.screenShakeEffects),
    dynamicHair: typeof value?.dynamicHair === "boolean"
      ? value.dynamicHair
      : DEFAULT_GAME_OPTIONS.dynamicHair,
    keyboardBindings: normalizeKeyBindings(value?.keyboardBindings),
    infiniteStamina: typeof value?.infiniteStamina === "boolean"
      ? value.infiniteStamina
      : DEFAULT_GAME_OPTIONS.infiniteStamina,
    airDashes: normalizeAirDashes(value?.airDashes),
    invincibility: typeof value?.invincibility === "boolean"
      ? value.invincibility
      : DEFAULT_GAME_OPTIONS.invincibility,
  };
}

function normalizeScreenShake(value: unknown): ScreenShakeAmount {
  // Older saves used an on/off switch. Preserve an explicit opt-out.
  if (value === false) return 0;
  return value === 0 || value === 50 || value === 100
    ? value
    : DEFAULT_GAME_OPTIONS.screenShakeEffects;
}

function normalizeAirDashes(value: unknown): AirDashAssist {
  return value === "two" || value === "infinite"
    ? value
    : DEFAULT_GAME_OPTIONS.airDashes;
}

export function loadGameOptions(storage?: StorageLike): GameOptions {
  try {
    const raw = (storage ?? browserStorage() ?? fallbackStorage()).getItem(GAME_OPTIONS_STORAGE_KEY);
    return normalizeGameOptions(raw === null ? undefined : JSON.parse(raw));
  } catch {
    return normalizeGameOptions(undefined);
  }
}

export function saveGameOptions(options: GameOptions, storage?: StorageLike): GameOptions {
  const normalized = normalizeGameOptions(options);
  try {
    (storage ?? browserStorage() ?? fallbackStorage()).setItem(GAME_OPTIONS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // A full quota or a blocked write cannot stop the player exiting Options.
  }
  return normalized;
}
