import type { TrailMenu } from "../chapter/progress";
import { STATION_ROOMS } from "../chapter/rooms";
import { COLORS } from "../constants";
import { keyDisplayName, type KeyBindings } from "../input/keybindings";
import { focus, gold, ink, keycap, keycapWidth, lettering, measure, mist, paper, star } from "./lettering";
import { playerInk } from "./playerArt";
import { beacon, paintFlag } from "./station/lookout";
import { brush, canvas, hash, type Brush } from "./station/pixels";
import { studio } from "./station/studio";
import { paintForest, paintSky } from "./station/valley";

const center = 90;

function wordmark(p: Brush) {
  const { r, dot } = p;
  const style = { scale: 3, spacing: 4, bold: true };
  for (const [word, y] of [
    ["SUMMIT", 27],
    ["LANTERN", 54],
  ] as const) {
    // A warm bevel, a dark inset below and a bright top rim.
    for (const [x, v] of [
      [0, -1],
      [1, -1],
      [-1, 0],
      [1, 0],
      [-1, 4],
      [1, 4],
      [2, 3],
    ]) {
      lettering(p, word, center + x, y + v, "#201427", style);
    }
    lettering(p, word, center + 1, y + 3, "#743948", style);
    lettering(p, word, center, y + 2, "#bd6249", style);
    lettering(p, word, center, y + 1, "#ffae62", style);
    lettering(p, word, center, y, word === "SUMMIT" ? "#fff1d5" : "#ffd28a", style);
  }
  lettering(p, "THE", center, 13, paper, { spacing: 3, bold: true, shadow: ink });
  for (const d of [-1, 1]) {
    r(center + (d === 1 ? 19 : -51), 16, 33, 1, "#cf8261");
    star(p, center + 55 * d, 16, gold, 2);
    dot(center + 60 * d, 16, paper);
  }
  star(p, center, 86, gold, 3);
  r(center - 32, 86, 25, 1, "#bd7555");
  r(center + 8, 86, 25, 1, "#bd7555");
}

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
export function titleControls(bindings: KeyBindings) {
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
  const gap = (304 - total) / (guide.length - 1);
  let x = 8;
  return guide.map((item) => {
    const position = Math.round(x);
    x += item.width + gap;
    return { ...item, x: position };
  });
}

function keyGuide(p: Brush, bindings: KeyBindings) {
  for (const { x, key, label } of titleControls(bindings)) {
    const w = keycap(p, x, 162, key);
    lettering(p, label, x + w + 3, 165, mist, { align: "left", shadow: ink });
  }
}

export function paintTitle(bindings: KeyBindings) {
  const sheet = canvas(320, 180);
  const p = studio(brush(sheet.getContext("2d")!));
  const { r, line, shape, tree, at, post, rail, wire, alpha, c } = p;
  paintSky(p, "title", "summit");
  paintForest(p, "summit", 2);
  for (let i = 0; i < 13; i++) tree(i * 9, 165, 45 + hash(i, 16) * 69, "#231f3a");
  for (let i = 0; i < 6; i++) tree(283 + i * 8, 157, 70 + hash(i, 24) * 71, "#171931");
  // Snow on a tapering ledge, with the whole valley falling away at the left.
  shape(
    [
      [173, 151],
      [195, 147],
      [205, 135],
      [320, 135],
      [320, 180],
      [124, 180],
    ],
    "#191730",
  );
  shape(
    [
      [173, 151],
      [193, 143],
      [202, 142],
      [205, 135],
      [285, 135],
      [251, 141],
      [211, 140],
      [188, 154],
    ],
    "#5e536d",
  );
  line(173, 151, 193, 143, "#dbc4b7");
  line(193, 143, 202, 143, "#a4818b");
  wire(34, 67, 214, 111, 33, "#342238");
  wire(214, 111, 289, 90, 8, "#31203a");
  rail(269, 135, 50);
  post(287, 135, 41, true);
  at(21, -1, () => beacon(p, true));
  r(205, 135, 115, 3, "#896d75");
  r(205, 135, 115, 1, "#f7d6b1");
  for (let j = 0; j < 19; j++) r(205 + j * 6, 136, 3, hash(j, 5) * 4, "#c7967e");
  for (const span of playerInk({
    pose: "idle",
    stance: "idle",
    body: COLORS.playerBody,
    hair: COLORS.playerOneDash,
    scaleX: 1,
    scaleY: 1,
    facing: 1,
    points: null,
    ghost: false,
  })) {
    r(213 + span.x, 135 + span.y, span.width, 1, "#" + span.color.toString(16).padStart(6, "0"));
  }
  // Separate the wordmark from the skyline without covering it in a panel.
  const shade = c.createLinearGradient(0, 0, 190, 0);
  shade.addColorStop(0, "#140f29c9");
  shade.addColorStop(0.7, "#1a102ba3");
  shade.addColorStop(1, "#26132a00");
  c.fillStyle = shade;
  c.fillRect(0, 0, 190, 180);
  for (let y = 110; y < 180; y++) alpha(Math.min(1, (y - 110) / 49), () => r(0, y, 320, 1, "#131125"));
  wordmark(p);
  keyGuide(p, bindings);
  return sheet;
}

export function paintTitleFrame(p: Brush, base: HTMLCanvasElement, menu: TrailMenu, time: number) {
  const { alpha, dot, glow } = p;
  p.c.drawImage(base, 0, 0);
  paintFlag(p, 253, 7, time);
  glow(253, 63, 44, "#ff9338", 0.1 + 0.047 * Math.sin(time * 2.2));
  for (let i = 0; i < 34; i++) {
    const y = (hash(i, 79) * 150 + time * (4 + hash(i, 99) * 10)) % 150;
    const x = 149 + hash(i, 8) * 172 + Math.sin(i + time) * 4;
    alpha(0.23 + 0.19 * Math.sin(time + i), () => dot(x, y, "#fff1d5"));
  }
  for (const [i, action] of menu.choices.entries()) {
    const selected = i === menu.selection;
    const label =
      action === "practice"
        ? "Practice"
        : action === "start"
        ? menu.progress.lit
          ? "Climb again"
          : "Start climb"
        : menu.progress.lit
        ? "Select room"
        : "Continue";
    const y = menu.choices.length === 2 ? 101 + 19 * i : 96 + i * 15;
    const style = { bold: true, spacing: 2, shadow: ink };
    lettering(p, label, center, y, selected ? paper : "#bab2d1", style);
    if (selected) focus(p, center, y + 3, measure(label, style));
  }
  if (menu.action === "continue") {
    const room = STATION_ROOMS[menu.room];
    const marker =
      (menu.room > 0 ? "< " : "") + room.title + (menu.room < menu.progress.furthest ? " >" : "");
    lettering(p, marker, center, 144, gold, { shadow: ink });
  } else {
    lettering(p, menu.action === "practice" ? "4 practice rooms" : "C / Enter to start", center, 144, gold, {
      shadow: ink,
    });
  }
}
