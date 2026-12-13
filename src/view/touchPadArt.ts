import type { TouchButton } from "../input/touch";
import { gold, ink, lettering, mist, paper, star } from "./lettering";
import type { Brush } from "./station/pixels";

// A compact pixel surface per control keeps the glyphs as crisp in the
// letterbox margins as they are on the game canvas.
export function paintStick(p: Brush, x: number, y: number) {
  const { c, disc, alpha, line } = p;
  c.clearRect(0, 0, 73, 73);
  alpha(0.48, () => disc(36, 36, 35, 35, ink));
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const active = Math.round(dx) === x && Math.round(dy) === y;
    const color = active ? gold : mist;
    const cx = 36 + 30 * dx, cy = 36 + 30 * dy;
    for (const sign of [-1, 1]) {
      const a = angle + sign * Math.PI / 9;
      line(cx + 4 * dx, cy + 4 * dy, 36 + 33 * Math.cos(a), 36 + 33 * Math.sin(a), color);
      line(cx, cy, cx - 3 * dx + sign * 3 * dy, cy - 3 * dy - sign * 3 * dx, color, active ? 3 : 2);
    }
  }
  const distance = x && y ? 12 : 17;
  const cx = 36 + x * distance, cy = 36 + y * distance;
  disc(cx, cy, 11, 11, ink);
  disc(cx, cy, 10, 10, x || y ? gold : mist);
  disc(cx, cy, 9, 9, x || y ? "#9e4c42" : "#433451");
  star(p, cx, cy, paper, 4);
}

const colors = { jump: gold, dash: "#90efdf", grab: "#e2bdff", crouchDash: "#ffa5b8", pause: mist };

export function paintButton(p: Brush, button: Exclude<TouchButton, "stick">, down: boolean, toggle: boolean) {
  const { c, disc, r, line } = p;
  const accent = colors[button];
  const color = down ? ink : paper;
  c.clearRect(0, 0, 39, 39);
  disc(19, 19, 18, 18, ink);
  disc(19, 19, 17, 17, accent);
  disc(19, 19, 16, 16, down ? accent : "#251c39");
  if (button === "pause") {
    for (const x of [12, 22]) r(x, 12, 5, 15, color);
    return;
  }
  const symbol = down ? ink : accent;
  if (button === "jump") {
    lettering(p, "↑", 20, 8, symbol, { bold: true });
  } else if (button === "grab" && toggle) {
    // A padlock distinguishes latched Grab from the hold button.
    r(15, 11, 9, 5, symbol);
    r(16, 8, 2, 3, symbol);
    r(17, 7, 5, 1, symbol);
    r(21, 8, 2, down ? 3 : 1, symbol);
  } else if (button === "grab") {
    for (let i = 0; i < 4; i++) r(14 + i * 3, 9 - (i % 3), 2, 5, symbol);
    r(14, 12, 11, 3, symbol);
    r(16, 15, 7, 2, symbol);
  } else {
    for (const x of [14, 20]) {
      line(x, 8, x + 3, 11, symbol, 2);
      line(x + 3, 11, x, 14, symbol, 2);
    }
    if (button === "crouchDash") r(13, 17, 13, 1, symbol);
  }
  lettering(p, button === "crouchDash" ? "C.Dash" : button, 20, button === "crouchDash" ? 19 : 21, color);
}
