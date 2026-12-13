import { describe, expect, test } from "bun:test";
import { createCameraScene, keyDown, runFrames } from "../support/game-scene.ts";

describe("Room entry during the camera pan", () => {
  // Openings in the shipped rooms at X = 440 and Y = 240.
  const crossings = [
    { direction: "right", start: [436, 320], exit: [437, 320], target: [444, 320] },
    { direction: "left", start: [444, 320], exit: [443, 320], target: [435, 320] },
    { direction: "up", start: [516, 246], exit: [516, 245], target: [516, 235] },
    { direction: "down", start: [516, 239], exit: [516, 241], target: [516, 252] },
  ] as const;

  for (const { direction, start, exit, target } of crossings) {
    test(`${direction} uses the correct exit edge and moves one pixel per tick into the room`, async () => {
      const scene = await createCameraScene(start[0], start[1]);
      const player = scene.player;
      const position = scene.world.cameraController;
      const from = [position.x, position.y];
      if (direction === "down") player.y = 240;
      expect(scene.tryStartRoomTransition(player.getSnapshot())).toBeFalse();
      [player.x, player.y] = exit;
      player.dashesLeft = 0;
      expect(scene.tryStartRoomTransition(player.getSnapshot())).toBeTrue();
      expect(scene.roomTransition?.direction).toBe(direction);
      const dx = target[0] - exit[0];
      const dy = target[1] - exit[1];
      const steps = Math.max(Math.abs(dx), Math.abs(dy));
      for (let tick = 1; tick <= steps; tick++) {
        runFrames(scene, 1);
        expect([player.x, player.y]).toEqual([
          exit[0] + Math.sign(dx) * tick,
          exit[1] + Math.sign(dy) * tick,
        ]);
        if (tick === 1) expect([position.x, position.y]).toEqual(from);
      }
      runFrames(scene, 39 - steps);
      expect([player.x, player.y]).toEqual([...target]);
      expect(player.dashesLeft).toBe(0);
      runFrames(scene, 1);
      expect(scene.roomTransition).toBeNull();
      expect(player.dashesLeft).toBe(1);
      expect(scene.tryStartRoomTransition(player.getSnapshot())).toBeFalse();
    });
  }

  test("the destination camera uses the entry feet and translated hitbox for killboxes", async () => {
    const scene = await createCameraScene(437, 320);
    scene.setCameraOffset(180, 50);
    scene.setCameraKillboxes([{ x: 446, y: 432, w: 8, h: 8 }]);
    expect(scene.tryStartRoomTransition(scene.player.getSnapshot())).toBeTrue();
    const transition = scene.roomTransition!;
    // The exit hitbox ends at 441. The entry hitbox reaches 448.
    expect([transition.toScrollX, transition.toScrollY]).toEqual([464, 252]);
    expect(scene.player.x).toBe(437);
    runFrames(scene, 40);
    expect(scene.player.x).toBe(444);
    expect([scene.cameras.main.scrollX, scene.cameras.main.scrollY]).toEqual([464, 252]);
  });

  test("entry carries the hair with the player and rounds velocity on arrival", async () => {
    const scene = await createCameraScene(437, 320);
    const { PlayerView } = await import("../../src/view/PlayerView.ts");
    const points = [{ x: 436, y: 312 }, { x: 433.5, y: 313 }];
    scene.playerView.moveHairBy = PlayerView.prototype.moveHairBy.bind({ hairPoints: points });
    scene.player.vx = 169.75;
    scene.player.vy = -30.5;
    expect(scene.tryStartRoomTransition(scene.player.getSnapshot())).toBeTrue();
    runFrames(scene, 6);
    expect([scene.player.vx, scene.player.vy]).toEqual([169.75, -30.5]);
    runFrames(scene, 1);
    expect([scene.player.vx, scene.player.vy]).toEqual([170, -30]);
    expect(points).toEqual([{ x: 443, y: 312 }, { x: 440.5, y: 313 }]);
    expect(scene.roomTransition).not.toBeNull();
  });

  test("a solid four pixels below the player blocks a downward transition", async () => {
    const scene = await createCameraScene(516, 239);
    scene.world.solidTiles.grid.setCell(64, 31, true); // floor at Y = 248
    scene.player.y = 245;
    const { left, top, hitboxW, hitboxH } = scene.player.getSnapshot();
    expect(scene.world.collideSolidAt(left, top + 3, hitboxW, hitboxH)).toBeFalse();
    expect(scene.tryStartRoomTransition(scene.player.getSnapshot())).toBeFalse();
    expect(scene.roomTransition).toBeNull();
    scene.world.solidTiles.grid.setCell(64, 31, false);
    expect(scene.tryStartRoomTransition(scene.player.getSnapshot())).toBeTrue();
  });

  test("a side dash keeps its motion and attack through the pan without ticking gameplay", async () => {
    const scene = await createCameraScene(432, 320);
    scene.onKeyDown(keyDown("ArrowRight"));
    scene.onKeyDown(keyDown("KeyK"));
    runFrames(scene, 6);
    expect(scene.roomTransition?.direction).toBe("right");
    const player = scene.player;
    expect(player.state).toBe("dash");
    const speed = player.vx;
    const attack = player.dashAttackTimer;
    expect(attack).toBeGreaterThan(0);
    runFrames(scene, 40);
    expect(scene.roomTransition).toBeNull();
    expect(player.x).toBe(444);
    expect(player.state).toBe("dash");
    expect(player.vx).toBe(speed);
    expect(player.dashAttackTimer).toBe(attack);
    runFrames(scene, 1);
    expect(player.x).toBeGreaterThan(444);
    expect(player.dashAttackTimer).toBeLessThan(attack);
  });

  test("vertical entry sets the rise or cancels upward motion before the first pan tick", async () => {
    const scene = await createCameraScene(516, 245);
    const player = scene.player;
    player.vx = 90;
    expect(scene.tryStartRoomTransition(player.getSnapshot())).toBeTrue();
    expect([player.vx, player.vy]).toEqual([0, -105]);
    runFrames(scene, 40);
    expect(player.vy).toBe(-105);
    player.y = 241;
    expect(scene.tryStartRoomTransition(player.getSnapshot())).toBeTrue();
    expect(player.vy).toBe(0);
  });

  test("an overshoot already inside the next room never pulls the player backwards", async () => {
    const scene = await createCameraScene(436, 320);
    scene.player.x = 450;
    expect(scene.tryStartRoomTransition(scene.player.getSnapshot())).toBeTrue();
    runFrames(scene, 40);
    expect(scene.player.x).toBe(450);
  });
});
