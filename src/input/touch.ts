import type { KeyBindingAction, KeyBindings } from "./keybindings";
import type { PlayerBinding } from "./PlayerControls";
import type { TouchOptions } from "./touchOptions";

export type TouchAction = PlayerBinding | "pause";
export type TouchButton = "stick" | "jump" | "dash" | "crouchDash" | "grab" | "pause";

export function prefersTouch() {
  return window.matchMedia("(pointer: coarse)").matches;
}

// Also accept an actual finger on a hybrid device with a primary mouse.
// Use the fitted canvas bounds so taps in letterboxed layouts stay aligned.
export function listenForTaps(canvas: HTMLCanvasElement, touch: boolean, tap: (x: number, y: number) => void) {
  canvas.classList.toggle("touch-screen", touch);
  let start: PointerEvent | null = null;
  const down = (event: PointerEvent) => {
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    event.preventDefault();
    start = event;
  };
  const finish = (event: PointerEvent) => {
    if (!start || start.pointerId !== event.pointerId) return;
    const moved = Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY);
    start = null;
    if (event.type !== "pointerup" || moved > 14) return;
    const bounds = canvas.getBoundingClientRect();
    canvas.classList.add("touch-screen");
    tap(
      (event.clientX - bounds.left) * canvas.width / bounds.width,
      (event.clientY - bounds.top) * canvas.height / bounds.height,
    );
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointerup", finish);
  canvas.addEventListener("pointercancel", finish);
  return () => {
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointerup", finish);
    canvas.removeEventListener("pointercancel", finish);
    canvas.classList.remove("touch-screen");
  };
}

// These are independent input sources, like a second binding for an action.
// They never appear in keyboard configuration, saved keys or DOM key events.
export const TOUCH_CODES: Record<TouchAction, symbol> = {
  left: Symbol("left"),
  right: Symbol("right"),
  up: Symbol("up"),
  down: Symbol("down"),
  jump: Symbol("jump"),
  dash: Symbol("dash"),
  crouchDash: Symbol("crouchDash"),
  grab: Symbol("grab"),
  pause: Symbol("pause"),
};

export type InputCode = string | symbol;
export type InputBindings = Record<KeyBindingAction, readonly InputCode[]>;

export function withTouchBindings(keys: KeyBindings): InputBindings {
  const bindings: InputBindings = { ...keys };
  for (const action of Object.keys(TOUCH_CODES) as TouchAction[]) {
    bindings[action] = [...keys[action], TOUCH_CODES[action]];
  }
  // Jump also skips the death wipe, just like the default C binding.
  bindings.confirm = [...keys.confirm, TOUCH_CODES.jump];
  return bindings;
}

// Coordinates are relative to the fixed center, in units of the stick radius.
// Use the same digital directions as the arrow keys, even outside the rim.
export function stickDirection(x: number, y: number) {
  if (x * x + y * y < 0.22 ** 2) return { x: 0, y: 0 };
  const slope = Math.SQRT2 - 1; // tan(22.5 degrees)
  return {
    x: Math.abs(x) > Math.abs(y) * slope ? Math.sign(x) : 0,
    y: Math.abs(y) > Math.abs(x) * slope ? Math.sign(y) : 0,
  };
}

function canSlide(button: TouchButton) {
  return button === "jump" || button === "dash" || button === "crouchDash";
}

// Pointer events only update what is held. The scene samples edges and
// advances its buffers on exactly the same fixed ticks as keyboard input.
export class TouchInput {
  private readonly owners = new Map<number, TouchButton>();
  private readonly held = new Set<TouchAction>();

  constructor(
    private readonly change: (action: TouchAction, down: boolean) => void,
    private readonly options: Pick<TouchOptions, "grab"> = { grab: "Hold" },
  ) {}

  private owns(button: TouchButton) {
    for (const owner of this.owners.values()) if (owner === button) return true;
    return false;
  }

  private set(action: TouchAction, down: boolean) {
    if (this.held.has(action) === down) return;
    if (down) this.held.add(action);
    else this.held.delete(action);
    this.change(action, down);
  }

  press(id: number, button: TouchButton) {
    if (this.owners.has(id) || (button === "stick" && this.owns("stick"))) return false;
    if (button === "grab" && this.options.grab === "Toggle") {
      if (!this.owns("grab")) this.set("grab", !this.held.has("grab"));
    } else if (button !== "stick") {
      this.set(button, true);
    }
    this.owners.set(id, button);
    return true;
  }

  aim(id: number, x: number, y: number) {
    if (this.owners.get(id) !== "stick") return;
    const direction = stickDirection(x, y);
    this.set("left", direction.x < 0);
    this.set("right", direction.x > 0);
    this.set("up", direction.y < 0);
    this.set("down", direction.y > 0);
    return direction;
  }

  slide(id: number, to: TouchButton) {
    const from = this.owners.get(id);
    if (from && from !== to && canSlide(from) && canSlide(to)) {
      this.release(id);
      this.press(id, to);
    }
  }

  release(id: number, cancelled = false) {
    const button = this.owners.get(id);
    if (!button) return;
    if (button === "stick") this.aim(id, 0, 0);
    this.owners.delete(id);
    const latched = button === "grab" && this.options.grab === "Toggle" && !cancelled;
    if (button !== "stick" && !latched && !this.owns(button)) this.set(button, false);
    return button;
  }

  clear() {
    this.owners.clear();
    for (const action of this.held) this.set(action, false);
  }
}
