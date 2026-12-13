// Integer scan conversion keeps silhouettes crisp at the game's 320 × 180 resolution.
export type Point = [x: number, y: number];
export type Brush = ReturnType<typeof brush>;

export function canvas(width: number, height: number) {
  const layer = document.createElement("canvas");
  layer.width = width;
  layer.height = height;
  return layer;
}

const { floor, round, ceil } = Math;
export function hash(x: number, y: number, k = 0) {
  let n = Math.imul(x + 171, 1597334677) ^ Math.imul(y + 79, 3812015801) ^ Math.imul(k, 458891);
  n = Math.imul(n ^ (n >>> 16), 2246822519);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}
export function mix(a: string, b: string, t: number) {
  const i = parseInt(a.substring(1), 16),
    j = parseInt(b.substring(1), 16);
  const c = (shift: number) => Math.round(((i >> shift) & 255) * (1 - t) + ((j >> shift) & 255) * t);
  return "rgb(" + c(16) + "," + c(8) + "," + c(0) + ")";
}
export function brush(c: CanvasRenderingContext2D) {
  c.imageSmoothingEnabled = false;
  function r(x: number, y: number, w: number, h: number, color: string) {
    if (w <= 0 || h <= 0) return;
    c.fillStyle = color;
    c.fillRect(round(x), round(y), round(w), round(h));
  }
  function dot(x: number, y: number, color: string) {
    r(x, y, 1, 1, color);
  }
  function alpha(amount: number, fn: () => void) {
    c.save();
    c.globalAlpha *= amount;
    fn();
    c.restore();
  }
  function line(x: number, y: number, xx: number, yy: number, col: string, th = 1) {
    const n = Math.max(1, ceil(Math.max(Math.abs(xx - x), Math.abs(yy - y))));
    for (let j = 0; j <= n; j++) r(x + ((xx - x) * j) / n, y + ((yy - y) * j) / n, th, th, col);
  }
  function wire(x: number, y: number, xx: number, yy: number, d: number, col: string, th = 1) {
    for (let i = x; i <= xx; i++) {
      const f = (i - x) / (xx - x);
      r(i, y + (yy - y) * f + 4 * f * (1 - f) * d, 1, th, col);
    }
  }
  function shape(points: Point[], color: string) {
    const min = Math.max(-32, floor(Math.min(...points.map((p) => p[1])))),
      max = Math.min(c.canvas.height + 32, ceil(Math.max(...points.map((p) => p[1]))));
    for (let y = min; y < max; y++) {
      const hits = [];
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i],
          [bx, by] = points[(i + 1) % points.length];
        if ((ay <= y && by > y) || (by <= y && ay > y))
          hits.push(round(ax + ((y - ay) * (bx - ax)) / (by - ay)));
      }
      hits.sort((a, b) => a - b);
      for (let i = 0; i + 1 < hits.length; i += 2) r(hits[i], y, hits[i + 1] - hits[i], 1, color);
    }
  }
  function disc(cx: number, cy: number, rx: number, ry: number, col: string) {
    for (let y = -ry; y <= ry; y++) {
      const w = floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
      r(cx - w, cy + y, 2 * w + 1, 1, col);
    }
  }
  function glow(x: number, y: number, rad: number, color: string, a: number) {
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, color);
    g.addColorStop(1, color + "00");
    alpha(a, () => {
      c.fillStyle = g;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    });
  }
  function grad(y: number, h: number, a: string, b: string, step = 1) {
    for (let j = 0; j < h; j += step) r(0, y + j, c.canvas.width, step, mix(a, b, j / h));
  }
  function at(x: number, y: number, fn: () => void) {
    c.save();
    c.translate(round(x), round(y));
    fn();
    c.restore();
  }

  return { c, r, dot, alpha, line, wire, shape, disc, glow, grad, at };
}
