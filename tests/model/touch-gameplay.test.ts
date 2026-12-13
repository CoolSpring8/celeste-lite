import { expect, test } from "bun:test";
import { ChapterProgress } from "../../src/chapter/progress.ts";
import { buildChapter } from "../../src/chapter/rooms.ts";
import { SIMULATION_DT } from "../../src/constants.ts";
import { TouchInput, withTouchBindings } from "../../src/input/touch.ts";
import { Player } from "../../src/player/Player.ts";
import { createSceneHarness, keyDown, keyUp, runFrames } from "../support/game-scene.ts";
import { climbFrames } from "../support/lantern-route.ts";

function connect(scene: Awaited<ReturnType<typeof createSceneHarness>>) {
  scene.touchBindings = withTouchBindings(scene.gameOptions.keyboardBindings);
  return new TouchInput((action, down) => scene.onTouchAction(action, down));
}

test("touch and remapped keys are independent bindings sampled on the same ticks", async () => {
  const scene = await createSceneHarness();
  const pad = connect(scene);
  pad.press(1, "jump");
  pad.release(1);
  expect(scene.gatherStepInput()).toMatchObject({ jump: false, jumpPressed: false, jumpReleased: false });
  expect(scene.firstPressedCode()).toBeNull();
  scene.onKeyDown(keyDown("KeyJ"));
  expect(scene.gatherStepInput()).toMatchObject({ jump: true, jumpPressed: true });
  pad.press(1, "jump");
  expect(scene.gatherStepInput()).toMatchObject({ jump: true, jumpPressed: true });
  expect(scene.gatherStepInput().jumpPressed).toBeFalse();
  pad.clear();
  expect(scene.gatherStepInput().jump).toBeTrue();
  scene.onKeyUp(keyUp("KeyJ"));
  expect(scene.gatherStepInput()).toMatchObject({ jump: false, jumpReleased: true });
  pad.press(2, "stick");
  pad.aim(2, 1, -1);
  expect(scene.gatherStepInput()).toMatchObject({ x: 1, y: -1, aimX: 1, aimY: -1 });
  scene.onKeyDown(keyDown("ArrowLeft"));
  expect(scene.gatherStepInput().x).toBe(-1);
  scene.onKeyUp(keyUp("ArrowLeft"));
  expect(scene.gatherStepInput().x).toBe(1);
});

test("a touch during hitstop has exactly the remaining jump and crouch dash buffer", async () => {
  const scene = await createSceneHarness();
  const pad = connect(scene);
  pad.press(1, "jump");
  pad.press(2, "crouchDash");
  scene.freezeTimer = SIMULATION_DT;
  runFrames(scene, 1);
  expect(scene.gatherStepInput()).toMatchObject({
    jumpPressed: true,
    crouchDashPressed: true,
    jumpPressBufferTime: Math.fround(Math.fround(0.08) - SIMULATION_DT),
    dashPressBufferTime: Math.fround(Math.fround(0.08) - SIMULATION_DT),
  });
  expect(scene.gatherStepInput()).toMatchObject({ jumpPressed: false, crouchDashPressed: false });
});

async function chapterScene() {
  const level = buildChapter();
  const scene = Object.assign(await createSceneHarness(), level, {
    currentRoom: level.rooms[0],
    progress: new ChapterProgress(null),
    player: new Player(level.spawnX, level.spawnY, level.world),
    renderIntroIris() {},
  });
  scene.playerView.resetDeathRespawn = () => {};
  delete scene.updateRoomTransition;
  scene.spawnInitialPlayer();
  runFrames(scene, 100);
  return scene;
}

test("sliding from Dash to Jump gives the same hyper after three frozen ticks", async () => {
  const scene = await chapterScene();
  const pad = connect(scene);
  const start = scene.player.x;
  pad.press(1, "stick");
  pad.aim(1, 0.7, 0.7);
  pad.press(2, "dash");
  runFrames(scene, 8, 120);
  expect(scene.player.x).toBe(start);
  expect(scene.freezeTimer).toBe(0);
  runFrames(scene, 1, 30);
  expect(scene.player.x).toBeGreaterThan(start);
  pad.slide(2, "jump");
  runFrames(scene, 1);
  expect(scene.player.getSnapshot()).toMatchObject({ vx: 325, vy: -52.5 });
});

for (const frame of [5, 6, 9, 10]) {
  test(`touch jump beginning on recovery frame ${frame} respects the frame 6 cutoff`, async () => {
    const scene = await chapterScene();
    const pad = connect(scene);
    scene.unpauseRecovery.start(scene.currentUnpauseRecoveryHeldState());
    runFrames(scene, frame);
    pad.press(3, "jump");
    runFrames(scene, 11 - frame);
    expect(scene.player.vy).toBe(frame >= 6 ? -105 : 0);
  });
}

test("the full climb with a stick and three buttons matches every keyboard tick", async () => {
  const keyboard = await chapterScene();
  const touch = await chapterScene();
  const pad = connect(touch);
  const keys = { L: "ArrowLeft", R: "ArrowRight", U: "ArrowUp", D: "ArrowDown", J: "KeyJ", X: "KeyK", G: "KeyZ" };
  const buttons = { J: "jump", X: "dash", G: "grab" } as const;
  pad.press(0, "stick");
  let previous = "";
  for (const held of climbFrames()) {
    const axis = (negative: string, positive: string) => Number(held.includes(positive)) - Number(held.includes(negative));
    pad.aim(0, axis("L", "R"), axis("U", "D"));
    for (const [letter, code] of Object.entries(keys)) {
      if (previous.includes(letter) === held.includes(letter)) continue;
      const down = held.includes(letter);
      if (down) keyboard.onKeyDown(keyDown(code));
      else keyboard.onKeyUp(keyUp(code));
      if (letter in buttons) {
        const id = letter.charCodeAt(0);
        if (down) pad.press(id, buttons[letter as keyof typeof buttons]);
        else pad.release(id);
      }
    }
    previous = held;
    runFrames(keyboard, 1);
    runFrames(touch, 1);
    expect(touch.player.getSnapshot()).toEqual(keyboard.player.getSnapshot());
    expect(touch.freezeTimer).toBe(keyboard.freezeTimer);
    expect(touch.currentRoom.id).toBe(keyboard.currentRoom.id);
  }
  expect(touch.progress.lit).toBeTrue();
  expect(touch.signalTime).toBe(0);
});
