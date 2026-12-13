import type Phaser from "phaser";
import { formatKeyBinding, type InputMode, type KeyBindingAction } from "../input/keybindings";
import {
  canMovePauseOption,
  currentPauseOptionLabel,
  isPauseChoiceOption,
  isPauseCommandItem,
  isPauseKeyBindingItem,
  isPauseMenuItemDisabled,
  isPauseSubmenuItem,
  type PauseMenuScreen,
} from "../pause/menu";
import {
  focus,
  gold,
  ink,
  keycap,
  keycapWidth,
  lettering,
  measure,
  mist,
  muted,
  paper,
  star,
} from "./lettering";
import { PixelLayer } from "./PixelLayer";
import type { Brush } from "./station/pixels";

const disabled = "#736782";
const windowRows = 6;
const touchActions = { top: 43, height: 26 };
const touchOptions = { top: 36, height: 18 };

function firstRow(screen: PauseMenuScreen) {
  return Math.max(0, Math.min(screen.selectedIndex - 2, screen.items.length - windowRows));
}

export function pauseTap(screen: PauseMenuScreen, x: number, y: number) {
  if (y >= 149) {
    return screen.kind === "options" && Math.abs(x - 160) < 72 ? { kind: "back" } as const : null;
  }
  if (x < 24 || x > 296) return null;
  const { top, height } = screen.kind === "action" ? touchActions : touchOptions;
  const row = Math.floor((y - top) / height);
  const index = firstRow(screen) + row;
  if (row < 0 || row >= windowRows || index >= screen.items.length) return null;
  if (screen.kind === "options") {
    const option = screen.items[index];
    if (isPauseChoiceOption(option)) {
      // Either arrow steps one way. The caption or value cycles all choices.
      const direction = x >= 188 && x < 221 ? -1 : x >= 253 ? 1 : 0;
      return { kind: "choice", index, direction } as const;
    }
    if (isPauseKeyBindingItem(option)) return null;
  }
  return { kind: "confirm", index } as const;
}

function compactKeys(keys: string[], limit = 3) {
  let text = formatKeyBinding(keys, limit);
  for (let n = limit - 1; n >= 1 && measure(text) > 126; n--) text = formatKeyBinding(keys, n);
  if (measure(text) > 126) return text.slice(0, 18) + "...";
  return text;
}

function pauseHints(screen: PauseMenuScreen, capture: KeyBindingAction | null, mode: InputMode) {
  const controller = mode === "controller";
  const confirm = controller ? "A" : "Enter";
  const cancel = controller ? "B" : "Esc";
  if (screen.kind === "action") return [[confirm, "Select"], [cancel, "Resume"]];
  const item = screen.items[screen.selectedIndex];
  if (item && isPauseKeyBindingItem(item)) {
    if (item.controller && capture) return [[controller ? "Start" : "Esc", "Cancel"]];
    if (!item.controller && controller) return [["B", "Back"]];
    if (capture) return [];
    const hints = [[confirm, "Edit"]];
    if (item.action !== "pause") hints.push([controller ? "Y" : "Bksp", "Clear"]);
    hints.push([cancel, "Back"]);
    return hints;
  }
  if (item && isPauseCommandItem(item)) return [[confirm, "Reset"], [cancel, "Back"]];
  return [["↔", "Change"], [confirm, "Open"], [cancel, "Save"]];
}

// A selection moves the visible window in one step. No tween, scroll
// interpolation, delay or presentation clock participates in pause input.
export function pauseLayout(
  screen: PauseMenuScreen, capture: KeyBindingAction | null, location: string, mode: InputMode = "keyboard",
) {
  const { items, title, selectedIndex } = screen;
  const action = screen.kind === "action";
  const first = firstRow(screen);
  const rows = items.slice(first, first + windowRows).map((item, index) => {
    const i = first + index;
    const selected = i === selectedIndex;
    const option = screen.kind === "options" ? screen.items[i] : null;
    const centered = !option || isPauseCommandItem(option);
    const dim = "disabled" in item && isPauseMenuItemDisabled(item);
    const color = dim ? disabled : selected ? paper : mist;
    const waiting = option && isPauseKeyBindingItem(option) && option.action === capture;
    const choice = option && isPauseChoiceOption(option) ? option : null;
    let value = "";
    if (choice) value = currentPauseOptionLabel(choice);
    else if (option && isPauseKeyBindingItem(option))
      value = waiting ? (option.controller ? "Press button" : "Press key") : compactKeys(option.keys, option.controller ? 4 : 3);
    else if (option && isPauseSubmenuItem(option)) value = ">";
    return {
      label: item.label,
      color,
      value,
      selected,
      centered,
      left: choice ? canMovePauseOption(choice, -1) : null,
      right: choice ? canMovePauseOption(choice, 1) : null,
    };
  });
  const hints = pauseHints(screen, capture, mode);
  const touch = mode === "touch";
  return { title, action, rows, first, total: items.length, location, hints, touch };
}

type Layout = ReturnType<typeof pauseLayout>;

function paintHints(p: Brush, hints: string[][], y: number) {
  const sizes = hints.map(([key, label]) => keycapWidth(key) + 5 + measure(label));
  let x = Math.round((320 - sizes.reduce((a, b) => a + b) - 16 * (hints.length - 1)) / 2);
  hints.forEach(([key, label], index) => {
    const w = keycap(p, x, y, key);
    lettering(p, label, x + w + 5, y + 3, mist, { align: "left", shadow: ink });
    x += sizes[index] + 16;
  });
}
function paint(p: Brush, layout: Layout) {
  const { c, r, alpha } = p;
  c.clearRect(0, 0, 320, 180);
  alpha(0.72, () => r(0, 0, 320, 180, "#110d21"));
  const { title, rows, action, first, total, location, hints, touch } = layout;
  const titleY = action && !touch ? 18 : 11;
  const headerStyle = { scale: 2, bold: true, spacing: 3, shadow: "#603141" };
  lettering(p, title, 160, titleY, paper, headerStyle);
  const extent = Math.floor(measure(title, headerStyle) / 2) + 12;
  for (const side of [-1, 1]) star(p, 160 + extent * side, titleY + 6, gold, 3);
  if (action) lettering(p, location, 160, touch ? 160 : 41, gold, { shadow: ink });
  r(42, action && !touch ? 55 : 33, 236, 1, "#654052");
  r(42, 149, 236, 1, "#654052");
  rows.forEach((row, i) => {
    const y = action
      ? touch ? touchActions.top + 10 + i * touchActions.height : 66 + i * 20
      : touchOptions.top + 6 + i * touchOptions.height;
    const { label, color, selected, centered } = row;
    const style = { bold: centered, spacing: centered ? 2 : 1, shadow: ink };
    if (selected) {
      if (centered) focus(p, 160, y + 3, measure(label, style));
      else {
        alpha(0.65, () => r(34, y - 4, 252, 15, "#643646"));
        r(34, y - 4, 2, 15, gold);
        star(p, 43, y + 3);
      }
    }
    lettering(p, label, centered ? 160 : 51, y, color, { ...style, align: centered ? "center" : "left" });
    if (row.left !== null) {
      lettering(p, "<", 204, y, row.left ? gold : disabled);
      lettering(p, ">", 269, y, row.right ? gold : disabled);
      lettering(p, row.value, 237, y, selected ? gold : color, { shadow: ink });
    } else if (row.value)
      lettering(p, row.value, 269, y, selected ? gold : color, { align: "right", shadow: ink });
  });
  if (total > rows.length) {
    r(293, 38, 1, 106, "#513750");
    r(292, 38 + Math.round((first * 106) / total), 3, Math.round((rows.length * 106) / total), muted);
  }
  if (touch) {
    if (!action) keycap(p, 160 - Math.floor(keycapWidth("Done") / 2), 157, "Done");
  } else if (hints.length) paintHints(p, hints, 157);
  else lettering(p, "Press a key to add or remove it", 160, 160, gold);
}

export class PauseOverlay {
  private layer: PixelLayer;
  private frame = "";
  constructor(scene: Phaser.Scene) {
    this.layer = new PixelLayer(scene, "pause-overlay", 40);
    this.hide();
  }
  render(screen: PauseMenuScreen, capture: KeyBindingAction | null = null, location = "", mode: InputMode = "keyboard") {
    const state = pauseLayout(screen, capture, location, mode);
    this.layer.image.setVisible(true);
    const frame = JSON.stringify(state);
    if (frame === this.frame) return;
    paint(this.layer.brush, state);
    this.layer.refresh();
    this.frame = frame;
  }
  hide() {
    this.layer.image.setVisible(false);
  }
  destroy() {
    this.layer.destroy();
  }
}
