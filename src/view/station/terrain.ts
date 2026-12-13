import type { EntityWorld } from "../../entities/EntityWorld";
import type { LevelRoom } from "../../level";
import { TILE_SOLID, TILE_JUMP_THROUGH, tileAt } from "../../grid";
import { GrassTuft } from "./scenery";
import { hash, type Brush } from "./pixels";
import type { Setting } from "./valley";

const { floor, round } = Math;
const spikeAngles = { up: 0, right: 1, down: 2, left: 3 } as const;

// Material changes are cosmetic. Walkable lips start on the collision row,
// one-way decks are open below, and all four hazards share the same teeth.
export function paintTerrain(p: Brush, world: EntityWorld, room: LevelRoom, setting: Setting) {
  const { r, dot, line, shape, c, at } = p;
  const { x: ox, y: oy, w: width, h: height } = room.bounds;
  const upper = setting === "bridge" || setting === "pines" || setting === "ice" || setting === "summit";
  const frost = setting === "ice" || setting === "summit";
  const metal = setting === "works" || setting === "upper";
  const trim = frost ? "#acc9da" : setting === "pines" ? "#bcba8a" : "#e4ac79";
  const rock =
    setting === "pines"
      ? ["#131927", "#1d2634", "#293446", "#37465a"]
      : upper
      ? ["#151929", "#202039", "#282842", "#36324b"]
      : ["#181520", "#251e2d", "#352535", "#45303d"];
  const tile = (x: number, y: number) => tileAt(world, x + ox / 8, y + oy / 8);
  const grass: GrassTuft[] = [];
  function tendrils(x: number, y: number, l: number) {
    for (let j = 0; j < l; j++) {
      const xx = x + round(Math.sin(j * 0.53));
      dot(xx, y + j, "#405051");
      if (j % 3 === 0) r(xx + (j % 2 ? 0 : -2), y + j, 3, 2, j % 2 ? "#486963" : "#38585d");
    }
  }
  function stoneTile(i: number, j: number) {
    const x = i * 8,
      y = j * 8;
    const t = j > 0 && tile(i, j - 1) !== TILE_SOLID,
      bt = j < room.rows - 1 && tile(i, j + 1) !== TILE_SOLID;
    const l = i > 0 && tile(i - 1, j) !== TILE_SOLID,
      s = i < room.cols - 1 && tile(i + 1, j) !== TILE_SOLID;
    const f = hash(i, j, 5),
      g = hash(i, j, 6),
      h = hash(i, j, 7);
    const edge = t || bt || l || s;
    const base = edge ? rock[2] : rock[0];
    r(x, y, 8, 8, base);
    if (edge || g > 0.43) {
      const d = round(2 + 4 * g);
      const col = edge ? rock[3] : rock[1];
      shape(
        [
          [x, y],
          [x + 8, y],
          [x + 8, y + d - 2],
          [x + 4, y + d],
          [x + 1, y + d],
          [x, y + d + 1],
        ],
        col,
      );
      r(x, y + 6, round(2 + 5 * f), 1, rock[1]);
      if (g > 0.6) r(x + 3, y + 1, round(1 + 3 * f), 1, edge ? "#654052" : rock[2]);
      if (h > 0.55) line(x + 1, y + 1, x + 4, y + 4, rock[0]);
    }
    if (bt) {
      r(x, y + 4, 8, 3, rock[1]);
      r(x, y + 7, 8, 1, upper ? "#555070" : "#634551");
      r(x + 2, y + 5, round(2 + 4 * h), 1, rock[0]);
      if (!metal && !frost && g > 0.78 && !l && !s) tendrils(x + 4, y + 8, round(5 + f * 11));
    }
    for (const dir of [1, -1]) {
      if (dir === 1 ? !l : !s) continue;
      const p = dir === 1 ? x : x + 7;
      r(p, y, 1, 8, upper ? "#a39aba" : "#b08674");
      r(p + dir, y, 1, 8, upper ? "#565576" : "#80534d");
      r(p + dir * 2, y + 2, 1, round(3 + g * 3), rock[3]);
      dot(p + dir, y + 7, rock[0]);
      r(p, y + 1, 1, round(1 + f * 4), upper ? "#c8c6dd" : "#deb58a");
      if ((j + 1) % 4 === 0) {
        r(dir === 1 ? p : p - 4, y + 6, 5, 1, "#83615b");
        dot(p + dir * 3, y + 6, "#c99f79");
      }
    }
    if (t) {
      r(x, y, 8, 1, frost ? "#f2feff" : upper ? "#fce8c9" : "#ffe1a9");
      r(x, y + 1, 8, 1, trim);
      r(x, y + 2, 8, 1, frost ? "#7084a4" : upper ? "#85606a" : "#9d6452");
      const len = round(1 + f * 5);
      r(x, y + 3, len, 1, "#70444a");
      r(x, y + 1, 1, 3, "#745052");
      if (g > 0.66) dot(x + 2, y + 2, "#d18c67");
      const atEntrance = setting === "hall" && j === 18 && i >= 7 && i <= 9;
      if (
        !s &&
        !l &&
        !metal &&
        !frost &&
        (g > 0.74 || atEntrance) &&
        !world.spikes.some((spike) => spike.x === ox + x && spike.y === oy + y - 8)
      ) {
        grass.push(new GrassTuft(x, y, upper));
      }
      if (frost && h > 0.38) {
        r(x + 2, y + 1, 4, 1, "#e4f7ff");
        r(x + 3, y + 2, 2, round(h * 3), "#abc8d9");
      }
      if (s || l) r(l ? x : x + 6, y, 2, 2, frost ? "#ffffff" : "#fff2c5");
    }
    if (metal && edge) {
      r(x + 1, y + 5, 6, 1, "#5a3642");
      dot(x + 2, y + 5, "#c88b62");
      dot(x + 6, y + 5, "#80504d");
      if (!bt && i % 2 === 0) r(x + 7, y + 2, 1, 6, "#241627");
    } else if (frost && bt && g > 0.51) {
      r(x + 1, y + 7, 5, 1, "#91a3b8");
      r(x + 2, y + 8, 2, round(1 + g * 3), "#7389a1");
      r(x + 2, y + 8, 1, round(1 + g * 5), "#b2d5e2");
    }
  }
  function deck(x: number, y: number, w: number) {
    const rim = "#a6dbcb";
    r(x, y - 1, 8 * w, 1, "#1a2934");
    r(x, y, 8 * w, 1, rim);
    for (let i = 0; i < w; i++) {
      const q = x + i * 8;
      r(q, y + 1, 7, 1, "#457f80");
      r(q + 1, y + 2, 4, 1, "#285659");
      r(q, y + 1, 1, 3, rim);
      r(q + 1, y + 3, 1, 1, "#467876");
      dot(q + 6, y, "#eaffea");
    }
    r(x, y, 2, 3, "#cdf1db");
    r(x + 8 * w - 2, y, 2, 3, "#cdf1db");
  }
  for (let y = 0; y < room.rows; y++) {
    for (let x = 0; x < room.cols; x++) {
      const material = tile(x, y);
      if (material === TILE_SOLID) stoneTile(x, y);
      else if (material === TILE_JUMP_THROUGH) {
        let end = x + 1;
        while (end < room.cols && tile(end, y) === TILE_JUMP_THROUGH) end++;
        deck(x * 8, y * 8, end - x);
        x = end - 1;
      }
    }
  }
  for (const spike of world.spikes) {
    const sx = spike.x - ox,
      sy = spike.y - oy;
    if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
    at(sx + 4, sy + 4, () => {
      c.rotate((spikeAngles[spike.dir] * Math.PI) / 2);
      const x = -4,
        y = 4;
      r(x, y - 1, 8, 2, "#812f49");
      r(x, y, 8, 1, "#de5461");
      for (let k = 0; k < 2; k++) {
        const q = x + k * 4;
        r(q + 1, y - 5, 2, 5, "#4d1e3b");
        r(q, y - 3, 4, 3, "#5f203d");
        dot(q + 1, y - 5, "#ffedcf");
        r(q + 1, y - 4, 1, 3, "#ffab97");
        r(q + 2, y - 4, 1, 3, "#ee5966");
        r(q, y - 2, 1, 2, "#ff6b71");
        r(q + 1, y - 2, 2, 2, "#ff5868");
        dot(q + 3, y - 1, "#e34b5d");
      }
    });
  }
  return grass;
}
