import type Phaser from "phaser";
import { keyDisplayName, type KeyBindings } from "../input/keybindings";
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
  const guide = [
    [left === "←" && right === "→" ? "↔" : left + "/" + right, "Move"],
    [keyName(bindings.jump), "Jump"],
    [keyName(bindings.dash), "Dash"],
    [keyName(bindings.grab), "Grab"],
    [keyName(bindings.pause), "Pause"],
  ].map(([key, label]) => ({ key, label, width: keycapWidth(key) + 3 + measure(label) }));
  let total = guide.reduce((sum, item) => sum + item.width, 0);
  for (const item of [...guide].sort((a, b) => measure(b.key) - measure(a.key))) {
    if (total <= 284) break;
    const short =
      item.label === "Move"
        ? compact(left).slice(0, 2) + "/" + compact(right).slice(0, 2)
        : compact(item.key);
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

// This sign observes the first controllable steps. It never consumes a key,
// waits for confirmation, or changes how a held input reaches the player.
export class ControlGuide {
  private layer: PixelLayer;
  private alpha = 0;
  private leaving = false;

  constructor(scene: Phaser.Scene, bindings: KeyBindings) {
    this.layer = new PixelLayer(scene, "control-guide", 12);
    this.layer.image.setVisible(false);
    this.paint(bindings);
  }

  paint(bindings: KeyBindings) {
    const keys = guideKeys(bindings);
    const p = this.layer.brush;
    const { r, dot, alpha } = p;
    const left = Math.max(2, keys[0].x - 10);
    const width = 320 - 2 * left;
    p.c.clearRect(0, 0, 320, 180);
    for (const x of [left + 9, left + width - 10]) {
      r(x - 1, 0, 3, 10, ink);
      r(x, 0, 1, 10, "#98624d");
    }
    alpha(0.94, () => r(left, 9, width, 24, ink));
    r(left + 1, 10, width - 2, 1, "#a66b53");
    r(left + 1, 31, width - 2, 1, "#664051");
    for (const x of [left + 2, left + width - 3]) dot(x, 20, gold);
    for (const { x, key, label } of keys) {
      const w = keycap(p, x, 14, key);
      lettering(p, label, x + w + 3, 17, mist, { align: "left", shadow: ink });
    }
    this.layer.refresh();
  }

  step(player: PlayerSnapshot, dt: number) {
    if (!player.inControl) return;
    this.leaving ||= player.vx !== 0 || player.vy !== 0 || player.state === "dash";
    this.alpha = Math.max(0, Math.min(1, this.alpha + (this.leaving ? -5 : 6) * dt));
    this.layer.image.setAlpha(this.alpha);
  }

  get finished() {
    return this.leaving && this.alpha === 0;
  }

  show(enabled: boolean) {
    this.layer.image.setVisible(enabled && this.alpha > 0);
  }

  destroy() {
    this.layer.destroy();
  }
}
