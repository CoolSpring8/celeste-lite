import { describe, expect, test } from "bun:test";
import { PLAYER_GEOMETRY, WORLD } from "../../src/constants.ts";
import type { LevelEntitySpec } from "../../src/entities/types.ts";
import {
  buildWorld,
  createPlayer,
  createPlayerOnFloor,
  DT,
  makeInput,
  step,
  stepOnce,
  withFloor,
} from "../support/harness.ts";

describe("Checklist dash tech", () => {
  test("superdash gives 260 horizontal speed and full jump height", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const player = createPlayerOnFloor(world, 104, 20);

    stepOnce(player, makeInput());
    stepOnce(player, makeInput({ x: 1, dashPressed: true }));
    stepOnce(player, makeInput({ x: 1 }));
    stepOnce(player, makeInput({ x: 1 }));
    stepOnce(player, makeInput({ x: 1 }));
    stepOnce(player, makeInput({ x: 1 }));
    stepOnce(player, makeInput({ x: 1 }));
    const jump = stepOnce(player, makeInput({ x: 1, jump: true, jumpPressed: true }));

    expect(jump.effects.some((effect) => effect.type === "super")).toBeTrue();
    expect(jump.snapshot.vx).toBeCloseTo(260, 5);
    expect(jump.snapshot.vy).toBeCloseTo(-105, 5);
  });

  test("hyperdash gives 325 horizontal speed and half jump height", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const player = createPlayerOnFloor(world, 104, 20);

    stepOnce(player, makeInput());
    stepOnce(player, makeInput({ x: 1, y: 1, dashPressed: true }));
    stepOnce(player, makeInput({ x: 1, y: 1 }));
    stepOnce(player, makeInput({ x: 1, y: 1 }));
    stepOnce(player, makeInput({ x: 1, y: 1 }));
    stepOnce(player, makeInput({ x: 1, y: 1 }));
    stepOnce(player, makeInput({ x: 1, y: 1 }));
    const jump = stepOnce(player, makeInput({ x: 1, y: 1, jump: true, jumpPressed: true }));

    expect(jump.effects.some((effect) => effect.type === "hyper")).toBeTrue();
    expect(jump.snapshot.vx).toBeCloseTo(325, 5);
    expect(jump.snapshot.vy).toBeCloseTo(-52.5, 5);
  });

  test("crouch dash starts a horizontal dash with the crouched hitbox", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const player = createPlayerOnFloor(world, 104, 20);

    stepOnce(player, makeInput());
    const begin = stepOnce(player, makeInput({ x: 1, crouchDash: true, crouchDashPressed: true }));

    expect(begin.snapshot.state).toBe("dash");
    expect(begin.snapshot.isCrouched).toBeTrue();
    expect(begin.snapshot.hitboxH).toBe(PLAYER_GEOMETRY.crouchHitboxH);
    expect(player.getHurtboxBounds().h).toBe(PLAYER_GEOMETRY.crouchHurtboxH);

    let dashStart = null as ReturnType<typeof stepOnce>["effects"][number] | null;
    for (let frame = 0; frame < 8; frame++) {
      const result = stepOnce(player, makeInput({ x: 1, crouchDash: true }));
      dashStart = result.effects.find((effect) => effect.type === "dash_start") ?? dashStart;
      if (dashStart) {
        expect(result.snapshot.isCrouched).toBeTrue();
        expect(result.snapshot.hitboxH).toBe(PLAYER_GEOMETRY.crouchHitboxH);
        expect(player.getHurtboxBounds().h).toBe(PLAYER_GEOMETRY.crouchHurtboxH);
        break;
      }
    }

    expect(dashStart).toBeTruthy();
    expect(dashStart?.dirX).toBe(1);
    expect(dashStart?.dirY).toBe(0);
  });

  test("manual down plus dash redirects symmetrically into horizontal crouch dashes", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);

    for (const dir of [-1, 1] as const) {
      const player = createPlayerOnFloor(world, 104, 20);

      stepOnce(player, makeInput());
      const begin = stepOnce(player, makeInput({ y: 1, dash: true, dashPressed: true }));

      expect(begin.snapshot.state).toBe("dash");
      expect(begin.snapshot.isCrouched).toBeTrue();

      let commit = null as ReturnType<typeof stepOnce> | null;
      for (let frame = 0; frame < 8; frame++) {
        const result = stepOnce(player, makeInput({ x: dir }));
        if (result.effects.some((effect) => effect.type === "dash_start")) {
          commit = result;
          break;
        }
      }

      const dashStart = commit?.effects.find((effect) => effect.type === "dash_start");
      expect(dashStart).toBeTruthy();
      expect(dashStart?.dirX).toBe(dir);
      expect(dashStart?.dirY).toBe(0);
      expect(commit?.snapshot.isCrouched).toBeTrue();

      const afterCommit = stepOnce(player, makeInput({ x: -dir }));
      expect(afterCommit.snapshot.vx * dir).toBeGreaterThan(0);
    }
  });

  test("horizontal crouch dash jump resolves as demohyper", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const player = createPlayerOnFloor(world, 104, 20);

    stepOnce(player, makeInput());
    stepOnce(player, makeInput({ x: 1, crouchDash: true, crouchDashPressed: true }));
    stepOnce(player, makeInput({ x: 1 }));
    stepOnce(player, makeInput({ x: 1 }));
    stepOnce(player, makeInput({ x: 1 }));
    stepOnce(player, makeInput({ x: 1 }));
    stepOnce(player, makeInput({ x: 1 }));
    const jump = stepOnce(player, makeInput({ x: 1, jump: true, jumpPressed: true }));

    expect(jump.effects.some((effect) => effect.type === "hyper")).toBeTrue();
    expect(jump.snapshot.vx).toBeCloseTo(325, 5);
    expect(jump.snapshot.vy).toBeCloseTo(-52.5, 5);
  });

  test("horizontal demohyper startup is faster than down-diagonal hyper startup", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);

    const horizontalDemo = createPlayerOnFloor(world, 104, 20);
    stepOnce(horizontalDemo, makeInput());
    stepOnce(horizontalDemo, makeInput({ x: 1, crouchDash: true, crouchDashPressed: true }));

    let horizontalCommit = null as ReturnType<typeof stepOnce> | null;
    for (let frame = 0; frame < 8; frame++) {
      const result = stepOnce(horizontalDemo, makeInput({ x: 1, crouchDash: true }));
      if (result.effects.some((effect) => effect.type === "dash_start")) {
        horizontalCommit = result;
        break;
      }
    }

    const downDiagonal = createPlayerOnFloor(world, 104, 20);
    stepOnce(downDiagonal, makeInput());
    stepOnce(downDiagonal, makeInput({ x: 1, y: 1, dash: true, dashPressed: true }));

    let diagonalCommit = null as ReturnType<typeof stepOnce> | null;
    for (let frame = 0; frame < 8; frame++) {
      const result = stepOnce(downDiagonal, makeInput({ x: 1, y: 1, dash: true }));
      if (result.effects.some((effect) => effect.type === "dash_start")) {
        diagonalCommit = result;
        break;
      }
    }

    expect(horizontalCommit?.snapshot.vx).toBeCloseTo(240, 5);
    expect(diagonalCommit?.snapshot.vx).toBeLessThan(horizontalCommit!.snapshot.vx);
  });

  test("manual down plus dash can redirect into an up-diagonal demo", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const player = createPlayerOnFloor(world, 104, 20);

    stepOnce(player, makeInput());
    stepOnce(player, makeInput({ y: 1, dash: true, dashPressed: true }));

    let commit = null as ReturnType<typeof stepOnce> | null;
    for (let frame = 0; frame < 8; frame++) {
      const result = stepOnce(player, makeInput({ x: 1, y: -1 }));
      if (result.effects.some((effect) => effect.type === "dash_start")) {
        commit = result;
        break;
      }
    }

    const dashStart = commit?.effects.find((effect) => effect.type === "dash_start");
    expect(dashStart).toBeTruthy();
    expect(dashStart?.dirX).toBeCloseTo(Math.SQRT1_2, 5);
    expect(dashStart?.dirY).toBeCloseTo(-Math.SQRT1_2, 5);
    expect(commit?.snapshot.isCrouched).toBeTrue();
    expect(commit?.snapshot.hitboxH).toBe(PLAYER_GEOMETRY.crouchHitboxH);
    expect(player.getHurtboxBounds().h).toBe(PLAYER_GEOMETRY.crouchHurtboxH);

    let afterDash = commit?.snapshot ?? player.getSnapshot();
    for (let frame = 0; frame < 30; frame++) {
      afterDash = stepOnce(player, makeInput({ x: 1, y: -1 })).snapshot;
      if (afterDash.state !== "dash") {
        break;
      }
    }

    expect(afterDash.state).toBe("normal");
    expect(afterDash.vy).toBeLessThan(0);
    expect(afterDash.isCrouched).toBeTrue();
    for (let frame = 0; frame < 20 && afterDash.vy <= 0; frame++) {
      expect(player.getHurtboxBounds().h).toBe(PLAYER_GEOMETRY.crouchHurtboxH);
      afterDash = stepOnce(player, makeInput()).snapshot;
    }
    expect(afterDash.vy).toBeGreaterThan(0);
    expect(afterDash.isCrouched).toBeFalse();
    expect(player.getHurtboxBounds().h).toBe(PLAYER_GEOMETRY.hurtboxH);
  });

  test("an immediate second airborne demo stands up before the player starts falling", () => {
    const player = createPlayer(buildWorld([]), 104, 160);
    player.tryRefill(2);
    stepOnce(player, makeInput({ y: -1, crouchDashPressed: true }));
    step(player, makeInput({ y: -1 }), 14);
    expect(player.state).toBe("normal");
    expect(player.getSnapshot().isCrouched).toBeTrue();
    const next = stepOnce(player, makeInput({ x: 1, crouchDashPressed: true })).snapshot;
    expect(next.state).toBe("dash");
    expect(next.isCrouched).toBeFalse();
  });

  test("a downward dash in coyote time only stays crouched when started with down", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20, 0, 14);
    const world = buildWorld(specs);
    for (const startDown of [true, false]) {
      const player = createPlayerOnFloor(world, 123);
      player.vx = 90;
      stepOnce(player, makeInput({ x: 1 }));
      expect(player.onGround).toBeFalse();

      stepOnce(player, makeInput({ x: 1, y: startDown ? 1 : 0, dashPressed: true }));
      const frames = step(player, makeInput({ x: 1, y: 1 }), 8);
      // Three freeze frames, then four moving ticks with jump grace left.
      for (const { snapshot } of frames.slice(3, 7)) {
        expect(snapshot.vy).toBeGreaterThan(0);
        expect(snapshot.isCrouched).toBe(startDown);
      }
      expect(frames[7].snapshot.isCrouched).toBeFalse();
    }
  });

  test("neutral dash startup can redirect downward without becoming a demo", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const player = createPlayer(world, 104, 20 * WORLD.tile - 48);

    stepOnce(player, makeInput());
    stepOnce(player, makeInput({ dash: true, dashPressed: true }));

    let commit = null as ReturnType<typeof stepOnce> | null;
    for (let frame = 0; frame < 8; frame++) {
      const result = stepOnce(player, makeInput({ y: 1 }));
      if (result.effects.some((effect) => effect.type === "dash_start")) {
        commit = result;
        break;
      }
    }

    const dashStart = commit?.effects.find((effect) => effect.type === "dash_start");
    expect(dashStart).toBeTruthy();
    expect(dashStart?.dirX).toBe(0);
    expect(dashStart?.dirY).toBe(1);
    expect(commit?.snapshot.isCrouched).toBeFalse();
    expect(commit?.snapshot.hitboxH).toBe(PLAYER_GEOMETRY.hitboxH);
    expect(player.getHurtboxBounds().h).toBe(PLAYER_GEOMETRY.hurtboxH);
  });

  test("a grounded crouch dash stands on the first normal movement tick with down released", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const player = createPlayerOnFloor(world, 104, 20);

    stepOnce(player, makeInput());
    stepOnce(player, makeInput({ x: 1, crouchDash: true, crouchDashPressed: true }));

    let last = player.getSnapshot();
    for (let frame = 0; frame < 30; frame++) {
      last = stepOnce(player, makeInput({ x: 1 })).snapshot;
      if (last.state !== "dash") {
        break;
      }
    }

    expect(last.state).toBe("normal");
    expect(last.isCrouched).toBeTrue();
    expect(stepOnce(player, makeInput({ x: 1 })).snapshot.isCrouched).toBeFalse();
  });

  test("wavedash produces hyper values and restores the dash when extended", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const startX = 104;
    const startY = 20 * WORLD.tile - 24;
    const probe = createPlayer(world, startX, startY);

    stepOnce(probe, makeInput());
    stepOnce(probe, makeInput({ x: 1, y: 1, dashPressed: true }));

    let landingFrame = -1;
    for (let frame = 0; frame < 40; frame++) {
      const result = stepOnce(probe, makeInput({ x: 1, y: 1 }));
      if (result.snapshot.onGround) {
        landingFrame = frame;
        break;
      }
    }

    expect(landingFrame).toBeGreaterThan(0);

    const player = createPlayer(world, startX, startY);
    stepOnce(player, makeInput());
    stepOnce(player, makeInput({ x: 1, y: 1, dashPressed: true }));

    let wavedash = null as ReturnType<typeof player.getSnapshot> | null;
    let extended = false;
    for (let frame = 0; frame < 30; frame++) {
      const jumpHeld = frame >= Math.max(0, landingFrame - 1);
      const result = stepOnce(player, makeInput({
        x: 1,
        y: 1,
        jump: jumpHeld,
        jumpPressed: frame === Math.max(0, landingFrame - 1),
      }));
      const fx = result.effects.find((effect) => effect.type === "wavedash");
      if (fx) {
        wavedash = result.snapshot;
        extended = !!fx.extended;
        break;
      }
    }

    expect(wavedash).toBeTruthy();
    expect(wavedash!.vx).toBeCloseTo(325, 5);
    expect(wavedash!.vy).toBeCloseTo(-52.5, 5);
    expect(extended).toBeTrue();
    expect(wavedash!.dashesLeft).toBe(1);
  });

  test("reverse super and reverse hyper are detected", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);

    const reverseSuper = createPlayerOnFloor(world, 204, 20);
    stepOnce(reverseSuper, makeInput());
    stepOnce(reverseSuper, makeInput({ x: -1, dashPressed: true }));
    stepOnce(reverseSuper, makeInput({ x: -1 }));
    stepOnce(reverseSuper, makeInput({ x: -1 }));
    stepOnce(reverseSuper, makeInput({ x: -1 }));
    stepOnce(reverseSuper, makeInput({ x: -1 }));
    stepOnce(reverseSuper, makeInput({ x: -1 }));
    const superJump = stepOnce(reverseSuper, makeInput({ x: 1, jump: true, jumpPressed: true }));
    const superFx = superJump.effects.find((effect) => effect.type === "super");

    expect(superFx?.reverse).toBeTrue();
    expect(superJump.snapshot.vx).toBeCloseTo(260, 5);

    const reverseHyper = createPlayerOnFloor(world, 244, 20);
    stepOnce(reverseHyper, makeInput());
    stepOnce(reverseHyper, makeInput({ x: -1, y: 1, dashPressed: true }));
    stepOnce(reverseHyper, makeInput({ x: -1, y: 1 }));
    stepOnce(reverseHyper, makeInput({ x: -1, y: 1 }));
    stepOnce(reverseHyper, makeInput({ x: -1, y: 1 }));
    stepOnce(reverseHyper, makeInput({ x: -1, y: 1 }));
    stepOnce(reverseHyper, makeInput({ x: -1, y: 1 }));
    const hyperJump = stepOnce(reverseHyper, makeInput({ x: 1, y: 1, jump: true, jumpPressed: true }));
    const hyperFx = hyperJump.effects.find((effect) => effect.type === "hyper");

    expect(hyperFx?.reverse).toBeTrue();
    expect(hyperJump.snapshot.vx).toBeCloseTo(325, 5);
  });

  test("extended super regains the dash after the refill cooldown passes", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const player = createPlayerOnFloor(world, 104, 20);

    stepOnce(player, makeInput());
    stepOnce(player, makeInput({ x: 1, dashPressed: true }));

    let extended = false;
    for (let frame = 0; frame < 25; frame++) {
      const result = stepOnce(player, makeInput({
        x: 1,
        jump: frame === 11,
        jumpPressed: frame === 11,
      }));
      const fx = result.effects.find((effect) => effect.type === "super");
      if (fx) {
        extended = !!fx.extended;
        expect(result.snapshot.dashesLeft).toBe(1);
        break;
      }
    }

    expect(extended).toBeTrue();
  });

  test("a grounded ultra multiplies carried speed by the float32 value of 1.2", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const player = createPlayerOnFloor(world, 124, 20);
    player.vx = 325;
    player.dashesLeft = 1;

    stepOnce(player, makeInput({ x: 1, y: 1, dashPressed: true }));
    stepOnce(player, makeInput({ x: 1, y: 1 }));
    stepOnce(player, makeInput({ x: 1, y: 1 }));
    stepOnce(player, makeInput({ x: 1, y: 1 }));
    stepOnce(player, makeInput({ x: 1, y: 1 }));
    const slide = stepOnce(player, makeInput({ x: 1, y: 1 }));

    // Player.cs multiplies by 1.2f. The result is one float above 390.
    expect(slide.snapshot.vx).toBe(390.0000305175781);
  });

  test("delayed ultra applies on landing after the dash state has already ended", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    const world = buildWorld(specs);
    const startY = 20 * WORLD.tile - 60;
    const player = createPlayer(world, 124, startY);
    player.vx = 325;
    player.vy = 0;
    player.dashesLeft = 1;

    stepOnce(player, makeInput({ x: 1, y: 1, dashPressed: true }));

    let delayedUltra = null as ReturnType<typeof player.getSnapshot> | null;
    for (let frame = 0; frame < 80; frame++) {
      const result = stepOnce(player, makeInput({ x: 1, y: 1 }));
      if (result.effects.some((effect) => effect.type === "ultra")) {
        delayedUltra = result.snapshot;
        break;
      }
    }

    expect(delayedUltra).toBeTruthy();
    expect(delayedUltra!.state).not.toBe("dash");
    expect(delayedUltra!.vx).toBeGreaterThan(330);
  });

  test("a dash cornerboost stores dash speed plus 40 and returns it after clearing the wall", () => {
    const world = buildWorld([{ kind: "solidTile", col: 15, row: 15 }]);
    const player = createPlayer(world, 110, 124);
    stepOnce(player, makeInput({ x: 1, dashPressed: true }));
    step(player, makeInput({ x: 1 }), 4);
    expect(player.vx).toBe(240);
    const launch = stepOnce(player, makeInput({ x: 1, grab: true, jumpPressed: true }));
    expect(launch.snapshot.state).toBe("normal");
    expect(launch.snapshot.stamina).toBe(82.5);
    expect(launch.snapshot.vx).toBe(0); // still against the wall
    expect(launch.snapshot.vy).toBe(-105);
    step(player, makeInput({ x: 1, jump: true }), 2);
    expect(player.x).toBeGreaterThan(116);
    expect(player.vx).toBeCloseTo(280 - 400 * 0.65 * DT, 4);
  });

  test("a down-diagonal dash can be climbjumped into a delayed ultra", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 15, 15);
    const player = createPlayer(buildWorld(specs), 111, 119);
    stepOnce(player, makeInput({ x: 1, y: 1, dashPressed: true }));
    step(player, makeInput({ x: 1, y: 1 }), 4);
    const launch = stepOnce(player, makeInput({ x: 1, grab: true, jumpPressed: true }));
    expect(launch.snapshot.stamina).toBe(82.5);
    expect(launch.snapshot.vy).toBe(-105);
    expect(player.dashDir.y).toBeGreaterThan(0);
    const flight = step(player, makeInput({ x: 1 }), 20);
    const landing = flight.findIndex(({ effects }) => effects.some((e) => e.type === "ultra"));
    expect(landing).toBeGreaterThan(0);
    // Feet touch one tick before the downward collision. Ground friction applies.
    expect(flight[landing - 1].snapshot.onGround).toBeTrue();
    const impactSpeed = flight[landing - 1].snapshot.vx - 400 * DT;
    expect(flight[landing].snapshot.vx).toBeCloseTo(impactSpeed * 1.2, 4);
    expect(flight[landing].snapshot.onGround).toBeTrue();
  });

  test("wallbounce gives super walljump values (170, -160)", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20);
    for (let row = 10; row <= 20; row++) {
      specs.push({ kind: "solidTile", col: 15, row });
    }
    const world = buildWorld(specs);
    const player = createPlayer(
      world,
      15 * WORLD.tile - PLAYER_GEOMETRY.hitboxW * 0.5 - 1,
      20 * WORLD.tile,
    );

    stepOnce(player, makeInput());
    stepOnce(player, makeInput({ y: -1, dashPressed: true }));
    stepOnce(player, makeInput({ y: -1 }));
    stepOnce(player, makeInput({ y: -1 }));
    stepOnce(player, makeInput({ y: -1 }));
    stepOnce(player, makeInput({ y: -1 }));
    stepOnce(player, makeInput({ y: -1 }));
    const wallbounce = stepOnce(player, makeInput({ x: 1, y: -1, jump: true, jumpPressed: true }));

    expect(wallbounce.effects.some((effect) => effect.type === "wall_jump")).toBeTrue();
    expect(Math.abs(wallbounce.snapshot.vx)).toBeCloseTo(170, 5);
    expect(wallbounce.snapshot.vy).toBeCloseTo(-160, 5);
  });

  test("grab only takes priority over a wallbounce after updash motion ends", () => {
    const specs: LevelEntitySpec[] = [];
    for (let row = 10; row <= 23; row++) specs.push({ kind: "solidTile", col: 15, row });
    const world = buildWorld(specs);
    const jumpAfter = (ticks: number, grab: boolean) => {
      const player = createPlayer(world, 116, 184);
      stepOnce(player, makeInput({ y: -1, dashPressed: true }));
      step(player, makeInput({ y: -1 }), ticks - 1);
      const { vx, vy, stamina } = stepOnce(player, makeInput({ grab, jumpPressed: true })).snapshot;
      return [vx, vy, stamina];
    };

    expect(jumpAfter(14, true)).toEqual([-170, -160, 110]);
    expect(jumpAfter(15, true)).toEqual([0, -105, 82.5]);
    expect(jumpAfter(15, false)).toEqual([-170, -160, 110]);
    expect(jumpAfter(20, false)).toEqual([-170, -160, 110]);
    expect(jumpAfter(21, false)).toEqual([-130, -105, 110]);
  });

  test("spiked wallbounce needs speed away from the wall on the first frame inside the spikes", () => {
    const specs: LevelEntitySpec[] = [{ kind: "spike", col: 14, row: 12, dir: "left" }];
    for (let row = 7; row <= 20; row++) specs.push({ kind: "solidTile", col: 15, row });
    const world = buildWorld(specs);
    const player = createPlayer(world, 115, 157);
    stepOnce(player, makeInput({ y: -1, dashPressed: true }));
    for (let frame = 0; frame < 14; frame++) {
      stepOnce(player, makeInput({ y: -1 }));
      expect(world.collidesWithSpike(player.getHurtboxBounds(), player.vx, player.vy)).toBeNull();
    }

    // Dash motion just ended. Drift into the spike row with the attack still active.
    expect(player.state).toBe("normal");
    stepOnce(player, makeInput({ x: -1 }));
    const hurtbox = player.getHurtboxBounds();
    expect(world.collidesWithSpike(hurtbox, 0, player.vy)).not.toBeNull();
    expect(world.collidesWithSpike(hurtbox, player.vx, player.vy)).toBeNull();
    const bounce = stepOnce(player, makeInput({ x: -1, jumpPressed: true }));
    expect(bounce.snapshot.vx).toBe(-170);
    expect(bounce.snapshot.vy).toBe(-160);
    expect(world.collidesWithSpike(player.getHurtboxBounds(), player.vx, player.vy)).toBeNull();
  });
});
