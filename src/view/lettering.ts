import type { Brush } from "./station/pixels";

// Seven rows of bit masks per character. Keeping the lettering in the same
// grid as the illustration avoids device fonts and subpixel text at 320 × 180.
const glyphs: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [15, 16, 16, 16, 16, 16, 15],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [15, 16, 16, 19, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [7, 2, 2, 2, 2, 2, 7],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 25, 21, 19, 19, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 10, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  "0": [14, 17, 19, 21, 25, 17, 14],
  "1": [2, 6, 2, 2, 2, 2, 7],
  "2": [14, 17, 1, 2, 4, 8, 31],
  "3": [30, 1, 1, 14, 1, 1, 30],
  "4": [2, 6, 10, 18, 31, 2, 2],
  "5": [31, 16, 16, 30, 1, 1, 30],
  "6": [14, 16, 16, 30, 17, 17, 14],
  "7": [31, 1, 2, 4, 4, 8, 8],
  "8": [14, 17, 17, 14, 17, 17, 14],
  "9": [14, 17, 17, 15, 1, 1, 14],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0, 1],
  ",": [0, 0, 0, 0, 0, 1, 2],
  "'": [1, 1, 0, 0, 0, 0, 0],
  ";": [0, 1, 0, 0, 0, 1, 2],
  "`": [2, 1, 0, 0, 0, 0, 0],
  "!": [1, 1, 1, 1, 1, 0, 1],
  "?": [14, 17, 1, 2, 4, 0, 4],
  "-": [0, 0, 0, 15, 0, 0, 0],
  "+": [0, 4, 4, 31, 4, 4, 0],
  "=": [0, 0, 15, 0, 15, 0, 0],
  "[": [7, 4, 4, 4, 4, 4, 7],
  "]": [7, 1, 1, 1, 1, 1, 7],
  "<": [0, 1, 2, 4, 2, 1, 0],
  ">": [0, 4, 2, 1, 2, 4, 0],
  "/": [1, 1, 2, 4, 8, 16, 16],
  "↔": [0, 68, 198, 511, 198, 68, 0],
  "←": [0, 16, 48, 127, 48, 16, 0],
  "→": [0, 4, 6, 127, 6, 4, 0],
  "↑": [4, 14, 31, 4, 4, 4, 4],
  "↓": [4, 4, 4, 4, 31, 14, 4],
  "\\": [16, 16, 8, 4, 2, 1, 1],
  "%": [17, 2, 4, 4, 4, 8, 17],
  ":": [0, 1, 0, 0, 1, 0, 0],
  "·": [0, 0, 0, 1, 0, 0, 0],
  "|": [1, 1, 1, 1, 1, 1, 1],
};

const font = Object.fromEntries(
  Object.entries(glyphs).map(([char, rows]) => [
    char,
    { rows, width: char === " " ? 3 : 32 - Math.clz32(Math.max(...rows)) },
  ]),
);

type TypeStyle = {
  scale?: number;
  spacing?: number;
  bold?: boolean;
  align?: "left" | "right" | "center";
  shadow?: string;
};

export function measure(value: string, style: TypeStyle = {}) {
  const { scale = 1, spacing = 1, bold = false } = style;
  let width = 0;
  for (const letter of value.toUpperCase()) {
    width += (font[letter] ?? font["?"]).width * scale + (bold ? 1 : 0) + spacing;
  }
  return Math.max(width - spacing, 0);
}

export function lettering(
  p: Brush,
  value: string,
  x: number,
  y: number,
  color: string,
  style: TypeStyle = {},
) {
  const { align = "center", scale = 1, spacing = 1, bold = false, shadow } = style;
  const width = measure(value, style);
  let left = Math.round(x - (align === "left" ? 0 : align === "right" ? width : width / 2));
  if (shadow) lettering(p, value, x, y + 1, shadow, { ...style, shadow: undefined });
  for (const letter of value.toUpperCase()) {
    const glyph = font[letter] ?? font["?"];
    glyph.rows.forEach((bits, row) => {
      for (let i = 0; i < glyph.width; i++) {
        if (bits & (1 << (glyph.width - i - 1)))
          p.r(left + i * scale, y + row * scale, scale + (bold ? 1 : 0), scale, color);
      }
    });
    left += glyph.width * scale + (bold ? 1 : 0) + spacing;
  }
}

export const paper = "#fff0c9",
  gold = "#ffbd68",
  mist = "#d1cce2",
  muted = "#9f98b8",
  ink = "#150f26";

export function star(p: Brush, x: number, y: number, color = gold, size = 2) {
  p.r(x - size, y, size * 2 + 1, 1, color);
  p.r(x, y - size, 1, size * 2 + 1, color);
  p.dot(x, y, paper);
}

export function focus(p: Brush, x: number, y: number, width: number) {
  for (const d of [-1, 1]) {
    const a = x + d * (9 + Math.round(width / 2));
    p.line(a, y - 3, a - 3 * d, y, gold);
    p.line(a - 3 * d, y, a, y + 3, gold);
    p.r(a, y - 1, 1, 3, paper);
    p.dot(a + 3 * d, y, gold);
  }
}

export function keycapWidth(key: string) {
  return Math.max(13, measure(key) + 6);
}

export function keycap(p: Brush, x: number, y: number, key: string) {
  const w = keycapWidth(key);
  p.r(x + 1, y, w - 2, 14, ink);
  p.r(x, y + 1, w, 12, ink);
  p.r(x + 1, y + 1, w - 2, 11, "#c68a67");
  p.r(x + 1, y + 1, w - 2, 10, paper);
  lettering(p, key, x + w / 2, y + 3, ink);
  return w;
}
