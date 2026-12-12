import type Phaser from "phaser";
import { VIEWPORT } from "../constants";
import type { InputHistoryRow } from "../input/InputHistory";

const CELL = 10;
const CENTER = CELL / 2;
const MARGIN = 5;
const COUNT_X = 5 * CELL + 2;
const HISTORY_DEPTH = 31; // Above the respawn wipe and intro iris, below the pause menu.
const INK = "#090914";
const PAPER = "#ffffff";
const ARROW = "#cfeef2";

// Integer-pixel glyphs stay sharp at the game's native 320×180 resolution.
const DIGITS: Record<string, string[]> = {
  0: ["111", "101", "101", "101", "111"],
  1: ["010", "110", "010", "010", "111"],
  2: ["111", "001", "111", "100", "111"],
  3: ["111", "001", "111", "001", "111"],
  4: ["101", "101", "111", "001", "001"],
  5: ["111", "100", "111", "001", "111"],
  6: ["111", "100", "111", "101", "111"],
  7: ["111", "001", "010", "010", "010"],
  8: ["111", "101", "111", "101", "111"],
  9: ["111", "101", "111", "001", "111"],
  "+": ["000", "010", "111", "010", "000"],
};
const BUTTONS = {
  jump:       ["001", "001", "001", "101", "111"],
  dash:       ["10001", "01010", "00100", "01010", "10001"],
  grab:       ["01110", "10000", "10111", "10001", "01110"],
  crouchDash: ["11111", "00010", "00100", "01000", "11111"],
};
const DISC = [
  "000111000", "011111110", "011111110",
  "111111111", "111111111", "111111111",
  "011111110", "011111110", "000111000",
];
const RIGHT = ["0001000", "0001100", "1111110", "1111111", "1111110", "0001100", "0001000"];
const DOWN_RIGHT = ["0100000", "1110000", "0111001", "0011111", "0001111", "0001111", "0011111"];

function stamp(
  ctx: CanvasRenderingContext2D,
  pixels: string[],
  x: number,
  y: number,
  color: string,
  outline = false,
): void {
  ctx.fillStyle = color;
  const pad = outline ? 1 : 0;
  const size = 1 + 2 * pad;
  for (let row = 0; row < pixels.length; row++) {
    for (let col = 0; col < pixels[row].length; col++) {
      if (pixels[row][col] === "1") {
        ctx.fillRect(x + col - pad, y + row - pad, size, size);
      }
    }
  }
}

function drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number): void {
  if (!dx && !dy) return;
  const glyph = dx && dy ? DOWN_RIGHT : RIGHT;
  ctx.save();
  ctx.translate(x + 0.5, y + 0.5);
  if (dx === 0) ctx.transform(0, dy, 1, 0, 0, 0);
  else ctx.scale(dx, dy || 1);
  ctx.translate(-0.5, -0.5);
  stamp(ctx, glyph, -3, -3, INK, true);
  stamp(ctx, glyph, -3, -3, ARROW);
  ctx.restore();
}

function drawButton(ctx: CanvasRenderingContext2D, x: number, y: number, letter: string[]): void {
  stamp(ctx, DISC, x - 4, y - 4, INK, true);
  stamp(ctx, DISC, x - 4, y - 4, PAPER);
  stamp(ctx, letter, x - Math.floor(letter[0].length / 2), y - 2, INK);
}

function drawCount(ctx: CanvasRenderingContext2D, y: number, frames: number): void {
  const digits = frames > 9999 ? "9999+" : String(frames);
  for (const outline of [true, false]) {
    for (let i = 0; i < digits.length; i++) {
      stamp(ctx, DIGITS[digits[i]], COUNT_X + i * 4, y - 2, outline ? INK : PAPER, outline);
    }
  }
}

export class InputHistoryView {
  static readonly width = COUNT_X + 5 * 4;
  static readonly rowCount = Math.floor((VIEWPORT.height - 2 * MARGIN) / CELL);
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly image: Phaser.GameObjects.Image;
  private lastHead?: InputHistoryRow;
  private lastFrames = 0;

  constructor(scene: Phaser.Scene) {
    const texture = scene.textures.createCanvas(
      "input-history",
      InputHistoryView.width,
      InputHistoryView.rowCount * CELL + 1,
    );
    if (!texture) throw new Error("Unable to create input history texture");
    this.texture = texture;
    this.image = scene.add
      .image(VIEWPORT.width - 2, MARGIN, texture)
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(HISTORY_DEPTH)
      .setVisible(false);
  }

  render(rows: readonly InputHistoryRow[] | undefined): void {
    if (!rows?.length) {
      this.image.setVisible(false);
      this.lastHead = undefined;
      return;
    }
    const head = rows[0];
    const sameHead = head === this.lastHead;
    if (sameHead && head.frames === this.lastFrames) return;

    // Holding a combination changes only its counter. Redraw older rows only on a new run.
    const ctx = this.texture.context;
    if (!sameHead) {
      ctx.clearRect(0, 0, this.texture.width, this.texture.height);
      rows.forEach((row, index) => {
        const y = CENTER + index * CELL;
        drawArrow(ctx, CENTER, y, row.x, row.y);
        if (row.jump) drawButton(ctx, CENTER + CELL, y, BUTTONS.jump);
        if (row.dash) drawButton(ctx, CENTER + 2 * CELL, y, BUTTONS.dash);
        if (row.grab) drawButton(ctx, CENTER + 3 * CELL, y, BUTTONS.grab);
        if (row.crouchDash) drawButton(ctx, CENTER + 4 * CELL, y, BUTTONS.crouchDash);
        drawCount(ctx, y, row.frames);
      });
    } else {
      ctx.clearRect(COUNT_X - 1, 0, this.texture.width - COUNT_X + 1, CELL);
      drawCount(ctx, CENTER, head.frames);
    }
    this.lastHead = head;
    this.lastFrames = head.frames;
    this.texture.refresh();
    this.image.setVisible(true);
  }

  destroy(): void {
    this.image.destroy();
    this.texture.destroy();
  }
}
