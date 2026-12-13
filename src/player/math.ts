export interface Vec2Like {
  x: number;
  y: number;
}

export const f32 = Math.fround;

const HALF = f32(0.5);
const ZERO = f32(0);
const ONE = f32(1);
const EIGHT_WAY_DIVIDER = f32((Math.PI * 2) / 8);
const EIGHT_WAY_OFFSET = f32(EIGHT_WAY_DIVIDER / 2);

export function toFloat(value: number): number {
  return f32(value);
}

// Player.cs starts with float operands. Rounding only the result would
// multiply a carried speed by the JS double 1.2 instead of C#'s 1.2f.
export function addFloat(a: number, b: number): number {
  return f32(f32(a) + f32(b));
}

export function subFloat(a: number, b: number): number {
  return f32(f32(a) - f32(b));
}

export function mulFloat(a: number, b: number): number {
  return f32(f32(a) * f32(b));
}

export function divFloat(a: number, b: number): number {
  return f32(f32(a) / f32(b));
}

export function minFloat(a: number, b: number): number {
  return f32(Math.min(a, b));
}

export function maxFloat(a: number, b: number): number {
  return f32(Math.max(a, b));
}

export function clampFloat(value: number, min: number, max: number): number {
  return maxFloat(min, minFloat(value, max));
}

export function clamp01Float(value: number): number {
  return clampFloat(value, ZERO, ONE);
}

export function stepTimer(timer: number, dt: number): number {
  return maxFloat(ZERO, subFloat(timer, dt));
}

export function sign(value: number): number {
  if (value > 0) return 1;
  if (value < 0) return -1;
  return 0;
}

export function roundToEvenInt(value: number): number {
  const floor = Math.floor(value);
  const diff = value - floor;

  if (diff < HALF) return floor;
  if (diff > HALF) return floor + 1;
  return floor % 2 === 0 ? floor : floor + 1;
}

export function truncateToInt(value: number): number {
  return value < 0 ? Math.ceil(value) : Math.floor(value);
}

export function lerp(from: number, to: number, t: number): number {
  return addFloat(from, mulFloat(subFloat(to, from), t));
}

export function approach(current: number, target: number, maxDelta: number): number {
  const value = toFloat(current);
  const goal = toFloat(target);

  return value > goal
    ? maxFloat(subFloat(value, maxDelta), goal)
    : minFloat(addFloat(value, maxDelta), goal);
}

export function angleToVector(angle: number, length = ONE): Vec2Like {
  const radians = toFloat(angle);
  return {
    x: mulFloat(Math.cos(radians), length),
    y: mulFloat(Math.sin(radians), length),
  };
}

export function eightWayNormal(inputX: number, inputY: number): Vec2Like {
  if (inputX === 0 && inputY === 0) {
    return { x: 0, y: 0 };
  }

  const angle = toFloat(Math.atan2(toFloat(inputY), toFloat(inputX)));
  const slice = Math.floor(divFloat(addFloat(angle, EIGHT_WAY_OFFSET), EIGHT_WAY_DIVIDER));
  const direction = angleToVector(mulFloat(slice, EIGHT_WAY_DIVIDER));

  if (Math.abs(direction.x) < HALF) {
    direction.x = 0;
  } else if (Math.abs(direction.y) < HALF) {
    direction.y = 0;
  }

  return direction;
}

export function dashDirection(
  inputX: number,
  inputY: number,
  facing: number,
): Vec2Like {
  if (inputX === 0 && inputY === 0) {
    return { x: facing, y: 0 };
  }

  return eightWayNormal(inputX, inputY);
}
