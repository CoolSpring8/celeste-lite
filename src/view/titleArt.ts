import type { TrailMenu } from "../chapter/progress";
import { buildChapter, STATION_ROOMS, SUMMIT } from "../chapter/rooms";
import { COLORS } from "../constants";
import type { InputMode } from "../input/keybindings";
import { StationPainter } from "./station/StationView";
import { focus, gold, ink, keycap, lettering, measure, paper, star } from "./lettering";
import { playerInk } from "./playerArt";
import { beacon, paintFlag } from "./station/lookout";
import { brush, canvas, hash, type Brush } from "./station/pixels";
import { studio } from "./station/studio";
import { paintForest, paintSky } from "./station/valley";

const center = 90;
const firstTouchRow = 99;
const touchRowHeight = 24;

export function titleTap(menu: TrailMenu, x: number, y: number) {
  if (!menu.pickingRoom) {
    const index = Math.floor((y - firstTouchRow) / touchRowHeight);
    if (Math.abs(x - center) > 72 || index < 0 || index >= menu.choices.length) return false;
    menu.selection = index;
    return true;
  }
  if (y >= 136 && x >= 181) {
    if (x < 249) return true;
    menu.cancel();
  } else if (y >= 45 && y < 136 && x < 184) {
    if (x >= 40 && x < 140) return true;
    menu.selectRoom(x < center ? -1 : 1);
  }
  return false;
}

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

// Only build a preview when the room picker is open. Retain the small
// postcards instead of keeping another chapter's full-size room layers.
class RoomPreviews {
  private level?: ReturnType<typeof buildChapter>;
  private cards = new Map<number, HTMLCanvasElement>();

  get(index: number, lit: boolean) {
    const cached = this.cards.get(index);
    if (cached) return cached;
    this.level ??= buildChapter();
    const room = this.level.rooms[index];
    const { x, y, w, h } = room.bounds;
    const entry = room.checkpoint!;
    const scene = canvas(320, 180);
    const painter = new StationPainter(this.level.world, [room], scene.getContext("2d")!);
    painter.paint(
      Math.min(Math.max(entry.x - 160, x), x + w - 320),
      Math.min(Math.max(entry.y - 90, y), y + h - 180),
      1,
      lit && room.id === SUMMIT.id ? 3 : 0,
    );
    const card = canvas(144, 81);
    const c = card.getContext("2d")!;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "medium";
    c.drawImage(scene, 0, 0, card.width, card.height);
    this.cards.set(index, card);
    return card;
  }
}

function prompt(p: Brush, x: number, key: string, label: string) {
  keycap(p, x, 155, key);
  lettering(p, label, x + 17, 158, paper, { align: "left", shadow: ink });
}

function picker(p: Brush, menu: TrailMenu, previews: RoomPreviews, mode: InputMode) {
  const { c, r, line } = p;
  const room = STATION_ROOMS[menu.room];
  const count = STATION_ROOMS.length;
  lettering(p, "Select Room", center, 15, paper, { scale: 2, spacing: 2, shadow: ink });
  lettering(p, String(menu.room + 1).padStart(2, "0") + " / " + count, center, 36, gold, { shadow: ink });
  r(center - 75, 48, 150, 87, ink);
  r(center - 74, 49, 148, 85, "#b07c62");
  r(center - 73, 50, 146, 83, "#312239");
  c.drawImage(previews.get(menu.room, menu.progress.lit), center - 72, 51);
  for (const d of [-1, 1]) {
    r(center + (d > 0 ? 27 : -65), 39, 38, 1, "#a0665d");
    star(p, center + 68 * d, 39);
    if (d < 0 ? menu.room === 0 : menu.room === menu.progress.furthest) continue;
    const x = center + d * 82;
    for (let i = 0; i < 2; i++) {
      line(x + d * i, 87, x + d * (i + 4), 91, gold);
      line(x + d * (i + 4), 91, x + d * i, 95, gold);
    }
  }
  lettering(p, room.title, center, 142, paper, { bold: true, spacing: 2, shadow: ink });
  const start = center - (count - 1) * 4;
  r(start, 161, (count - 1) * 8, 1, "#574157");
  for (let i = 0; i < count; i++) {
    const x = start + 8 * i;
    if (i === menu.room) star(p, x, 161, paper, 3);
    else r(x - 1, 160, 3, 3, i <= menu.progress.furthest ? "#e8a268" : "#604760");
  }
  if (mode === "touch") {
    keycap(p, 202, 150, "Play");
    keycap(p, 265, 150, "Back");
  } else if (mode === "controller") {
    prompt(p, 202, "A", "Play");
    prompt(p, 260, "B", "Back");
  }
}

export function paintTitle() {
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
  for (let y = 115; y < 180; y++) alpha((y - 115) / 80, () => r(0, y, 320, 1, "#131125"));
  const main = canvas(320, 180);
  const face = brush(main.getContext("2d")!);
  face.c.drawImage(sheet, 0, 0);
  face.at(0, 7, () => wordmark(face));
  return { backdrop: sheet, main, previews: new RoomPreviews() };
}

export function paintTitleFrame(
  p: Brush,
  base: ReturnType<typeof paintTitle>,
  menu: TrailMenu,
  time: number,
  mode: InputMode = "keyboard",
) {
  const touch = mode === "touch";
  const { alpha, dot, glow } = p;
  p.c.drawImage(menu.pickingRoom ? base.backdrop : base.main, 0, 0);
  paintFlag(p, 253, 7, time);
  glow(253, 63, 44, "#ff9338", 0.1 + 0.047 * Math.sin(time * 2.2));
  for (let i = 0; i < 34; i++) {
    const y = (hash(i, 79) * 150 + time * (4 + hash(i, 99) * 10)) % 150;
    const x = 149 + hash(i, 8) * 172 + Math.sin(i + time) * 4;
    alpha(0.23 + 0.19 * Math.sin(time + i), () => dot(x, y, "#fff1d5"));
  }
  if (menu.pickingRoom) {
    picker(p, menu, base.previews, mode);
    return;
  }
  for (const [i, { label }] of menu.choices.entries()) {
    const selected = i === menu.selection;
    const y = touch ? firstTouchRow + 9 + i * touchRowHeight : 109 + i * 19;
    const style = { bold: true, spacing: 2, shadow: ink };
    if (touch) {
      alpha(0.65, () => p.r(center - 61, y - 6, 122, 19, selected ? "#643646" : ink));
      p.r(center - 60, y + 12, 120, 1, selected ? gold : "#654052");
    }
    lettering(p, label, center, y, selected ? paper : "#c2bbd5", style);
    if (selected) focus(p, center, y + 3, measure(label, style));
  }
  if (mode === "controller") prompt(p, 240, "A", "Select");
}
