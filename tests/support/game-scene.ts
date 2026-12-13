import { mock } from "bun:test";
import { ChapterProgress } from "../../src/chapter/progress.ts";
import { buildChapter } from "../../src/chapter/rooms.ts";
import { VIEWPORT } from "../../src/constants.ts";
import { DEFAULT_KEY_BINDINGS, normalizeKeyBindings } from "../../src/input/keybindings.ts";
import { PlayerControls } from "../../src/input/PlayerControls.ts";
import { parseLevel } from "../../src/level.ts";
import { DEFAULT_GAME_OPTIONS } from "../../src/options.ts";
import { Player } from "../../src/player/Player.ts";

type GameSceneConstructor = typeof import("../../src/GameScene.ts").GameScene;

export const TEST_BINDINGS = normalizeKeyBindings({
  ...DEFAULT_KEY_BINDINGS,
  jump: ["KeyJ"],
  dash: ["KeyK"],
  crouchDash: ["KeyL"],
  confirm: ["Enter"],
  cancel: ["Escape"],
  pause: ["KeyP"],
});

let gameScenePromise: Promise<GameSceneConstructor> | null = null;

function phaserMock() {
  class Scene {}
  class Vector2 {
    constructor(
      public x = 0,
      public y = 0,
    ) {}
  }
  class PostFXPipeline {}

  return {
    default: {
      Scene,
      WEBGL: "WEBGL",
      BlendModes: {
        ADD: "ADD",
      },
      Input: {
        Keyboard: {
          KeyCodes: {
            BACKTICK: 192,
          },
        },
      },
      Math: {
        Clamp: (value: number, min: number, max: number) => Math.max(min, Math.min(max, value)),
        Linear: (from: number, to: number, t: number) => from + (to - from) * t,
        RadToDeg: (radians: number) => radians * 180 / Math.PI,
        Vector2,
        Easing: {
          Cubic: {
            Out: (t: number) => 1 - (1 - t) ** 3,
          },
        },
      },
      Scenes: {
        Events: {
          SHUTDOWN: "shutdown",
        },
      },
      Renderer: {
        WebGL: {
          Pipelines: {
            PostFXPipeline,
          },
        },
      },
    },
  };
}

async function loadGameScene(): Promise<GameSceneConstructor> {
  if (gameScenePromise === null) {
    mock.module("phaser", phaserMock);
    gameScenePromise = import("../../src/GameScene.ts").then((module) => module.GameScene);
  }

  return gameScenePromise;
}

export async function createTitleHarness() {
  mock.module("phaser", phaserMock);
  const { StartScreenScene } = await import("../../src/StartScreenScene.ts");
  return new StartScreenScene();
}

export async function createSceneHarness(): Promise<InstanceType<GameSceneConstructor> & Record<string, unknown>> {
  const GameScene = await loadGameScene();
  const scene = new GameScene() as InstanceType<GameSceneConstructor> & Record<string, unknown>;
  scene.gameOptions = { ...DEFAULT_GAME_OPTIONS, keyboardBindings: TEST_BINDINGS };
  scene.controls = new PlayerControls();
  scene.game = { loop: { rawDelta: 16 } };
  scene.pauseMenu = { isOpen: false };
  scene.pauseOverlay = { hide() {} };
  scene.player = {
    inControl: true,
    timePaused: false,
    canRetry: true,
    update() {},
    tickInputBuffers() {},
    consumeFreezeRequest: () => 0,
    consumeEffects: () => [],
    getHurtboxBounds: () => ({ x: 0, y: 0, w: 8, h: 8 }),
    getSnapshot: () => ({ dead: false, state: "normal" }),
  };
  scene.playerView = {
    render() {},
    tick() {},
    moveHairBy() {},
    advanceDeathRespawn() {},
    pauseEffects() {},
    resumeEffects() {},
  };
  scene.cameras = { main: {} };
  scene.displacement = { update() {}, addBurst() {}, render() {} };
  scene.renderLighting = () => {};
  scene.updateHUD = () => {};
  scene.renderDebugOverlay = () => {};
  scene.renderSpawnWipe = () => {};
  scene.clearSpawnWipe = () => {};
  scene.updateRoomTransition = () => {};
  scene.updateCamera = () => {};
  scene.projectCamera = () => {};
  return scene;
}

export async function chapterScene() {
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

export async function createCameraScene(x: number, y: number) {
  const scene = await createSceneHarness();
  const level = parseLevel();
  Object.assign(scene, level);
  scene.syncCurrentRoomToPoint(x, y);
  scene.player = new Player(x, y, level.world);
  delete scene.updateCamera;
  delete scene.projectCamera;
  delete scene.updateRoomTransition;
  scene.cameras.main = {
    width: VIEWPORT.width,
    height: VIEWPORT.height,
    scrollX: 0,
    scrollY: 0,
    setScroll(x: number, y: number) {
      this.scrollX = x;
      this.scrollY = y;
    },
  };
  scene.forceCameraSnap();
  scene.updateCamera(scene.player.getSnapshot(), 0);
  scene.projectCamera();
  return scene;
}

export function keyDown(code: string): KeyboardEvent {
  return {
    code,
    repeat: false,
    preventDefault() {},
  } as KeyboardEvent;
}

export function keyUp(code: string): KeyboardEvent {
  return {
    code,
    preventDefault() {},
  } as KeyboardEvent;
}

export function runFrames(scene: Record<string, unknown>, count: number, hz = 60): void {
  const delta = 1000 / hz;
  (scene.game as { loop: { rawDelta: number } }).loop.rawDelta = delta;
  for (let frame = 0; frame < count; frame++) {
    (scene.update as (time: number, delta: number) => void)(frame * delta, delta);
  }
}
