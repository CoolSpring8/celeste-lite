import { hash, type Brush, type Point } from "./pixels";

export interface Lamp {
  x: number;
  y: number;
}
export type Studio = ReturnType<typeof studio>;
const { round, floor } = Math;

export function studio(brush: Brush) {
  const { c, r, dot, disc, shape, glow, alpha, line } = brush;
  const lamps: Lamp[] = [];
  function tree(x: number, y: number, h: number, col: string) {
    r(x, y - h, 1, h, col);
    for (let j = 0; j < 5; j++) {
      const w = 1 + j * h * 0.039,
        top = y - h + j * 0.14 * h;
      shape(
        [
          [x, top],
          [x + w + 1, top + h * 0.26],
          [x, top + h * 0.22],
          [x - w, top + h * 0.26],
        ],
        col,
      );
    }
  }
  function summit(x: number, y: number, a: string, b: string, frost: string, shade: string, s: number) {
    const q = (points: Point[]): Point[] => points.map(([u, v]) => [x + round(u * s), y + round(v * s)]);
    shape(
      q([
        [-102, 91],
        [-74, 57],
        [-62, 52],
        [-44, 29],
        [-39, 31],
        [-18, 12],
        [-13, 13],
        [0, 0],
        [7, 5],
        [22, 26],
        [39, 33],
        [43, 32],
        [92, 87],
        [107, 139],
        [-100, 139],
      ]),
      a,
    );
    shape(
      q([
        [0, 0],
        [7, 5],
        [22, 26],
        [39, 33],
        [43, 32],
        [92, 87],
        [102, 129],
        [-18, 99],
        [6, 61],
        [-8, 55],
        [1, 33],
        [-3, 29],
        [5, 17],
      ]),
      b,
    );
    shape(
      q([
        [-62, 52],
        [-44, 29],
        [-39, 31],
        [-18, 12],
        [-13, 13],
        [0, 0],
        [-8, 15],
        [-5, 14],
        [-13, 34],
        [-14, 20],
        [-29, 38],
        [-21, 22],
        [-43, 46],
        [-40, 36],
      ]),
      frost,
    );
    shape(
      q([
        [0, 0],
        [7, 5],
        [22, 26],
        [39, 33],
        [29, 32],
        [39, 46],
        [16, 28],
        [17, 31],
        [9, 15],
        [7, 18],
      ]),
      shade,
    );
    shape(
      q([
        [-56, 75],
        [-30, 47],
        [-42, 69],
        [-28, 60],
        [-49, 85],
      ]),
      b,
    );
    shape(
      q([
        [15, 38],
        [44, 77],
        [28, 65],
        [27, 70],
      ]),
      a,
    );
    for (let i = 0; i < 13; i++) {
      const dx = hash(i, x) * 44 + 2,
        dy = dx + hash(i, y) * 15;
      line(x - dx * s, y + dy * s, x - (dx + 6) * s, y + (dy + 7) * s, hash(x, i) > 0.6 ? frost : shade);
    }
  }
  function lamp(x: number, y: number) {
    const transform = c.getTransform();
    lamps.push({ x: x + transform.e, y: y + transform.f });
    const rim = "#e8984c";
    r(x - 3, y - 3, 7, 7, "#261f2f");
    r(x - 4, y - 4, 9, 2, "#4a3535");
    r(x - 2, y - 2, 5, 4, rim);
    r(x - 1, y - 2, 3, 4, "#ffe3a0");
    r(x - 3, y + 2, 7, 1, "#493039");
    r(x, y + 3, 1, 1, rim);
    glow(x, y, 27, "#ff9d41", 0.23);
    glow(x, y, 9, "#ffb656", 0.4);
  }
  function tower(x: number, y: number, k: number) {
    const g = (a: number, b: number, w: number, h: number, color: string) =>
        r(x + a * k, y + b * k, w * k, h * k, color),
      ink = "#302941";
    g(-7, -5, 15, 8, ink);
    g(-5, -12, 11, 8, ink);
    g(-7, -14, 15, 2, ink);
    g(-4, -11, 9, 5, "#785666");
    g(-2, -11, 1, 5, ink);
    g(2, -11, 1, 5, ink);
    g(-10, -5, 21, 1, "#29263f");
    g(-9, -8, 1, 3, ink);
    g(9, -8, 1, 3, ink);
    shape(
      [
        [x - 8 * k, y - 13 * k],
        [x, y - 19 * k],
        [x + 9 * k, y - 13 * k],
      ],
      ink,
    );
    g(0, -24, 1, 7, ink);
    g(1, -23, 4, 2, "#dd7862");
    g(-5, -3, 2, 2, "#c18b65");
    g(-5, 1, 11, 6, "#39354f");
    g(-3, 6, 8, 2, "#423b5c");
    g(-2, 2, 3, 4, "#302941");
    g(-2, -2, 1, 1, "#db9160");
  }
  function post(x: number, y: number, h: number, bright = false) {
    r(x - 2, y - h, 5, h, "#292039");
    r(x - 1, y - h, 1, h, "#694555");
    r(x - 5, y - h - 1, 11, 2, "#302439");
    for (let i = 0; i < 2; i++) r(x - 3, y - h + 4 + i * (h - 13), 7, 3, "#3c3046");
    if (bright) lamp(x, y - h - 4);
  }
  function rail(x: number, y: number, w: number) {
    r(x, y - 10, w, 2, "#382a42");
    r(x, y - 10, w, 1, "#825356");
    for (let i = x; i <= x + w; i += 9) {
      r(i, y - 10, 2, 11, "#32293d");
      dot(i, y - 10, "#9c6b59");
    }
    r(x, y - 5, w, 1, "#35293d");
  }
  function arch(x: number, y: number, rad: number, low: number, width = 3) {
    const outline = "#1b1728";
    for (const [d, col] of [
      [width + 3, outline],
      [width + 1, "#61414d"],
      [width, "#432d40"],
      [2, outline],
      [0, "#312235"],
    ] as const) {
      disc(x, y, rad + d, rad + d, col);
      r(x - rad - d, y, (rad + d) * 2 + 1, low - y, col);
    }
  }
  function windowClip(x: number, y: number, rad: number, low: number) {
    c.save();
    c.beginPath();
    for (let j = y - rad; j < low; j++) {
      const v = Math.min(0, j - y),
        w = floor(Math.sqrt(Math.max(0, rad * rad - v * v)));
      c.rect(x - w, j, 2 * w + 1, 1);
    }
    c.clip();
  }
  function pipe(x: number, y: number, height: number, width = 7) {
    r(x, y, width, height, "#171425");
    r(x + 1, y, width - 3, height, "#4c3041");
    r(x + 2, y, 1, height, "#805048");
    for (let j = y + 10; j < y + height - 4; j += 31) {
      r(x - 1, j, width + 2, 4, "#291e30");
      r(x - 1, j, width + 2, 1, "#714447");
      dot(x + 1, j + 1, "#ae6951");
    }
  }
  function hanging(x: number, y: number, from = 0) {
    r(x, from, 1, y - from, "#151324");
    lamp(x, y);
  }
  function vent(x: number, y: number, w: number, h: number) {
    r(x, y, w, h, "#4d3040");
    r(x + 1, y + 1, w - 2, h - 2, "#181725");
    for (let i = 3; i < h - 2; i += 3) {
      r(x + 2, y + i, w - 4, 1, "#87504a");
      r(x + 2, y + i + 1, w - 4, 1, "#432a38");
    }
  }
  return { ...brush, lamps, tree, summit, tower, post, rail, arch, windowClip, lamp, pipe, hanging, vent };
}
