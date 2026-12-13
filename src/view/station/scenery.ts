import type { PlayerSnapshot } from "../../player/types";
import { hash, type Brush } from "./pixels";

// Local coordinates only. These objects are owned by the room painting,
// have no colliders in EntityWorld, and never receive a Player reference.
type Contact = Readonly<Pick<PlayerSnapshot, "left" | "right" | "top" | "bottom" | "vx" | "vy">>;

function overlaps(body: Contact, x: number, y: number, w: number, h: number) {
  return body.right > x && body.left < x + w && body.bottom > y && body.top < y + h;
}

export class GrassTuft {
  private blades;
  private height;
  private speed = 0;
  bend = 0;

  constructor(private x: number, private y: number, upper: boolean) {
    const greens = upper ? ["#475c65", "#667e77", "#82967d"] : ["#305760", "#467977", "#6b9680"];
    this.blades = Array.from({ length: 7 }, (_, i) => ({
      root: x + i + 1,
      h: 3 + Math.floor(hash(x, y, i) * 5),
      lean: Math.round((i - 3) * 0.54 + hash(i, x) - 0.5),
      color: greens[i % 3],
    }));
    this.height = Math.max(...this.blades.map((b) => b.h));
  }

  reset() {
    this.speed = this.bend = 0;
  }

  step(body: Contact | undefined, dt: number) {
    const touching = body && overlaps(body, this.x, this.y - this.height, 8, this.height);
    if (touching) {
      // Catch the runner's direction even during a short dash. A landing
      // pushes the grass away from the center of the feet.
      const dir = Math.sign(body.vx || this.x + 4 - (body.left + body.right) / 2);
      const target = dir * Math.min(1, 0.55 + Math.abs(body.vx) / 220);
      this.speed += ((target - this.bend) * 950 - this.speed * 36) * dt;
    } else {
      if (Math.abs(this.bend) + Math.abs(this.speed) < 0.02) return this.reset();
      this.speed -= (this.bend * 290 + this.speed * 13) * dt;
    }
    this.bend += this.speed * dt;
  }

  draw({ line, dot }: Brush) {
    for (const b of this.blades) {
      const tip = b.root + b.lean * (1 - Math.abs(this.bend)) + b.h * this.bend;
      const top = this.y - b.h + b.h * Math.abs(this.bend) * 0.62;
      line(b.root, this.y - 1, tip, top, b.color);
      if (b.h === this.height && b.h >= 6) dot(tip, top, "#beb582");
    }
  }
}

export function paintLamp({ r, glow }: Brush, x: number, y: number) {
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

export class HangingLamp {
  x: number;
  y: number;
  private angle = 0;
  private speed = 0;
  private touching = false;
  private readonly length: number;

  constructor(
    private readonly anchorX: number,
    private readonly anchorY: number,
    restY: number,
    private readonly chandelier = false,
  ) {
    this.length = restY - anchorY;
    this.x = anchorX;
    this.y = restY;
  }

  reset() {
    this.touching = false;
    this.angle = this.speed = 0;
    this.x = this.anchorX;
    this.y = this.anchorY + this.length;
  }

  // The swing is limited to 0.6 radians. The cord always has one pixel
  // per row, with the same rounding as the line drawn by the pixel brush.
  private cordX(row: number) {
    const offset = ((this.x - this.anchorX) * (row - this.anchorY)) / (this.y - this.anchorY);
    return Math.round(this.anchorX + offset);
  }

  private contactStrength(body: Contact) {
    const frame = this.chandelier
      ? overlaps(body, this.x - 11, this.y - 5, 23, 11)
      : overlaps(body, this.x - 4, this.y - 4, 9, 8);
    if (frame) return 1;

    // A brush high on the cord has less leverage. Take only the lowest
    // touched pixel, even if the runner overlaps several rows of chain.
    const top = Math.max(this.anchorY, Math.floor(body.top));
    const bottom = Math.min(this.y, Math.ceil(body.bottom) - 1);
    for (let row = bottom; row >= top; row--) {
      const x = this.cordX(row);
      if (body.left < x + 1 && body.right > x) {
        return 0.4 + 0.6 * (row - this.anchorY) / (this.y - this.anchorY);
      }
    }
    return 0;
  }

  step(body: Contact | undefined, dt: number) {
    const strength = body ? this.contactStrength(body) : 0;
    if (body && strength > 0 && !this.touching) {
      const side = Math.sign(this.x - (body.left + body.right) / 2) || 1;
      const push = body.vx * 0.65 + side * Math.abs(body.vy) * 0.28;
      const limit = Math.min(92, this.length * 4);
      this.speed += strength * Math.max(-limit, Math.min(limit, push)) / this.length;
    }
    this.touching = strength > 0;
    if (this.speed === 0 && this.angle === 0) return;
    // Damped pendulum. Long cables swing more slowly than short chains.
    this.speed -= ((1450 / this.length) * Math.sin(this.angle) + 3.4 * this.speed) * dt;
    this.angle += this.speed * dt;
    if (Math.abs(this.angle) > 0.6) {
      this.angle = Math.sign(this.angle) * 0.6;
      this.speed = 0;
    }
    if ((Math.abs(this.angle) + Math.abs(this.speed)) * this.length < 0.1) {
      this.speed = this.angle = 0;
    }
    this.x = this.anchorX + Math.round(this.length * Math.sin(this.angle));
    this.y = this.anchorY + Math.round(this.length * Math.cos(this.angle));
  }

  draw(p: Brush) {
    const { x, y, anchorX: u, anchorY: v } = this;
    const { line, dot, r, glow } = p;
    line(u, v, x, y, "#151324");
    if (this.chandelier) {
      r(u - 3, v, 7, 3, "#241a29");
      r(u - 2, v, 5, 1, "#ba7452");
      for (let i = 4; i < this.length - 5; i += 4) {
        const row = v + Math.round(i * Math.cos(this.angle));
        dot(this.cordX(row), row, "#ad704d");
      }
      for (const d of [-1, 1]) {
        const lampX = x + 9 * d;
        const lampY = y - 2 - Math.round(6 * d * this.angle);
        line(x, y - 6, lampX, lampY + 1, "#30202e");
        line(x, y + 4, lampX, lampY + 2, "#261b2a", 2);
        line(x, y + 3, lampX, lampY + 1, "#b9794f");
        r(lampX - 2, lampY - 3, 5, 6, "#382534");
        r(lampX - 1, lampY - 2, 3, 4, "#e18b49");
        r(lampX, lampY - 2, 1, 3, "#ffdf96");
        r(lampX - 2, lampY + 2, 5, 1, "#a46445");
        glow(lampX, lampY, 10, "#ff9639", 0.34);
      }
      r(x - 1, y + 4, 3, 2, "#965944");
      dot(x, y + 6, "#ebb564");
    }
    paintLamp(p, x, y);
  }
}

export class RoomScenery {
  constructor(readonly grass: GrassTuft[], readonly lamps: HangingLamp[]) {}

  reset() {
    for (const tuft of this.grass) tuft.reset();
    for (const lamp of this.lamps) lamp.reset();
  }

  step(body: Contact | undefined, dt: number) {
    for (const tuft of this.grass) tuft.step(body, dt);
    for (const lamp of this.lamps) lamp.step(body, dt);
  }

  draw(p: Brush) {
    for (const lamp of this.lamps) lamp.draw(p);
    for (const tuft of this.grass) tuft.draw(p);
  }
}
