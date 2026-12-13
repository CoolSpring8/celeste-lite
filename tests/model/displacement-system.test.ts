import { describe, expect, test } from "bun:test";
import {
  DASH_DISPLACEMENT_CONFIG,
  DisplacementBurstModel,
  projectBurstToPostFx,
} from "../../src/displacement/ripple.ts";

describe("DisplacementBurstModel", () => {
  test("starts at an eight-pixel radius and half strength", () => {
    const model = new DisplacementBurstModel();
    model.addBurst(120, 64);

    const [burst] = model.shaderBursts();

    expect(burst.x).toBe(120);
    expect(burst.y).toBe(64);
    expect(burst.radius).toBe(8);
    expect(burst.ringWidth).toBe(DASH_DISPLACEMENT_CONFIG.ringWidth);
    expect(burst.amplitude).toBe(DASH_DISPLACEMENT_CONFIG.amplitude);
    expect(burst.strength).toBe(0.5);
  });

  test("the 8 to 64 pixel expansion is linear while only the strength uses QuadOut", () => {
    const model = new DisplacementBurstModel();
    model.addBurst(0, 0);
    for (const [radius, strength] of [[22, 0.28125], [36, 0.125], [50, 0.03125]]) {
      model.update(0.1);
      const [burst] = model.shaderBursts();
      expect(burst.radius).toBe(radius);
      expect(burst.strength).toBe(strength);
    }
    model.update(0.1);
    expect(model.shaderBursts()).toEqual([]);
  });

  test("expires old bursts and caps overlap", () => {
    const model = new DisplacementBurstModel({
      ...DASH_DISPLACEMENT_CONFIG,
      maxBursts: 2,
    });

    model.addBurst(1, 1);
    model.addBurst(2, 2);
    model.addBurst(3, 3);

    expect(model.shaderBursts().map((burst) => burst.x)).toEqual([2, 3]);

    model.update(DASH_DISPLACEMENT_CONFIG.duration);

    expect(model.hasActiveBursts()).toBeFalse();
  });
});

describe("projectBurstToPostFx", () => {
  test("keeps camera-relative x and flips y for post-fx texture coordinates", () => {
    const burst = {
      x: 128,
      y: 96,
      radius: 8,
      ringWidth: 3,
      amplitude: 2,
      strength: 0.4,
    };

    expect(projectBurstToPostFx(burst, { scrollX: 8, scrollY: 16, height: 180 })).toEqual({
      ...burst,
      screenX: 120,
      screenY: 100,
    });
  });
});
