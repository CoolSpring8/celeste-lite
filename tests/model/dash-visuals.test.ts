import { describe, expect, test } from "bun:test";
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
    dashEmitter: { setParticleTint() {}, emitParticleAt() {} },
    dashSlash: displayObject(),
    dashSlashTimer: 0,
    afterimages: [],
    afterimagePool: [],
    createGlyphSprite: () => ({ container: displayObject() }),
    applyGlyphSprite() {},
    updateIntroEffects() {},
    updateTrail() {},
  });
  scene.playerView.tick = view.tick.bind(view);
  return { scene, view };
}

describe("dash slash", () => {
  test("sparks follow committed aim and contact dust travels away from the surface", async () => {
    const { scene, view } = await dashScene();
    const grains: { x: number; y: number; velocityX: number; velocityY: number }[] = [];
    const emit = (x: number, y: number) => {
      const grain = { x, y, velocityX: 0, velocityY: 0 };
      grains.push(grain);
      return grain;
    };
    view.dashEmitter.emitParticleAt = emit;
    view.wallEmitter = { emitParticleAt: emit };
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 1);
    scene.onKeyDown(keyDown("ArrowUp"));
    runFrames(scene, 4);
    expect(grains).toHaveLength(2);
    expect(grains.every((g) => g.velocityY < -70 && Math.abs(g.velocityX) <= 45)).toBeTrue();
    grains.length = 0;
    const snapshot = scene.player.getSnapshot();
    view.emitLandDust(snapshot, 8);
    expect(grains.filter((g) => g.velocityX < 0)).toHaveLength(4);
    expect(grains.every((g) => g.velocityY < 0)).toBeTrue();
    grains.length = 0;
    view.emitWallJumpDust(snapshot, 1, 4);
    expect(grains.every((g) => g.x === snapshot.right - 1 && g.velocityX < 0)).toBeTrue();
  });

  test("the slash stays at the pre-movement center when the player advances four pixels", async () => {
    const { scene, view } = await dashScene();
    scene.onKeyDown(keyDown("ArrowRight"));
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 4);
    expect(view.dashSlash.visible).toBeFalse();
    runFrames(scene, 1);
    expect(scene.player.x).toBe(212);
    expect(view.dashSlash).toMatchObject({ visible: true, x: 208, y: 290.5, angle: 0 });
    runFrames(scene, 1);
    expect(view.dashSlash.x).toBe(208);
  });

  test("the committed aim sets the angle before vertical movement", async () => {
    const { scene, view } = await dashScene();
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 1);
    scene.onKeyDown(keyDown("ArrowUp"));
    runFrames(scene, 4);
    expect(scene.player.y).toBe(292);
    expect(view.dashSlash).toMatchObject({ visible: true, x: 208, y: 290.5, angle: -90 });
  });

  test("a ground slide uses the crouched center and the redirected angle", async () => {
    const { scene, view } = await dashScene();
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 1);
    scene.onKeyDown(keyDown("ArrowDown"));
    scene.onKeyDown(keyDown("ArrowRight"));
    runFrames(scene, 4);
    expect(scene.player.x).toBeGreaterThan(208);
    expect(view.dashSlash).toMatchObject({ visible: true, x: 208, y: 293, angle: 0 });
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
