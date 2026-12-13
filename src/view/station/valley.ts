import type { StationRoom } from "../../chapter/rooms";
import { hash } from "./pixels";
import type { Studio } from "./studio";

export type Setting = StationRoom["setting"];

// The same tower returns on different ridgelines as the trail winds around it.
// Sun, summit and apparent tower size are composed for the window in each room.
const views: Record<string, [sunX: number, sunY: number, peakX: number, peakY: number, scale: number]> = {
  departure: [114, 54, 180, 68, 1],
  charts: [168, 58, 222, 69, 1.05],
  meridian: [239, 62, 155, 56, 1.12],
  viaduct: [135, 44, 201, 38, 1.23],
  telegraph: [178, 51, 249, 51, 1.26],
  grove: [153, 46, 212, 63, 1.3],
  canopy: [116, 58, 236, 52, 1.36],
  gorge: [91, 56, 239, 48, 1.36],
  lens: [178, 69, 280, 76, 1.43],
  rime: [126, 55, 254, 58, 1.6],
  saddle: [131, 72, 77, 60, 1.72],
  spire: [158, 70, 234, 75, 1.8],
  "lantern-walk": [85, 69, 245, 75, 2.45],
  beacon: [82, 46, 0, 0, 0],
  title: [188, 47, 0, 0, 0],
};

export function paintSky(p: Studio, id: string, setting: Setting) {
  const { c, grad, r, alpha, dot, glow, disc, summit, shape, wire, tower } = p;
  const { width: w, height: h } = c.canvas;
  const end = setting === "summit",
    hall = setting === "hall",
    late = end || setting === "ice";
  const [sx, sy, ax, ay, s] = views[id] ?? views.viaduct;
  const shift = hall || end || id === "viaduct" ? 0 : Math.round(hash(ax, sy, 11) * 51) - 20;
  grad(0, 67, late ? "#20234b" : "#2b2750", late ? "#755777" : "#966384", 2);
  grad(67, 54, late ? "#755777" : "#966384", late ? "#ce8078" : "#ef9c75", 2);
  grad(121, h - 121, "#bd7c86", "#564266", 3);
  for (let i = 0; i < (late ? 180 : 120); i++) {
    const y = hash(i, 29) * 76;
    alpha((0.18 + hash(i, 12) * 0.54) * (1 - y / 89), () => dot(hash(i, 30, ax) * w, y, "#ffefbd"));
  }
  glow(sx, sy, 68, "#ff995b", 0.2);
  disc(sx, sy, 12, 12, end ? "#ffcfaf" : "#ffc594");
  glow(sx, sy, 31, "#ffb451", 0.28);
  for (let i = 0; i < 23; i++) {
    const u = hash(i, 98, ay) * (w + 10) - 30,
      v = hash(i, 52, ax) * 55 + 22;
    alpha(hash(i, 674) * 0.35 + 0.09, () => {
      r(u, v, 19 + hash(i, 44) * 12, 1, "#fea99a");
      r(u + 8, v - 1, 11, 1, "#ec9692");
      r(u + 12, v - 2, 7, 1, "#d68a93");
      r(u + 31, v + 2, 13, 1, "#ffc6a3");
    });
  }
  summit(6 + shift, 48, "#865e81", "#684e74", "#c7889a", "#916e90", 0.84);
  summit(273 + shift, 54, "#876887", "#675575", "#dc918d", "#926b87", 0.91);
  summit(
    end ? 43 : hall ? 96 : 73 - shift,
    end ? 38 : hall ? 49 : 32,
    "#685786",
    "#4b4372",
    "#c78f9f",
    "#957998",
    end ? 0.86 : 0.93,
  );
  summit(end ? 168 : 142 + shift, 74, "#6b5679", "#514871", "#ae809b", "#816d8c", 0.64);
  if (w > 345) summit(w, 58, "#64547b", "#554775", "#c98492", "#846889", 0.89);
  if (s > 0) {
    summit(ax, ay - 1, "#595077", "#3b3b63", "#aa889a", "#80738e", 0.92);

    shape(
      [
        [ax - 18 * s, ay + 16],
        [ax - 13 * s, ay + 11],
        [ax - 10 * s, ay + 5],
        [ax - 8 * s, ay + 3],
        [ax + 7 * s, ay + 2],
        [ax + 11 * s, ay + 7],
        [ax + 12 * s, ay + 13],
        [ax + 18 * s, ay + 22],
        [ax + 4 * s, ay + 14],
        [ax + 1, ay + 20],
        [ax - 2 * s, ay + 11],
        [ax - 8 * s, ay + 13],
        [ax - 9 * s, ay + 10],
      ],
      "#494167",
    );
    shape(
      [
        [ax - 19 * s, ay + 16],
        [ax - 12 * s, ay + 10],
        [ax - 11 * s, ay + 5],
        [ax - 5 * s, ay + 3],
        [ax - 10 * s, ay + 11],
        [ax - 11 * s, ay + 8],
      ],
      "#a07d89",
    );
    wire(ax + 4, ay - 8, w + 3, ay + 26, 13, "#514261");
    tower(ax, ay + 1, s);
  }
}

export function paintForest(p: Studio, setting: Setting, seed: number) {
  const { c, r, tree, alpha } = p;
  const { width: w, height: h } = c.canvas;
  const end = setting === "summit";
  const offset = setting === "ice" ? 17 : 0;
  const { round } = Math;
  for (let j = 0; j < 3; j++) {
    const wood = ["#50466c", "#373658", "#242743"][j];
    for (let x = 0; x < w; x++) {
      let y = round(
        110 +
          offset +
          j * 23 +
          Math.sin(0.047 * x + seed + 2 * j) * 7 +
          Math.sin(x * 0.017 + 1.2 * j) * 11 +
          hash(x, j) * 3,
      );
      if (end) y += round(Math.max(0, 32 - Math.abs(x - 121) * 0.34));
      r(x, y, 1, h - y, wood);
      if (x % 3 === 0 && hash(x, 66 + j) > 0.42) tree(x, y + 2, 6 + j * 4 + hash(x, 24) * 13, wood);
    }
  }
  for (let j = 0; j < 28; j++) {
    const x = hash(j, 87) * w,
      y = 101 + hash(j, 41) * 51;
    alpha(0.1, () => r(x, y, 8 + hash(j, 11) * 48, 1, "#e88da9"));
  }
}
