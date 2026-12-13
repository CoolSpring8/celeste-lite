import { expect, test } from "bun:test";
import { ChapterProgress, TrailMenu } from "../../src/chapter/progress.ts";
import { SIMULATION_DT } from "../../src/constants.ts";
import { PAD } from "../../src/input/gamepadBindings.ts";
import { PauseMenuController } from "../../src/pause/menu.ts";
import { chapterScene, createSceneHarness, createTitleHarness, keyDown, keyUp, runFrames, TEST_BINDINGS } from "../support/game-scene.ts";
import { connectPad, TestPad } from "../support/gamepad.ts";
import { climbFrames } from "../support/lantern-route.ts";

test("jump and dash track each physical button while other bindings remain down", async () => {
  const scene = await createSceneHarness();
  const pad = connectPad(scene);
  const sample = (...buttons: number[]) => {
    pad.hold(...buttons);
    pad.input.poll(0, false);
    scene.syncGamepad();
    return scene.gatherStepInput();
  };
  expect(sample(PAD.A, PAD.X)).toMatchObject({ jumpPressed: true, dashPressed: true });
  expect(sample(PAD.A, PAD.X)).toMatchObject({ jumpPressed: false, dashPressed: false });
  expect(sample(PAD.A, PAD.Y, PAD.X, PAD.B)).toMatchObject({ jumpPressed: true, dashPressed: true });
  expect(scene.firstPressedCode()).toBeNull();
  scene.onKeyDown(keyDown("KeyJ"));
  expect(sample(PAD.A, PAD.Y)).toMatchObject({ jumpPressed: true, jump: true, dash: false });
  expect(sample()).toMatchObject({ jumpPressed: false, jump: true, jumpReleased: true });
  scene.onKeyUp(keyUp("KeyJ"));
  expect(sample()).toMatchObject({ jump: false, jumpReleased: true });
});

test("stick opposition takes the newer direction and restores the older hold on release or disconnect", async () => {
  const scene = await createSceneHarness();
  const pad = connectPad(scene);
  const sample = () => {
    pad.input.poll(0, false);
    scene.syncGamepad();
    return scene.gatherStepInput();
  };
  pad.aim(0.5, -0.5);
  expect(sample()).toMatchObject({ x: 1, y: 0, aimX: 0.5, aimY: -0.5 });
  scene.onKeyDown(keyDown("ArrowLeft"));
  expect(sample()).toMatchObject({ x: -1, aimX: -1, aimY: -0.5 });
  expect(sample().x).toBe(-1);
  scene.onKeyUp(keyUp("ArrowLeft"));
  expect(sample()).toMatchObject({ x: 1, aimX: 0.5 });
  pad.hold(PAD.Left, PAD.Down, PAD.LT);
  expect(sample()).toMatchObject({ x: -1, y: 1, aimX: -1, aimY: 1, grab: true });
  pad.hold();
  pad.aim(0, 0);
  scene.onKeyDown(keyDown("ArrowLeft"));
  expect(sample().x).toBe(-1);
  pad.aim(0.5, 0);
  pad.hold(PAD.RB);
  expect(sample()).toMatchObject({ x: 1, aimX: 0.5, grab: true });
  pad.connected = false;
  expect(sample()).toMatchObject({ x: -1, aimX: -1, grab: false });
  expect(scene.inputMode).toBe("keyboard");
});

test("a tap entirely between simulation samples is ignored, a catch-up frame polls once", async () => {
  const scene = await chapterScene();
  const pad = connectPad(scene);
  const start = scene.player.y;
  pad.hold(PAD.Y);
  runFrames(scene, 1, 120);
  pad.hold();
  runFrames(scene, 1, 120);
  expect(scene.player.y).toBe(start);
  pad.hold(PAD.Y);
  runFrames(scene, 1, 30);
  expect(pad.reads).toBe(3);
  expect(scene.player.y).toBeLessThan(start);
  expect(scene.gatherStepInput()).toMatchObject({ jump: true, jumpPressed: false });
});

test("a press during hitstop delivers only the remaining float32 buffer", async () => {
  const scene = await createSceneHarness();
  const pad = connectPad(scene);
  pad.hold(PAD.Y, PAD.B);
  scene.freezeTimer = SIMULATION_DT;
  runFrames(scene, 1);
  const remaining = Math.fround(Math.fround(0.08) - SIMULATION_DT);
  expect(scene.gatherStepInput()).toMatchObject({
    jumpPressed: true, dashPressed: true, jumpPressBufferTime: remaining, dashPressBufferTime: remaining,
  });
  expect(scene.gatherStepInput()).toMatchObject({ jumpPressed: false, dashPressed: false });
});

for (const hz of [30, 60, 120, 144]) {
  test(`analog aim can redirect on tick 4 after all three frozen ticks at ${hz} Hz`, async () => {
    const scene = await chapterScene();
    const pad = connectPad(scene);
    const start = scene.player.x;
    pad.aim(-1, 0);
    pad.hold(PAD.X);
    const frames = Math.ceil(4 * hz / 60);
    runFrames(scene, frames, hz);
    expect(scene.player.x).toBe(start);
    expect(scene.freezeTimer).toBe(0);
    pad.aim(0.65, -0.65 * Math.tan(Math.PI / 9));
    expect(pad.input.stick.x).toBe(-1);
    runFrames(scene, Math.ceil(5 * hz / 60) - frames, hz);
    expect(pad.input.stick.y).toBe(0);
    expect(scene.player.dashDir).toEqual({ x: Math.fround(Math.SQRT1_2), y: -Math.fround(Math.SQRT1_2) });
    expect(scene.player.x).toBeGreaterThan(start);
    expect(scene.player.vy).toBeLessThan(0);
  });
}

for (const frame of [5, 6, 9, 10]) {
  test(`controller jump starting on recovery frame ${frame} respects the frame 6 cutoff`, async () => {
    const scene = await chapterScene();
    const pad = connectPad(scene);
    scene.unpauseRecovery.start(scene.currentUnpauseRecoveryHeldState());
    runFrames(scene, frame);
    pad.hold(PAD.Y);
    runFrames(scene, 11 - frame);
    expect(scene.player.vy).toBe(frame >= 6 ? -105 : 0);
  });
}

test("the title polls between paintings, repeats room navigation and starts exactly once", async () => {
  const scene = await createTitleHarness();
  const pad = new TestPad();
  const progress = new ChapterProgress(null);
  progress.reach("weights");
  const starts: unknown[] = [];
  scene.menu = new TrailMenu(progress);
  scene.gamepad = pad.input;
  scene.scene = { start: (name, args) => starts.push([name, args]) };
  scene.touch = true;
  pad.hold(PAD.Down);
  scene.update(0);
  pad.hold(PAD.A);
  scene.update(4);
  expect(scene.menu.pickingRoom).toBeTrue();
  scene.update(8);
  expect(starts).toHaveLength(0);
  pad.hold(PAD.Left);
  scene.update(12);
  expect(scene.menu.room).toBe(1);
  scene.update(412);
  expect(scene.menu.room).toBe(0);
  pad.hold(PAD.X);
  scene.update(430);
  expect(scene.menu.pickingRoom).toBeFalse();
  pad.hold(PAD.A);
  scene.update(450);
  pad.hold();
  scene.update(460);
  pad.hold(PAD.A);
  scene.update(470);
  scene.update(480);
  expect(starts).toEqual([["GameScene", { checkpoint: "weights", progress, touch: false }]]);
});

test("Start pauses, buttons rebind independently and closing the menu never edits keyboard settings", async () => {
  const scene = await chapterScene();
  const pad = connectPad(scene);
  const { pauseLayout } = await import("../../src/view/PauseOverlay.ts");
  scene.pauseMenu = new PauseMenuController();
  scene.pauseOverlay.render = () => {};
  scene.playerView.setDynamicHairEnabled = () => {};
  const press = (button: number) => {
    pad.hold(button);
    runFrames(scene, 1);
    pad.hold();
    runFrames(scene, 1);
  };
  press(PAD.Start);
  expect(scene.pauseMenu.current.title).toBe("PAUSED");
  expect(pauseLayout(scene.pauseMenu.current, null, "", "controller").hints).toEqual([["A", "Select"], ["B", "Resume"]]);
  press(PAD.Down);
  press(PAD.Down);
  press(PAD.A);
  expect(scene.pauseMenu.current.items[2].label).toBe("Controller Config");
  press(PAD.Down);
  press(PAD.Down);
  press(PAD.A);
  expect(scene.pauseMenu.current.title).toBe("CONTROLLER CONFIG");
  press(PAD.A);
  press(PAD.Y);
  expect(pad.input.bindings.jump).toEqual([PAD.A]);
  press(PAD.Up);
  press(PAD.Up);
  press(PAD.A);
  expect(scene.captureKeyBindingAction).toBe("crouchDash");
  press(PAD.Start);
  expect(scene.captureKeyBindingAction).toBeNull();
  press(PAD.A);
  press(PAD.Y);
  expect(pad.input.bindings.crouchDash).toEqual([PAD.Y]);
  expect(scene.bindingCodes("crouchDash")).toEqual(["KeyL", PAD.Y]);
  expect(scene.bindingCodes("jump")).toEqual(["KeyJ", PAD.A]);
  press(PAD.Y);
  expect(pad.input.bindings.crouchDash).toEqual([]);
  press(PAD.Down);
  press(PAD.A);
  expect(pad.input.bindings.jump).toEqual([PAD.A, PAD.Y]);
  press(PAD.B);
  press(PAD.X);
  press(PAD.Start);
  expect(scene.pauseMenu.isOpen).toBeFalse();
  expect(scene.unpauseRecovery.active).toBeTrue();
  expect(scene.gameOptions.keyboardBindings).toEqual(TEST_BINDINGS);
});

test("the D-pad and left stick clear the chapter with the same player state on every keyboard tick", async () => {
  const keyboard = await chapterScene();
  const digital = await chapterScene();
  const analog = await chapterScene();
  const dpad = connectPad(digital);
  const stick = connectPad(analog);
  const keys = { L: "ArrowLeft", R: "ArrowRight", U: "ArrowUp", D: "ArrowDown", J: "KeyJ", X: "KeyK", G: "KeyZ" };
  const actions = { J: PAD.A, X: PAD.X, G: PAD.LB };
  const buttons = { ...actions, L: PAD.Left, R: PAD.Right, U: PAD.Up, D: PAD.Down };
  let previous = "";
  for (const held of climbFrames()) {
    const down = (map: Record<string, number>) => Object.entries(map).filter(([key]) => held.includes(key)).map(([, i]) => i);
    dpad.hold(...down(buttons));
    stick.hold(...down(actions));
    const x = Number(held.includes("R")) - Number(held.includes("L"));
    const y = Number(held.includes("D")) - Number(held.includes("U"));
    // On a circular stick, a 3:4 diagonal crosses both movement thresholds
    // after axis rescaling. At 45 degrees, aim is diagonal but movement is horizontal.
    stick.axes = x && y ? [x * 0.6, y * 0.8] : [x, y];
    for (const [letter, code] of Object.entries(keys)) {
      if (previous.includes(letter) === held.includes(letter)) continue;
      if (held.includes(letter)) keyboard.onKeyDown(keyDown(code));
      else keyboard.onKeyUp(keyUp(code));
    }
    previous = held;
    runFrames(keyboard, 1);
    for (const scene of [digital, analog]) {
      runFrames(scene, 1);
      expect(scene.player.getSnapshot()).toEqual(keyboard.player.getSnapshot());
      expect(scene.freezeTimer).toBe(keyboard.freezeTimer);
      expect(scene.currentRoom.id).toBe(keyboard.currentRoom.id);
    }
  }
  for (const scene of [digital, analog]) {
    expect(scene.progress.lit).toBeTrue();
    expect(scene.signalTime).toBe(0);
  }
});
