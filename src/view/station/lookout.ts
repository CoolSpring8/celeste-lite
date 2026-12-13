import { hash, mix, type Brush } from "./pixels";
import type { Studio } from "./studio";

function home(p: Studio, lit: boolean) {
  const { r, disc, glow } = p;
  const baseX = 63;
  disc(baseX, 116, 6, 6, lit ? "#ffba6d" : "#66465d");
  r(baseX - 6, 116, 13, 8, lit ? "#eba364" : "#56455b");
  for (const d of [-3, 0, 3]) r(baseX + d, 109, 1, 15, "#362337");
  r(57, 117, 13, 1, "#362337");
  for (let i = 0; i < 6; i++) {
    const x = 43 + i * 7;
    if (x < 56 || x > 70) r(x, 118, 3, 3, lit ? "#ea9659" : "#655166");
  }
  if (lit) glow(63, 117, 21, "#ff8f3b", 0.34);
}

export function paintLookout(p: Studio) {
  const { r, alpha, tree, line, shape, wire, post, rail } = p;
  const { round } = Math;
  for (let i = 0; i < 36; i++) {
    const y = 104 + i,
      w = 28 + Math.sin(i * 0.21) * 8 + i * 0.6;
    r(115 - w, y, w * 2, 1, mix("#8b6682", "#373858", i / 34));
    for (let j = 0; j < 4; j++) {
      alpha(0.35, () => r(95 + hash(i, j) * 24, y, 1 + hash(i, j, 3) * 12, 1, "#d5948d"));
    }
  }
  for (const j of [0, 1])
    for (let i = 0; i < 29; i++) {
      const x = round(-5 + i * 7.7),
        y = round(121 + 15 * j + 9 * Math.sin(i * 0.21 + j));
      r(x, y, 8, 53, j ? "#1a1d37" : "#302d4e");
      tree(x, y + 3, 7 + hash(i, 779 + j) * 18, j ? "#1a1d37" : "#302d4e");
    }
  alpha(0.12, () => r(0, 0, 320, 180, "#121129"));
  const pine = "#171a31";
  for (let i = 0; i < 6; i++) tree(4 + i * 5, 156, 42 + hash(i, 63) * 58, pine);
  for (let i = 0; i < 5; i++) tree(296 + i * 6, 138, 37 + hash(i, 59) * 62, pine);

  r(41, 113, 44, 18, "#272037");
  shape(
    [
      [36, 115],
      [62, 99],
      [88, 115],
    ],
    "#241d34",
  );
  line(37, 114, 62, 99, "#9c6665");
  r(83, 103, 3, 20, pine);
  home(p, false);
  wire(-20, 66, 150, 114, 18, "#33243b");
  wire(150, 114, 259, 75, 9, "#37253c");
  post(148, 136, 26, true);
  rail(0, 152, 47);
  rail(59, 144, 22);
  rail(109, 136, 67);
  rail(276, 136, 46);
  post(297, 136, 34, true);
  beacon(p, false);
}

export function beacon(p: Studio, lit: boolean) {
  const { r, line, disc, glow, shape, arch } = p;
  const x = 232,
    dark = "#1a1527",
    rust = "#79434a";
  r(x - 21, 78, 43, 58, "#3d263a");
  r(x - 18, 80, 36, 58, "#24192a");
  for (let i = 0; i < 6; i++) {
    r(x - 21, 87 + 8 * i, 40, 1, "#181525");
    r(x - 12 + (i % 2) * 9, 87 + i * 8, 1, 8, "#170f20");
    r(x - 20, 88 + i * 8, 4, 1, "#76434b");
  }
  r(x - 22, 89, 3, 47, "#73444c");
  r(x + 17, 87, 3, 48, "#573545");
  r(x - 31, 79, 64, 5, dark);
  r(x - 29, 80, 60, 1, "#a05b47");
  r(x - 26, 84, 53, 3, rust);
  line(x - 28, 84, x - 18, 99, dark, 3);
  line(x + 28, 84, x + 18, 99, dark, 3);
  r(x - 18, 49, 36, 30, dark);
  r(x - 16, 51, 32, 26, lit ? "#b6563c" : "#714044");
  for (let i = 0; i < 8; i++) {
    r(x - 15 + 4 * i, 52, 3, 22, lit ? "#f88e43" : "#99544a");
  }
  if (!lit) {
    glow(x, 66, 24, "#ff903e", 0.24);
    disc(x, 67, 4, 5, "#dc7842");
    disc(x, 67, 2, 3, "#ffc672");
  }
  if (lit) {
    disc(x, 64, 11, 10, "#ffc664");
    disc(x, 64, 7, 8, "#ffe396");
    disc(x, 64, 4, 7, "#fff5ba");
    r(x - 11, 64, 23, 1, "#ffed9a");
  }
  for (const k of [-18, -10, 10, 17]) {
    r(x + k, 49, 2, 30, dark);
    r(x + k, 53, 1, 20, rust);
  }
  r(x - 25, 45, 51, 6, dark);
  r(x - 24, 46, 49, 1, "#b9654c");
  r(x - 22, 49, 46, 1, rust);
  shape(
    [
      [x - 27, 45],
      [x, 23],
      [x + 28, 45],
    ],
    dark,
  );
  shape(
    [
      [x - 21, 44],
      [x, 25],
      [x + 20, 44],
    ],
    "#573044",
  );
  for (const d of [-18, -8, 7, 17]) line(x, 25, x + d, 44, "#905143");
  r(x - 3, 21, 7, 6, dark);
  r(x, 7, 1, 16, dark);
  r(x - 3, 22, 7, 1, "#ba6952");
  arch(x, 119, 7, 136, 3);
  r(x - 6, 117, 13, 19, "#171222");
  for (let i = 0; i < 4; i++) r(x - 5, 121 + i * 4, 11, 1, "#3f2532");
  if (lit) {
    glow(x, 64, 66, "#ff913e", 0.33);
    glow(x, 64, 33, "#ff973b", 0.34);
    glow(x, 64, 15, "#ffbb51", 0.47);
    glow(x - 20, 116, 59, "#f18548", 0.16);
  }
}

// Keep the hoist taut. Only the narrow end catches the wind.
export function paintFlag(p: Brush, x: number, y: number, time: number) {
  const phase = Math.floor(time * 8) * 0.48;
  for (let i = 0; i < 15; i++) {
    const wave = Math.sin(i * 0.44 - phase);
    const top = y + Math.round(i * (0.19 + 0.12 * wave));
    const h = 6 - Math.floor(i / 2.8);
    p.r(x + 1 + i, top, 1, h, wave > 0 ? "#c4594b" : "#dc6e4f");
    p.dot(x + 1 + i, top, wave > 0 ? "#e68052" : "#ffab69");
    if (h > 2) p.dot(x + 1 + i, top + h - 1, "#923849");
  }
}

// The signal travels back down the cable to the first room. Keep the sky,
// pilot flame and house visible under it at all times.
export function paintSignal(p: Studio, seconds: number) {
  const { alpha, shape, r, glow } = p;
  const fade = (start: number, duration: number) => Math.max(0, Math.min(1, (seconds - start) / duration));
  alpha(fade(0, 0.9), () => {
    alpha(0.105, () =>
      shape(
        [
          [218, 60],
          [218, 71],
          [-1, 127],
          [-1, 50],
        ],
        "#ffb96b",
      ),
    );
    alpha(0.1, () =>
      shape(
        [
          [218, 62],
          [218, 70],
          [-1, 108],
          [-1, 73],
        ],
        "#ffcd75",
      ),
    );
    beacon(p, true);
  });
  const lights = [
    [174, 98],
    [160, 92],
    [147, 95],
    [125, 103],
    [104, 118],
    [92, 121],
    [82, 122],
  ];
  lights.forEach(([x, y], i) =>
    alpha(fade(0.72 + i * 0.15, 0.28), () => {
      r(x, y, 2, 1, "#ffb868");
      glow(x, y, 5, "#ff974c", 0.36);
    }),
  );
  alpha(fade(1.8, 0.56), () => home(p, true));
  glow(232, 65, 30, "#ffe263", fade(0.4, 0.9) * (0.07 + 0.035 * Math.sin(seconds * 2)));
}
