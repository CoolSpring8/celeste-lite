import { addFloat, clamp01Float, divFloat, lerp, mulFloat, subFloat } from "../player/math";

export interface DisplacementBurstConfig {
  duration: number;
  startRadius: number;
  endRadius: number;
  ringWidth: number;
  amplitude: number;
  strength: number;
  maxBursts: number;
}

export interface DisplacementBurst {
  x: number;
  y: number;
  progress: number;
}

export interface DisplacementShaderBurst {
  x: number;
  y: number;
  radius: number;
  ringWidth: number;
  amplitude: number;
  strength: number;
}

export interface ProjectedDisplacementBurst extends DisplacementShaderBurst {
  screenX: number;
  screenY: number;
}

export interface DisplacementCameraProjection {
  scrollX: number;
  scrollY: number;
  height: number;
}

export const DASH_DISPLACEMENT_CONFIG: Readonly<DisplacementBurstConfig> = Object.freeze({
  duration: 0.4,
  startRadius: 8,
  endRadius: 64,
  ringWidth: 2,
  amplitude: 4,
  strength: 0.5,
  maxBursts: 4,
});

export function easeQuadOut(t: number): number {
  const remaining = subFloat(1, clamp01Float(t));
  return subFloat(1, mulFloat(remaining, remaining));
}

export function projectBurstToPostFx(
  burst: DisplacementShaderBurst,
  camera: DisplacementCameraProjection,
): ProjectedDisplacementBurst {
  const screenY = burst.y - camera.scrollY;

  return {
    ...burst,
    screenX: burst.x - camera.scrollX,
    screenY: camera.height - screenY,
  };
}

export class DisplacementBurstModel {
  private readonly bursts: DisplacementBurst[] = [];

  constructor(private readonly config: Readonly<DisplacementBurstConfig> = DASH_DISPLACEMENT_CONFIG) {}

  addBurst(x: number, y: number): void {
    this.bursts.push({ x, y, progress: 0 });
    while (this.bursts.length > this.config.maxBursts) {
      this.bursts.shift();
    }
  }

  update(dt: number): void {
    if (dt <= 0) return;

    const step = divFloat(dt, this.config.duration);
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const burst = this.bursts[i];
      burst.progress = addFloat(burst.progress, step);
      if (burst.progress >= 1) {
        this.bursts.splice(i, 1);
      }
    }
  }

  clear(): void {
    this.bursts.length = 0;
  }

  hasActiveBursts(): boolean {
    return this.bursts.length > 0;
  }

  shaderBursts(): DisplacementShaderBurst[] {
    // DisplacementRenderer.AddBurst applies the alpha easer but leaves scale linear.
    return this.bursts.map(({ x, y, progress }) => ({
      x,
      y,
      radius: lerp(this.config.startRadius, this.config.endRadius, progress),
      ringWidth: this.config.ringWidth,
      amplitude: this.config.amplitude,
      strength: lerp(this.config.strength, 0, easeQuadOut(progress)),
    }));
  }
}
