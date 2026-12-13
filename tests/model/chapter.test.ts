import { describe, expect, spyOn, test } from "bun:test";
import {
  buildChapter,
  chapterBlueprints,
  LANTERN_X,
  STATION_ROOMS,
  SUMMIT,
} from "../../src/chapter/rooms.ts";
import { findAdjacentRoom, type LevelRoom } from "../../src/level.ts";
import { Player } from "../../src/player/Player.ts";
import { measure } from "../../src/view/lettering.ts";
import { GrassTuft, HangingLamp, RoomScenery } from "../../src/view/station/scenery.ts";
import { createSceneHarness, keyDown, keyUp, runFrames } from "../support/game-scene.ts";
import { ChapterProgress } from "../../src/chapter/progress.ts";
import { climbFrames, ROOM_ROUTES, routeFrames } from "../support/lantern-route.ts";

const keys = {
  L: "ArrowLeft",
  R: "ArrowRight",
  U: "ArrowUp",
  D: "ArrowDown",
  J: "KeyJ",
  X: "KeyK",
  G: "KeyZ",
};
const station = buildChapter();

async function enterRoom(room: LevelRoom, start = room.checkpoint!) {
  const scene = await createSceneHarness();
  Object.assign(scene, station, {
    currentRoom: room,
    player: new Player(start.x, start.y, station.world),
    spawnX: start.x,
    spawnY: start.y,
    beginSpikeDeathRespawn() {
      throw Error("Hit a spike in " + room.id);
    },
    beginBottomFalloutRespawn() {
      throw Error("Fell in " + room.id);
    },
  });
  delete scene.updateRoomTransition;
  scene.world.resetTransientState();
  return scene;
}

async function walk(room: LevelRoom, instructions: string, start = room.checkpoint!, art?: RoomScenery) {
  const scene = await enterRoom(room, start);
  if (art) {
    scene.station = {
      render() {},
      step(_room: LevelRoom, contact: ReturnType<Player["getSnapshot"]>, dt: number) {
        art.step(contact, dt);
      },
    };
  }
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
    expect(station.rooms.map((room) => room.id)).toEqual(Object.keys(ROOM_ROUTES));
    for (const [i, room] of station.rooms.entries()) {
      const design = STATION_ROOMS[i];
      const { x, y } = room.bounds;
      expect(plans[i].rows).toHaveLength(design.height);
      expect(plans[i].rows.every((row) => row.length === design.width)).toBe(true);
      const supports = { "^": [0, 1], v: [0, -1], "<": [1, 0], ">": [-1, 0] };
      for (const [sx, sy, count, dir = "^"] of design.spikes ?? []) {
        const [dx, dy] = supports[dir];
        for (let offset = 0; offset < count; offset++) {
          const col = sx + Math.abs(dy) * offset;
          const row = sy + Math.abs(dx) * offset;
          expect(plans[i].rows[row][col]).toBe(dir);
          expect(plans[i].rows[row + dy][col + dx]).toBe("X");
        }
      }
      for (const [cx, cy, charges] of design.crystals ?? []) {
        expect(plans[i].rows[cy][cx]).toBe(String(charges));
      }
      expect(room.checkpoint).toEqual({ x: x + design.spawn[0] * 8 + 4, y: y + design.spawn[1] * 8 });
      const p = new Player(room.checkpoint!.x, room.checkpoint!.y, station.world).getSnapshot();
      expect(station.world.probeGround(p.left, p.top, p.hitboxW, p.hitboxH).onGround).toBeTrue();
      if (design === SUMMIT) continue;
      const exit = design.shaft ? "up" : "right";
      expect(findAdjacentRoom(station.rooms, room, exit)?.id).toBe(STATION_ROOMS[i + 1].id);
    }
  });

  for (const [i, { id, shaft }] of STATION_ROOMS.entries()) {
    if (!shaft) continue;
    test(id + " lifts the player onto the full width of the upper deck without input", async () => {
      const [column, width] = shaft;
      const lower = station.rooms[i];
      const upper = station.rooms[i + 1];
      const seam = lower.bounds.y;
      const left = lower.bounds.x + column * 8;
      const right = left + width * 8;
      const deck = seam - 16;
      // Leave room for the whole jump arc, including the standing hitbox at the apex.
      expect(station.world.collideSolidAt(left, deck - 32, right - left, 48)).toBeFalse();
      for (const x of [left + 4, (left + right) / 2, right - 4]) {
        const scene = await enterRoom(lower, { x, y: seam + 6 });
        runFrames(scene, 1);
        expect(scene.roomTransition).toBeNull();
        // One pixel of rise puts the collider's center above the threshold.
        scene.player.vy = -75;
        runFrames(scene, 1);
        expect(scene.roomTransition?.to.id).toBe(upper.id);
        expect(scene.player.getSnapshot()).toMatchObject({ x, y: seam + 5, vx: 0, vy: -105 });
        runFrames(scene, 40);
        expect(scene.player.y).toBe(seam - 5);
        runFrames(scene, 12);
        expect(scene.player.y).toBeLessThan(deck);
        runFrames(scene, 36);
        expect(scene.currentRoom.id).toBe(upper.id);
        expect(scene.player.getSnapshot()).toMatchObject({ x, y: deck, onGround: true });
      }
    });
  }

  test("area and room names fit between the pause menu rails", async () => {
    const scene = await createSceneHarness();
    for (const [i, room] of station.rooms.entries()) {
      scene.currentRoom = room;
      const label = scene.pauseLocation();
      expect(label).toContain(STATION_ROOMS[i].title);
      expect(label).toContain(STATION_ROOMS[i].area);
      expect(measure(label)).toBeLessThanOrEqual(236);
    }
  });

  test("the opening route brushes grass and glass without changing a single player tick", async () => {
    const room = station.rooms[0];
    const { x, y } = room.bounds;
    const tuft = new GrassTuft(x + 56, y + 144, false);
    const lamp = new HangingLamp(x + 130, y + 89, y + 114, true);
    const scenery = new RoomScenery([tuft], [lamp]);
    const step = scenery.step.bind(scenery);
    let sway = 0;
    let bend = 0;
    scenery.step = (body, dt) => {
      step(body, dt);
      sway = Math.max(sway, lamp.x - (x + 130));
      bend = Math.max(bend, tuft.bend);
    };
    const baseline = await walk(room, ROOM_ROUTES[room.id]);
    const live = await walk(room, ROOM_ROUTES[room.id], room.checkpoint, scenery);
    expect(bend).toBeGreaterThan(0.8);
    expect(sway).toBeGreaterThan(5);
    expect(live.frames).toEqual(baseline.frames);
  });

  test("Departure Hall tolerates each jump and dash starting four ticks early or late", async () => {
    const room = station.rooms[0];
    const route = ROOM_ROUTES[room.id].split(" ");
    for (const [i, token] of route.entries()) {
      if (!/[JX]/.test(token)) continue;
      for (let shift = -4; shift <= 4; shift++) {
        if (!shift) continue;
        // Move just the press edge. Release this button and perform all later
        // inputs on their original frames, without correcting for drift.
        const variant = route.slice();
        variant[i - 1] = route[i - 1].replace(/\d+/, (n) => String(Number(n) + shift));
        variant[i] = token.replace(/\d+/, (n) => String(Number(n) - shift));
        const { scene } = await walk(room, variant.join(" "));
        expect(scene.roomTransition?.to.id).toBe(station.rooms[1].id);
      }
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
      expect(scene.roomTransition?.to.id).toBe(station.rooms[i + 1].id);
      runFrames(scene, 40);
      const next = station.rooms[i + 1];
      expect(scene.currentRoom.id).toBe(next.id);
      expect({ x: scene.spawnX, y: scene.spawnY }).toEqual(next.checkpoint);
      const { left, top, hitboxW, hitboxH } = scene.player.getSnapshot();
      expect(scene.world.collideSolidAt(left, top, hitboxW, hitboxH)).toBeFalse();
      runFrames(scene, 48);
      expect(scene.player.onGround).toBeTrue();
    });
  }

  test("walks from the opening reveal to the lit lantern without a retry or repositioning", async () => {
    const scene = await createSceneHarness();
    const level = buildChapter();
    const pickups = spyOn(scene.motion, "collect");
    const progress = new ChapterProgress(null);
    Object.assign(scene, level, {
      player: new Player(level.spawnX, level.spawnY, level.world),
      progress,
      currentRoom: level.rooms[0],
      beginSpikeDeathRespawn() {
        throw Error("Spike in " + scene.currentRoom.id);
      },
      beginBottomFalloutRespawn() {
        throw Error("Fall in " + scene.currentRoom.id);
      },
      renderIntroIris() {},
    });
    scene.playerView.resetDeathRespawn = () => {};
    scene.cameras.main = {
      width: 320,
      height: 180,
      setScroll(x: number, y: number) {
        this.scrollX = x;
        this.scrollY = y;
      },
    };
    delete scene.updateCamera;
    delete scene.projectCamera;
    delete scene.updateRoomTransition;
    scene.spawnInitialPlayer();
    runFrames(scene, 100);
    let previous = "";
    const visits = new Set<string>();
    for (const held of climbFrames()) {
      for (const [button, code] of Object.entries(keys)) {
        if (previous.includes(button) === held.includes(button)) continue;
        if (held.includes(button)) scene.onKeyDown(keyDown(code));
        else scene.onKeyUp(keyUp(code));
      }
      previous = held;
      runFrames(scene, 1);
      visits.add(scene.currentRoom.id);
      if (!scene.roomTransition) {
        const { scrollX, scrollY } = scene.cameras.main;
        const { x, y, w, h } = scene.currentRoom.bounds;
        expect(scrollX >= x - 5 && scrollX + 320 <= x + w + 5).toBeTrue();
        expect(scrollY >= y - 5 && scrollY + 180 <= y + h + 5).toBeTrue();
      }
    }
    expect([...visits]).toEqual(level.rooms.map((room) => room.id));
    expect(pickups).toHaveBeenCalledTimes(9);
    expect(progress.lit).toBeTrue();
    expect(scene.signalTime).toBe(0);
    // A lingering jump or movement press must not immediately start a replay.
    scene.onKeyDown(keyDown("KeyJ"));
    runFrames(scene, 180);
    expect(scene.player.getSnapshot()).toMatchObject({ state: "normal", onGround: true, vx: 0 });
    expect(scene.signalTime).toBeCloseTo(3, 5);
    let restarted = false;
    scene.scene = {
      restart() {
        restarted = true;
      },
    };
    scene.onKeyDown(keyDown("Enter"));
    runFrames(scene, 1);
    expect(restarted).toBeTrue();
  });

  test("both viaduct lines meet at the doorway with the same speed and dash", async () => {
    const room = station.rooms.find((room) => room.id === "viaduct")!;
    const { x, y } = room.bounds;
    for (const [sequence, ticks] of [
      ["R69 RJ20 R15 RJ13 RXU6 R88", 158],
      ["R14 RDX12 RJ17 RXU7 R95", 107],
    ] as const) {
      const { frames } = await walk(room, sequence, { x: x + 32, y: y + 104 });
      expect(frames[ticks]).toMatchObject({
        x: x + 278,
        y: y + 88,
        vx: 90,
        vy: 0,
        onGround: true,
        dashesLeft: 1,
      });
    }
  });
});
