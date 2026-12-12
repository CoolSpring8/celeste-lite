import { describe, expect, test } from "bun:test";
import { PLAYER_CONFIG } from "../../src/constants.ts";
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

describe("Transition behavior", () => {
  test("up transitions cancel dash motion but preserve a live attack for a wallbounce", () => {
    const world = buildWorld([{ kind: "solidTile", col: 15, row: 14 }]);
    const player = createPlayer(world, 115, 126);
    stepOnce(player, makeInput({ y: -1, dashPressed: true }));
    step(player, makeInput({ y: -1 }), 4);
    expect(player.state).toBe("dash");
    player.onTransition("up");
    expect(player.state).toBe("normal");
    expect(player.vy).toBe(-105);
    expect(player.dashesLeft).toBe(1);
    const bounce = stepOnce(player, makeInput({ jumpPressed: true }));
    expect(bounce.snapshot.vx).toBe(-170);
    expect(bounce.snapshot.vy).toBe(-160);
  });

  test("up transitions stop sideways movement, autojump and delay the next dash", () => {
    const player = createPlayer(buildWorld([]), 100, 120);
    player.vx = 90;
    player.onTransition("up");
    expect(player.vx).toBe(0);
    step(player, makeInput(), 10);
    expect(player.vy).toBe(-105);
    const early = stepOnce(player, makeInput({ dashPressed: true }));
    expect(early.snapshot.state).toBe("normal");
    const ready = stepOnce(player, makeInput({ dash: true }));
    expect(ready.snapshot.state).toBe("dash");
  });

  test("a short wallkick can cancel the automatic rise and fall back below a jump-through", () => {
    const specs: LevelEntitySpec[] = [{ kind: "solidTile", col: 15, row: 14 }];
    for (let col = 8; col < 15; col++) specs.push({ kind: "jumpThruTile", col, row: 13 });
    const world = buildWorld(specs);
    const rise = createPlayer(world, 115, 125);
    rise.onTransition("up");
    step(rise, makeInput(), 40);
    expect(rise.onJumpThrough).toBeTrue();
    expect(rise.y).toBe(104);

    const drop = createPlayer(world, 115, 125);
    drop.onTransition("up");
    stepOnce(drop, makeInput({ jumpPressed: true }));
    const flight = step(drop, makeInput(), 20);
    expect(flight.every(({ snapshot }) => snapshot.bottom > 104)).toBeTrue();
    expect(drop.getSnapshot().centerY).toBeGreaterThan(120);
  });

  test("side transitions preserve a dash, downward transitions cancel it and round velocity", () => {
    const player = createPlayer(buildWorld([]), 100, 100);
    stepOnce(player, makeInput({ x: 1, y: 1, dashPressed: true }));
    step(player, makeInput({ x: 1, y: 1 }), 4);
    player.onTransition("right");
    expect(player.state).toBe("dash");
    expect([player.vx, player.vy]).toEqual([170, 170]);
    player.onTransition("down");
    expect(player.state).toBe("normal");
    expect([player.vx, player.vy]).toEqual([170, 170]);
    player.onTransition("up");
    player.onTransition("down");
    expect(player.vy).toBe(0);
    expect(stepOnce(player, makeInput()).snapshot.vy).toBeGreaterThan(0);
  });

  test("transition clears coyote time and refills dash and stamina", () => {
    const specs: LevelEntitySpec[] = [];
    withFloor(specs, 20, 0, 9);
    const world = buildWorld(specs);
    const player = createPlayerOnFloor(world, 44, 20);

    stepOnce(player, makeInput());
    player.x = 220;
    stepOnce(player, makeInput());

    (player as unknown as { dashesLeft: number }).dashesLeft = 0;
    (player as unknown as { stamina: number }).stamina = 0;

    player.onTransition();

    const result = stepOnce(player, makeInput({ jump: true, jumpPressed: true }));
    expect(result.snapshot.vy).toBeGreaterThanOrEqual(0);
    expect(result.snapshot.dashesLeft).toBe(PLAYER_CONFIG.dash.maxDashes);
    expect(result.snapshot.stamina).toBeCloseTo(PLAYER_CONFIG.climb.max, 5);
  });

  test("transition clears forced horizontal motion from a wall jump", () => {
    const world = buildWorld([]);
    const player = createPlayer(world, 100, 100);

    (player as unknown as { forceMoveX: number }).forceMoveX = 1;
    (player as unknown as { forceMoveXTimer: number }).forceMoveXTimer = 0.1;

    player.onTransition();

    const result = stepOnce(player, makeInput({ x: -1, aimX: -1 }));
    expect(result.snapshot.vx).toBeLessThan(0);
  });

  test("passive transition ticks expire existing jump and dash buffers", () => {
    const world = buildWorld([]);
    const player = createPlayer(world, 100, 100);
    const internals = player as unknown as {
      jumpPressBufferTimer: number;
      dashPressBufferTimer: number;
      dashPressCrouches: boolean;
    };

    internals.jumpPressBufferTimer = PLAYER_CONFIG.input.jumpBufferTime;
    internals.dashPressBufferTimer = PLAYER_CONFIG.input.dashBufferTime;
    internals.dashPressCrouches = true;

    for (let frame = 0; frame < 5; frame++) {
      player.tickInputBuffers(1 / 60, { jump: true, dash: false, crouchDash: true });
    }

    expect(internals.jumpPressBufferTimer).toBe(0);
    expect(internals.dashPressBufferTimer).toBe(0);
    expect(internals.dashPressCrouches).toBeFalse();
  });

  test("passive transition clears existing buffers on release", () => {
    const world = buildWorld([]);
    const player = createPlayer(world, 100, 100);
    const internals = player as unknown as {
      jumpPressBufferTimer: number;
      dashPressBufferTimer: number;
      dashPressCrouches: boolean;
    };

    internals.jumpPressBufferTimer = PLAYER_CONFIG.input.jumpBufferTime;
    internals.dashPressBufferTimer = PLAYER_CONFIG.input.dashBufferTime;
    internals.dashPressCrouches = true;

    player.tickInputBuffers(1 / 60, { jump: false, dash: false, crouchDash: false });

    expect(internals.jumpPressBufferTimer).toBe(0);
    expect(internals.dashPressBufferTimer).toBe(0);
    expect(internals.dashPressCrouches).toBeFalse();
  });

  test("top limit clamps the player like a ceiling", () => {
    const world = buildWorld([]);
    const player = createPlayer(world, 100, 30);

    (player as unknown as { vy: number }).vy = -90;
    player.enforceTopLimit(24);

    const snapshot = player.getSnapshot();
    expect(snapshot.top).toBe(24);
    expect(snapshot.vy).toBe(0);
  });

  test("bounce resets to normal state and sustains upward speed briefly", () => {
    const world = buildWorld([]);
    const player = createPlayer(world, 100, 100);

    player.forceState("climb");
    player.bounce();

    const bounced = player.getSnapshot();
    expect(bounced.state).toBe("normal");
    expect(bounced.vy).toBe(-140);

    const result = stepOnce(player, makeInput());
    expect(result.snapshot.vy).toBe(-140);
  });

  test("bottom bounce clamps to the room edge and jumps higher while jump is held", () => {
    const world = buildWorld([]);
    const player = createPlayer(world, 100, 100);

    player.bounceFromBottom(92, true);

    const bounced = player.getSnapshot();
    expect(bounced.bottom).toBe(92);
    expect(bounced.vy).toBe(-180);

    const result = stepOnce(player, makeInput({ jump: true }));
    expect(result.snapshot.vy).toBe(-180);
  });
});
