import { describe, expect, test } from "bun:test";
import { WORLD } from "../../src/constants.ts";
import type { LevelEntitySpec } from "../../src/entities/types.ts";
import {
  buildWorld,
  createPlayer,
  createPlayerOnFloor,
  makeInput,
  step,
  stepOnce,
  withFloor,
} from "../support/harness.ts";

describe("Dash behavior", () => {
  test("straight up dashes correct five pixels at the ceiling, ordinary jumps only four", () => {
    const world = buildWorld([{ kind: "solidTile", col: 15, row: 15 }]);
    for (const overlap of [4, 5, 6]) {
      const dash = createPlayer(world, 116 + overlap, 139);
      stepOnce(dash, makeInput({ y: -1, dashPressed: true }));
      step(dash, makeInput({ y: -1 }), 4);
      expect(dash.vy).toBe(overlap <= 5 ? -240 : 0);

      const jump = createPlayer(world, 116 + overlap, 139);
      jump.vy = -105;
      stepOnce(jump, makeInput());
      expect(jump.vy < 0).toBe(overlap <= 4);
    }
  });

  test("updash wallbounce reaches across a four-pixel gap unless spikes intervene", () => {
    for (const dir of [-1, 1] as const) {
      const specs: LevelEntitySpec[] = [{ kind: "solidTile", col: 15, row: 15 }];
      const bounce = (gap: number) => {
        const player = createPlayer(buildWorld(specs), 124 - dir * (8 + gap), 132);
        stepOnce(player, makeInput({ y: -1, dashPressed: true }));
        step(player, makeInput({ y: -1 }), 4);
        return stepOnce(player, makeInput({ jumpPressed: true })).snapshot;
      };
      expect(bounce(4).vx).toBe(-dir * 170);
      expect(bounce(5).vx).toBe(0);
      specs.push({ kind: "spike", col: 15 - dir, row: 15, dir: dir === 1 ? "left" : "right" });
      expect(bounce(4).vx).toBe(0);
    }
  });

  test("horizontal dash correction does not pop onto a spiked corner", () => {
    const world = buildWorld([
      { kind: "solidTile", col: 15, row: 15 },
      { kind: "spike", col: 15, row: 14, dir: "up" },
    ]);
    const player = createPlayer(world, 116, 124);
    stepOnce(player, makeInput({ x: 1, dashPressed: true }));
    step(player, makeInput({ x: 1 }), 4);
    expect([player.x, player.y, player.vx]).toEqual([116, 124, 0]);
  });

  test("corner correction advances one pixel past the corner and ends that axis for the tick", () => {
    const world = buildWorld([{ kind: "solidTile", col: 15, row: 15 }]);
    const horizontal = createPlayer(world, 116, 124);
    stepOnce(horizontal, makeInput({ x: 1, dashPressed: true }));
    step(horizontal, makeInput({ x: 1 }), 4);
    expect([horizontal.x, horizontal.y, horizontal.vx]).toEqual([117, 120, 240]);
    stepOnce(horizontal, makeInput({ x: 1 }));
    expect(horizontal.x).toBe(121);

    const up = createPlayer(world, 120, 139);
    stepOnce(up, makeInput({ y: -1, dashPressed: true }));
    step(up, makeInput({ y: -1 }), 4);
    expect([up.x, up.y, up.vy]).toEqual([116, 138, -240]);
  });

  test("horizontal dashes up to six pixels into a jump-through snap feet to the top", () => {
    const specs: LevelEntitySpec[] = [];
    for (let col = 15; col < 21; col++) specs.push({ kind: "jumpThruTile", col, row: 15 });
    for (const demo of [false, true]) {
      const player = createPlayer(buildWorld(specs), 115, 126);
      stepOnce(player, makeInput({ x: 1, dashPressed: !demo, crouchDashPressed: demo }));
      step(player, makeInput({ x: 1 }), 5);
      expect(player.y).toBe(120);
      expect(player.onJumpThrough).toBeTrue();
      const jump = stepOnce(player, makeInput({ x: 1, jumpPressed: true }));
      expect(jump.snapshot.vx).toBe(demo ? 325 : 260);
    }
  });

  test("dash correction cannot push through a solid ceiling or onto spikes", () => {
    const platform = { kind: "jumpThruTile", col: 15, row: 15 } as const;
    for (const obstacle of [
      { kind: "solidTile", col: 15, row: 13 },
      { kind: "spike", col: 15, row: 14, dir: "up" },
    ] as const) {
      const world = buildWorld([platform, obstacle]);
      const player = createPlayer(world, 115, 126);
      stepOnce(player, makeInput({ x: 1, dashPressed: true }));
      step(player, makeInput({ x: 1 }), 5);
      const body = player.getHitboxBounds();
      expect(player.y).toBeGreaterThan(120);
      expect(world.collideSolidAt(body.x, body.y, body.w, body.h)).toBeFalse();
      expect(world.collidesWithSpike(player.getHurtboxBounds(), player.vx, player.vy)).toBeNull();
    }
  });

  test("dash enters state immediately and commits direction after the frozen startup", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const player = createPlayerOnFloor(world, 104, 20);

    stepOnce(player, makeInput());
    const press = stepOnce(player, makeInput({ x: -1, dashPressed: true }));
    expect(press.snapshot.state).toBe("dash");
    expect(press.snapshot.vx).toBe(0);
    expect(press.effects.some((effect) => effect.type === "dash_begin")).toBeTrue();
    expect(press.effects.some((effect) => effect.type === "dash_start")).toBeFalse();

    for (let frame = 0; frame < 3; frame++) {
      const startup = stepOnce(player, makeInput({ x: 1 }));
      expect(startup.snapshot.state).toBe("dash");
      expect(startup.snapshot.vx).toBe(0);
      expect(startup.effects.some((effect) => effect.type === "dash_start")).toBeFalse();
    }

    const commit = stepOnce(player, makeInput({ x: 1 }));
    const dashStart = commit.effects.find((effect) => effect.type === "dash_start");
    expect(dashStart).toBeTruthy();
    expect(dashStart?.dirX).toBeGreaterThan(0);
    expect(commit.snapshot.vx).toBeGreaterThan(0);
  });

  test("dash trail effects follow the canonical start, 0.08s, end schedule with no freeze-start trails", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const player = createPlayerOnFloor(world, 104, 20);

    stepOnce(player, makeInput());

    const press = stepOnce(player, makeInput({ x: 1, dashPressed: true }));
    expect(press.effects.some((effect) => effect.type === "dash_trail")).toBeFalse();

    for (let frame = 0; frame < 3; frame++) {
      const frozen = stepOnce(player, makeInput({ x: 1 }));
      expect(frozen.effects.some((effect) => effect.type === "dash_trail")).toBeFalse();
    }

    const trailFrames: number[] = [];
    const trailXs: number[] = [];
    for (let frame = 0; frame < 20; frame++) {
      const result = stepOnce(player, makeInput({ x: 1 }));
      const trail = result.effects.find((effect) => effect.type === "dash_trail");
      if (trail) {
        trailFrames.push(frame);
        trailXs.push(trail.trailX ?? NaN);
      }
    }

    expect(trailFrames).toEqual([0, 5, 10]);
    expect(trailXs[0]).toBeLessThan(trailXs[1]);
    expect(trailXs[1]).toBeLessThan(trailXs[2]);
  });

  test("manual crouch dash jump resolves as hyper before dash motion on the coroutine commit frame", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const probe = createPlayerOnFloor(world, 104, 20);

    stepOnce(probe, makeInput());
    stepOnce(probe, makeInput({ x: 1, y: 1, dashPressed: true }));

    let commitFrame = -1;
    for (let frame = 0; frame < 10; frame++) {
      const result = stepOnce(probe, makeInput({ x: 1, y: 1 }));
      if (result.effects.some((effect) => effect.type === "dash_start")) {
        commitFrame = frame;
        break;
      }
    }

    expect(commitFrame).toBeGreaterThanOrEqual(0);

    const player = createPlayerOnFloor(world, 104, 20);
    stepOnce(player, makeInput());
    stepOnce(player, makeInput({ x: 1, y: 1, dashPressed: true }));
    step(player, makeInput({ x: 1, y: 1 }), commitFrame);
    const jump = stepOnce(player, makeInput({ x: 1, y: 1, jump: true, jumpPressed: true }));

    expect(jump.effects.some((effect) => effect.type === "super")).toBeFalse();
    expect(jump.effects.some((effect) => effect.type === "hyper")).toBeTrue();
    expect(jump.snapshot.state).toBe("normal");
    expect(jump.snapshot.vx).toBeCloseTo(325, 5);
    expect(jump.snapshot.vy).toBeCloseTo(-52.5, 5);
  });

  test("buffered dashes sample down when the dash begins and preserve the crouch binding", () => {
    const world = buildWorld([]);
    for (const [pressedDown, startsDown, dedicated] of [
      [true, false, false],
      [false, true, false],
      [false, false, true],
    ]) {
      const player = createPlayer(world, 100, 160);
      player.tryRefill(2);
      stepOnce(player, makeInput({ x: 1, dashPressed: true }));
      step(player, makeInput({ x: 1 }), 11);
      // Buffer the next dash during the last few ticks of the first dash.
      stepOnce(player, makeInput({
        y: pressedDown ? 1 : 0,
        dashPressed: !dedicated,
        crouchDashPressed: dedicated,
      }));
      const held = { dash: !dedicated, crouchDash: dedicated };
      step(player, makeInput(held), 2);
      expect(player.state).toBe("normal");
      const next = stepOnce(player, makeInput({ ...held, y: startsDown ? 1 : 0 })).snapshot;
      expect(next.state).toBe("dash");
      expect(next.isCrouched).toBe(startsDown || dedicated);
    }
  });

  test("holding the first dash button cannot keep a released second binding buffered", () => {
    for (const firstIsDemo of [false, true]) {
      const player = createPlayer(buildWorld([]), 100, 160);
      player.tryRefill(2);
      const held = { dash: !firstIsDemo, crouchDash: firstIsDemo };
      stepOnce(player, makeInput({ ...held, dashPressed: !firstIsDemo, crouchDashPressed: firstIsDemo }));
      step(player, makeInput(held), 11);
      stepOnce(player, makeInput({
        dash: true,
        crouchDash: true,
        dashPressed: firstIsDemo,
        crouchDashPressed: !firstIsDemo,
      }));
      step(player, makeInput(held), 3);
      expect(player.state).toBe("normal");
      expect(player.dashesLeft).toBe(1);
    }
  });

  test("an airborne crouch jump stands up before dash crouch input if there is room", () => {
    for (const ceiling of [false, true]) {
      const specs: LevelEntitySpec[] = [];
      withFloor(specs, 20);
      if (ceiling) specs.push({ kind: "solidTile", col: 12, row: 17 });
      const world = buildWorld(specs);
      for (const start of [
        makeInput({ y: 1, dashPressed: true }),
        makeInput({ x: 1, crouchDashPressed: true }),
      ]) {
        const player = createPlayerOnFloor(world);
        stepOnce(player, makeInput({ y: 1 }));
        stepOnce(player, makeInput({ y: 1, jumpPressed: true }));
        step(player, makeInput({ y: 1, jump: true }), 4);
        expect(player.getSnapshot().isCrouched).toBeTrue();
        expect(player.vy).toBeLessThan(0);

        const press = stepOnce(player, start).snapshot;
        expect(press.state).toBe("dash");
        expect(press.isCrouched).toBe(ceiling);
        step(player, makeInput({ x: 1 }), 4);
        expect(player.vx).toBe(240);
        expect(player.getSnapshot().isCrouched).toBe(ceiling);
      }
    }
  });

  test("down dash from held crouch stays crouched through dash cleanup", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const player = createPlayerOnFloor(world, 104, 20);

    const duck = stepOnce(player, makeInput({ y: 1 })).snapshot;
    expect(duck.isCrouched).toBeTrue();

    const press = stepOnce(player, makeInput({ y: 1, dash: true, dashPressed: true }));
    expect(press.snapshot.state).toBe("dash");
    expect(press.snapshot.isCrouched).toBeTrue();

    let finished = false;
    for (let frame = 0; frame < 40; frame++) {
      const result = stepOnce(player, makeInput({ y: 1 }));
      expect(result.snapshot.isCrouched).toBeTrue();

      if (result.snapshot.state !== "dash") {
        finished = true;
        break;
      }
    }

    expect(finished).toBeTrue();
  });

  test("post-dash floor snap does not embed horizontal dashes in solid ground", () => {
    const floorRow = 20;
    const floorY = floorRow * WORLD.tile;
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, floorRow);
    const world = buildWorld(specs);
    const player = createPlayer(world, 104, floorY - 4);

    stepOnce(player, makeInput());
    stepOnce(player, makeInput({ x: 1, dashPressed: true }));

    let landed = null as ReturnType<typeof player.getSnapshot> | null;
    for (let frame = 0; frame < 60; frame++) {
      const result = stepOnce(player, makeInput({ x: 1 }));
      if (result.snapshot.onGround && result.snapshot.state === "normal") {
        landed = result.snapshot;
        break;
      }
    }

    expect(landed).toBeTruthy();
    expect(landed!.bottom).toBe(floorY);

    const run = stepOnce(player, makeInput({ x: 1 })).snapshot;
    expect(run.x).toBeGreaterThan(landed!.x);
    expect(run.bottom).toBe(floorY);

    const duck = stepOnce(player, makeInput({ y: 1 })).snapshot;
    expect(duck.isCrouched).toBeTrue();
    expect(duck.bottom).toBe(floorY);

    const stand = stepOnce(player, makeInput()).snapshot;
    expect(stand.isCrouched).toBeFalse();
    expect(stand.bottom).toBe(floorY);
  });

  test("dash floor snap checks the hurtbox at the surface before dropping onto it", () => {
    for (const kind of ["solidTile", "jumpThruTile"] as const) {
      for (const spiked of [false, true]) {
        const specs: LevelEntitySpec[] = [{ kind, col: 13, row: 20 }];
        if (spiked) specs.push({ kind: "spike", col: 13, row: 19, dir: "up" });
        const world = buildWorld(specs);
        const player = createPlayer(world, 108, 158);
        const dash = stepOnce(player, makeInput({ x: 1, dashPressed: true }));
        expect(dash.snapshot.bottom).toBe(spiked ? 158 : 160);
        expect(world.collidesWithSpike(player.getHurtboxBounds(), player.vx, player.vy)).toBeNull();
      }
    }
  });
});
