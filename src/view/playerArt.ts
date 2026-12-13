import { COLORS } from "../constants";
import type { PlayerSnapshot } from "../player/types";
import { SQRT11_GLYPHS, type Sqrt11Pose } from "./playerGlyph";
import { rasterizeHair, type HairPoint } from "./playerHair";

// Presentation only. All positions are local to the world-space foot point.
// The two numerals take turns leading, pushing off and reaching for a hold.
type Stroke = [lean: number, foot: number, lift: number];
type Stance = [back: Stroke, front: Stroke];
const stances = {
  idle: [
    [0, 0, 0],
    [0, 0, 0],
  ],
  push: [
    [1, -2, 2],
    [1, 1, 0],
  ],
  pass: [
    [0, 0, 1],
    [0, 0, 0],
  ],
  reach: [
    [1, -1, 0],
    [1, 2, 1],
  ],
  rise: [
    [0, -1, 0],
    [0, 1, 2],
  ],
  fall: [
    [0, -1, 1],
    [0, 1, 0],
  ],
  dive: [
    [0, 0, 0],
    [0, 0, 1],
  ],
  grip: [
    [0, 0, 1],
    [0, 0, 2],
  ],
  pull: [
    [0, -1, 2],
    [0, 0, 0],
  ],
  slide: [
    [0, -2, 0],
    [0, -1, 1],
  ],
  dash: [
    [1, -3, 2],
    [1, -1, 1],
  ],
  duck: [
    [0, -1, 0],
    [0, 0, 0],
  ],
} satisfies Record<string, Stance>;

export type StanceName = keyof typeof stances;
type Motion = Pick<
  PlayerSnapshot,
  "isCrouched" | "isFastFalling" | "state" | "vx" | "vy" | "onGround" | "wallDustDir"
>;
export function stanceFor(player: Motion, seconds: number): StanceName {
  if (player.isCrouched) return "duck";
  if (player.state === "dash") return "dash";
  if (player.state === "climb") return player.vy < 0 && Math.floor(seconds * 9) % 2 ? "pull" : "grip";
  if (player.wallDustDir) return "slide";
  if (player.isFastFalling) return "dive";
  if (!player.onGround) return player.vy < -8 ? "rise" : "fall";
  if (Math.abs(player.vx) < 8) return "idle";
  return (["push", "pass", "reach", "idle"] as const)[Math.floor(seconds * 12) % 4];
}

export interface PlayerArt {
  pose: Sqrt11Pose;
  stance: StanceName;
  facing: 1 | -1;
  points: readonly HairPoint[] | null;
  hair: number;
  body: number;
  scaleX: number;
  scaleY: number;
  ghost: boolean;
}

export interface StrokeRun {
  x: number;
  y: number;
  width: number;
  color: number;
}

function hairPalette(color: number) {
  if (color === COLORS.playerOneDash) return [0xffac72, 0xff574d, color];
  if (color === COLORS.playerNoDash) return [0xc4f8ff, color, 0x286ad2];
  if (color === COLORS.playerTwoDash) return [0xffd3fc, color, 0xa938aa];
  if (color === COLORS.playerHairFlash) return [color, color, color];
  // Spending a dash blends through intermediate colors on the simulation
  // clock. Keep the glint on those frames, too.
  const tint = (gain: number, lift: number) => {
    const channel = (shift: number) => Math.round(((color >> shift) & 255) * gain + lift);
    return (channel(16) << 16) | (channel(8) << 8) | channel(0);
  };
  return [tint(0.45, 138), color, tint(0.78, 0)];
}

function hookRows({ pose, facing, points }: PlayerArt) {
  // Resolve in the chain's original coordinate system before adding the
  // extra stroke weight. The attachment and all spring distances stay fixed.
  if (points) {
    return rasterizeHair(points, pose, facing).map((run) => ({
      y: run.y,
      left: facing === 1 ? run.left : -run.right - 1,
      end: facing === 1 ? run.right + 1 : -run.left,
    }));
  }
  const glyph = SQRT11_GLYPHS[pose];
  return glyph.hairRows.flatMap((row, i) =>
    row.map(([x, w]) => ({
      y: i - glyph.height,
      left: x - glyph.width / 2,
      end: x + w - glyph.width / 2,
    })),
  );
}

// Composite in integer pixels before drawing. Overdraw would visibly darken
// the semitransparent trail wherever the two digits and the hook touch.
export function playerInk(frame: PlayerArt): StrokeRun[] {
  const { pose, facing, hair, body, scaleX, scaleY, ghost, stance } = frame;
  const crouch = pose === "duck";
  const [glint, mid, shade] = hairPalette(hair);
  const tired = body === COLORS.playerTiredFlash;
  const caps = ghost ? glint : tired ? 0xffb98e : 0xdaf2ff;
  const face = ghost ? mid : tired ? 0xff623e : 0x91b5ff;
  const side = ghost ? shade : body;
  const outline = ghost ? shade : 0x100e21;
  const rows = new Map<number, Map<number, number>>();
  function pixel(x: number, y: number, color: number, under = false) {
    let row = rows.get(y);
    if (!row) {
      row = new Map();
      rows.set(y, row);
    }
    if (!under || !row.has(x)) row.set(x, color);
  }
  function stroke(x: number, y: number, w: number, h: number, color: number) {
    const x0 = Math.round(x * scaleX),
      y0 = Math.round(y * scaleY);
    const endX = Math.max(x0 + 1, Math.round((x + w) * scaleX));
    const endY = Math.max(y0 + 1, Math.round((y + h) * scaleY));
    for (let i = x0; i < endX; i++)
      for (let j = y0; j < endY; j++) {
        pixel(facing === 1 ? i : -i - 1, j, color);
      }
  }
  const hairX = (x: number) => Math.round(x * 1.25);
  const hairY = (y: number) => Math.round(y * (crouch ? 1.16 : 1.22));
  const top = crouch ? -6 : -10;
  for (const { left, end, y } of hookRows(frame)) {
    const a = hairX(left),
      b = hairX(end),
      v = hairY(y);
    const height = hairY(y + 1) - v;
    stroke(a, v, b - a, height, y === top ? glint : y < top + 3 ? mid : shade);
    if (y > top + 2 && v < -1) stroke(a, v, Math.max(1, b - a - 1), 1, mid);
    if (y === top) stroke(a, v + 1, b - a, 1, mid);
  }
  // The tips are deliberately distinct at rest, including when motion of the
  // hook is disabled. Raised feet tuck into the silhouette on each stride.
  stances[stance].forEach(([lean, foot, lift], i) => {
    const start = crouch ? -4 : -8;
    const x = i * 3;
    const end = -1 - lift;
    for (let y = start; y <= end; y++) {
      const u = (y - start) / (end - start);
      const col = x + Math.round(lean + (foot - lean) * u * u);
      stroke(col, y, 2, 1, side);
      stroke(col, y, 1, 1, y < start + 2 ? caps : face);
      if (y === start + 1) stroke(col - 1, y, 1, 1, face);
      if (y === end) stroke(col, y, 2, 1, side);
    }
  });
  if (stance === "grip" || stance === "pull" || stance === "slide") {
    stroke(4, stance === "pull" ? -9 : -7, 1, 2, caps);
  }
  if (!ghost) {
    // Outline the union once. The bottom edge rests exactly on the floor.
    const silhouette = [...rows].map(([y, row]) => ({ y, columns: [...row.keys()] }));
    for (const { y, columns } of silhouette)
      for (const x of columns) {
        pixel(x - 1, y, outline, true);
        pixel(x + 1, y, outline, true);
        pixel(x, y - 1, outline, true);
        if (y < -1) pixel(x, y + 1, outline, true);
      }
  }
  const result: StrokeRun[] = [];
  for (const [y, row] of rows) {
    let previous: StrokeRun | undefined;
    for (const x of [...row.keys()].sort((a, b) => a - b)) {
      const color = row.get(x)!;
      if (previous && previous.color === color && x === previous.x + previous.width) previous.width++;
      else {
        previous = { x, y, color, width: 1 };
        result.push(previous);
      }
    }
  }
  return result;
}
