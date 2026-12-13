import { describe, expect, test } from "bun:test";
import { MotionEffects } from "../../src/view/motionEffects.ts";
import { SIMULATION_DT } from "../../src/constants.ts";
import { createCameraScene, keyDown, keyUp, runFrames } from "../support/game-scene.ts";

function displayObject() {
  return {
    x: 0, y: 0, angle: 0, alpha: 1, visible: false, scaleX: 1, scaleY: 1,
    setPosition(x: number, y: number) { this.x = x; this.y = y; return this; },
    setAngle(angle: number) { this.angle = angle; return this; },
    setAlpha(alpha: number) { this.alpha = alpha; return this; },
    setVisible(visible: boolean) { this.visible = visible; return this; },
    setScale(x: number, y: number) { this.scaleX = x; this.scaleY = y; return this; },
    setFillStyle() { return this; },
  };
}

async function dashScene() {
  const scene = await createCameraScene(208, 296);
  const { PlayerView } = await import("../../src/view/PlayerView.ts");
  // Run the real fixed-step view, replacing Phaser objects and unrelated effects.
  const view = Object.assign(Object.create(PlayerView.prototype), {
    playerSprite: { container: displayObject() },
    afterimages: [],
    afterimagePool: [],
    createGlyphSprite: () => ({ container: displayObject() }),
    applyGlyphSprite() {},
    updateIntroEffects() {},
    updateContactDust() {},
  });
  scene.playerView.tick = view.tick.bind(view);
  return { scene, view };
}

describe("dash slash", () => {
  test("contact dust travels away from the surface", async () => {
    const { scene, view } = await dashScene();
    const grains: { x: number; y: number; velocityX: number; velocityY: number }[] = [];
    const emit = (x: number, y: number) => {
      const grain = { x, y, velocityX: 0, velocityY: 0 };
      grains.push(grain);
      return grain;
    };
    view.wallEmitter = { emitParticleAt: emit };
    const snapshot = scene.player.getSnapshot();
    view.emitLandDust(snapshot, 8);
    expect(grains.filter((g) => g.velocityX < 0)).toHaveLength(4);
    expect(grains.every((g) => g.velocityY < 0)).toBeTrue();
    grains.length = 0;
    view.emitWallJumpDust(snapshot, 1, 4);
    expect(grains.every((g) => g.x === snapshot.right - 1 && g.velocityX < 0)).toBeTrue();
  });

  test("the white line starts before movement, drifts at 8 px/s and lasts four frames", async () => {
    const { scene } = await dashScene();
    scene.onKeyDown(keyDown("ArrowRight"));
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 4);
    expect(scene.motion.slashes).toHaveLength(0);
    runFrames(scene, 1);
    expect(scene.player.x).toBe(212);
    expect(scene.motion.slashes[0]).toMatchObject({ x: 208, y: 290.5, angle: 0 });
    expect(scene.motion.grains).toHaveLength(0);
    runFrames(scene, 6);
    expect(scene.motion.slashes[0].x).toBeCloseTo(208.8);
    scene.freezeTimer = SIMULATION_DT * 3;
    const held = JSON.stringify(scene.motion);
    runFrames(scene, 3);
    expect(JSON.stringify(scene.motion)).toBe(held);
    runFrames(scene, 17);
    expect(scene.motion.slashes[0].x).toBeCloseTo(211.07);
    runFrames(scene, 1);
    expect(scene.motion.slashes).toHaveLength(0);
  });

  test("aim during startup sets the angle and the slow flecks stop spawning against a ceiling", async () => {
    const { scene } = await dashScene();
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 1);
    scene.onKeyDown(keyDown("ArrowUp"));
    runFrames(scene, 4);
    expect(scene.player.y).toBe(292);
    expect(scene.motion.slashes[0]).toMatchObject({ x: 208, y: 290.5, angle: -Math.PI / 2 });
    expect(scene.motion.grains).toHaveLength(0);
    runFrames(scene, 1);
    const g = scene.motion.grains[0];
    expect(Math.hypot(g.vx, g.vy)).toBeWithin(10, 20);
    expect(Math.abs(g.vx / g.vy)).toBeLessThanOrEqual(Math.tan(Math.PI / 6));
    expect(g.vy).toBeLessThan(0);
    expect(g.y).toBeWithin(284.5, 288.5);
    const vy = g.vy;
    runFrames(scene, 9);
    expect(scene.motion.grains).toHaveLength(4);
    expect(g.vy - vy).toBeCloseTo(8 * SIMULATION_DT * 9);
  });

  test("a ground slide uses the crouched center and the redirected angle", async () => {
    const { scene } = await dashScene();
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 1);
    scene.onKeyDown(keyDown("ArrowDown"));
    scene.onKeyDown(keyDown("ArrowRight"));
    runFrames(scene, 4);
    expect(scene.player.x).toBeGreaterThan(208);
    expect(scene.motion.slashes[0]).toMatchObject({ x: 208, y: 293, angle: 0 });
  });

  test("a full dash leaves one fleck per crossed 20 ms interval at every refresh rate", async () => {
    for (const hz of [30, 60, 120]) {
      const { scene } = await dashScene();
      scene.motion = new MotionEffects(() => 0.5);
      scene.onKeyDown(keyDown("ArrowRight"));
      scene.onKeyDown(keyDown("KeyK"));
      runFrames(scene, 16 * hz / 60, hz);
      const grains = scene.motion.grains;
      expect(grains.map((g) => Math.round(g.x - g.age * g.vx))).toEqual([212, 216, 220, 224, 232, 236, 240, 244, 248]);
      expect(grains[0]).toMatchObject({ vx: 15, life: 1.4, colors: [0x44b7ff, 0x75c9ff] });
      scene.onKeyUp(keyUp("ArrowRight"));
      runFrames(scene, 84 * hz / 60, hz);
      expect(grains).toHaveLength(0);
    }
  });

  test("spending the first of two charges leaves red flecks independent of later refills", async () => {
    const { scene } = await dashScene();
    scene.player.dashesLeft = 2;
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 6);
    expect(scene.motion.grains[0].colors).toEqual([0xac3232, 0xe05959]);
    scene.player.dashesLeft = 0;
    runFrames(scene, 2);
    expect(scene.motion.grains.at(-1).colors).toEqual([0xac3232, 0xe05959]);
  });
});

describe("refill burst", () => {
  test("the frozen pickup splits across the direction of travel, then vanishes quickly", async () => {
    const scene = await createCameraScene(208, 282);
    runFrames(scene, 1);
    const refill = scene.world.refills[0];
    refill.x = scene.player.x;
    refill.y = refill.baseY = scene.player.y - 4;
    scene.player.dashesLeft = 0;
    runFrames(scene, 1);
    expect(refill.active).toBeFalse();
    runFrames(scene, 5); // three frozen and two active ticks
    expect(scene.motion.grains).toHaveLength(0);
    runFrames(scene, 1);
    expect(scene.motion.slashes[0]).toMatchObject({ x: refill.x, y: refill.y, angle: Math.PI / 2 });
    const grains = scene.motion.grains;
    expect(grains).toHaveLength(10);
    expect(grains.filter((g) => g.vx < 0)).toHaveLength(5);
    for (const g of grains) {
      expect(Math.hypot(g.vx, g.vy)).toBeWithin(140, 210);
      expect(Math.abs(g.vy / g.vx)).toBeLessThanOrEqual(Math.tan(25 * Math.PI / 180));
      expect(g.life).toBeWithin(0.25, 0.4);
    }
    const first = grains[0];
    const speed = Math.hypot(first.vx, first.vy);
    runFrames(scene, 6);
    expect(Math.hypot(first.vx, first.vy) / speed).toBeCloseTo(0.005 ** 0.1);
    runFrames(scene, 18);
    expect(grains).toHaveLength(0);
  });

  test("a pickup has its own slash even while the dash is still visible", async () => {
    const { scene } = await dashScene();
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 5);
    scene.motion.collect({ x: 220, y: 290, type: 2 });
    runFrames(scene, 3);
    expect(scene.motion.slashes).toHaveLength(2);
    expect(scene.motion.slashes[1]).toMatchObject({ x: 220, y: 290, angle: 0 });
    expect(scene.motion.grains.find((g) => g.kind === "refill").colors).toEqual([0xffd3f9, 0xef94e3]);
  });
});

describe("dash afterimages", () => {
  test("each trail is queued at its own pre-movement position and appears one active tick later", async () => {
    const { scene, view } = await dashScene();
    scene.onKeyDown(keyDown("ArrowRight"));
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 4);
    expect(view.afterimages).toHaveLength(0);
    for (const [i, x] of [208, 228, 248].entries()) {
      runFrames(scene, i === 0 ? 1 : 4);
      expect(view.afterimages).toHaveLength(i + 1);
      const trail = view.afterimages[i].sprite.container;
      expect(trail).toMatchObject({ visible: false, x, y: 296, alpha: 0.75 });
      runFrames(scene, 1);
      expect(trail.visible).toBeTrue();
      expect(trail.alpha).toBeCloseTo(0.7131214, 6);
    }
    const [first, second] = view.afterimages;
    expect(first.sprite.container.x).toBe(208);
    expect(first.sprite.container.alpha).toBeCloseTo(0.408503, 6);
    expect(second.sprite.container.alpha).toBeCloseTo(0.5467496, 6);
  });

  test("each snapshot fades cubically over one second of active time, then returns to the pool", async () => {
    const { scene, view } = await dashScene();
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 5);
    scene.onKeyUp(keyUp("KeyK"));
    const first = view.afterimages[0].sprite;
    runFrames(scene, 15);
    expect(first.container.alpha).toBeCloseTo(0.31640625, 5);
    const held = first.container.alpha;
    scene.freezeTimer = SIMULATION_DT * 3;
    runFrames(scene, 3);
    expect(first.container.alpha).toBe(held);
    runFrames(scene, 15);
    expect(first.container.alpha).toBeCloseTo(0.09375, 5);
    runFrames(scene, 15);
    expect(first.container.alpha).toBeCloseTo(0.01171875, 5);
    runFrames(scene, 14);
    expect(first.container.visible).toBeTrue();
    runFrames(scene, 1);
    expect(first.container.visible).toBeFalse();
    expect(view.afterimagePool).toContain(first);
    expect(view.afterimages).toHaveLength(2);
    runFrames(scene, 10);
    expect(view.afterimages).toHaveLength(0);
    expect(view.afterimagePool).toHaveLength(3);
  });

  test("the first visible sample is the same on catch-up and high refresh displays", async () => {
    for (const hz of [30, 60, 120]) {
      const { scene, view } = await dashScene();
      scene.onKeyDown(keyDown("KeyK"));
      runFrames(scene, 6 * hz / 60, hz);
      const trail = view.afterimages[0].sprite.container;
      expect(trail.visible).toBeTrue();
      expect(trail.alpha).toBeCloseTo(0.7131214, 6);
      runFrames(scene, 30 * hz / 60, hz);
      expect(trail.alpha).toBeCloseTo(0.0846834, 6);
    }
  });
});
