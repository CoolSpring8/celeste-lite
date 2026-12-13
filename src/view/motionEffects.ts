import type Phaser from "phaser";
import { COLORS, PLAYER_VISUALS } from "../constants";
import type { RefillType } from "../entities/types";
import type { PlayerEffect } from "../player/types";

type Point = { x: number; y: number };
type Colors = readonly [number, number];
type Slash = Point & { angle: number; age: number };
type Pickup = Point & { type: RefillType; age: number };
type Grain = Point & {
  kind: "dash" | "refill";
  vx: number;
  vy: number;
  age: number;
  life: number;
  colors: Colors;
  angle: number;
  spin: number;
};

const spent: Colors = [0x44b7ff, 0x75c9ff];
const charged: Colors = [0xac3232, 0xe05959];
const green: Colors = [0xd3ffd4, 0x85fc87];
const pink: Colors = [0xffd3f9, 0xef94e3];
const cyan: Colors = [0xd9ffff, 0x79e6ff];
const SLASH_FRAME = 0.1;
const PICKUP_DELAY = 0.05;

// Hand-drawn horizontal runs [start, end, row], in local pixels. The
// narrow core stretches, breaks in the middle, then leaves two whiskers.
const slashFrames = [
  [
    [-10, 9, 0],
    [-4, 2, -1],
    [-1, 3, 1],
  ],
  [
    [-12, 11, 0],
    [-6, -3, -1],
    [2, 5, 1],
  ],
  [
    [-12, -4, 0],
    [-1, 1, 0],
    [4, 11, 0],
  ],
  [
    [-11, -8, 0],
    [7, 9, 0],
  ],
] as const;

function drawSlash(ink: Phaser.GameObjects.Graphics, slash: Slash) {
  const frame = Math.floor(slash.age / SLASH_FRAME);
  const dx = Math.cos(slash.angle);
  const dy = Math.sin(slash.angle);
  // Take thickness along one screen axis so a diagonal doesn't split
  // into two unrelated dotted lines when its pixels are rounded.
  const wide = Math.abs(dx) >= Math.abs(dy);
  const x = Math.round(slash.x);
  const y = Math.round(slash.y);
  ink.fillStyle(0xffffff, [1, 0.94, 0.78, 0.5][frame]);
  for (const [start, end, row] of slashFrames[frame]) {
    let lastX = NaN;
    let lastY = NaN;
    for (let i = start; i <= end; i++) {
      const u = x + Math.round(dx * i) - (wide ? 0 : Math.sign(dy) * row);
      const v = y + Math.round(dy * i) + (wide ? Math.sign(dx) * row : 0);
      if (u !== lastX || v !== lastY) ink.fillRect(u, v, 1, 1);
      lastX = u;
      lastY = v;
    }
  }
}

function blend(from: number, to: number, t: number) {
  const channel = (shift: number) =>
    Math.round(((from >> shift) & 255) * (1 - t) + ((to >> shift) & 255) * t);
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

function drawGrain(ink: Phaser.GameObjects.Graphics, grain: Grain) {
  const { life, age, colors } = grain;
  const x = Math.round(grain.x);
  const y = Math.round(grain.y);
  const fade = Math.min(1, (1 - age / life) * 4);
  if (grain.kind === "dash") {
    ink.fillStyle((life - age) % 0.2 > 0.1 ? colors[0] : colors[1], fade);
    ink.fillRect(x, y, 1, 1);
    return;
  }

  // Each of the two little clouds goes from white to mint (or rose).
  // Let the faster, shorter-lived pieces break up first.
  const t = age / life;
  const tint =
    t < 0.15
      ? blend(0xffffff, colors[0], t / 0.15)
      : blend(colors[0], colors[1], Math.min(1, (t - 0.15) / 0.26));
  ink.fillStyle(tint, fade);
  if (t < 0.18) {
    ink.fillRect(x - 1, y - 2, 2, 4);
    ink.fillRect(x - 2, y - 1, 4, 2);
    return;
  }
  // Quarter-turns keep the very small triangular silhouettes crisp.
  const dx = Math.sign(Math.cos(grain.angle));
  const dy = Math.sign(Math.sin(grain.angle));
  ink.fillRect(x, y, 1, 1);
  if (t < 0.8) ink.fillRect(x + dx, y, 1, 1);
  if (t < 0.6) ink.fillRect(x, y + dy, 1, 1);
  if (t < 0.32) {
    ink.fillRect(x + dx, y + dy, 1, 1);
    ink.fillRect(x - dx, y + dy, 1, 1);
    ink.fillRect(x + dx, y - dy, 1, 1);
  }
}

/** World-space marks advance on active level ticks, including pans. A
 * render, a pause, or a tick spent in hitstop never ages them. */
export class MotionEffects {
  readonly slashes: Slash[] = [];
  readonly grains: Grain[] = [];
  private readonly pickups: Pickup[] = [];
  private onInterval = false;

  constructor(private readonly random: () => number = Math.random) {}

  clear() {
    this.slashes.length = this.grains.length = this.pickups.length = 0;
  }

  private between(min: number, max: number) {
    return min + (max - min) * this.random();
  }

  dash(effect: PlayerEffect) {
    if (effect.type !== "dash_start" && effect.type !== "dash_drift") return;
    const angle = Math.atan2(effect.dirY ?? 0, effect.dirX ?? 1);
    if (effect.type === "dash_start") {
      this.slashes.push({ ...effect.dashCenter, age: 0, angle });
      return;
    }
    if (!this.onInterval) return;
    const a = angle + this.between(-Math.PI / 6, Math.PI / 6);
    const speed = this.between(PLAYER_VISUALS.dashParticleSpeedMin, PLAYER_VISUALS.dashParticleSpeedMax);
    this.grains.push({
      kind: "dash",
      x: effect.dashCenter.x + this.between(-2, 2),
      y: effect.dashCenter.y + this.between(-2, 2),
      vx: speed * Math.cos(a),
      vy: speed * Math.sin(a),
      age: 0,
      life: this.between(PLAYER_VISUALS.dashParticleLifeMin, PLAYER_VISUALS.dashParticleLifeMax),
      colors: effect.dashColor === COLORS.playerOneDash ? charged : spent,
      angle: 0,
      spin: 0,
    });
  }

  collect({ x, y, type }: Point & { type: RefillType }) {
    this.pickups.push({ x, y, type, age: 0 });
  }

  private burst({ x, y, type }: Pickup, angle: number) {
    const colors = type === "max" ? cyan : type > 1 ? pink : green;
    this.slashes.push({ x, y, angle, age: 0 });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const a = angle + (side * Math.PI) / 2 + (this.between(-25, 25) * Math.PI) / 180;
        const speed = this.between(140, 210);
        this.grains.push({
          kind: "refill",
          x: x + this.between(-4, 4),
          y: y + this.between(-4, 4),
          vx: speed * Math.cos(a),
          vy: speed * Math.sin(a),
          age: 0,
          life: this.between(0.25, 0.4),
          colors,
          angle: this.between(0, 2 * Math.PI),
          spin: this.between(0.5, 1.5) * Math.PI * (this.random() < 0.5 ? 1 : -1),
        });
      }
    }
  }

  step(dt: number, time: number, player: { vx: number; vy: number }) {
    const interval = PLAYER_VISUALS.dashParticleInterval;
    this.onInterval = Math.floor(time / interval) !== Math.floor((time - dt) / interval);
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.age += dt;
      s.x += Math.cos(s.angle) * 8 * dt;
      s.y += Math.sin(s.angle) * 8 * dt;
      if (s.age >= slashFrames.length * SLASH_FRAME) this.slashes.splice(i, 1);
    }
    for (let i = this.grains.length - 1; i >= 0; i--) {
      const g = this.grains[i];
      g.age += dt;
      if (g.age >= g.life) {
        this.grains.splice(i, 1);
        continue;
      }
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      if (g.kind === "dash") {
        g.vy += PLAYER_VISUALS.dashParticleGravityY * dt;
      } else {
        const drag = 0.005 ** dt;
        g.vx *= drag;
        g.vy *= drag;
        g.angle += g.spin * dt;
      }
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      if (p.age >= PICKUP_DELAY) {
        this.burst(p, Math.atan2(player.vy, player.vx));
        this.pickups.splice(i, 1);
      }
    }
  }

  render(ink: Phaser.GameObjects.Graphics) {
    ink.clear();
    for (const p of this.pickups) {
      // The gem flashes white on contact and holds through the freeze.
      ink.fillStyle(0xffffff, 1 - p.age / PICKUP_DELAY);
      for (let j = -4; j <= 4; j++) {
        const w = 4 - Math.abs(j);
        ink.fillRect(p.x - w, p.y + j, w * 2 + 1, 1);
      }
    }
    for (const g of this.grains) drawGrain(ink, g);
    for (const s of this.slashes) drawSlash(ink, s);
  }
}
