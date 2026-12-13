import {
  addFloat,
  divFloat,
  maxFloat,
  mulFloat,
  sign,
  stepTimer,
  subFloat,
  toFloat,
  type Vec2Like,
} from "../player/math";

export type ScreenShakeAmount = 0 | 50 | 100;

const SAMPLE_INTERVAL = toFloat(0.04);

/** A render offset in world pixels, sampled on the level's raw update clock. */
export class CameraShake {
  x = 0;
  y = 0;

  private time = 0;
  private remaining = 0;
  private nextX = 0;
  private nextY = 0;

  constructor(private readonly random: () => number = Math.random) {}

  reset(): void {
    this.time = 0;
    this.stop();
  }

  start(duration = 0.3, direction?: Readonly<Vec2Like>): void {
    this.remaining = maxFloat(this.remaining, duration);
    const x = direction?.x ?? 0;
    const y = direction?.y ?? 0;
    const length = Math.sqrt(addFloat(mulFloat(x, x), mulFloat(y, y)));
    const scale = length > 0 ? divFloat(-1, length) : 0;
    // The first pulse opposes the dash. A new request leaves the current
    // sample on screen until the next interval, even if direction changes.
    this.nextX = mulFloat(x, scale);
    this.nextY = mulFloat(y, scale);
  }

  stop(): void {
    this.remaining = 0;
    this.x = this.y = 0;
  }

  update(dt: number, amount: ScreenShakeAmount): void {
    // Monocle's OnRawInterval keeps its phase while the level is idle.
    this.time = addFloat(this.time, dt);
    if (amount === 0 || this.remaining <= 0) {
      this.stop();
      return;
    }

    const previous = Math.trunc(divFloat(subFloat(this.time, dt), SAMPLE_INTERVAL));
    if (previous < Math.trunc(divFloat(this.time, SAMPLE_INTERVAL))) {
      // Keep the product in double precision. On a boundary, 0.2f * 10
      // is just above 2 and the first full pulse reaches 3 px (docs/camera.md).
      const amplitude = Math.ceil(this.remaining * 10);
      if (this.nextX === 0 && this.nextY === 0) {
        this.x = this.randomAxis(amplitude);
        this.y = this.randomAxis(amplitude);
      } else {
        this.x = mulFloat(this.nextX, amplitude);
        this.y = mulFloat(this.nextY, amplitude);
        this.nextX = -this.nextX;
        this.nextY = -this.nextY;
      }
      if (amount === 50) {
        this.x = sign(this.x);
        this.y = sign(this.y);
      }
    }

    this.remaining = stepTimer(this.remaining, amount === 50 ? mulFloat(dt, 1.5) : dt);
  }

  private randomAxis(amplitude: number): number {
    return Math.floor(this.random() * (2 * amplitude + 1)) - amplitude;
  }
}
