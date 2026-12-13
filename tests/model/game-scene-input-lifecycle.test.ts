import { describe, expect, test } from "bun:test";
import { SIMULATION_DT } from "../../src/constants.ts";
import { Grid } from "../../src/entities/core/Grid.ts";
import { DEFAULT_KEY_BINDINGS } from "../../src/input/keybindings.ts";
import { PlayerControls } from "../../src/input/PlayerControls.ts";
import { buildLevelFromBlueprints, parseLevel } from "../../src/level.ts";
import { isPauseKeyBindingItem, PauseMenuController } from "../../src/pause/menu.ts";
import { Player } from "../../src/player/Player.ts";
import { createSceneHarness, keyDown, keyUp, runFrames, TEST_BINDINGS } from "../support/game-scene.ts";

function installFixedStepGameplayStubs(scene: Record<string, unknown>) {
  let worldUpdates = 0;
  const inputs: ReturnType<PlayerControls["update"]>[] = [];

  const snapshot = {
    dead: false,
    state: "normal",
    vx: 0,
    vy: 0,
    top: 0,
    bottom: 8,
    left: 0,
    right: 8,
    centerX: 4,
    centerY: 4,
  };

  scene.world = {
    update() {
      worldUpdates++;
    },
    collidesWithSpike: () => null,
  };
  scene.player = {
    inControl: true,
    timePaused: false,
    canRetry: true,
    update(_dt: number, input: ReturnType<PlayerControls["update"]>) {
      inputs.push(input);
    },
    tickInputBuffers() {},
    consumeFreezeRequest: () => 0,
    consumeEffects: () => [],
    getHurtboxBounds: () => ({ x: 0, y: 0, w: 8, h: 8 }),
    getSnapshot: () => snapshot,
  };
  scene.playerView = {
    render() {},
    tick() {},
    advanceDeathRespawn() {},
    pauseEffects() {},
    resumeEffects() {},
  };
  scene.updateRefills = () => 0;
  scene.enforceCurrentRoomTopLimit = () => {};
  scene.tryStartRoomTransition = () => false;
  scene.tryHandleBottomFallout = () => false;

  return {
    inputs,
    get playerUpdates() {
      return inputs.length;
    },
    get worldUpdates() {
      return worldUpdates;
    },
  };
}

describe("GameScene frame pacing", () => {
  async function simulateDisplay(hz: number, frames: number) {
    const scene = await createSceneHarness();
    const counters = installFixedStepGameplayStubs(scene);
    let last = 0;
    const ticks: number[] = [];
    for (let frame = 1; frame <= frames; frame++) {
      // Browsers report quantized rAF timestamps, e.g. 16.6, 33.3, 50 ms.
      const now = Math.floor(frame * 10_000 / hz) / 10;
      const before = counters.playerUpdates;
      scene.game.loop.rawDelta = now - last;
      scene.update(now, now - last);
      ticks.push(counters.playerUpdates - before);
      last = now;
    }
    return { ticks, elapsedMs: last, total: counters.playerUpdates, remainder: scene.accumulator };
  }

  for (const hz of [30, 60, 120, 144]) {
    test(`rounded ${hz} Hz timestamps keep the same tick cadence as exact timestamps`, async () => {
      const { ticks, remainder } = await simulateDisplay(hz, hz * 2);
      const expected = ticks.map((_, i) => Math.floor((i + 1) * 60 / hz) - Math.floor(i * 60 / hz));
      expect(ticks).toEqual(expected);
      expect(remainder).toBeCloseTo(0, 9);
    });
  }

  test("consistently short frames do not gain simulation time", async () => {
    const scene = await createSceneHarness();
    const counters = installFixedStepGameplayStubs(scene);
    scene.game.loop.rawDelta = 16.6;
    for (let frame = 1; frame <= 500; frame++) {
      scene.update(frame * 16.6, 16.6);
    }
    expect(counters.playerUpdates).toBe(498);
    expect(scene.accumulator).toBeCloseTo(0, 9);
  });

  for (const hz of [59.94, 60.06]) {
    test(`rounding near ${hz} Hz does not cause repeated skips and catch-ups`, async () => {
      const { ticks, elapsedMs, total } = await simulateDisplay(hz, 1200);
      // A slower display occasionally needs two ticks, a faster one occasionally needs zero.
      expect(ticks.every((count) => hz < 60 ? count >= 1 : count <= 1)).toBeTrue();
      expect(total).toBe(Math.floor(elapsedMs * 60 / 1000));
    });
  }

  for (const hz of [30, 60, 90, 120, 144]) {
    test(`a dash spends exactly three frozen ticks at ${hz} Hz`, async () => {
      const scene = await createSceneHarness();
      const level = parseLevel();
      Object.assign(scene, level);
      scene.syncCurrentRoomToPoint(level.spawnX, level.spawnY);
      scene.player = new Player(level.spawnX, level.spawnY, level.world);
      scene.displacement.addBurst = () => {};
      scene.onKeyDown(keyDown("KeyK"));

      // Tick 0 starts the dash, ticks 1–3 freeze, and tick 4 moves the player.
      const frozenFrames = Math.ceil(4 * hz / 60);
      runFrames(scene, frozenFrames, hz);
      expect(scene.player.x).toBe(level.spawnX);
      expect(scene.freezeTimer).toBe(0);
      expect(scene.effectsPaused).toBeFalse();
      expect(scene.simulationTime).toBe(SIMULATION_DT);
      runFrames(scene, Math.ceil(5 * hz / 60) - frozenFrames, hz);
      expect(scene.player.x).toBe(level.spawnX + (hz === 30 ? 8 : 4));
    });
  }

  test("a catch-up frame samples buffered input once as freeze ends", async () => {
    const scene = await createSceneHarness();
    const { inputs } = installFixedStepGameplayStubs(scene);
    scene.freezeTimer = SIMULATION_DT;
    scene.onKeyDown(keyDown("KeyJ"));
    runFrames(scene, 1, 20);
    expect(inputs.map((input) => input.jumpPressed)).toEqual([true, false]);
    expect(inputs[0].jumpPressBufferTime).toBe(Math.fround(Math.fround(0.08) - SIMULATION_DT));
    expect(scene.accumulator).toBeCloseTo(0, 9);
  });
});

describe("GameScene pause overlay", () => {
  async function createOverlayHarness() {
    const scene = await createSceneHarness();
    const { PauseOverlay, pauseLayout } = await import("../../src/view/PauseOverlay.ts");
    const metrics = { textures: 0, uploads: 0, visible: false };
    const context = {
      clearRect() {}, fillRect() {}, save() {}, restore() {}, globalAlpha: 1,
    };
    scene.textures = {
      createCanvas() {
        metrics.textures++;
        return { getContext: () => context, refresh() { metrics.uploads++; } };
      },
    };
    scene.add = {
      image: () => ({
        setDepth() { return this; },
        setOrigin() { return this; },
        setScrollFactor() { return this; },
        setVisible(value: boolean) { metrics.visible = value; return this; },
      }),
    };
    return { scene, overlay: new PauseOverlay(scene), metrics, pauseLayout };
  }

  test("shows only visible rows and reuses the same texture without easing on scroll or reopen", async () => {
    const { scene, overlay, metrics, pauseLayout } = await createOverlayHarness();
    const root = scene.createPauseRootMenu();
    expect(metrics.visible).toBeFalse();
    overlay.render(root);
    expect(metrics.visible).toBeTrue();
    expect(pauseLayout(root, null, "").rows.map(r => r.label)).toEqual([
      "Resume", "Retry", "Options", "Return to Title",
    ]);
    const keyboard = scene.createKeyboardConfigMenu();
    const last = keyboard.items.length - 1;
    overlay.render(keyboard);
    expect(pauseLayout(keyboard, null, "").rows.map(r => r.label)).not.toContain(keyboard.items[last].label);
    keyboard.selectedIndex = last;
    overlay.render(keyboard);
    const visible = pauseLayout(keyboard, null, "").rows;
    expect(visible[visible.length - 1]).toMatchObject({ label: keyboard.items[last].label, selected: true });
    overlay.hide();
    expect(metrics.visible).toBeFalse();
    overlay.render(keyboard);
    expect(metrics).toEqual({ textures: 1, uploads: 3, visible: true });
  });

  test("only repaints on a change to selection, choice, label or key capture", async () => {
    const { scene, overlay, metrics, pauseLayout } = await createOverlayHarness();
    const root = scene.createPauseRootMenu();
    const options = scene.createOptionsMenu();
    const keyboard = scene.createKeyboardConfigMenu();
    for (const menu of [root, options, keyboard]) {
      overlay.render(menu);
      const count = metrics.uploads;
      for (let i = 0; i < 20; i++) overlay.render(menu);
      expect(metrics.uploads).toBe(count);
    }
    overlay.render(keyboard, "left");
    expect(metrics.uploads).toBe(4);
    expect(pauseLayout(keyboard, "left", "").rows[0].value).toBe("Press key");
    overlay.render(root);
    root.selectedIndex = 2;
    overlay.render(root);
    expect(metrics.uploads).toBe(6);
    expect(pauseLayout(root, null, "").rows.map(r => r.selected)).toEqual([false, false, true, false]);
    const controller = new PauseMenuController();
    controller.open(options);
    controller.moveHorizontal(-1);
    overlay.render(options);
    expect(pauseLayout(options, null, "").rows[0]).toMatchObject({ left: false, right: true });
    controller.moveHorizontal(1);
    controller.moveHorizontal(1);
    overlay.render(options);
    expect(pauseLayout(options, null, "").rows[0]).toMatchObject({ left: true, right: false });
    expect(metrics.uploads).toBe(8);
  });
});

describe("GameScene debug overlay", () => {
  test("draws only nearby grid cells, including outlines touching the view edges", async () => {
    const scene = await createSceneHarness();
    const grid = new Grid(10, 10, 8, 8, 100, 40);
    for (const [col, row] of [[1, 3], [2, 2], [3, 3], [5, 5], [4, 6]]) {
      grid.setCell(col, row, true);
    }
    const rects: number[][] = [];
    scene.debugGfx = {
      lineStyle() {},
      strokeRect(...rect: number[]) { rects.push(rect); },
    };
    Object.assign(scene.cameras.main, { scrollX: 124, scrollY: 64, width: 16, height: 16 });
    scene.drawDebugGrid(grid, 3);
    expect(rects).toEqual([
      [116, 56, 8, 3],
      [124, 64, 8, 3],
      [140, 80, 8, 3],
    ]);
  });
});

describe("GameScene input history", () => {
  test("backtick records actions at the simulation rate and clears history on disable", async () => {
    const scene = await createSceneHarness();
    const { inputs } = installFixedStepGameplayStubs(scene);
    scene.gameOptions.keyboardBindings = { ...TEST_BINDINGS, jump: ["KeyJ", "Space"] };
    runFrames(scene, 1);
    expect(scene.debugInputs).toBeNull();

    scene.onDebugToggleDown(keyDown("Backquote"));
    const { history } = scene.debugInputs;
    runFrames(scene, 1, 120);
    expect(history.rows).toHaveLength(0);
    runFrames(scene, 1, 120);
    for (const code of ["ArrowLeft", "ArrowDown", "KeyJ", "KeyK", "KeyZ", "KeyL"]) {
      scene.onKeyDown(keyDown(code));
    }
    runFrames(scene, 1, 30);
    scene.onKeyDown(keyDown("Space"));
    scene.onKeyUp(keyUp("KeyJ"));
    runFrames(scene, 1);
    expect(history.rows).toEqual([
      { x: -1, y: 1, jump: true, dash: true, grab: true, crouchDash: true, frames: 3 },
      { x: 0, y: 0, jump: false, dash: false, grab: false, crouchDash: false, frames: 1 },
    ]);
    expect(inputs.slice(-3).map((input) => input.jumpPressed)).toEqual([true, false, true]);

    scene.onDebugToggleDown(keyDown("Backquote"));
    expect(scene.debugInputs).toBeNull();
    scene.onDebugToggleDown(keyDown("Backquote"));
    expect(scene.debugInputs.history.rows).toHaveLength(0);
  });

  test("enabling history while holding opposing keys shows the player's resolved direction", async () => {
    const scene = await createSceneHarness();
    const { inputs } = installFixedStepGameplayStubs(scene);
    scene.onKeyDown(keyDown("ArrowLeft"));
    runFrames(scene, 1);
    scene.onKeyDown(keyDown("ArrowRight"));
    runFrames(scene, 1);
    scene.onDebugToggleDown(keyDown("Backquote"));
    runFrames(scene, 1);

    expect(inputs[2].x).toBe(1);
    expect(scene.debugInputs.history.rows[0].x).toBe(inputs[2].x);
  });

  test("pause stops counting, while recovery and freeze count once without consuming buffered inputs", async () => {
    const scene = await createSceneHarness();
    const { inputs } = installFixedStepGameplayStubs(scene);
    scene.onDebugToggleDown(keyDown("Backquote"));
    const { history } = scene.debugInputs;
    runFrames(scene, 1);
    scene.pauseMenu.isOpen = true;
    scene.updatePauseInput = () => {};
    runFrames(scene, 3);
    expect(history.rows[0].frames).toBe(1);

    scene.pauseMenu.isOpen = false;
    scene.unpauseRecovery.start(scene.currentUnpauseRecoveryHeldState());
    runFrames(scene, 6, 30);
    expect(history.rows[0].frames).toBe(13);
    scene.freezeTimer = scene.fixedDt;
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 2);
    expect(history.rows[0]).toMatchObject({ dash: true, frames: 2 });
    expect(inputs.at(-1)?.dashPressed).toBeTrue();
  });
});

describe("GameScene input edge lifecycle", () => {
  test("a buffered wallkick drops back into the lower room and switches the respawn to the nearer marker", async () => {
    const scene = await createSceneHarness();
    const level = buildLevelFromBlueprints([
      {
        id: "upper",
        bounds: { x: 0, y: 0, w: 320, h: 120 },
        rows: [...Array(12).fill(""), "..............S", "..............=", "...............X"],
      },
      {
        id: "lower",
        bounds: { x: 0, y: 120, w: 320, h: 120 },
        initialSpawn: true,
        rows: ["", "", "S........S", "X........X"],
      },
    ]);
    const [upper, lower] = level.rooms;
    expect([level.spawnX, level.spawnY]).toEqual([4, 144]);
    scene.rooms = level.rooms;
    scene.currentRoom = lower;
    scene.world = level.world;
    const player = new Player(115, 125, scene.world);
    scene.player = player;
    scene.cameras.main = { scrollX: 0, scrollY: 120, setScroll() {} };
    scene.computeCameraTarget = () => ({ x: 0, y: 0 });
    delete scene.updateRoomTransition; // use the actual transition, not the input harness stub
    expect(scene.tryStartRoomTransition(player.getSnapshot())).toBeTrue();
    runFrames(scene, 39);
    scene.onKeyDown(keyDown("KeyJ"));
    runFrames(scene, 1);
    expect(scene.currentRoom).toBe(upper);
    expect([scene.spawnX, scene.spawnY]).toEqual([116, 104]);
    expect(player.vy).toBe(-105);
    player.update(SIMULATION_DT, scene.gatherStepInput());
    expect(player.vx).toBe(-130);
    scene.onKeyUp(keyUp("KeyJ"));
    for (let tick = 0; tick < 20 && !scene.roomTransition; tick++) {
      player.update(SIMULATION_DT, scene.gatherStepInput());
      scene.tryStartRoomTransition(player.getSnapshot());
    }
    expect(scene.roomTransition?.direction).toBe("down");
    runFrames(scene, 40);
    expect(scene.currentRoom).toBe(lower);
    expect([scene.spawnX, scene.spawnY]).toEqual([76, 144]);
    scene.playerView.resetDeathRespawn = () => {};
    scene.revivePlayerAtCheckpoint("none");
    expect([player.x, player.y]).toEqual([76, 144]);
    expect(player.onGround).toBeTrue();
  });

  test("gameplay ignores a complete press and release between fixed samples", async () => {
    const scene = await createSceneHarness();

    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyJ"));
    (scene.onKeyUp as (event: KeyboardEvent) => void)(keyUp("KeyJ"));

    const input = (scene.gatherStepInput as () => ReturnType<PlayerControls["update"]>)();
    expect(input.jump).toBeFalse();
    expect(input.jumpPressed).toBeFalse();
    expect(input.jumpReleased).toBeFalse();
  });

  test("held gameplay press sampled across a fixed step produces one press edge", async () => {
    const scene = await createSceneHarness();

    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyJ"));
    const first = (scene.gatherStepInput as () => ReturnType<PlayerControls["update"]>)();
    const second = (scene.gatherStepInput as () => ReturnType<PlayerControls["update"]>)();

    expect(first.jump).toBeTrue();
    expect(first.jumpPressed).toBeTrue();
    expect(first.jumpPressBufferTime).toBe(Math.fround(0.08));
    expect(second.jump).toBeTrue();
    expect(second.jumpPressed).toBeFalse();
  });

  test("catch-up fixed steps do not repeat one sampled gameplay press", async () => {
    const scene = await createSceneHarness();
    const { inputs } = installFixedStepGameplayStubs(scene);

    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyJ"));
    (scene.game as { loop: { rawDelta: number } }).loop.rawDelta = 1000 / 30;
    (scene.update as (time: number, delta: number) => void)(0, 1000 / 30);

    expect(inputs).toHaveLength(2);
    expect(inputs[0].jumpPressed).toBeTrue();
    expect(inputs[1].jumpPressed).toBeFalse();
    expect(inputs[1].jump).toBeTrue();
  });

  test("displacement follows the raw fixed accumulator while the iris receives Phaser delta", async () => {
    const scene = await createSceneHarness();
    const counters = installFixedStepGameplayStubs(scene);
    const displacementSteps: number[] = [];
    scene.displacement.update = (dt: number) => displacementSteps.push(dt);
    let irisDt = 0;
    scene.advanceIntroIris = (dt: number) => { irisDt = dt; };

    (scene.game as { loop: { rawDelta: number } }).loop.rawDelta = 1000 / 120;
    (scene.update as (time: number, delta: number) => void)(0, 1000 / 60);
    expect(irisDt).toBeCloseTo(1 / 60, 5);
    expect(displacementSteps).toEqual([]);
    expect(counters.playerUpdates).toBe(0);
    expect(counters.worldUpdates).toBe(0);

    (scene.update as (time: number, delta: number) => void)(1000 / 120, 1000 / 60);
    expect(displacementSteps).toEqual([SIMULATION_DT]);
    expect(counters.playerUpdates).toBe(1);
    expect(counters.worldUpdates).toBe(1);
  });

  test("room transitions preserve buffered gameplay presses while held", async () => {
    const scene = await createSceneHarness();
    installFixedStepGameplayStubs(scene);

    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyJ"));
    scene.roomTransition = {};
    (scene.game as { loop: { rawDelta: number } }).loop.rawDelta = 1000 / 60;
    (scene.update as (time: number, delta: number) => void)(0, 1000 / 60);

    scene.roomTransition = null;
    const input = (scene.gatherStepInput as () => ReturnType<PlayerControls["update"]>)();
    expect(input.jump).toBeTrue();
    expect(input.jumpPressed).toBeTrue();
    expect(input.jumpPressBufferTime).toBeGreaterThan(0);
    expect(input.jumpPressBufferTime).toBeLessThan(0.08);

    (scene.clearTransientKeyEdges as () => void)();
    const held = (scene.gatherStepInput as () => ReturnType<PlayerControls["update"]>)();
    expect(held.jump).toBeTrue();
    expect(held.jumpPressed).toBeFalse();
  });

  test("room transitions tick existing player-owned buffers with current held state", async () => {
    const scene = await createSceneHarness();
    installFixedStepGameplayStubs(scene);
    const ticks: Array<{ dt: number; input: { jump: boolean; dash: boolean; crouchDash: boolean } }> = [];
    (scene.player as {
      tickInputBuffers: (dt: number, input: { jump: boolean; dash: boolean; crouchDash: boolean }) => void;
    }).tickInputBuffers = (dt, input) => {
      ticks.push({ dt, input });
    };

    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyJ"));
    scene.roomTransition = {};
    (scene.game as { loop: { rawDelta: number } }).loop.rawDelta = 1000 / 60;
    (scene.update as (time: number, delta: number) => void)(0, 1000 / 60);

    expect(ticks).toHaveLength(1);
    expect(ticks[0].dt).toBeCloseTo(1 / 60, 5);
    expect(ticks[0].input).toEqual({ jump: true, dash: false, crouchDash: false });
  });

  test("pause pressed during a room transition is consumed without opening the pause menu", async () => {
    const scene = await createSceneHarness();
    let openedPause = false;
    scene.openPauseMenu = () => {
      openedPause = true;
    };

    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyP"));
    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyJ"));
    scene.roomTransition = {};
    (scene.update as (time: number, delta: number) => void)(0, 16);

    expect(openedPause).toBeFalse();
    expect((scene.actionPressed as (action: string) => boolean)("pause")).toBeFalse();

    scene.roomTransition = null;
    const input = (scene.gatherStepInput as () => ReturnType<PlayerControls["update"]>)();
    expect(input.jump).toBeTrue();
    expect(input.jumpPressed).toBeTrue();
  });

  test("freeze frames preserve buffered dash presses while held", async () => {
    const scene = await createSceneHarness();

    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyK"));
    scene.freezeTimer = 0.05;
    (scene.game as { loop: { rawDelta: number } }).loop.rawDelta = 1000 / 60;
    (scene.update as (time: number, delta: number) => void)(0, 1000 / 60);

    scene.freezeTimer = 0;
    const input = (scene.gatherStepInput as () => ReturnType<PlayerControls["update"]>)();
    expect(input.dash).toBeTrue();
    expect(input.dashPressed).toBeTrue();
    expect(input.dashPressBufferTime).toBeGreaterThan(0);
    expect(input.dashPressBufferTime).toBeLessThan(0.08);
  });

  test("freeze frames clear buffered gameplay presses after release", async () => {
    const scene = await createSceneHarness();

    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyK"));
    scene.freezeTimer = 0.05;
    (scene.game as { loop: { rawDelta: number } }).loop.rawDelta = 1000 / 60;
    (scene.update as (time: number, delta: number) => void)(0, 1000 / 60);

    (scene.onKeyUp as (event: KeyboardEvent) => void)(keyUp("KeyK"));
    (scene.update as (time: number, delta: number) => void)(1000 / 60, 1000 / 60);

    scene.freezeTimer = 0;
    const input = (scene.gatherStepInput as () => ReturnType<PlayerControls["update"]>)();
    expect(input.dash).toBeFalse();
    expect(input.dashPressed).toBeFalse();
  });

  test("player time-pause frames preserve buffered gameplay presses while held", async () => {
    const scene = await createSceneHarness();
    const player = scene.player as { timePaused: boolean };

    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyJ"));
    player.timePaused = true;
    (scene.game as { loop: { rawDelta: number } }).loop.rawDelta = 1000 / 60;
    (scene.update as (time: number, delta: number) => void)(0, 1000 / 60);

    player.timePaused = false;
    const input = (scene.gatherStepInput as () => ReturnType<PlayerControls["update"]>)();
    expect(input.jump).toBeTrue();
    expect(input.jumpPressed).toBeTrue();
    expect(input.jumpPressBufferTime).toBeGreaterThan(0);
    expect(input.jumpPressBufferTime).toBeLessThan(0.08);
  });

  test("pause stays blocked through death and wipe until respawn starts", async () => {
    const scene = await createSceneHarness();
    scene.updateDeathRespawnSequence = () => {};
    let openedPause = false;
    scene.openPauseMenu = () => {
      openedPause = true;
    };

    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyP"));
    scene.deathRespawnSequence = {
      respawnStarted: false,
    };
    (scene.update as (time: number, delta: number) => void)(0, 16);

    expect(openedPause).toBeFalse();
    expect((scene.actionPressed as (action: string) => boolean)("pause")).toBeFalse();

    const player = scene.player as {
      timePaused: boolean;
      getSnapshot: () => { dead: boolean; state: string };
    };
    scene.deathRespawnSequence = {
      respawnStarted: true,
    };
    player.timePaused = true;
    player.getSnapshot = () => ({ dead: false, state: "intro_respawn" });

    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyP"));
    (scene.update as (time: number, delta: number) => void)(0, 16);

    expect(openedPause).toBeTrue();
    expect((scene.actionPressed as (action: string) => boolean)("pause")).toBeFalse();
  });

  test("pause root disables retry when the player cannot retry", async () => {
    const scene = await createSceneHarness();
    const player = scene.player as { canRetry: boolean };
    player.canRetry = false;

    const root = (scene.createPauseRootMenu as () => { items: Array<{ label: string; disabled?: boolean }> })();
    expect(root.items.find((item) => item.label === "Retry")?.disabled).toBeTrue();
  });

  test("keyboard config protects the last Pause key while allowing a replacement", async () => {
    const scene = await createSceneHarness();
    scene.pauseMenu = new PauseMenuController();
    scene.pauseOverlay.render = () => {};
    scene.captureKeyBindingAction = null;
    const menu = scene.createKeyboardConfigMenu();
    scene.pauseMenu.open(menu);
    menu.selectedIndex = menu.items.findIndex((item) => isPauseKeyBindingItem(item) && item.action === "pause");
    const row = menu.items[menu.selectedIndex];
    if (!isPauseKeyBindingItem(row)) throw new Error("Expected the Pause binding row");

    function tap(code: string) {
      scene.onKeyDown(keyDown(code));
      runFrames(scene, 1);
      scene.onKeyUp(keyUp(code));
    }

    for (const code of ["Delete", "Backspace", "ArrowLeft", "ArrowRight"]) {
      tap(code);
      expect(scene.gameOptions.keyboardBindings.pause).toEqual(["KeyP"]);
      expect(row.keys).toEqual(["KeyP"]);
    }
    tap("Enter");
    tap("KeyP");
    expect(scene.captureKeyBindingAction).toBeNull();
    expect(row.keys).toEqual(["KeyP"]);

    tap("Enter");
    tap("KeyQ");
    expect(row.keys).toEqual(["KeyP", "KeyQ"]);
    tap("Enter");
    tap("KeyP");
    expect(row.keys).toEqual(["KeyQ"]);
    expect(scene.gameOptions.keyboardBindings.pause).toEqual(["KeyQ"]);

    menu.selectedIndex = menu.items.findIndex((item) => isPauseKeyBindingItem(item) && item.action === "jump");
    tap("Delete");
    expect(scene.gameOptions.keyboardBindings.jump).toEqual([]);
    expect(row.keys).toEqual(["KeyQ"]);

    menu.selectedIndex = menu.items.findIndex((item) => item.kind === "command");
    tap("Enter");
    expect(scene.gameOptions.keyboardBindings).toEqual(DEFAULT_KEY_BINDINGS);
    expect(row.keys).toEqual(["Escape"]);
  });

  for (const pressFrame of [5, 6, 9, 10, 11, 12]) {
    test(`unpause samples gameplay presses beginning on recovery frame ${pressFrame}`, async () => {
      const scene = await createSceneHarness();
      const { inputs } = installFixedStepGameplayStubs(scene);
      scene.unpauseRecovery.start(scene.currentUnpauseRecoveryHeldState());
      runFrames(scene, pressFrame);
      for (const code of ["KeyJ", "KeyK", "KeyL"]) {
        scene.onKeyDown(keyDown(code));
      }
      runFrames(scene, 14 - pressFrame);

      // Gameplay resumes on frame 10. Only holds beginning on frame 6 or later qualify.
      const expected = [10, 11, 12, 13].map((frame) => pressFrame >= 6 && frame === Math.max(10, pressFrame));
      expect(inputs.map((input) => input.jumpPressed)).toEqual(expected);
      expect(inputs.map((input) => input.dashPressed)).toEqual(expected);
      expect(inputs.map((input) => input.crouchDashPressed)).toEqual(expected);
    });
  }

  test("a second binding pressed on the return frame does not duplicate a buffered jump", async () => {
    const scene = await createSceneHarness();
    const { inputs } = installFixedStepGameplayStubs(scene);
    scene.gameOptions.keyboardBindings = { ...TEST_BINDINGS, jump: ["KeyJ", "Space"] };
    scene.unpauseRecovery.start(scene.currentUnpauseRecoveryHeldState());
    runFrames(scene, 9);
    scene.onKeyDown(keyDown("KeyJ"));
    runFrames(scene, 1);
    scene.onKeyDown(keyDown("Space"));
    runFrames(scene, 1, 30);
    expect(inputs.map((input) => input.jumpPressed)).toEqual([true, false]);
  });

  test("unpause recovery consumes held input separately and clears raw press edges", async () => {
    const scene = await createSceneHarness();
    let sampledHeld: { jump: boolean } | null = null;

    scene.unpauseRecovery = { active: true };
    scene.advanceUnpauseRecovery = function advanceUnpauseRecovery(this: Record<string, unknown>) {
      sampledHeld = (this.currentUnpauseRecoveryHeldState as () => { jump: boolean })();
      return true;
    };

    (scene.onKeyDown as (event: KeyboardEvent) => void)(keyDown("KeyJ"));
    (scene.update as (time: number, delta: number) => void)(0, 16);

    expect(sampledHeld?.jump).toBeTrue();
    expect((scene.actionHeld as (action: string) => boolean)("jump")).toBeTrue();
    expect((scene.actionPressed as (action: string) => boolean)("jump")).toBeFalse();
  });
});

describe("GameScene respawn timing", () => {
  async function startRespawn() {
    const scene = await createSceneHarness();
    const level = parseLevel();
    Object.assign(scene, level);
    scene.player = new Player(level.spawnX, level.spawnY, level.world);
    scene.gameOptions.screenShakeEffects = 0;
    scene.playerView.startDeath = () => {};
    scene.playerView.resetDeathRespawn = () => {};
    scene.beginNormalRespawn();
    return scene;
  }

  for (const hz of [30, 60, 90, 120, 144]) {
    test(`normal respawn consumes exactly one second at ${hz} Hz`, async () => {
      const scene = await startRespawn();
      const revealFrame = Math.ceil(hz * 0.4);
      runFrames(scene, revealFrame, hz);
      expect(scene.player.state).toBe("intro_respawn");
      expect(scene.accumulator).toBeCloseTo(revealFrame / hz - 0.4, 6);

      runFrames(scene, hz - revealFrame, hz);
      expect(scene.deathRespawnSequence).toBeNull();
      expect(scene.player.state).toBe("normal");
      expect(scene.accumulator).toBeCloseTo(0, 6);
      expect(scene.simulationTime).toBe(0);
      runFrames(scene, 1);
      expect(scene.simulationTime).toBe(scene.fixedDt);
    });
  }

  test("a catch-up frame spends only the time left after the wipe on gameplay", async () => {
    const scene = await startRespawn();
    runFrames(scene, 59);
    runFrames(scene, 1, 30);
    expect(scene.deathRespawnSequence).toBeNull();
    expect(scene.simulationTime).toBe(scene.fixedDt);
  });

  test("shortening the wipe does not advance the player intro twice on the final tick", async () => {
    const scene = await startRespawn();
    scene.requestDeathRespawnSkip();
    runFrames(scene, 30);
    expect(scene.deathRespawnSequence).toBeNull();
    expect(scene.player.getSnapshot().intro?.progress).toBeCloseTo(0.5, 5);
    runFrames(scene, 18);
    expect(scene.player.state).toBe("normal");
    expect(scene.simulationTime).toBe(0);
  });

  test("unpause during the reveal spends the control-return tick only once", async () => {
    const scene = await startRespawn();
    runFrames(scene, 25);
    const before = scene.deathRespawnSequence!.elapsed;
    scene.unpauseRecovery.start(scene.currentUnpauseRecoveryHeldState());
    runFrames(scene, 10);
    expect(scene.deathRespawnSequence!.elapsed).toBe(before);
    runFrames(scene, 2);
    expect(scene.deathRespawnSequence!.elapsed).toBeCloseTo(before + 2 * scene.fixedDt, 6);
  });

  test("a 30 Hz frame can resume the reveal on tick 10 and repause on tick 11", async () => {
    const scene = await startRespawn();
    scene.pauseMenu = new PauseMenuController();
    runFrames(scene, 25);
    const before = scene.deathRespawnSequence!.elapsed;
    scene.unpauseRecovery.start(scene.currentUnpauseRecoveryHeldState());
    runFrames(scene, 3, 30);
    scene.onKeyDown(keyDown("KeyP"));
    runFrames(scene, 3, 30);
    expect(scene.pauseMenu.isOpen).toBeTrue();
    expect(scene.deathRespawnSequence!.elapsed).toBeCloseTo(before + scene.fixedDt, 6);
  });
});
