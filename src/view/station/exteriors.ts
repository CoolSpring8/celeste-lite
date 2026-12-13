import { hash } from "./pixels";
import type { Studio } from "./studio";
import type { Setting } from "./valley";

const pine = "#181c34",
  steel = "#242038",
  timber = "#38253a";

function fir(p: Studio, x: number, y: number, h: number, snow: boolean) {
  const { r, line, shape, dot } = p;
  r(x - 2, y - h, 5, h, pine);
  r(x - 1, y - h, 1, h, "#423046");
  for (let i = 0; i < 9; i++) {
    const top = y - h + i * h * 0.091;
    for (const side of [-1, 1]) {
      const z = side * (0.052 + i * 0.017 + hash(x, i, side) * 0.03) * h;
      const tip = top + h * 0.18;
      shape(
        [
          [x, top],
          [x + z * 0.72, tip - 5],
          [x + z, tip],
          [x + z * 0.33, tip - 2],
          [x, tip + 2],
        ],
        i % 2 ? "#20203b" : pine,
      );
      if (snow || side < 0) {
        line(x + z * 0.47, tip - 9, x + z, tip - 1, snow ? "#796781" : "#42344e");
        if (snow) r(x + z - 2, tip, 4, 1, "#968499");
      }
      dot(x + z, tip + 1, steel);
    }
  }
}
function car(p: Studio, x: number, y: number) {
  const { r, line, glow, alpha } = p;
  line(x - 7, y, x + 7, y, "#30223b", 2);
  line(x - 5, y, x, y + 7, steel);
  line(x + 5, y, x, y + 7, steel);
  r(x - 12, y + 7, 25, 3, "#26213a");
  r(x - 10, y + 10, 21, 14, "#35263b");
  r(x - 9, y + 17, 19, 5, "#84404a");
  r(x - 8, y + 20, 18, 1, "#ad5749");
  for (let i = -8; i <= 6; i += 6) {
    r(x + i, y + 11, 5, 5, "#a55e4d");
    r(x + i, y + 11, 4, 3, "#d28e5b");
  }
  alpha(0.13, () => r(x - 11, y + 9, 23, 16, "#140f32"));
  glow(x, y + 13, 21, "#ff9237", 0.18);
}
function pole(p: Studio, x: number, top: number, y: number) {
  const { r, line } = p;
  p.post(x, y, y - top);
  r(x - 9, top, 19, 1, "#814b4a");
  r(x - 10, top + 1, 21, 2, steel);
  for (const t of [-8, -4, 4, 8]) r(x + t, top - 3, 2, 3, t < 0 ? "#a27269" : "#5d4353");
  line(x - 6, top + 3, x, top + 10, steel, 2);
  line(x + 6, top + 3, x, top + 10, steel, 2);
}

export function paintPass(p: Studio, id: string, setting: Setting) {
  const { c, r, tree, alpha, rail, post, line, wire, glow, lamp, shape } = p;
  const { width: w, height: h } = c.canvas;
  const ice = setting === "ice";
  alpha(ice ? 0.12 : 0.2, () => r(0, 0, w, h, "#15132e"));
  for (let i = 0; i < 27; i++) {
    const side = i < 14 ? 1 : -1;
    const x = (i % 14) * 7;
    tree(side > 0 ? x : w - x, h, 38 + hash(i, h) * 84, "#21213b");
  }
  if (ice) {
    for (const [x, y, k] of [
      [0, h + 8, 1],
      [w, h, -1],
    ]) {
      shape(
        [
          [x, y],
          [x, y - 149],
          [x + k * 16, y - 138],
          [x + k * 19, y - 95],
          [x + k * 55, y - 82],
          [x + k * 83, y],
        ],
        "#2e2d4e",
      );
      line(x + k * 20, y - 95, x + k * 54, y - 83, "#817693", 2);
    }
  }
  switch (id) {
    case "telegraph":
      pole(p, 45, 23, 97);
      pole(p, 135, 62, 129);
      pole(p, 239, 13, 88);
      pole(p, 390, 55, 153);
      for (const j of [0, 5]) {
        for (const [x, y, xx, yy, sag] of [
          [-5, 6, 45, 21, 5],
          [45, 21, 135, 60, 9],
          [135, 60, 239, 11, 18],
          [239, 11, 390, 53, 12],
          [390, 53, 433, 49, 6],
        ]) {
          wire(x + j, y, xx + j, yy, sag + j * 0.6, "#3a2b45");
        }
      }
      line(125, 135, 167, 168, timber, 3);
      line(229, 129, 199, 155, timber, 3);
      lamp(53, 35);
      lamp(395, 65);
      rail(379, 152, 40);
      break;
    case "grove":
      for (const [x, y, n] of [
        [25, 241, 200],
        [65, 242, 158],
        [274, 222, 199],
        [304, 248, 196],
      ])
        fir(p, x, y, n, false);
      wire(0, 119, 190, 42, 18, steel);
      wire(190, 42, w, 103, 24, steel);
      post(49, 232, 36, true);
      post(224, 160, 34, true);
      rail(23, 232, 31);
      glow(162, 16, 60, "#eb9975", 0.24);
      break;
    case "canopy":
      for (const [x, h] of [
        [0, 157],
        [43, 120],
        [143, 77],
        [322, 98],
        [361, 156],
      ])
        fir(p, x, 194, h, false);
      line(-8, 69, w + 4, 9, "#37263e", 2);
      line(-8, 74, w + 4, 14, "#3d2b47");
      car(p, 176, 40);
      pole(p, 297, 20, 137);
      post(39, 112, 32, true);
      post(343, 104, 30, true);
      rail(316, 104, 44);
      break;
    case "gorge":
      fir(p, 38, 174, 149, false);
      fir(p, w - 19, 138, 137, false);
      for (const x of [73, 119, 181, 275, 304]) tree(x, 251, 77 + hash(x, 12) * 50, pine);
      wire(-3, 22, 160, 67, 13, timber);
      wire(160, 67, w, 25, 26, steel);
      post(31, 152, 27, true);
      post(341, 120, 45, true);
      rail(10, 152, 45);
      rail(335, 120, 44);
      break;
    case "rime":
      fir(p, 12, 88, 91, true);
      fir(p, 431, 156, 121, true);
      line(-1, 2, w + 2, 89, "#3c2f4b", 2);
      car(p, 89, 20);
      for (const [x, y] of [
        [38, 72],
        [303, 104],
        [416, 136],
      ])
        post(x, y, 31, true);
      rail(385, 136, 59);
      break;
    case "saddle":
      fir(p, 28, 166, 132, true);
      fir(p, 364, 120, 115, true);
      post(46, 152, 43, true);
      post(335, 104, 24, true);
      wire(40, 107, 157, 136, 17, timber);
      line(156, 135, 168, 151, steel, 2);
      line(203, 102, 205, 125, steel, 2);
      wire(204, 101, 333, 81, 9, steel);
      rail(329, 104, 57);
      break;
    case "spire":
      fir(p, 299, 240, 167, true);
      fir(p, 32, 216, 120, true);
      post(49, 200, 34, true);
      post(93, 112, 37, true);
      post(271, 120, 51, true);
      wire(0, 138, 96, 72, 23, steel);
      wire(96, 72, 269, 66, 31, "#42334e");
      wire(158, -5, 268, 64, 17, "#392944");
      glow(182, 16, 64, "#ffbb6c", 0.23);
      break;
    case "lantern-walk":
      fir(p, 36, 127, 121, true);
      fir(p, 347, 181, 97, true);
      wire(30, 81, 118, 145, 17, steel);
      wire(118, 145, 311, 141, 25, timber);
      post(32, 120, 35, true);
      post(119, 176, 27, true);
      post(310, 176, 31, true);
      rail(313, 176, 39);
      break;
    default:
      // The original practice stages have the same terrain grammar.
      fir(p, 12, h, h * 0.65, false);
      fir(p, w - 12, h, h * 0.71, false);
      pole(p, 43, 42, h);
      pole(p, w - 35, 13, h);
      wire(44, 42, w - 35, 13, 53, steel);
      lamp(48, 58);
      lamp(w - 31, 37);
  }
}
