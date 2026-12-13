import type Phaser from "phaser";
import { buttonName, type GamepadBindings } from "../input/gamepadBindings";
import { keyDisplayName, type KeyBindings } from "../input/keybindings";
import type { TouchOptions } from "../input/touchOptions";
import { approach } from "../player/math";
import type { PlayerSnapshot } from "../player/types";
import { PixelLayer } from "./PixelLayer";
import { gold, ink, keycap, keycapWidth, lettering, measure, mist } from "./lettering";

const arrows: Record<string, string> = {
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
  ArrowDown: "↓",
};

function keyName([code]: string[]) {
  return code ? arrows[code] ?? keyDisplayName(code) : "-";
}

function compact(name: string) {
  return name
    .replace("SHIFT", "SHF")
    .replace("CTRL", "CTL")
    .replace("PAGE ", "PG")
    .replace("DOWN", "DN")
    .replace("NUM ", "N")
    .replace("BACKSPACE", "BKSP")
    .replace(/ /g, "")
    .slice(0, 4);
}

// Space, modifiers and paired movement keys take different amounts of room.
// Shorten the widest captions only when the five actions no longer fit.
export function guideKeys(bindings: KeyBindings) {
  const left = keyName(bindings.left);
  const right = keyName(bindings.right);
  return layoutGuide([
    [left === "←" && right === "→" ? "↔" : left + "/" + right, "Move"],
    [keyName(bindings.jump), "Jump"],
    [keyName(bindings.dash), "Dash"],
    [keyName(bindings.grab), "Grab"],
    [keyName(bindings.pause), "Pause"],
  ], (key, label) => label === "Move"
    ? compact(left).slice(0, 2) + "/" + compact(right).slice(0, 2)
    : compact(key));
}

export function controllerGuideKeys(bindings: GamepadBindings) {
  const pair = (buttons: readonly number[]) => buttons.slice(0, 2).map(buttonName).join("/") || "-";
  return layoutGuide([
    ["LS", "Move"],
    [pair(bindings.jump), "Jump"],
    [pair(bindings.dash), "Dash"],
    [pair(bindings.grab), "Grab"],
    ["Start", "Pause"],
  ], key => key.split("/")[0]);
}

function layoutGuide(labels: string[][], shorten: (key: string, label: string) => string) {
  const guide = labels.map(([key, label]) => ({ key, label, width: keycapWidth(key) + 3 + measure(label) }));
  let total = guide.reduce((sum, item) => sum + item.width, 0);
  for (const item of [...guide].sort((a, b) => measure(b.key) - measure(a.key))) {
    if (total <= 284) break;
    const short = shorten(item.key, item.label);
    if (measure(short) >= measure(item.key)) continue;
    const saved = keycapWidth(item.key) - keycapWidth(short);
    item.key = short;
    item.width -= saved;
    total -= saved;
  }
  const gap = Math.min(12, (304 - total) / (guide.length - 1));
  let x = (320 - total - gap * (guide.length - 1)) / 2;
  return guide.map((item) => {
    const position = Math.round(x);
    x += item.width + gap;
    return { ...item, x: position };
  });
}

// The sign follows motion in the opening room without consuming any inputs.
const MOVING_ALPHA = 0.25;

export class ControlGuide {
  private layer: PixelLayer;
  private alpha = 0;

  constructor(scene: Phaser.Scene) {
    this.layer = new PixelLayer(scene, "control-guide", 12);
    this.layer.image.setVisible(false);
  }

  private sign(left: number) {
    const p = this.layer.brush;
    const { r, dot } = p;
    const width = 320 - 2 * left;
    p.c.clearRect(0, 0, 320, 180);
    for (const x of [left + 9, left + width - 10]) {
      r(x - 1, 0, 3, 10, ink);
      r(x, 0, 1, 10, "#98624d");
    }
    r(left, 9, width, 24, ink);
    r(left + 1, 10, width - 2, 1, "#a66b53");
    r(left + 1, 31, width - 2, 1, "#664051");
    for (const x of [left + 2, left + width - 3]) dot(x, 20, gold);
    return p;
  }

  paintTouch(grab: TouchOptions["grab"]) {
    const hint = "Stick to move + aim  ·  " + (grab === "Hold" ? "Hold" : "Tap") + " Grab to climb";
    const p = this.sign(Math.floor((320 - measure(hint)) / 2) - 10);
    lettering(p, hint, 160, 17, mist, { shadow: ink });
    this.layer.refresh();
  }

  paint(bindings: KeyBindings) {
    this.paintKeys(guideKeys(bindings));
  }

  paintController(bindings: GamepadBindings) {
    this.paintKeys(controllerGuideKeys(bindings));
  }

  private paintKeys(keys: ReturnType<typeof guideKeys>) {
    const p = this.sign(Math.max(2, keys[0].x - 10));
    for (const { x, key, label } of keys) {
      const w = keycap(p, x, 14, key);
      lettering(p, label, x + w + 3, 17, mist, { align: "left", shadow: ink });
    }
    this.layer.refresh();
  }

  step(player: PlayerSnapshot | undefined, dt: number) {
    let target = 0;
    if (player?.inControl) {
      const moving = player.vx !== 0 || player.vy !== 0 || player.state === "dash";
      target = moving ? MOVING_ALPHA : 1;
    }
    if (this.alpha === target) return;
    this.alpha = approach(this.alpha, target, 6 * dt);
    this.layer.image.setAlpha(this.alpha);
  }

  show(enabled: boolean) {
    this.layer.image.setVisible(enabled && this.alpha > 0);
  }

  destroy() {
    this.layer.destroy();
  }
}
