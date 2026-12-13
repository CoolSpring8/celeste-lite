import { brush, canvas, hash, mix, type Brush } from "./pixels";
import type { Studio } from "./studio";

const ink = "#171524",
  bronze = "#825044";
function masonry(p: Studio, w: number, h: number, cool = false) {
  const { r, grad, glow } = p;
  grad(0, h, cool ? "#2b2540" : "#302335", "#171424", 3);
  for (let y = 0; y < h; y += 12)
    for (let x = y % 24 ? -12 : 0; x < w; x += 26) {
      const f = hash(x, y);
      r(x, y, 25, 11, mix("#1e192c", cool ? "#332841" : "#38202f", f));
      if (f > 0.72) r(x + 2, y + 1, 8 + f * 8, 1, cool ? "#453045" : "#492c39");
      if (f < 0.25) r(x + 21, y + 8, 2, 1, "#131420");
    }
  glow(w * 0.5, h * 0.6, 125, cool ? "#8167c1" : "#ea6547", 0.1);
}

// Punch out the wheel hubs before painting the belts and foreground pipes.
// The moving spokes stay behind that hardware at every angle.
function housing(p: Studio, x: number, y: number, radius: number, spokes: number) {
  const { disc, line, c } = p;
  const point = (angle: number, r: number) => [x + r * Math.cos(angle), y + r * Math.sin(angle)] as const;
  disc(x, y, radius + 4, radius + 4, "#181323");
  for (let n = 0; n < spokes * 3; n++) {
    const t = (n * Math.PI * 2) / (spokes * 3);
    line(...point(t, radius - 2), ...point(t, radius + 6), "#422738", 4);
  }
  for (const [d, col] of [
    [0, "#80463e"],
    [1, "#4e2c39"],
    [5, "#6b3f42"],
    [6, "#241926"],
  ] as const)
    disc(x, y, radius - d, radius - d, col);
  c.save();
  c.globalCompositeOperation = "destination-out";
  disc(x, y, radius - 6, radius - 6, ink);
  c.restore();
}

function wheel(p: Brush, x: number, y: number, radius: number, spokes: number, angle: number) {
  const { line, dot, disc, glow } = p;
  disc(x, y, radius, radius, "#241926");
  for (let i = 0; i < spokes; i++) {
    const t = ((i + 0.15) * Math.PI * 2) / spokes + angle;
    const xx = x + Math.cos(t) * (radius - 9),
      yy = y + Math.sin(t) * (radius - 9);
    line(x - 2, y - 2, xx - 2, yy - 2, "#683842", 4);
    line(x - 1, y - 1, xx - 1, yy - 1, "#402637", 3);
    dot(xx, yy, "#bd7359");
  }
  disc(x, y, 10, 10, "#825345");
  disc(x, y, 9, 9, "#342131");
  disc(x, y, 5, 5, ink);
  disc(x - 1, y - 1, 3, 3, "#905143");
  glow(x - 4, y - 7, radius, "#d9612b", 0.07);
}
function boiler(p: Studio, x: number, y: number, w: number, h: number) {
  const { r, arch, lamp, pipe, glow, alpha, disc } = p;
  arch(x, y, w, y + h, 8);
  r(x - w, y, w * 2, h, "#421f2c");
  disc(x, y, w, w, "#511f2b");
  for (let i = -w + 2; i < w - 2; i += 4) {
    const low = y - Math.sqrt(w * w - i * i);
    r(x + i, low, 3, y + h - low, "#aa4c31");
    r(x + i, low + 4, 2, y + h - low - 4, "#e27738");
    r(x + i, y + h * 0.5, 2, h * 0.5, "#f1984b");
  }
  for (let j = y + 1; j < y + h; j += 8) r(x - w, j, w * 2, 2, "#542839");
  pipe(x - w - 9, y, h, 6);
  pipe(x + w + 4, y, h, 6);
  r(x - 1, y - w, 3, h + w, ink);
  alpha(0.24, () => r(x - w, y - 5, 2 * w, h + 5, "#43161f"));
  glow(x, y + 6, w * 2.8, "#ed6326", 0.33);
  lamp(x, y - w - 9);
}
function chain(p: Studio, x: number, y: number) {
  const { r, line, dot } = p;
  for (let j = 0; j < y; j += 6) {
    r(x - 1, j, 3, 4, "#1a1524");
    r(x, j + 2, 1, 4, "#916352");
    dot(x + 1, j, "#785351");
  }
  r(x - 4, y - 1, 9, 3, ink);
  for (let j = 0; j < 4; j++) {
    r(x - 7, y + 2 + j * 6, 15, 6, ink);
    r(x - 6, y + 3 + j * 6, 12, 4, "#523142");
    r(x - 6, y + 3 + j * 6, 11, 1, bronze);
  }
  line(x - 4, y + 25, x, y + 30, ink, 2);
  line(x, y + 30, x + 4, y + 25, ink, 2);
}

export function paintWorks(p: Studio, id: string) {
  const { width: w, height: h } = p.c.canvas;
  const { r, line, wire, pipe, hanging, vent, rail, alpha, shape, glow } = p;
  const upper = id === "cables" || id === "drain";
  const rotors: [number, number, number, number][] = [];
  const fitWheel = (x: number, y: number, radius: number, spokes = 8) => {
    housing(p, x, y, radius, spokes);
    rotors.push([x, y, radius, spokes]);
  };
  masonry(p, w, h, upper);
  for (let x = 11; x < w; x += 80) {
    pipe(x, -8, h + 20, 11);
    pipe(x + 12, -25, h + 25, 5);
    vent(x + 31, h - 53, 25, 32);
    r(x + 21, 0, 2, h, "#171523");
    r(x + 23, 0, 1, h, "#623445");
  }
  for (let j = 15; j < h; j += 84) {
    r(0, j, w, 7, "#171326");
    r(0, j + 1, w, 2, "#543140");
    for (let x = 6; x < w; x += 42) r(x, j - 2, 5, 11, "#2c1b30");
  }
  switch (id) {
    case "dynamo":
      boiler(p, 237, 89, 26, 70);
      fitWheel(100, 119, 51);
      fitWheel(159, 65, 24, 6);
      line(54, 91, 142, 45, ink, 3);
      line(133, 159, 177, 76, ink, 3);
      vent(35, 71, 28, 25);
      hanging(53, 62);
      hanging(125, 49, 16);
      hanging(300, 85);
      rail(278, 136, 34);
      break;
    case "weights":
      for (const [x, y] of [
        [79, 64],
        [98, 111],
        [167, 89],
        [303, 63],
        [343, 100],
      ])
        chain(p, x, y);
      fitWheel(209, 103, 37);
      fitWheel(253, 129, 17, 5);
      hanging(39, 86);
      hanging(134, 49);
      hanging(373, 109);
      rail(4, 136, 45);
      rail(333, 136, 24);
      break;
    case "winding":
      r(122, 0, 80, h, "#161424");
      for (const x of [120, 131, 198, 209]) pipe(x, 0, h, 6);
      for (let y = 0; y < h; y += 32) {
        line(133, y, 200, y + 32, "#3b2839", 4);
        line(200, y, 133, y + 32, "#342332", 4);
        r(130, y, 73, 4, ink);
        r(136, y, 58, 1, "#683d40");
      }
      fitWheel(157, 200, 48);
      fitWheel(60, 121, 29);
      chain(p, 236, 74);
      hanging(40, 177);
      hanging(242, 111);
      hanging(100, 48);
      alpha(0.08, () =>
        shape(
          [
            [144, 0],
            [210, 0],
            [178, 164],
            [91, 181],
          ],
          "#ffbf8f",
        ),
      );
      glow(171, 8, 70, "#fe9656", 0.25);
      break;
    case "drain":
      for (const x of [96, 213, 325]) {
        p.arch(x, 118, 33, h, 9);
        r(x - 33, 118, 67, h - 118, "#1b1a2a");
        for (let j = 0; j < 8; j++) {
          const xx = x - 23 + j * 7;
          const y = 118 - Math.sqrt(32 * 32 - (xx - x) ** 2);
          r(xx, y, 5, h - y, "#35425a");
          r(xx, y + 5, 2, h - y, "#465776");
          r(xx, y + 3, 2, 10 + hash(x, j) * 22, "#64738a");
        }
        r(x - 34, 120, 69, 4, ink);
        p.rail(x - 32, 158, 63);
      }
      hanging(33, 39);
      hanging(152, 104);
      hanging(291, 63);
      hanging(380, 111);
      break;
    case "cables":
      boiler(p, 152, 211, 39, 65);
      fitWheel(208, 59, 44);
      fitWheel(72, 108, 34);
      for (const x of [147, 153, 165, 249, 254]) r(x, 0, 2, 168, ink);
      chain(p, 48, 152);
      chain(p, 231, 146);
      hanging(20, 190);
      hanging(273, 110);
      hanging(79, 41);
      glow(142, 10, 70, "#c5aafd", 0.2);
      break;
  }
  wire(-5, 10, w * 0.43, -25, 57, ink, 2);
  wire(w * 0.49, -22, w + 3, 17, 51, "#181425", 2);
  wire(w * 0.44, -30, w, 10, 56, "#28162b");

  if (rotors.length === 0) return;
  const plate = canvas(w, h);
  const back = brush(plate.getContext("2d")!);
  let previous = -1;
  return (target: Brush, seconds: number) => {
    // Drive the paired wheels at a common rim speed. Quantize the subtle
    // background motion separately from the 60 Hz player animation.
    const tick = Math.floor(seconds * 10);
    if (tick !== previous) {
      previous = tick;
      back.c.clearRect(0, 0, w, h);
      rotors.forEach(([x, y, radius, spokes], i) => {
        wheel(back, x, y, radius, spokes, ((i ? -1 : 1) * tick * 0.65) / radius);
      });
    }
    target.c.drawImage(plate, 0, 0);
  };
}

function chart(p: Studio, x: number, y: number) {
  const { r, line, dot } = p;
  r(x - 1, y - 1, 41, 35, "#1a1424");
  r(x, y, 39, 31, "#66413e");
  r(x + 2, y + 2, 35, 27, "#362335");
  for (const [i, j, a, b] of [
    [6, 21, 13, 14],
    [13, 14, 19, 16],
    [19, 16, 25, 8],
    [25, 8, 30, 11],
  ]) {
    line(x + i, y + j, x + a, y + b, "#8b5349");
    dot(x + i, y + j, "#e8aa68");
  }
  r(x + 21, y + 23, 11, 1, "#895650");
  r(x + 25, y + 25, 7, 1, "#805047");
}

export function paintObservatory(p: Studio, id: string) {
  const { c, r, alpha, disc, wire, line, shape, glow, pipe, hanging, rail } = p;
  const { width: w, height: h } = c.canvas;
  masonry(p, w, h, true);
  const [x, y, rad] = id === "charts" ? [172, 116, 82] : id === "lens" ? [231, 127, 102] : [197, 94, 74];
  for (const i of [11, 26, w - 51, w - 24]) pipe(i, -6, h + 12, 9);
  for (const [d, col] of [
    [16, ink],
    [13, "#775043"],
    [12, "#392134"],
    [8, "#8a5544"],
    [6, ink],
  ] as const)
    disc(x, y, rad + d, rad + d, col);
  // Clear the panes so the valley moves behind the fixed brass instrument.
  c.save();
  c.beginPath();
  for (let j = -rad; j <= rad; j++) {
    const a = Math.floor(Math.sqrt(rad * rad - j * j));
    c.rect(x - a, y + j, 2 * a + 1, 1);
  }
  c.clip();
  c.clearRect(0, 0, w, h);
  alpha(0.28, () => r(0, 0, w, h, "#1b1737"));
  for (let i = -2; i <= 2; i++) {
    r(x + i * 32, y - rad, 2, 2 * rad, "#252035");
    r(x + i * 32 + 2, y - rad, 1, rad * 2, "#6a4655");
  }
  r(x - rad, y, 2 * rad, 3, "#251d35");
  alpha(0.09, () =>
    shape(
      [
        [x - 30, y - rad],
        [x + 39, y - rad],
        [x - 49, y + rad],
        [x - 102, y + rad],
      ],
      "#ffdc98",
    ),
  );
  c.restore();
  for (let i = 0; i < 72; i++) {
    const t = (i * Math.PI) / 36,
      dx = Math.cos(t),
      dy = Math.sin(t);
    const d = rad + (i % 6 === 0 ? 17 : 10);
    line(
      x + (rad + 5) * dx,
      y + (rad + 5) * dy,
      x + d * dx,
      y + d * dy,
      i % 6 === 0 ? "#b88058" : "#815241",
      i % 6 === 0 ? 2 : 1,
    );
  }
  if (id !== "charts") {
    const pitch = id === "lens" ? -0.44 : 0.31;
    const dx = Math.cos(pitch),
      dy = Math.sin(pitch);
    for (const [a, b, n, col] of [
      [-72, 69, 7, ink],
      [-62, 59, 3, "#704346"],
      [46, 55, 11, "#3d2c3b"],
      [-66, -61, 10, "#7c5049"],
    ] as const) {
      line(x + a * dx - n / 2, y + a * dy - n / 2, x + b * dx - n / 2, y + b * dy - n / 2, col, n);
    }
    disc(x, y, 13, 13, ink);
    disc(x, y, 11, 11, "#966044");
    disc(x, y, 9, 9, "#3c293c");
    disc(x, y, 6, 6, "#a7664b");
    disc(x - 1, y - 2, 3, 3, "#efb46e");
    glow(x, y, 26, "#ffaf62", 0.2);
  }
  chart(p, 39, h - 119);
  chart(p, w - 87, h - 90);
  wire(0, 0, x - 35, -11, 36, ink, 2);
  wire(x + 42, 0, w, 16, 35, ink, 2);
  if (id === "charts") {
    hanging(73, 122);
    hanging(237, 55);
    // Bracket bolted to the pipe beside the chart.
    r(298, 116, 19, 3, ink);
    r(298, 116, 18, 1, "#86544c");
    line(302, 118, 311, 125, "#472e3b", 2);
    hanging(301, 164, 117, true);
    rail(59, 184, 37);
  } else if (id === "meridian") {
    hanging(45, 68);
    hanging(265, 48);
    hanging(346, 69);
    rail(12, 112, 50);
  } else {
    hanging(55, 137);
    hanging(178, 56);
    hanging(340, 112, 16, true);
    rail(357, 136, 55);
  }
}
