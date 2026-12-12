import { describe, expect, test } from "bun:test";
import { PLAYER_GEOMETRY, WORLD } from "../../src/constants.ts";
import type { LevelEntitySpec } from "../../src/entities/types.ts";
import {
  buildWorld,
  createPlayer,
  makeInput,
  step,
  stepOnce,
  withFloor,
} from "../support/harness.ts";

describe("Checklist dashless tech", () => {
  test("climbhop transitions from climb to normal with climbhop Y speed", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    for (let row = 15; row <= 19; row++) {
      specs.push({ kind: "solidTile", col: 10, row });
    }
    const world = buildWorld(specs);
    const player = createPlayer(
      world,
      10 * WORLD.tile - PLAYER_GEOMETRY.hitboxW * 0.5 - 1,
      18 * WORLD.tile + PLAYER_GEOMETRY.hitboxH,
    );

    let climbedOut = false;
    for (let frame = 0; frame < 400; frame++) {
      const result = stepOnce(player, makeInput({ grab: true, y: -1 }));
      if (frame > 10 && result.snapshot.state !== "climb") {
        climbedOut = true;
        expect(result.snapshot.vy).toBeCloseTo(-120, 5);
        break;
      }
    }

    expect(climbedOut).toBeTrue();
  });

  test("wallboost refunds climbjump stamina when pressing away in the boost window", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 26);
    for (let row = 8; row <= 25; row++) {
      specs.push({ kind: "solidTile", col: 10, row });
    }
    const world = buildWorld(specs);
    const player = createPlayer(
      world,
      10 * WORLD.tile - PLAYER_GEOMETRY.hitboxW * 0.5 - 1,
      20 * WORLD.tile + PLAYER_GEOMETRY.hitboxH,
    );

    stepOnce(player, makeInput({ grab: true }));
    expect(player.getSnapshot().state).toBe("climb");

    stepOnce(player, makeInput({ grab: true, jump: true, jumpPressed: true, x: 0 }));
    expect(player.getSnapshot().stamina).toBeCloseTo(82.5, 5);

    const turn = stepOnce(player, makeInput({ x: -1 })).snapshot;
    expect(turn.stamina).toBe(82.5);
    expect(turn.vx).toBeCloseTo(-10.83335, 4);
    const wallboost = stepOnce(player, makeInput({ x: -1 })).snapshot;
    expect(wallboost.stamina).toBeCloseTo(110, 5);
    expect(wallboost.vx).toBeCloseTo(-125.66666, 5);
  });

  test("half stamina climb turns back into the wall on the refund frame", () => {
    const specs: LevelEntitySpec[] = [];
    for (let row = 4; row < 25; row++) specs.push({ kind: "solidTile", col: 10, row });
    const player = createPlayer(buildWorld(specs), 76, 180);
    stepOnce(player, makeInput({ grab: true }));
    stepOnce(player, makeInput({ grab: true, jumpPressed: true }));
    step(player, makeInput({ jump: true }), 10);
    stepOnce(player, makeInput({ x: -1, jump: true }));
    const second = stepOnce(player, makeInput({ x: 1, grab: true, jumpPressed: true }));
    expect(second.snapshot.stamina).toBe(82.5);
    expect(second.snapshot.vy).toBe(-105);
    expect(second.snapshot.vx).toBeCloseTo(-79.16665, 4);
    step(player, makeInput({ x: 1, jump: true }), 16);
    expect(player.x).toBe(76);
    expect(player.y).toBeLessThanOrEqual(140);
  });

  test("a turn on tick 12 is too late for the wallboost refund", () => {
    const world = buildWorld([{ kind: "solidTile", col: 10, row: 20 }]);
    const player = createPlayer(world, 76, 168);
    stepOnce(player, makeInput({ grab: true }));
    stepOnce(player, makeInput({ grab: true, jumpPressed: true }));
    step(player, makeInput({ jump: true }), 11);
    step(player, makeInput({ jump: true, x: -1 }), 2);
    expect(player.stamina).toBe(82.5);
  });

  test("wallboost refunds the full climb cost even off the ground or with little stamina", () => {
    const specs: LevelEntitySpec[] = [{ kind: "solidTile", col: 10, row: 19 }];
    withFloor(specs);
    const world = buildWorld(specs);
    const grounded = createPlayer(world, 76, 160);
    stepOnce(grounded, makeInput({ grab: true }));
    stepOnce(grounded, makeInput({ grab: true, jumpPressed: true }));
    step(grounded, makeInput({ x: -1 }), 2);
    expect(grounded.stamina).toBe(137.5);

    const tired = createPlayer(world, 76, 155);
    tired.stamina = 10;
    stepOnce(tired, makeInput({ grab: true, jumpPressed: true }));
    expect(tired.getSnapshot().isTired).toBeTrue();
    step(tired, makeInput({ x: -1 }), 2);
    expect(tired.stamina).toBe(10);
  });
});
