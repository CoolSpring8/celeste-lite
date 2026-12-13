import { expect, test } from "bun:test";
import { SIMULATION_DT as dt } from "../../src/constants.ts";
import { GrassTuft, HangingLamp, RoomScenery } from "../../src/view/station/scenery.ts";

const runner = (x: number, y: number, vx = 90, vy = 0, h = 11) =>
  Object.freeze({ left: x - 4, right: x + 4, top: y - h, bottom: y, vx, vy });

test("the cord, the pool of light, and edge contact do not swing the glass", () => {
  const lamp = new HangingLamp(100, 40, 80);
  for (let x = 80; x <= 120; x++) {
    lamp.step(runner(x, 64), dt);
    lamp.step(runner(x, 95), dt);
    lamp.step(runner(x, 90, 90, 0, 6), dt);
  }
  lamp.step(runner(92, 85), dt);
  expect([lamp.x, lamp.y]).toEqual([100, 80]);
  lamp.step(runner(93, 85), dt);
  expect(lamp.x).toBeGreaterThan(100);
});

test("the chandelier takes one impulse per crossing and settles about the fixed anchor", () => {
  const lamp = new HangingLamp(130, 89, 114, true);
  const body = runner(130, 121, 240);
  const x: number[] = [];
  for (let i = 0; i < 240; i++) {
    lamp.step(i < 18 ? body : undefined, dt);
    x.push(lamp.x);
    expect(Math.abs(Math.hypot(lamp.x - 130, lamp.y - 89) - 25)).toBeLessThan(0.75);
  }
  expect(Math.max(...x)).toBeWithin(137, 140);
  expect(Math.min(...x)).toBeLessThan(130);
  expect([lamp.x, lamp.y]).toEqual([130, 114]);
  lamp.step(runner(139, 120, -120), dt);
  expect(lamp.x).toBeLessThan(130);
});

test("grass bends under the feet, springs back, and resets on retry", () => {
  const tuft = new GrassTuft(56, 144, false);
  const lamp = new HangingLamp(60, 80, 114, true);
  const art = new RoomScenery([tuft], [lamp]);
  for (let i = 0; i < 5; i++) art.step(runner(60, 136), dt);
  expect(tuft.bend).toBe(0);
  for (let i = 0; i < 6; i++) art.step(runner(55 + i * 1.5, 144), dt);
  expect(tuft.bend).toBeGreaterThan(0.8);
  expect(lamp.x).toBe(60);
  for (let i = 0; i < 90; i++) art.step(undefined, dt);
  expect(tuft.bend).toBe(0);
  art.step(runner(60, 144, -90), dt);
  art.step(runner(55, 121, 240), dt);
  expect(tuft.bend).toBeLessThan(0);
  expect(lamp.x).toBeGreaterThan(60);
  art.reset();
  expect([tuft.bend, lamp.x, lamp.y]).toEqual([0, 60, 114]);
});
