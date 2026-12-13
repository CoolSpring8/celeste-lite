import { GamepadInput } from "../../src/input/GamepadInput.ts";
import type { createSceneHarness } from "./game-scene.ts";

export function connectPad(scene: Awaited<ReturnType<typeof createSceneHarness>>) {
  const pad = new TestPad();
  scene.gamepad = pad.input;
  scene.refreshInputBindings();
  return pad;
}

// Invert the independent framework deadzone for a desired in-game axis.
export function rawAxis(value: number) {
  const deadzone = 7849 / 32768;
  return Math.sign(value) * (deadzone + Math.abs(value) * (1 - deadzone));
}

export class TestPad {
  connected = true;
  mapping: GamepadMappingType = "standard";
  timestamp = 0;
  axes = [0, 0];
  buttons = Array.from({ length: 17 }, () => ({ value: 0, pressed: false, touched: false }));
  reads = 0;
  readonly input = new GamepadInput(() => {
    this.reads++;
    return [null, this];
  });

  constructor(readonly index = 1) {}

  hold(...indices: number[]) {
    for (const [i, button] of this.buttons.entries()) {
      button.pressed = indices.includes(i);
      button.value = Number(button.pressed);
    }
  }

  aim(x: number, y: number) {
    this.axes = [rawAxis(x), rawAxis(y)];
  }
}
