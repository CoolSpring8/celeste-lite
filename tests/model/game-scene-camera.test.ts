import { describe, expect, test } from "bun:test";
import { SIMULATION_DT, VIEWPORT } from "../../src/constants.ts";
import { CameraShake } from "../../src/camera/CameraShake.ts";
import type { ProjectedDisplacementBurst } from "../../src/displacement/ripple.ts";
import { PauseMenuController } from "../../src/pause/menu.ts";
import { Player } from "../../src/player/Player.ts";
import { createCameraScene, keyDown, keyUp, runFrames } from "../support/game-scene.ts";

describe("GameScene camera scroll", () => {
  async function captureProjections(scene: Awaited<ReturnType<typeof createCameraScene>>) {
    const { DisplacementSystem } = await import("../../src/displacement/DisplacementSystem.ts");
    const lights: number[][] = [];
    const frames: ProjectedDisplacementBurst[][] = [];
    const pipeline = {
      setBursts(bursts: ProjectedDisplacementBurst[]) { frames.push(bursts); },
    };
    scene.game.renderer = { type: "WEBGL", pipelines: { addPostPipeline() {} } };
    Object.assign(scene.cameras.main, {
      setPostPipeline() {},
      getPostPipeline: () => pipeline,
    });
    scene.displacement = new DisplacementSystem(scene);
    frames.length = 0;
    delete scene.renderLighting;
    scene.lighting = {
      render(camera: { scrollX: number; scrollY: number }) {
        lights.push([camera.scrollX, camera.scrollY]);
      },
    };
    return { lights, frames };
  }

  test("a fresh dash ripple and lighting share the final scroll of a catch-up frame", async () => {
    const scene = await createCameraScene(208, 296);
    const { lights, frames } = await captureProjections(scene);
    scene.setCameraOffset(60, 60);
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 1, 30);
    const { scrollX, scrollY } = scene.cameras.main;
    expect(scrollX).toBeGreaterThan(48);
    expect(scrollY).toBeGreaterThan(240);
    expect(lights).toEqual([[scrollX, scrollY]]);
    expect(frames).toHaveLength(1);
    const burst = frames[0][0];
    // The renderer runs on the press tick. The second tick is hitstop.
    expect(burst.radius).toBeCloseTo(10.333338, 5);
    expect(burst.screenX).toBe(burst.x - scrollX);
    expect(burst.screenY).toBe(VIEWPORT.height - (burst.y - scrollY));
  });

  test("an existing ripple follows each room pan render, even between simulation ticks", async () => {
    const scene = await createCameraScene(208, 296);
    const { lights, frames } = await captureProjections(scene);
    scene.displacement.addBurst(300, 296);
    scene.player.x = 440;
    scene.player.y = 320;
    expect(scene.tryStartRoomTransition(scene.player.getSnapshot())).toBeTrue();
    for (const hz of [30, 120, 120]) {
      runFrames(scene, 1, hz);
      const { scrollX, scrollY } = scene.cameras.main;
      expect(lights.at(-1)).toEqual([scrollX, scrollY]);
      expect(frames.at(-1)?.[0].screenX).toBe(300 - scrollX);
    }
    expect(frames).toHaveLength(3);
    expect(lights[0]).toEqual(lights[1]);
    expect(lights[2][0]).toBeGreaterThan(lights[1][0]);
  });

  test("the default dash shake waits for motion, follows the final aim and leaves the camera lock alone", async () => {
    const scene = await createCameraScene(208, 296);
    const { lights, frames } = await captureProjections(scene);
    const position = scene.world.cameraController;
    const camera = scene.cameras.main;
    scene.setCameraAnchor(48.75, 252.5, 1, 1);
    scene.forceCameraSnap();
    runFrames(scene, 1);
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 1);
    scene.onKeyDown(keyDown("ArrowUp"));
    for (let i = 0; i < 3; i++) {
      runFrames(scene, 1);
      expect([camera.scrollX, camera.scrollY]).toEqual([48, 252]);
    }
    for (const y of [253, 253, 251, 251, 251, 253, 253, 251, 252]) {
      runFrames(scene, 1);
      expect([position.x, position.y]).toEqual([48.75, 252.5]);
      expect([camera.scrollX, camera.scrollY]).toEqual([48, y]);
      expect(lights.at(-1)).toEqual([48, y]);
      const ripple = frames.at(-1)![0];
      expect(ripple.screenY).toBe(VIEWPORT.height - (ripple.y - y));
    }
  });

  test("the ripple holds through all three hitstop ticks, then advances with dash movement", async () => {
    const scene = await createCameraScene(208, 296);
    const { frames } = await captureProjections(scene);
    scene.onKeyDown(keyDown("ArrowRight"));
    scene.onKeyDown(keyDown("ArrowDown"));
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 4);
    const first = frames[0][0];
    // DashBegin captures the standing center before ducking changes the hitbox.
    expect([first.x, first.y]).toEqual([208, 290.5]);
    expect(first.radius).toBeCloseTo(10.333338, 5);
    expect(first.strength).toBeCloseTo(0.4592013, 6);
    expect(frames.slice(1)).toEqual([[first], [first], [first]]);
    runFrames(scene, 1);
    expect(scene.player.x).toBeGreaterThan(208);
    const next = frames[4][0];
    expect([next.x, next.y]).toEqual([208, 290.5]);
    expect(next.radius).toBeCloseTo(12.666676, 5);
    expect(next.strength).toBeCloseTo(0.42013875, 6);
  });

  test("the ripple lasts 24 active ticks at 30, 60 and 120 Hz", async () => {
    for (const hz of [30, 60, 120]) {
      const scene = await createCameraScene(208, 296);
      const { frames } = await captureProjections(scene);
      scene.onKeyDown(keyDown("KeyK"));
      runFrames(scene, 26 * hz / 60, hz); // 23 active ticks plus 3 frozen ticks
      const last = frames.at(-1)![0];
      expect(last.radius).toBeCloseTo(61.66677, 4);
      expect(last.strength).toBeCloseTo(0.000868, 6);
      runFrames(scene, hz / 30, hz);
      expect(frames.at(-1)).toEqual([]);
    }
  });

  test("a down-diagonal ground slide shakes along the aim, then floors the combined scroll", async () => {
    const scene = await createCameraScene(208, 296);
    scene.gameOptions.screenShakeEffects = 100;
    scene.setCameraAnchor(48.75, 252.125, 1, 1);
    scene.forceCameraSnap();
    runFrames(scene, 1);
    scene.onKeyDown(keyDown("ArrowRight"));
    scene.onKeyDown(keyDown("ArrowDown"));
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 5);
    expect(scene.player.vy).toBe(0);
    expect(scene.player.vx).toBeGreaterThan(0);
    // Adding -3 / sqrt(2) before flooring preserves the fractional origins.
    expect([scene.cameras.main.scrollX, scene.cameras.main.scrollY]).toEqual([46, 250]);
    runFrames(scene, 2);
    expect([scene.cameras.main.scrollX, scene.cameras.main.scrollY]).toEqual([50, 253]);
  });

  test("full shake works at a world edge and takes the same ticks at different display rates", async () => {
    async function sample(hz: number, amount: 0 | 100) {
      const scene = await createCameraScene(44, 296);
      scene.gameOptions.screenShakeEffects = amount;
      scene.setCameraAnchor(0, 240, 1, 1);
      scene.onKeyDown(keyDown("ArrowRight"));
      scene.onKeyDown(keyDown("KeyK"));
      const scroll: number[] = [];
      for (let i = 0; i < 9; ++i) {
        runFrames(scene, hz / 30, hz);
        expect(scene.world.cameraController.x).toBe(0);
        expect(scene.cameras.main.scrollY).toBe(240);
        scroll.push(scene.cameras.main.scrollX);
      }
      return scroll;
    }
    for (const hz of [30, 60, 120]) {
      expect(await sample(hz, 100)).toEqual([0, 0, -2, 2, 2, -1, 1, -1, 0]);
      expect(await sample(hz, 0)).toEqual(Array(9).fill(0));
    }
  });

  test("pause holds the ripple, clears shake and exposes Off, 50% and 100%", async () => {
    const scene = await createCameraScene(208, 296);
    const { frames } = await captureProjections(scene);
    scene.pauseMenu = new PauseMenuController();
    scene.pauseOverlay.render = () => {};
    scene.setCameraAnchor(48, 240, 1, 1);
    runFrames(scene, 1);
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 5);
    expect(scene.cameras.main.scrollX).toBe(47);
    const pulse = frames.at(-1)![0];
    scene.onKeyDown(keyDown("KeyP"));
    runFrames(scene, 1);
    expect(scene.pauseMenu.isOpen).toBeTrue();
    expect(scene.cameras.main.scrollX).toBe(48);
    runFrames(scene, 9);
    const paused = frames.at(-1)![0];
    expect(paused.radius).toBe(pulse.radius);
    expect(paused.strength).toBe(pulse.strength);
    expect(paused.screenX).toBe(pulse.screenX - 1);
    const option = scene.createOptionsMenu().items[0];
    expect(option.valueIndex).toBe(1);
    expect(option.values.map(({ value }) => value)).toEqual([0, 50, 100]);
  });

  test("a refill waits out hitstop before starting its own shake", async () => {
    const scene = await createCameraScene(208, 270);
    scene.gameOptions.screenShakeEffects = 100;
    scene.cameraShake = new CameraShake(() => 0);
    runFrames(scene, 1);
    const entity = scene.world.refills[0];
    entity.x = scene.player.x;
    entity.y = scene.player.y - 4;
    scene.player.dashesLeft = 0;
    const sprite = { setVisible() {}, setPosition() {} };
    scene.refills = [{ entity, glow: sprite, body: sprite }];
    scene.refillEmitter.setParticleTint = () => {};
    scene.refillEmitter.emitParticleAt = () => {};
    runFrames(scene, 1);
    expect(entity.active).toBeFalse();
    expect(scene.freezeTimer).toBeGreaterThan(0);
    runFrames(scene, 3);
    expect([scene.cameraShake.x, scene.cameraShake.y]).toEqual([0, 0]);
    runFrames(scene, 1);
    expect([scene.cameraShake.x, scene.cameraShake.y]).toEqual([-4, -4]);
  });

  test("hitstop holds an active sample and a room pan continues its decay", async () => {
    const scene = await createCameraScene(208, 296);
    runFrames(scene, 2);
    scene.cameraShake.start(0.2, { x: 1, y: 0 });
    runFrames(scene, 1);
    expect(scene.cameras.main.scrollX).toBe(47);
    scene.freezeTimer = 0.05;
    runFrames(scene, 3);
    expect(scene.cameras.main.scrollX).toBe(47);
    scene.player.x = 440;
    scene.player.y = 320;
    expect(scene.tryStartRoomTransition(scene.player.getSnapshot())).toBeTrue();
    for (const x of [-1, 1, 1, 1, -1, -1, 1, 0]) {
      runFrames(scene, 1);
      expect(scene.cameras.main.scrollX).toBe(Math.floor(scene.world.cameraController.x + x));
    }
  });

  test("death on dash commit replaces the directional request on the same tick", async () => {
    const scene = await createCameraScene(208, 296);
    scene.cameraShake = new CameraShake(() => 0.99);
    scene.playerView.startDeathRecoil = () => {};
    runFrames(scene, 1);
    scene.onKeyDown(keyDown("ArrowRight"));
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 4);
    scene.world.collidesWithSpike = () => ({ dir: "up" });
    runFrames(scene, 1);
    expect(scene.player.getSnapshot().dead).toBeTrue();
    expect([scene.cameraShake.x, scene.cameraShake.y]).toEqual([1, 1]);
  });

  test("running to the same stop from either side retains subpixels across renders", async () => {
    async function runToStop(startX: number, key: string, hz: number) {
      // The platform in legacy-foothills spans both approaches to X = 232.
      const scene = await createCameraScene(startX, 296);
      const camera = scene.cameras.main;
      const position = scene.world.cameraController;
      const trace: number[] = [];
      const ticksPerRender = 60 / hz;
      scene.onKeyDown(keyDown(key));
      for (let tick = 0; tick < 120; tick += ticksPerRender) {
        if (tick === 16) scene.onKeyUp(keyUp(key));
        runFrames(scene, 1, hz);
        // Phaser preRender writes the floored scroll back once per render.
        camera.scrollX = Math.floor(camera.scrollX);
        camera.scrollY = Math.floor(camera.scrollY);
        if ((tick + ticksPerRender) % 2 === 0) trace.push(position.x);
      }
      expect(scene.player.x).toBe(232);
      // Approaching 72 from below can still draw at 71 when only the render is floored.
      expect(Math.abs(camera.scrollX - 72)).toBeLessThanOrEqual(1);
      expect(position.x).toBeCloseTo(72, 1);
      expect(camera.scrollX).toBe(Math.floor(position.x));
      return trace;
    }

    for (const [x, key] of [[208, "ArrowRight"], [256, "ArrowLeft"]] as const) {
      const trace = await runToStop(x, key, 60);
      expect(await runToStop(x, key, 30)).toEqual(trace);
      expect(await runToStop(x, key, 120)).toEqual(trace);
    }
  });

  test("a camera lock holds both fractional coordinates when the target retreats", async () => {
    const scene = await createCameraScene(208, 296);
    const position = scene.world.cameraController;
    scene.setCameraAnchor(65.75, 250.875, 1, 1);
    scene.forceCameraSnap();
    scene.updateCamera(scene.player.getSnapshot(), 0);
    scene.setCameraLockMode("finalBoss");
    scene.clearCameraAnchor();
    scene.updateCamera(scene.player.getSnapshot(), SIMULATION_DT);
    expect([position.x, position.y]).toEqual([65.75, 250.875]);
  });

  test("an intro holds the camera and resumes following on the tick control returns", async () => {
    const scene = await createCameraScene(208, 296);
    const position = scene.world.cameraController;
    scene.player.reviveAt(208, 296, { type: "start", duration: 3 / 60 });
    scene.setCameraOffset(0.5, 0);
    runFrames(scene, 2);
    expect(scene.player.inControl).toBeFalse();
    expect(position.x).toBe(48);
    runFrames(scene, 1);
    expect(scene.player.inControl).toBeTrue();
    expect(position.x).toBe(48.03694152832031);
  });

  test("forced intro following takes one step per player tick at every render rate", async () => {
    for (const hz of [30, 60, 120, 144]) {
      const scene = await createCameraScene(208, 296);
      scene.player.reviveAt(208, 296, { type: "start", duration: 1 });
      scene.setForceCameraUpdate(true);
      scene.setCameraOffset(60, 0);
      runFrames(scene, hz / 6, hz);
      expect(scene.player.inControl).toBeFalse();
      // Ten float32 follow steps, including both ticks of each 30 Hz frame.
      expect(scene.world.cameraController.x).toBe(80.1505126953125);
    }
  });

  test("forced follow cannot advance on a render without a player tick or in hitstop", async () => {
    const scene = await createCameraScene(208, 296);
    const position = scene.world.cameraController;
    scene.setForceCameraUpdate(true);
    scene.setCameraOffset(0.5, 0);
    scene.freezeTimer = SIMULATION_DT;
    runFrames(scene, 1, 120);
    expect(position.x).toBe(48);
    runFrames(scene, 1, 120);
    expect(scene.freezeTimer).toBe(0);
    expect(position.x).toBe(48);
    runFrames(scene, 1);
    expect(position.x).toBe(48.03694152832031);
  });

  test("death holds the old room until the checkpoint snap, then holds through reveal", async () => {
    const scene = await createCameraScene(208, 296);
    const position = scene.world.cameraController;
    scene.playerView.startDeath = () => {};
    scene.playerView.resetDeathRespawn = () => {};
    scene.gameOptions.screenShakeEffects = 0;
    scene.spawnX = 548;
    scene.spawnY = 112;
    scene.beginNormalRespawn();
    scene.setCameraOffset(12, 0);
    scene.setForceCameraUpdate(true);
    runFrames(scene, 23);
    expect([position.x, position.y]).toEqual([48, 240]);
    scene.setForceCameraUpdate(false);
    runFrames(scene, 1);
    expect(scene.player.state).toBe("intro_respawn");
    expect([position.x, position.y]).toEqual([360, 22]);
    scene.setCameraOffset(0, 20);
    runFrames(scene, 4);
    expect([position.x, position.y]).toEqual([360, 22]);
  });

  test("room exit captures the last player follow step before switching to the pan", async () => {
    const scene = await createCameraScene(208, 296);
    scene.player.x = 440;
    scene.player.y = 320;
    runFrames(scene, 1);
    expect(scene.roomTransition?.direction).toBe("right");
    expect(scene.roomTransition?.fromScrollX).toBe(53.3194580078125);
  });

  test("centers on the player origin and follows half-pixel changes without snapping", async () => {
    const scene = await createCameraScene(194, 350);
    const position = scene.world.cameraController;
    expect([position.x, position.y]).toEqual([34, 260]);
    scene.setCameraOffset(0.5, -0.5);
    scene.updateCamera(scene.player.getSnapshot(), SIMULATION_DT);
    // Exact C# float results for Player.Update at the XNA timestep.
    expect([position.x, position.y]).toEqual([34.03694152832031, 259.96307373046875]);
  });

  test("crouching keeps the feet centered vertically in a viewport-wide room", async () => {
    const scene = await createCameraScene(548, 112);
    const position = scene.world.cameraController;
    expect([position.x, position.y]).toEqual([360, 22]);
    scene.onKeyDown(keyDown("ArrowDown"));
    runFrames(scene, 1);
    expect(scene.player.getSnapshot().isCrouched).toBeTrue();
    expect([position.x, position.y]).toEqual([360, 22]);
  });

  test("clamps the target at room edges without extra margin or catch-up movement", async () => {
    const scene = await createCameraScene(44, 296);
    const position = scene.world.cameraController;
    expect([position.x, position.y]).toEqual([0, 240]);
    const farCorner = new Player(400, 440, scene.world).getSnapshot();
    scene.updateCamera(farCorner, SIMULATION_DT);
    expect([position.x, position.y]).toEqual([8.865766525268555, 244.43287658691406]);
    for (let i = 1; i < 60; i++) scene.updateCamera(farCorner, SIMULATION_DT);
    expect([position.x, position.y]).toEqual([118.80000305175781, 299.4000244140625]);
    scene.forceCameraSnap();
    scene.updateCamera(farCorner, 0);
    expect([position.x, position.y]).toEqual([120, 300]);
    scene.updateCamera(scene.player.getSnapshot(), SIMULATION_DT);
    expect([position.x, position.y]).toEqual([111.13423156738281, 295.5671081542969]);
  });

  test("applies offsets before per-axis anchor lerps and killboxes last", async () => {
    const scene = await createCameraScene(194, 350);
    const position = scene.world.cameraController;
    function snap() {
      scene.forceCameraSnap();
      scene.updateCamera(scene.player.getSnapshot(), 0);
      return [position.x, position.y];
    }
    scene.setCameraOffset(0.07, -2.49);
    scene.setCameraAnchor(84.67, 289.12, 0.23, 0.37);
    expect(snap()).toEqual([45.70800018310547, 269.2057189941406]);
    scene.setCameraAnchor(84.67, 289.12, 0.23, 0.37, { ignoreX: true });
    expect(snap()).toEqual([34.06999969482422, 269.2057189941406]);
    scene.setCameraKillboxes([
      { x: 190, y: 428, w: 8, h: 8, active: false },
      { x: 198, y: 432, w: 8, h: 8 }, // touches only the right edge
      { x: 190, y: 444, w: 8, h: 8 },
    ]);
    expect(snap()).toEqual([34.06999969482422, 264]);
  });

  test("a room pan holds for entry, eases for 0.65 s and reaches its exact target past 90%", async () => {
    const scene = await createCameraScene(208, 296);
    const camera = scene.cameras.main;
    const position = scene.world.cameraController;
    scene.setCameraAnchor(40.75, 255.875, 1, 1);
    scene.forceCameraSnap();
    scene.updateCamera(scene.player.getSnapshot(), 0);
    scene.projectCamera();
    expect([camera.scrollX, camera.scrollY]).toEqual([40, 255]);

    scene.player.x = 440;
    scene.player.y = 320;
    scene.setCameraAnchor(450.5, 258.25, 1, 1);
    expect(scene.tryStartRoomTransition(scene.player.getSnapshot())).toBeTrue();
    const transition = scene.roomTransition!;
    expect([transition.fromScrollX, transition.fromScrollY]).toEqual([40.75, 255.875]);
    runFrames(scene, 1);
    expect([position.x, position.y]).toEqual([40.75, 255.875]);
    // C# float samples of CubeOut(Approach(progress, 1, dt / 0.65f)).
    runFrames(scene, 1);
    expect([position.x, position.y]).toEqual([Math.fround(71.46803), Math.fround(256.05304)]);
    runFrames(scene, 18);
    expect([position.x, position.y]).toEqual([Math.fround(395.23984), Math.fround(257.9297)]);
    expect([camera.scrollX, camera.scrollY]).toEqual([395, 257]);
    runFrames(scene, 16);
    expect([position.x, position.y]).toEqual([Math.fround(450.05795), Math.fround(258.24744)]);
    runFrames(scene, 1);
    expect([position.x, position.y]).toEqual([450.5, 258.25]);
    runFrames(scene, 2);
    expect(scene.roomTransition).toBe(transition);
    runFrames(scene, 1);
    expect(scene.roomTransition).toBeNull();
    expect(scene.currentRoom).toBe(transition.to);
    expect([position.x, position.y]).toEqual([450.5, 258.25]);
    expect([camera.scrollX, camera.scrollY]).toEqual([450, 258]);
  });

  test("crossing a seam preserves the rest of the render frame on entry and exit", async () => {
    async function cross(hz: number) {
      const scene = await createCameraScene(208, 296);
      scene.player.x = 440;
      scene.player.y = 320;
      scene.onKeyDown(keyDown("ArrowRight"));
      const trace = [];
      for (let i = 0; i < 21; i++) {
        runFrames(scene, hz / 30, hz);
        const position = scene.world.cameraController;
        trace.push([position.x, position.y, scene.player.x, scene.player.y, scene.simulationTime]);
      }
      expect(scene.roomTransition).toBeNull();
      expect(scene.currentRoom.id).toBe("legacy-crossing");
      expect(scene.simulationTime).toBeCloseTo(42 / 60, 5);
      expect(scene.player.vx).toBeGreaterThan(0);
      return trace;
    }
    const expected = await cross(60);
    for (const hz of [30, 90, 120]) expect(await cross(hz)).toEqual(expected);
  });
});
