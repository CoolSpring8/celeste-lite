import { expect, test } from "bun:test";
import { WORLD } from "../../src/constants.ts";
import type { LevelEntitySpec } from "../../src/entities/types.ts";
import { PAD } from "../../src/input/gamepadBindings.ts";
import type { PlayerEffect, PlayerSnapshot } from "../../src/player/types.ts";
import { createSceneHarness, keyDown, keyUp, runFrames, TEST_BINDINGS } from "../support/game-scene.ts";
import { connectPad } from "../support/gamepad.ts";
import { buildWorld, createPlayer, withFloor } from "../support/harness.ts";

// Reproduce the advanced setups from docs/tech-checklist.md with physical
// inputs. A and Y are distinct jump buttons and G holds the right trigger.
const buttons = { L: PAD.Left, R: PAD.Right, U: PAD.Up, D: PAD.Down, A: PAD.A, Y: PAD.Y, X: PAD.X, G: PAD.RT };
const keys = { L: "ArrowLeft", R: "ArrowRight", U: "ArrowUp", D: "ArrowDown", A: "KeyJ", Y: "Space", X: "KeyK", G: "KeyZ" };

async function replay(terrain: LevelEntitySpec[], x: number, y: number, sequence: string) {
  const keyboard = await createSceneHarness();
  const controller = await createSceneHarness();
  for (const scene of [keyboard, controller]) {
    scene.world = buildWorld(terrain);
    scene.player = createPlayer(scene.world, x, y);
    scene.currentRoom = { id: "test", bounds: { x: 0, y: 0, w: WORLD.cols * WORLD.tile, h: WORLD.rows * WORLD.tile } };
    scene.playerView.startDeathRecoil = () => { throw Error("Hit spike on " + sequence); };
  }
  keyboard.gameOptions.keyboardBindings = { ...TEST_BINDINGS, jump: ["KeyJ", "Space"] };
  const pad = connectPad(controller);
  const effects: PlayerEffect[] = [];
  controller.playerView.tick = (_snapshot: PlayerSnapshot, step: PlayerEffect[]) => effects.push(...step);
  let previous = "";
  for (const group of sequence.split(" ")) {
    const [, held, ticks] = /^([LRUDAYXG]*)(\d+)$/.exec(group)!;
    pad.hold(...Array.from(held, letter => buttons[letter as keyof typeof buttons]));
    for (const [letter, code] of Object.entries(keys)) {
      if (previous.includes(letter) === held.includes(letter)) continue;
      if (held.includes(letter)) keyboard.onKeyDown(keyDown(code));
      else keyboard.onKeyUp(keyUp(code));
    }
    previous = held;
    for (let tick = 0; tick < Number(ticks); tick++) {
      runFrames(keyboard, 1);
      runFrames(controller, 1);
      expect(controller.player.getSnapshot()).toEqual(keyboard.player.getSnapshot());
      expect(controller.freezeTimer).toBe(keyboard.freezeTimer);
    }
  }
  return { ...controller.player.getSnapshot(), effects };
}

for (const [tiles, x, y, moves] of [
  [5, 116, 128, "A4 RGY1 RY45"],
  [6, 109, 128, "RA4 RGY1 RY45"],
  [7, 111, 128, "R1 RA2 RGY1 RGA1 RA45"],
  [8, 57, 25, "R26 RD14 RA1 RGY1 RGA1 RA45"],
  [9, 57, 25, "R26 RD14 RA1 RGY1 RGA1 RA1 RGY1 RY45"],
] as const) {
  test("alternating A and Y jumps clear " + tiles + " spikes", async () => {
    const terrain: LevelEntitySpec[] = [];
    withFloor(terrain, 16, 0, 14);
    withFloor(terrain, 15, 15, 14 + tiles);
    for (let col = 15; col < 15 + tiles; col++) terrain.push({ kind: "spike", col, row: 14, dir: "up" });
    const result = await replay(terrain, x, y, moves);
    expect(result.x).toBeGreaterThanOrEqual(124 + 8 * tiles);
  });
}

test("controller superwave keeps the refill and exits at 325", async () => {
  const terrain: LevelEntitySpec[] = [];
  withFloor(terrain, 20);
  const result = await replay(terrain, 100, 158, "RX10 RA11 LDX11 RY1");
  expect(result).toMatchObject({ vx: 325, vy: -52.5, dashesLeft: 1 });
});

function wall(top: number, bottom: number) {
  const terrain: LevelEntitySpec[] = [];
  for (let row = top; row <= bottom; row++) terrain.push({ kind: "solidTile", col: 15, row });
  return terrain;
}

test("the hyper on a controller chains two ultras", async () => {
  const terrain: LevelEntitySpec[] = [];
  withFloor(terrain, 10, 0, 5);
  withFloor(terrain, 15, 0, 19);
  withFloor(terrain, 19, 20, 51);
  const result = await replay(terrain, 14, 80, "RDX14 RA1 RDX24 R1 RDX25");
  expect(result.effects.filter(effect => effect.type === "ultra")).toHaveLength(2);
});

test("grounded ultra cancel recovers speed after the climb jump", async () => {
  const terrain: LevelEntitySpec[] = [{ kind: "jumpThruTile", col: 17, row: 15 }];
  withFloor(terrain, 16, 0, 12);
  withFloor(terrain, 15, 18, 20);
  const result = await replay(terrain, 49, 128, "RDX14 RA1 RDX12 RGY1 RY3");
  expect(result.vx).toBeCloseTo(425.6667, 3);
});

test("controller ceiling pop stops upward speed", async () => {
  const result = await replay(wall(5, 14), 116, 130, "G6 DG2 RGA1");
  expect(result).toMatchObject({ vx: 40, vy: 0 });
});

test("releasing left on the reverse cornerboost tick preserves the extra 40 speed", async () => {
  const left = await replay(wall(15, 15), 110, 160, "RUX5 L7 LGA1");
  const neutral = await replay(wall(15, 15), 110, 160, "RUX5 L7 GA1");
  expect(left.vx).toBeCloseTo(129.70563, 4);
  expect(neutral.vx - left.vx).toBe(40);
});

test("spike climb survives the overlap and clears the spikes", async () => {
  const terrain = wall(10, 21);
  terrain.push({ kind: "spike", dir: "left", col: 14, row: 14 });
  const result = await replay(terrain, 116, 133, "G1 RGA1 LA2 A1 LA1 A1 Y1 RY24");
  expect(result.bottom).toBeLessThan(14 * WORLD.tile);
});

for (const [tech, x, sequence] of [
  ["downward cornerboost", 73, "RA28 RGY1 RY1"],
  ["cobwob", 100, "RA10 GY1 RY3 LY2"],
  ["spiked cornerboost", 96, "RA13 RGY1 RY1"],
] as const) {
  test(tech + " keeps the keyboard timing", async () => {
    const terrain = wall(15, 17);
    withFloor(terrain, 18, 0, 15);
    if (tech === "spiked cornerboost") terrain.push({ kind: "spike", dir: "left", col: 14, row: 15 });
    const result = await replay(terrain, x, 144, sequence);
    if (tech === "cobwob") expect(result.stamina).toBe(110);
    else expect(result.vx).toBeCloseTo(125.6667, 3);
  });
}
