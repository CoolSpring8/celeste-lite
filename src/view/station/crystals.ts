import type { RefillType } from "../../entities/types";
import type { RefillPickupEntity } from "../../entities/runtime";
import type { Brush } from "./pixels";

// The wider crown and two floating shards distinguish a double even in greyscale.
const single = [
  "....K....",
  "...KWK...",
  "..KWHWK..",
  ".KWHHHWK.",
  "KWHHWTMWK",
  ".KWHTMWK.",
  "..KWMWK..",
  "...KWK...",
  "....K....",
];
const double = [
  "...KKK...",
  "..KWWWK..",
  ".KWHHTWK.",
  "KWHMMMTWK",
  "KHMWWWMHK",
  "KWHMMMTWK",
  ".KWHHTWK.",
  "..KWWWK..",
  "...KKK...",
];
const colors = {
  one: { K: "#102537", W: "#f4fff1", H: "#acffce", M: "#218e82", T: "#43edab" },
  two: { K: "#381c42", W: "#fffbe1", H: "#ffbcfa", M: "#a041c4", T: "#fd77f3" },
  max: { K: "#152039", W: "#f4fff8", H: "#cefaff", M: "#3486bb", T: "#79e6ff" },
};
function palette(type: RefillType) {
  return type === "max" ? colors.max : type > 1 ? colors.two : colors.one;
}
export function crystalTint(type: RefillType) {
  return Number.parseInt(palette(type).T.slice(1), 16);
}

export function crystal(p: Brush, entity: RefillPickupEntity, time: number) {
  const { r, dot, glow, alpha } = p;
  const { x, visualY: y, type } = entity;
  const ink: Record<string, string> = palette(type);
  if (!entity.active) {
    // Leave a dashed socket on the fixed pickup point while the gem reforms.
    alpha(entity.respawnTimer < 0.25 ? 0.85 : 0.45, () => {
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          dot(x + a, entity.baseY + 3 * b, ink.W);
          dot(x + 3 * a, entity.baseY + b, ink.W);
        }
    });
    return;
  }
  const two = type !== "max" && type >= 2;
  const art = two ? double : single;
  const t = time * 3 + x;
  glow(x, y, 11, ink.T, 0.27 + 0.05 * Math.sin(t));
  for (let j = 0; j < art.length; j++)
    for (let i = 0; i < art[j].length; i++) {
      const color = ink[art[j][i]];
      if (color) dot(x - 4 + i, y - 4 + j, color);
    }
  if (two) {
    r(x - 6, y - 1, 1, 3, ink.H);
    r(x + 6, y - 1, 1, 3, ink.H);
  }
  for (const d of [-1, 1]) {
    const a = (t * 0.2 + (d + 1) * 0.25) % 1;
    alpha(Math.sin(a * Math.PI) * 0.9, () => dot(x + d * (6 + Math.sin(t)), y + 7 - 14 * a, ink.H));
  }
  if (t % 7 < 0.52) {
    r(x - 3, y - 3, 3, 1, ink.W);
    r(x - 2, y - 4, 1, 3, ink.W);
  }
}
