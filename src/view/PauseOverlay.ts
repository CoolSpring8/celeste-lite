import Phaser from "phaser";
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
import { VIEWPORT } from "../constants";
import { formatKeyBinding, type KeyBindingAction } from "../input/keybindings";

interface PauseRowView {
  label?: Phaser.GameObjects.Text;
  leftArrow?: Phaser.GameObjects.Text;
  value?: Phaser.GameObjects.Text;
  rightArrow?: Phaser.GameObjects.Text;
}

const OVERLAY_DEPTH = 40;
const LAYOUT_WIDTH = 236;
const ACTION_ROW_HEIGHT = 16;
const OPTIONS_ROW_HEIGHT = 18;
const ROW_GAP = 4;
const TITLE_TO_ROWS_GAP = 14;
const ROWS_TO_HINT_GAP = 16;
const SCROLL_MARGIN = 12;
const COLOR_TITLE = "#f7f7ff";
const COLOR_SELECTED = "#ffffff";
const COLOR_TEXT = "#aeb3d8";
const COLOR_MUTED = "#7c83b7";
const COLOR_DISABLED = "#4d526f";

function setTextColor(text: Phaser.GameObjects.Text, color: string): void {
  // Phaser rebuilds and uploads the text texture on every setColor call.
  if (text.style.color !== color) {
    text.setColor(color);
  }
}

export class PauseOverlay {
  private readonly container: Phaser.GameObjects.Container;
  private readonly backdrop: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly rows: PauseRowView[] = [];
  private screenKey = "";
  private scrollOffset = 0;

  constructor(scene: Phaser.Scene) {
    this.container = scene.add.container(0, 0).setDepth(OVERLAY_DEPTH).setScrollFactor(0);
    this.backdrop = scene.add.graphics();
    this.title = scene.add.text(0, 0, "", {
      fontFamily: "monospace",
      fontSize: "18px",
      color: COLOR_TITLE,
      align: "center",
    });
    this.hint = scene.add.text(0, 0, "", {
      fontFamily: "monospace",
      fontSize: "8px",
      color: COLOR_MUTED,
      align: "center",
      wordWrap: { width: LAYOUT_WIDTH, useAdvancedWrap: true },
    });

    this.container.add([this.backdrop, this.title, this.hint]);
    this.hide();
  }

  render(screen: PauseMenuScreen, captureAction: KeyBindingAction | null = null): void {
    this.container.setVisible(true);

    const rowHeight = screen.kind === "options" ? OPTIONS_ROW_HEIGHT : ACTION_ROW_HEIGHT;
    const itemHeight = screen.items.length * rowHeight + Math.max(0, screen.items.length - 1) * ROW_GAP;
    const titleSize = screen.title === "PAUSED" ? 22 : 16;
    const blockHeight = titleSize + TITLE_TO_ROWS_GAP + itemHeight + ROWS_TO_HINT_GAP + 18;
    const scrollable = blockHeight > VIEWPORT.height - SCROLL_MARGIN * 2;
    const top = scrollable ? SCROLL_MARGIN : Math.round((VIEWPORT.height - blockHeight) * 0.5);
    const centerX = Math.round(VIEWPORT.width * 0.5);
    const layoutLeft = Math.round((VIEWPORT.width - LAYOUT_WIDTH) * 0.5);
    const rowStartY = top + titleSize + TITLE_TO_ROWS_GAP;
    const hintY = scrollable ? VIEWPORT.height - SCROLL_MARGIN : rowStartY + itemHeight + ROWS_TO_HINT_GAP;
    const visibleRowsHeight = Math.max(rowHeight, hintY - ROWS_TO_HINT_GAP - rowStartY);
    const scrollTarget = scrollable
      ? this.scrollTarget(screen.selectedIndex, rowHeight, itemHeight, visibleRowsHeight)
      : 0;
    const key = `${screen.title}:${screen.kind}`;
    if (key !== this.screenKey || !scrollable) {
      this.screenKey = key;
      this.scrollOffset = scrollTarget;
    } else {
      this.scrollOffset = Phaser.Math.Linear(this.scrollOffset, scrollTarget, 0.35);
      if (Math.abs(this.scrollOffset - scrollTarget) < 0.25) {
        this.scrollOffset = scrollTarget;
      }
    }

    this.redrawBackdrop();
    this.title
      .setText(screen.title)
      .setFontSize(titleSize)
      .setOrigin(0.5, 0)
      .setPosition(centerX, top);

    const right = layoutLeft + LAYOUT_WIDTH;
    const rowCount = Math.max(screen.items.length, this.rows.length);
    for (let i = 0; i < rowCount; i++) {
      const row = this.rows[i] ??= {};
      const y = rowStartY + i * (rowHeight + ROW_GAP) - this.scrollOffset;
      const rowVisible = !scrollable ||
        (y >= rowStartY - rowHeight && y <= rowStartY + visibleRowsHeight);
      const item = screen.items[i];
      if (!item || !rowVisible) {
        row.label?.setVisible(false);
        row.leftArrow?.setVisible(false);
        row.value?.setVisible(false);
        row.rightArrow?.setVisible(false);
        continue;
      }

      const option = screen.kind === "options" ? screen.items[i] : null;
      const centered = !option || isPauseCommandItem(option);
      const disabled = "disabled" in item && isPauseMenuItemDisabled(item);
      const color = disabled ? COLOR_DISABLED : i === screen.selectedIndex ? COLOR_SELECTED : COLOR_TEXT;
      this.showText(row, "label", item.label, color, centered ? 12 : 11)
        .setPosition(centered ? centerX : layoutLeft, y)
        .setOrigin(centered ? 0.5 : 0, 0);

      if (option && isPauseChoiceOption(option)) {
        this.showText(row, "leftArrow", "<", canMovePauseOption(option, -1) ? color : COLOR_DISABLED)
          .setPosition(right - 62, y)
          .setOrigin(1, 0);
        this.showText(row, "value", currentPauseOptionLabel(option), color)
          .setPosition(right - 38, y)
          .setOrigin(0.5, 0);
        this.showText(row, "rightArrow", ">", canMovePauseOption(option, 1) ? color : COLOR_DISABLED)
          .setPosition(right - 14, y)
          .setOrigin(0, 0);
        continue;
      }

      row.leftArrow?.setVisible(false);
      row.rightArrow?.setVisible(false);
      if (option && isPauseSubmenuItem(option)) {
        this.showText(row, "value", ">", color)
          .setPosition(right - 14, y)
          .setOrigin(0, 0);
      } else if (option && isPauseKeyBindingItem(option)) {
        const waiting = captureAction === option.action;
        const value = waiting ? "PRESS KEY" : formatKeyBinding(option.keys);
        this.showText(row, "value", value, waiting ? COLOR_SELECTED : color)
          .setPosition(right - 48, y)
          .setOrigin(0.5, 0);
      } else {
        row.value?.setVisible(false);
      }
    }

    this.hint
      .setText(this.hintText(screen))
      .setPosition(centerX, hintY)
      .setOrigin(0.5, 0.5);
  }

  hide(): void {
    this.container.setVisible(false);
  }

  destroy(): void {
    this.rows.length = 0;
    this.container.destroy(true);
  }

  private redrawBackdrop(): void {
    this.backdrop.clear();
    this.backdrop.fillStyle(0x04050b, 0.68);
    this.backdrop.fillRect(0, 0, VIEWPORT.width, VIEWPORT.height);
  }

  private showText(
    row: PauseRowView,
    part: keyof PauseRowView,
    value: string,
    color: string,
    fontSize = 11,
  ): Phaser.GameObjects.Text {
    const text = row[part];
    if (text) {
      text.setVisible(true).setText(value).setFontSize(fontSize);
      setTextColor(text, color);
      return text;
    }

    // Each new Text uploads a texture. Create only visible parts, already styled.
    const created = this.container.scene.add.text(0, 0, value, {
      fontFamily: "monospace",
      fontSize,
      color,
    });
    row[part] = created;
    this.container.add(created);
    return created;
  }

  private hintText(screen: PauseMenuScreen): string {
    if (screen.kind === "options") {
      if (screen.title === "KEYBOARD CONFIG") {
        const selected = screen.items[screen.selectedIndex];
        if (selected && isPauseKeyBindingItem(selected) && selected.action === "pause") {
          return "ENTER TO EDIT  |  KEEP AT LEAST ONE PAUSE KEY";
        }
        return "C/ENTER: ADD/REMOVE  |  LEFT/RIGHT/BKSP: CLEAR  |  X/ESC: BACK";
      }

      return "UP/DOWN: SELECT  |  LEFT/RIGHT: CHANGE  |  C/ENTER: OPEN  |  X/ESC: SAVE";
    }

    if (screen.title === "PAUSED") {
      return "UP/DOWN: SELECT  |  C: CONFIRM  |  X/ESC: RESUME";
    }

    return "UP/DOWN: SELECT  |  C: CONFIRM  |  X/ESC: BACK";
  }

  private scrollTarget(
    selectedIndex: number,
    rowHeight: number,
    itemHeight: number,
    visibleRowsHeight: number,
  ): number {
    const rowTop = selectedIndex * (rowHeight + ROW_GAP);
    const centered = rowTop - (visibleRowsHeight - rowHeight) * 0.5;
    return Phaser.Math.Clamp(centered, 0, Math.max(0, itemHeight - visibleRowsHeight));
  }
}
