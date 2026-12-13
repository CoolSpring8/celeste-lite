import { describe, expect, test } from "bun:test";
import { createCameraScene, keyDown, runFrames } from "../support/game-scene.ts";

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
