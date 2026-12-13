import { describe, expect, test } from "bun:test";
import { GamepadInput, gamepadFor, readStick } from "../../src/input/GamepadInput.ts";
import {
  DEFAULT_GAMEPAD_BINDINGS, loadGamepadBindings, PAD, saveGamepadBindings, withGamepadBindings,
} from "../../src/input/gamepadBindings.ts";
import { DEFAULT_KEY_BINDINGS } from "../../src/input/keybindings.ts";
import { withTouchBindings, TOUCH_CODES } from "../../src/input/touch.ts";
import { rawAxis, TestPad } from "../support/gamepad.ts";

describe("Standard gamepads", () => {
  test("defaults add independent physical bindings and preserve keyboard and touch", () => {
    const keys = withGamepadBindings(withTouchBindings(DEFAULT_KEY_BINDINGS), DEFAULT_GAMEPAD_BINDINGS);
    expect(keys.jump).toEqual(["KeyC", TOUCH_CODES.jump, 0, 3]);
    expect(keys.dash).toEqual(["KeyX", TOUCH_CODES.dash, 2, 1]);
    expect(keys.grab).toEqual(["KeyZ", TOUCH_CODES.grab, 4, 5, 6, 7]);
    expect(keys.crouchDash).toEqual([TOUCH_CODES.crouchDash]);
    expect(keys.confirm).toEqual(["KeyC", TOUCH_CODES.jump, 0]);
    expect(keys.cancel).toEqual(["KeyX", "Escape", 1, 2]);
    expect(keys.pause).toEqual(["Escape", TOUCH_CODES.pause, 9]);
    expect([keys.up.at(-1), keys.down.at(-1), keys.left.at(-1), keys.right.at(-1)]).toEqual([12, 13, 14, 15]);
  });

  test("axis rescaling precedes radial aim and independent integer movement cutoffs", () => {
    const neutral = { x: 0, y: 0, aimX: 0, aimY: 0 };
    expect(readStick([])).toEqual(neutral);
    expect(readStick([NaN, Infinity])).toEqual(neutral);
    expect(readStick([0.32, -0.32])).toEqual(neutral);
    expect(readStick([rawAxis(0.249), 0])).toEqual(neutral);
    expect(readStick([rawAxis(0.2), rawAxis(0.2)]).aimX).toBeCloseTo(0.2, 6);
    expect(readStick([-1.1, 1.1])).toEqual({ x: -1, y: 1, aimX: -1, aimY: 1 });
    for (const sign of [-1, 1]) {
      const slight = readStick([rawAxis(sign * 0.299), rawAxis(sign * 0.699)]);
      expect(slight).toMatchObject({ x: 0, y: 0 });
      expect(slight.aimX).toBeCloseTo(sign * 0.299, 6);
      expect(slight.aimY).toBeCloseTo(sign * 0.699, 6);
      const moving = readStick([rawAxis(sign * 0.301), rawAxis(sign * 0.701)]);
      expect(moving).toMatchObject({ x: sign, y: sign });
      expect(readStick([0.23, sign])).toEqual({ x: 0, y: sign, aimX: 0, aimY: sign });
    }
  });

  test("an analog trigger presses just above 0.2 even when the browser pressed flag is false", () => {
    const pad = new TestPad();
    pad.buttons[PAD.RT].value = 0.2;
    pad.input.poll(0, false);
    expect(pad.input.active).toBeFalse();
    pad.buttons[PAD.RT].value = 0.201;
    pad.input.poll(1, false);
    expect([...pad.input.pressed]).toEqual([PAD.RT]);
    pad.input.poll(2, false);
    expect(pad.input.pressed.size).toBe(0);
    expect(pad.input.held.has(PAD.RT)).toBeTrue();
  });

  test("a circular stick at 45 degrees aims diagonally before vertical movement engages", () => {
    const diagonal = readStick([Math.SQRT1_2, -Math.SQRT1_2]);
    expect(diagonal).toMatchObject({ x: 1, y: 0 });
    expect(diagonal.aimX).toBeGreaterThan(0);
    expect(diagonal.aimY).toBe(-diagonal.aimX);
    expect(readStick([0.6, -0.8])).toMatchObject({ x: 1, y: -1 });
  });

  test("idle, unmapped and disconnected pads do not capture input or switch prompts", () => {
    const idle = new TestPad(0);
    const active = new TestPad(2);
    const input = new GamepadInput(() => [idle, null, active]);
    idle.axes = [0.05, -0.05];
    active.mapping = "";
    active.hold(PAD.A);
    input.poll(0, true);
    expect(input.active).toBeFalse();
    active.mapping = "standard";
    input.poll(1, true);
    expect([...input.pressed]).toEqual([PAD.A]);
    idle.hold(PAD.X);
    input.poll(2, true);
    expect([...input.held]).toEqual([PAD.A]);
    active.connected = false;
    input.poll(3, true);
    expect([...input.pressed]).toEqual([PAD.X]);
    idle.connected = false;
    input.poll(4, true);
    expect(input.active).toBeFalse();
    expect(input.held.size).toBe(0);
    active.connected = true;
    input.poll(5, true);
    expect([...input.pressed]).toEqual([PAD.A]);
  });

  test("missing slots and API errors release every hold including the stick", () => {
    const pad = new TestPad();
    let blocked = false;
    const input = new GamepadInput(() => {
      if (blocked) throw new Error("Gamepad API denied");
      return [null, pad.connected ? pad : null];
    });
    pad.aim(-1, 1);
    pad.hold(PAD.LB);
    input.poll(0, true);
    expect(input.menuX).toBe(-1);
    for (const error of [true, false]) {
      blocked = error;
      pad.connected = false;
      input.poll(1, true);
      expect(input.held.size).toBe(0);
      expect(input.pressed.size).toBe(0);
      expect(input.stick).toEqual(readStick([0, 0]));
      expect([input.menuX, input.menuY]).toEqual([0, 0]);
      blocked = false;
      pad.connected = true;
      input.poll(2, true);
      expect(input.held.has(PAD.LB)).toBeTrue();
    }
  });

  test("stick and D-pad share menu thresholds and a 400 ms then 100 ms repeat clock", () => {
    const pad = new TestPad();
    const poll = (time: number) => {
      pad.input.poll(time, true);
      return pad.input.menuX;
    };
    pad.aim(0.399, 0);
    expect(poll(0)).toBe(0);
    pad.aim(0.401, 0);
    expect(poll(1)).toBe(1);
    pad.hold(PAD.Right);
    expect([poll(2), poll(400), poll(401), poll(500), poll(503), poll(601)]).toEqual([0, 0, 1, 0, 1, 1]);
    pad.hold(PAD.Left);
    expect(poll(620)).toBe(-1);
    expect(poll(630)).toBe(0);
    pad.hold();
    expect(poll(640)).toBe(1);
    expect([poll(3500), poll(3501)]).toEqual([1, 0]);
  });

  test("gamepad button history survives scene switches and stays local to a game", () => {
    const game = {};
    expect(gamepadFor(game)).toBe(gamepadFor(game));
    expect(gamepadFor({})).not.toBe(gamepadFor(game));
  });

  test("blur, hidden tabs and unplug release inputs immediately and listeners detach on shutdown", () => {
    const pad = new TestPad();
    const win = new EventTarget();
    const doc = Object.assign(new EventTarget(), { hidden: false });
    const oldWindow = globalThis.window;
    const oldDocument = globalThis.document;
    Object.assign(globalThis, { window: win, document: doc });
    let clears = 0;
    const stop = pad.input.listen(() => clears++);
    try {
      pad.aim(1, 0);
      pad.hold(PAD.A);
      pad.input.poll(0, true);
      expect(pad.input.pressed.has(PAD.A)).toBeTrue();
      win.dispatchEvent(new Event("blur"));
      expect(pad.input.held.size).toBe(0);
      expect(pad.input.menuX).toBe(0);
      expect(pad.input.stick.aimX).toBe(0);
      pad.input.poll(1, true);
      expect(pad.reads).toBe(1);
      win.dispatchEvent(new Event("focus"));
      pad.input.poll(2, true);
      expect(pad.input.held.size).toBe(0);
      pad.aim(0, 0);
      pad.hold();
      pad.input.poll(3, true);
      pad.hold(PAD.LT);
      pad.input.poll(4, true);
      expect(pad.input.pressed.has(PAD.LT)).toBeTrue();
      const unplug = (index: number) =>
        win.dispatchEvent(Object.assign(new Event("gamepaddisconnected"), { gamepad: { index } }));
      unplug(0);
      expect(pad.input.held.has(PAD.LT)).toBeTrue();
      unplug(pad.index);
      expect(pad.input.held.size).toBe(0);
      pad.input.poll(5, true);
      doc.hidden = true;
      doc.dispatchEvent(new Event("visibilitychange"));
      expect(pad.input.held.size).toBe(0);
      expect(clears).toBe(3);
      stop();
      win.dispatchEvent(new Event("blur"));
      doc.dispatchEvent(new Event("visibilitychange"));
      expect(clears).toBe(3);
    } finally {
      stop();
      if (oldWindow === undefined) Reflect.deleteProperty(globalThis, "window");
      else Object.assign(globalThis, { window: oldWindow });
      if (oldDocument === undefined) Reflect.deleteProperty(globalThis, "document");
      else Object.assign(globalThis, { document: oldDocument });
    }
  });

  test("controller settings persist separately and only accept assignable standard buttons", () => {
    const data = new Map<string, string>();
    const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (k: string, v: string) => data.set(k, v) };
    const custom = { ...DEFAULT_GAMEPAD_BINDINGS, jump: [0], dash: [], crouchDash: [3] };
    saveGamepadBindings(custom, storage);
    expect(loadGamepadBindings(storage)).toEqual(custom);
    expect([...data.keys()]).toEqual(["celeste-lite.gamepad"]);
    data.set("celeste-lite.gamepad", JSON.stringify({ jump: [3, 3], dash: [9], grab: [12], crouchDash: ["5"] }));
    expect(loadGamepadBindings(storage)).toEqual({ ...DEFAULT_GAMEPAD_BINDINGS, jump: [3] });
    data.set("celeste-lite.gamepad", "{");
    expect(loadGamepadBindings(storage)).toEqual(DEFAULT_GAMEPAD_BINDINGS);
    expect(loadGamepadBindings(null)).toEqual(DEFAULT_GAMEPAD_BINDINGS);
  });
});
