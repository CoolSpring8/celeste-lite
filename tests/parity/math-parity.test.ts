import { describe, expect, test } from "bun:test";
import { SIMULATION_DT } from "../../src/constants.ts";
import {
  addFloat,
  angleToVector,
  approach,
  dashDirection,
  divFloat,
  mulFloat,
  roundToEvenInt,
  sign,
  subFloat,
} from "../../src/player/math.ts";

describe("Math parity helpers", () => {
  test("midpoint rounding matches C# Math.Round midpoint-to-even semantics", () => {
    expect(roundToEvenInt(0.5)).toBe(0);
    expect(roundToEvenInt(1.5)).toBe(2);
    expect(roundToEvenInt(2.5)).toBe(2);
    expect(roundToEvenInt(-0.5)).toBe(0);
    expect(roundToEvenInt(-1.5)).toBe(-2);
    expect(roundToEvenInt(-2.5)).toBe(-2);
  });

  test("sign collapses negative zero to 0 like C# Math.Sign", () => {
    expect(sign(-0)).toBe(0);
    expect(Object.is(sign(-0), -0)).toBeFalse();
    expect(sign(-12)).toBe(-1);
    expect(sign(18)).toBe(1);
  });

  test("float32 helpers keep Celeste-style dt math in single precision", () => {
    const accelStep = mulFloat(900, SIMULATION_DT);
    const climbed = approach(0, 80, accelStep);

    expect(SIMULATION_DT).toBe(Math.fround(166667 / 10_000_000));
    expect(accelStep).toBe(15.000029563903809);
    expect(climbed).toBe(accelStep);
  });

  test("arithmetic rounds decimal operands before the operation as in C# float expressions", () => {
    expect(addFloat(0.2, 0.15)).toBe(0.3500000238418579);
    expect(subFloat(0.2, 0.15)).toBe(0.04999999701976776);
    expect(mulFloat(325, 1.2)).toBe(390.0000305175781);
    expect(divFloat(0.2, 0.15)).toBe(1.3333332538604736);
  });

  test("Monocle converts angles and trig results to float before scaling", () => {
    expect(angleToVector(Math.PI / 3, 240).x).toBe(119.99999237060547);
    expect(angleToVector(0.1, 240).y).toBe(23.96002197265625);
  });

  test("dash aim uses float32 angles at the upper 17.5 and lower 22.5 degree boundaries", () => {
    expect(dashDirection(-1, -0.3152987, 1)).toEqual({ x: -1, y: 0 });
    expect(dashDirection(-1, -0.3152988, 1)).toEqual(dashDirection(-1, -1, 1));
    expect(dashDirection(-1, 0.4142134, 1)).toEqual({ x: -1, y: 0 });
    expect(dashDirection(-1, 0.4142135, 1)).toEqual(dashDirection(-1, 1, 1));
  });

  test("only the two upward diagonals widen, at both ends of the sector", () => {
    for (const side of [-1, 1]) {
      const angle = 20 * Math.PI / 180;
      const near = Math.cos(angle);
      const far = Math.sin(angle);
      const upward = dashDirection(side, -1, 1);
      expect(dashDirection(side * near, -far, 1)).toEqual(upward);
      expect(dashDirection(side * far, -near, 1)).toEqual(upward);
      expect(dashDirection(side * near, far, 1)).toEqual({ x: side, y: 0 });
      expect(dashDirection(side * far, near, 1)).toEqual({ x: 0, y: 1 });
      expect(dashDirection(side, -0.3, 1)).toEqual({ x: side, y: 0 });
      expect(dashDirection(side * 0.3, -1, 1)).toEqual({ x: 0, y: -1 });
    }
  });

  test("dash direction snaps to Monocle eight-way float32 vectors", () => {
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      expect(dashDirection(x, y, 1)).toEqual({ x, y });
    }

    const diagonal = dashDirection(1, 1, 1);
    expect(diagonal.x).toBe(Math.fround(Math.cos(Math.PI / 4)));
    expect(diagonal.y).toBe(Math.fround(Math.sin(Math.PI / 4)));

    expect(dashDirection(0, 0, -1)).toEqual({ x: -1, y: 0 });
    expect(dashDirection(-1, 1, 1)).toEqual({
      x: Math.fround(Math.cos((3 * Math.PI) / 4)),
      y: Math.fround(Math.sin((3 * Math.PI) / 4)),
    });
  });
});
