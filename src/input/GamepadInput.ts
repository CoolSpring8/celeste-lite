import { addFloat, divFloat, f32, mulFloat, subFloat } from "../player/math";
import { loadGamepadBindings, PAD } from "./gamepadBindings";
import { AxisOverlap } from "./nodes";
import { OverlapBehavior } from "./VirtualInput";

type Pad = Pick<Gamepad, "index" | "connected" | "mapping" | "axes" | "buttons">;
type ReadPads = () => readonly (Pad | null)[];

const AXIS_DEADZONE = 7849 / 32768;
const MENU_THRESHOLD = f32(0.4);
const BUTTON_THRESHOLD = f32(0.2);
const NEUTRAL = { x: 0, y: 0, aimX: 0, aimY: 0 };

// Apply the framework's independent axis deadzones before the game's
// separate movement, aim and menu thresholds. Browser Y is positive down.
function axis(raw: number) {
  const magnitude = Math.min(1, Math.abs(f32(raw)));
  if (!Number.isFinite(raw) || magnitude <= AXIS_DEADZONE) return 0;
  return Math.sign(raw) * divFloat(subFloat(magnitude, AXIS_DEADZONE), 1 - AXIS_DEADZONE);
}

export function readStick(axes: readonly number[]) {
  const aimX = axis(axes[0]);
  const aimY = axis(axes[1]);
  if (addFloat(mulFloat(aimX, aimX), mulFloat(aimY, aimY)) <= 0.25 ** 2) return NEUTRAL;
  return {
    x: Math.abs(aimX) > f32(0.3) ? Math.sign(aimX) : 0,
    y: Math.abs(aimY) > f32(0.7) ? Math.sign(aimY) : 0,
    aimX, aimY,
  };
}

class MenuAxis {
  private readonly overlap = new AxisOverlap(OverlapBehavior.TakeNewer);
  private direction = 0;
  private nextRepeat = 0;

  update(time: number, negative: boolean, positive: boolean, enabled: boolean) {
    const direction = this.overlap.resolve(negative, positive);
    if (!enabled || direction !== this.direction) {
      this.direction = direction;
      this.nextRepeat = time + 400;
      return enabled ? direction : 0;
    }
    if (!direction || time < this.nextRepeat) return 0;
    // Keep the repeat cadence at uneven render rates, without catching
    // up a queue of skipped selections after a long frame.
    this.nextRepeat += (1 + Math.floor((time - this.nextRepeat) / 100)) * 100;
    return direction;
  }
}

function samplePads(pads: readonly (Pad | null)[], current: number | undefined) {
  let candidate;
  for (const pad of pads) {
    if (!pad?.connected || pad.mapping !== "standard") continue;
    const stick = readStick(pad.axes);
    let buttons = 0;
    for (let i = 0; i <= PAD.Right; i++) {
      const button = pad.buttons[i];
      if (button && (button.pressed || f32(button.value) > BUTTON_THRESHOLD)) buttons |= 1 << i;
    }
    const moving = buttons !== 0 || stick !== NEUTRAL;
    if (pad.index === current && moving) return { index: pad.index, stick, buttons };
    // An idle device in an earlier slot must not claim the controls.
    if (moving || (pad.index === current && !candidate)) candidate = { index: pad.index, stick, buttons };
  }
  return candidate;
}

export class GamepadInput {
  readonly held = new Set<number>();
  readonly pressed = new Set<number>();
  stick = NEUTRAL;
  menuX = 0;
  menuY = 0;
  // Drives prompts only. Other devices can still hold controls concurrently.
  active = false;
  bindings = loadGamepadBindings();
  private readonly horizontal = new MenuAxis();
  private readonly vertical = new MenuAxis();
  private index?: number;
  private suspended = false;
  private waitForRelease = false;

  constructor(private readonly readPads: ReadPads = () => navigator.getGamepads?.() ?? []) {}

  // Read once per render, even on frames with zero or several simulation
  // ticks. A browser timestamp need not advance for a held control.
  poll(time: number, menu: boolean) {
    if (this.suspended) return;
    let pads;
    try {
      pads = this.readPads();
    } catch (error) {
      // Avoid throwing on every frame in a restricted embed. Retry on focus.
      if (error instanceof Error && error.name === "SecurityError") this.suspended = true;
      this.clear();
      return;
    }
    const sample = samplePads(pads, this.index);
    if (this.waitForRelease) {
      if (!sample) this.waitForRelease = false;
      return;
    }
    if (this.index !== sample?.index) this.clear();
    if (!sample) return;
    this.index = sample.index;
    this.pressed.clear();
    for (let i = 0; i <= PAD.Right; i++) {
      if (sample.buttons & (1 << i)) {
        if (!this.held.has(i)) this.pressed.add(i);
        this.held.add(i);
      } else this.held.delete(i);
    }

    const { stick } = sample;
    const { aimX, aimY } = stick;
    this.menuX = this.horizontal.update(time, this.held.has(PAD.Left) || aimX < -MENU_THRESHOLD,
      this.held.has(PAD.Right) || aimX > MENU_THRESHOLD, menu);
    this.menuY = this.vertical.update(time, this.held.has(PAD.Up) || aimY < -MENU_THRESHOLD,
      this.held.has(PAD.Down) || aimY > MENU_THRESHOLD, menu);
    if (this.pressed.size || this.menuX || this.menuY ||
        (stick !== NEUTRAL && (this.stick === NEUTRAL || stick.x !== this.stick.x || stick.y !== this.stick.y))) {
      this.active = true;
    }
    this.stick = stick;
  }

  private clear() {
    this.index = undefined;
    this.held.clear();
    this.pressed.clear();
    this.stick = NEUTRAL;
    this.menuX = this.horizontal.update(0, false, false, false);
    this.menuY = this.vertical.update(0, false, false, false);
    this.active = false;
  }

  listen(onClear?: () => void) {
    const clear = () => {
      this.clear();
      onClear?.();
    };
    const disconnect = (event: GamepadEvent) => {
      if (event.gamepad.index === this.index) clear();
    };
    const blur = () => {
      this.suspended = true;
      this.waitForRelease = true;
      clear();
    };
    const focus = () => { this.suspended = document.hidden; };
    const visibility = () => document.hidden ? blur() : focus();
    if (document.hidden) blur();
    window.addEventListener("gamepaddisconnected", disconnect);
    window.addEventListener("blur", blur);
    window.addEventListener("pagehide", blur);
    window.addEventListener("focus", focus);
    window.addEventListener("pageshow", focus);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("gamepaddisconnected", disconnect);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pagehide", blur);
      window.removeEventListener("focus", focus);
      window.removeEventListener("pageshow", focus);
      document.removeEventListener("visibilitychange", visibility);
    };
  }
}

// Preserve button history across scene changes. Holding Confirm through
// a scene start must not confirm again or begin a fresh jump.
const inputs = new WeakMap<object, GamepadInput>();

export function gamepadFor(game: object) {
  let input = inputs.get(game);
  if (!input) {
    input = new GamepadInput();
    inputs.set(game, input);
  }
  return input;
}
