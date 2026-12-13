import { describe, expect, test } from "bun:test";
import { buildChapter, chapterBlueprints, LANTERN_X, STATION_ROOMS, SUMMIT } from "../../src/chapter/rooms.ts";
import { findAdjacentRoom, type LevelRoom } from "../../src/level.ts";
import { Player } from "../../src/player/Player.ts";
import { createSceneHarness, keyDown, keyUp, runFrames } from "../support/game-scene.ts";
import { ROOM_ROUTES, routeFrames } from "../support/lantern-route.ts";

const keys = { L: "ArrowLeft", R: "ArrowRight", U: "ArrowUp", D: "ArrowDown", J: "KeyJ", X: "KeyK", G: "KeyZ" };
const station = buildChapter();

async function walk(room: LevelRoom, instructions: string, start = room.checkpoint!) {
  const scene = await createSceneHarness();
  Object.assign(scene, station, {
    currentRoom: room,
    player: new Player(start.x, start.y, station.world),
    spawnX: start.x, spawnY: start.y,
    refills: station.world.refills,
    syncRefillViews() {},
    refillEmitter: { pause() {}, resume() {}, setParticleTint() {}, emitParticleAt() {} },
    beginSpikeDeathRespawn() { throw Error("Hit a spike in " + room.id); },
    beginBottomFalloutRespawn() { throw Error("Fell in " + room.id); },
  });
  delete scene.updateRoomTransition;
  scene.world.resetTransientState();
  const frames = [];
  let last = "";
  for (const held of routeFrames("1 " + instructions)) {
    for (const [symbol, key] of Object.entries(keys)) {
      if (held.includes(symbol) === last.includes(symbol)) continue;
      if (held.includes(symbol)) scene.onKeyDown(keyDown(key));
      else scene.onKeyUp(keyUp(key));
    }
    last = held;
    runFrames(scene, 1);
    frames.push(scene.player.getSnapshot());
    if (scene.roomTransition) break;
  }
  for (const [symbol, key] of Object.entries(keys)) {
    if (last.includes(symbol)) scene.onKeyUp(keyUp(key));
  }
  return { scene, frames };
}

describe("The Summit Lantern", () => {
  test("room data is rectangular, with a grounded checkpoint and matching exits", () => {
    const plans = chapterBlueprints();
    expect(station.rooms.map(room => room.id)).toEqual(Object.keys(ROOM_ROUTES));
    for (const [i, room] of station.rooms.entries()) {
      const design = STATION_ROOMS[i];
      const { x, y } = room.bounds;
      expect(plans[i].rows).toHaveLength(design.height);
      expect(plans[i].rows.every(row => row.length === design.width)).toBe(true);
      expect(room.checkpoint).toEqual({ x: x + design.spawn[0]*8 + 4, y: y + design.spawn[1]*8 });
      const p = new Player(room.checkpoint!.x, room.checkpoint!.y, station.world).getSnapshot();
      expect(station.world.probeGround(p.left, p.top, p.hitboxW, p.hitboxH).onGround).toBeTrue();
      if (design === SUMMIT) continue;
      const exit = design.shaft ? "up" : "right";
      expect(findAdjacentRoom(station.rooms, room, exit)?.id).toBe(STATION_ROOMS[i+1].id);
    }
  });

  for (const [i, room] of station.rooms.entries()) {
    test(room.id + " is clearable from a retry with standard controls", async () => {
      const { scene } = await walk(room, ROOM_ROUTES[room.id]);
      if (room.id === SUMMIT.id) {
        expect(scene.player.x - room.bounds.x).toBeGreaterThanOrEqual(LANTERN_X);
        expect(scene.player.onGround).toBeTrue();
        return;
      }
      expect(scene.roomTransition?.to.id).toBe(station.rooms[i+1].id);
      runFrames(scene, 40);
      const next = station.rooms[i+1];
      expect(scene.currentRoom.id).toBe(next.id);
      expect({ x: scene.spawnX, y: scene.spawnY }).toEqual(next.checkpoint);
      const { left, top, hitboxW, hitboxH } = scene.player.getSnapshot();
      expect(scene.world.collideSolidAt(left, top, hitboxW, hitboxH)).toBeFalse();
      runFrames(scene, 48);
      expect(scene.player.onGround).toBeTrue();
    });
  }

  test("both viaduct lines meet at the doorway with the same speed and dash", async () => {
    const room = station.rooms.find(room => room.id === "viaduct")!;
    const { x, y } = room.bounds;
    for (const [sequence, ticks] of [
      ["R69 RJ20 R15 RJ13 RXU6 R88", 158],
      ["R14 RDX12 RJ17 RXU7 R95", 107],
    ] as const) {
      const { frames } = await walk(room, sequence, { x: x + 32, y: y + 104 });
      expect(frames[ticks]).toMatchObject({ x: x + 278, y: y + 88, vx: 90, vy: 0, onGround: true, dashesLeft: 1 });
    }
  });
});
