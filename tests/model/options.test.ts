import { describe, expect, test } from "bun:test";
import {
  DEFAULT_GAME_OPTIONS,
  GAME_OPTIONS_STORAGE_KEY,
  loadGameOptions,
  saveGameOptions,
  type StorageLike,
} from "../../src/options.ts";
import { DEFAULT_KEY_BINDINGS } from "../../src/input/keybindings.ts";

function createStorage(initial: Record<string, string> = {}): StorageLike {
  const values = new Map(Object.entries(initial));

  return {
    getItem(key: string): string | null {
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      values.set(key, value);
    },
  };
}

describe("Game options", () => {
  test("storage failures allow the title to load and Options to keep the active bindings", () => {
    const blocked = () => { throw new Error("Storage unavailable"); };
    const storage = { getItem: blocked, setItem: blocked };
    const options = loadGameOptions(storage);
    expect(options).toEqual(DEFAULT_GAME_OPTIONS);
    options.keyboardBindings.jump = ["Space"];
    expect(saveGameOptions(options, storage).keyboardBindings.jump).toEqual(["Space"]);
  });

  test("a fresh game enables 50% screen shake and dynamic hair", () => {
    const options = loadGameOptions(createStorage());
    expect(options).toEqual(DEFAULT_GAME_OPTIONS);
    expect(options.screenShakeEffects).toBe(50);
    expect(options.dynamicHair).toBeTrue();
  });

  test("screen shake preserves legacy opt-outs, defaults old opt-ins to 50% and saves all strengths", () => {
    const storage = createStorage();
    for (const [stored, expected] of [[false, 0], [true, 50], [25, 50], ["100", 50]] as const) {
      storage.setItem(GAME_OPTIONS_STORAGE_KEY, JSON.stringify({ screenShakeEffects: stored }));
      expect(loadGameOptions(storage).screenShakeEffects).toBe(expected);
    }
    for (const screenShakeEffects of [0, 50, 100] as const) {
      saveGameOptions({ ...DEFAULT_GAME_OPTIONS, screenShakeEffects }, storage);
      expect(loadGameOptions(storage).screenShakeEffects).toBe(screenShakeEffects);
    }
  });

  test("an explicit dynamic hair preference overrides the default across reloads", () => {
    const storage = createStorage();
    saveGameOptions({ ...DEFAULT_GAME_OPTIONS, dynamicHair: false }, storage);
    expect(loadGameOptions(storage).dynamicHair).toBeFalse();
    saveGameOptions({ ...loadGameOptions(storage), dynamicHair: true }, storage);
    expect(loadGameOptions(storage).dynamicHair).toBeTrue();
  });

  test("screen shake, dynamic hair, assists, and keyboard bindings persist through storage", () => {
    const storage = createStorage();

    saveGameOptions({
      screenShakeEffects: 0,
      dynamicHair: true,
      keyboardBindings: {
        ...DEFAULT_KEY_BINDINGS,
        jump: ["KeyC", "Space"],
        crouchDash: ["KeyV"],
      },
      infiniteStamina: true,
      airDashes: "infinite",
      invincibility: true,
    }, storage);

    expect(storage.getItem(GAME_OPTIONS_STORAGE_KEY)).toBe(
      JSON.stringify({
        screenShakeEffects: 0,
        dynamicHair: true,
        keyboardBindings: {
          ...DEFAULT_KEY_BINDINGS,
          jump: ["KeyC", "Space"],
          crouchDash: ["KeyV"],
        },
        infiniteStamina: true,
        airDashes: "infinite",
        invincibility: true,
      }),
    );
    expect(loadGameOptions(storage)).toEqual({
      screenShakeEffects: 0,
      dynamicHair: true,
      keyboardBindings: {
        ...DEFAULT_KEY_BINDINGS,
        jump: ["KeyC", "Space"],
        crouchDash: ["KeyV"],
      },
      infiniteStamina: true,
      airDashes: "infinite",
      invincibility: true,
    });
  });

  test("missing newer fields in stored payloads fall back to defaults", () => {
    const storage = createStorage({
      [GAME_OPTIONS_STORAGE_KEY]: JSON.stringify({ screenShakeEffects: false }),
    });

    expect(loadGameOptions(storage)).toEqual({
      screenShakeEffects: 0,
      dynamicHair: true,
      keyboardBindings: DEFAULT_KEY_BINDINGS,
      infiniteStamina: false,
      airDashes: "default",
      invincibility: false,
    });
  });

  test("invalid dynamic hair settings fall back to on", () => {
    const storage = createStorage({
      [GAME_OPTIONS_STORAGE_KEY]: JSON.stringify({ dynamicHair: "false" }),
    });
    expect(loadGameOptions(storage).dynamicHair).toBeTrue();
  });

  test("invalid air dash assist values fall back to default", () => {
    const storage = createStorage({
      [GAME_OPTIONS_STORAGE_KEY]: JSON.stringify({ airDashes: "triple" }),
    });

    expect(loadGameOptions(storage).airDashes).toBe("default");
  });

  test("keyboard bindings support empty lists and drop duplicate stored keys", () => {
    const storage = createStorage({
      [GAME_OPTIONS_STORAGE_KEY]: JSON.stringify({
        keyboardBindings: {
          jump: ["KeyC", "Space", "Space"],
          confirm: [],
          crouchDash: ["KeyV"],
        },
      }),
    });

    expect(loadGameOptions(storage).keyboardBindings).toEqual({
      ...DEFAULT_KEY_BINDINGS,
      jump: ["KeyC", "Space"],
      confirm: [],
      crouchDash: ["KeyV"],
    });
  });

  test("empty Pause bindings recover on load and save without resetting other actions", () => {
    const storage = createStorage({
      [GAME_OPTIONS_STORAGE_KEY]: JSON.stringify({
        keyboardBindings: { pause: [], confirm: [], jump: ["Space"] },
      }),
    });
    const options = loadGameOptions(storage);
    expect(options.keyboardBindings.pause).toEqual(["Escape"]);
    expect(options.keyboardBindings.confirm).toEqual([]);
    expect(options.keyboardBindings.jump).toEqual(["Space"]);

    options.keyboardBindings.pause = ["  "];
    saveGameOptions(options, storage);
    expect(JSON.parse(storage.getItem(GAME_OPTIONS_STORAGE_KEY)!).keyboardBindings.pause).toEqual(["Escape"]);
  });

  test("invalid stored option payloads fall back to defaults", () => {
    const storage = createStorage({
      [GAME_OPTIONS_STORAGE_KEY]: "{not valid json",
    });

    expect(loadGameOptions(storage)).toEqual(DEFAULT_GAME_OPTIONS);
  });
});
