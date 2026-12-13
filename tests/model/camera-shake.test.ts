import { describe, expect, test } from "bun:test";
import { CameraShake, type ScreenShakeAmount } from "../../src/camera/CameraShake.ts";
import { SIMULATION_DT } from "../../src/constants.ts";

function trace(shake: CameraShake, ticks: number, amount: ScreenShakeAmount = 100): number[] {
  return Array.from({ length: ticks }, () => {
    shake.update(SIMULATION_DT, amount);
    return shake.x;
  });
}

describe("Camera shake", () => {
  test("full dash samples before decay and holds between 40 ms boundaries", () => {
    const shake = new CameraShake();
    trace(shake, 2);
    shake.start(0.2, { x: 1, y: 0 });
    // Opposite the measured scenery shifts in the developer's horizontal dash.
    expect(trace(shake, 13)).toEqual([-3, -3, 2, 2, 2, -2, -2, 1, 1, -1, -1, -1, 0]);
    expect(shake.y).toBe(0);
  });

  test("a dash between boundaries first samples a partially decayed timer", () => {
    const shake = new CameraShake();
    shake.start(0.2, { x: -1, y: 0 });
    expect(trace(shake, 13)).toEqual([0, 0, 2, 2, -2, -2, -2, 1, 1, -1, -1, 1, 0]);
  });

  test("50% keeps each nonzero axis at one pixel and drains 1.5 times faster", () => {
    const shake = new CameraShake();
    trace(shake, 2);
    shake.start(0.2, { x: 1, y: -1 });
    const offsets = Array.from({ length: 9 }, () => {
      shake.update(SIMULATION_DT, 50);
      return [shake.x, shake.y];
    });
    expect(offsets).toEqual([
      [-1, 1], [-1, 1], [1, -1], [1, -1], [1, -1],
      [-1, 1], [-1, 1], [1, -1], [0, 0],
    ]);
  });

  test("full shake normalizes direction and keeps fractional offsets until render", () => {
    const shake = new CameraShake();
    trace(shake, 2);
    shake.start(0.2, { x: 1, y: -1 });
    trace(shake, 1);
    expect([shake.x, shake.y]).toEqual([-2.1213202476501465, 2.1213202476501465]);
    trace(shake, 2);
    expect([shake.x, shake.y]).toEqual([1.4142135381698608, -1.4142135381698608]);
  });

  test("a new direction resets polarity without shortening the existing shake", () => {
    const shake = new CameraShake();
    trace(shake, 2);
    shake.start(0.2, { x: 1, y: 0 });
    trace(shake, 1);
    shake.start(0.04, { x: 0, y: -1 });
    trace(shake, 1);
    expect(shake.x).toBe(-3);
    trace(shake, 1);
    expect(shake.y).toBe(2);
    trace(shake, 3);
    expect(shake.y).toBe(-2);
  });

  test("undirected requests replace the dash and sample independent integer axes", () => {
    const draws = [0, 0.999, 0.5, 0.125];
    const shake = new CameraShake(() => draws.shift()!);
    trace(shake, 2);
    shake.start(0.2, { x: 1, y: 0 });
    shake.start();
    trace(shake, 1);
    expect([shake.x, shake.y]).toEqual([-4, 4]);
    trace(shake, 2, 50);
    expect([shake.x, shake.y]).toEqual([0, -1]);
    expect(draws).toHaveLength(0);
  });

  test("disabling shake clears the held sample and never replays a pending pulse", () => {
    const shake = new CameraShake();
    trace(shake, 2, 0);
    shake.start(0.2, { x: 1, y: 0 });
    expect(trace(shake, 1)).toEqual([-3]);
    expect(trace(shake, 1, 0)).toEqual([0]);
    expect(trace(shake, 4)).toEqual([0, 0, 0, 0]);
  });
});
