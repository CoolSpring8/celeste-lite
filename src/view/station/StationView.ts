import type Phaser from "phaser";
import { STATION_ROOMS } from "../../chapter/rooms";
import { VIEWPORT } from "../../constants";
import type { EntityWorld } from "../../entities/EntityWorld";
import { tileAt, TILE_SOLID } from "../../grid";
import type { LevelRoom } from "../../level";
import type { LightingSource } from "../../lighting/LightingSystem";
import type { PlayerSnapshot } from "../../player/types";
import { crystal } from "./crystals";
import { paintPass } from "./exteriors";
import { paintObservatory, paintWorks } from "./interiors";
import { paintDepartureHall, paintViaduct } from "./landmarks";
import { paintFlag, paintLookout, paintSignal } from "./lookout";
import { brush, canvas, hash } from "./pixels";
import { HangingLamp, RoomScenery } from "./scenery";
import { studio, type Studio } from "./studio";
import { paintTerrain } from "./terrain";
import { paintForest, paintSky, type Setting } from "./valley";

const KEY = "station-view";
const { width, height } = VIEWPORT;

// Small painted route marks, in the same brass as the window frames. Their
// positions follow the actual opening at the right edge or top of the room.
function trailMark(p: Studio, world: EntityWorld, room: LevelRoom, shaft?: [number, number]) {
  const { r, line, at, c } = p;
  const { x, y, w, h } = room.bounds;
  let floor = h;
  while (floor > 0 && tileAt(world, (x + w) / 8 - 1, (y + floor) / 8 - 1) === TILE_SOLID) floor -= 8;
  const u = shaft ? (shaft[0] + shaft[1] * 0.5) * 8 : w - 20;
  const v = shaft ? 21 : room.id === "viaduct" ? 42 : floor - 19;
  at(u, v, () => {
    if (shaft) c.rotate(-Math.PI / 2);
    r(-7, -5, 14, 10, "#20172b");
    r(-6, -4, 12, 8, "#67383b");
    r(-6, -4, 12, 1, "#b67852");
    r(-4, 0, 8, 1, "#ffca7b");
    line(1, -2, 3, 0, "#ffdb86");
    line(1, 2, 3, 0, "#ffdb86");
  });
}

function paintRoom(world: EntityWorld, room: LevelRoom) {
  const design = STATION_ROOMS.find((d) => d.id === room.id);
  const setting: Setting = design?.setting ?? "pines";
  const { w, h } = room.bounds;
  const layer = () => studio(brush(canvas(w, h).getContext("2d")!));
  const front = layer(),
    ground = layer();
  const outdoors = setting !== "works" && setting !== "upper";
  const sky = outdoors ? layer() : null;
  const forest = outdoors ? layer() : null;
  if (sky && forest) {
    paintSky(sky, room.id, setting);
    paintForest(forest, setting, room.id === "viaduct" || setting === "summit" ? 0 : hash(w, h) * 2);
  }
  let machinery: ReturnType<typeof paintWorks>;
  switch (setting) {
    case "hall":
      paintDepartureHall(front);
      break;
    case "bridge":
      if (room.id === "viaduct") paintViaduct(front);
      else paintPass(front, room.id, setting);
      break;
    case "glass":
      paintObservatory(front, room.id);
      break;
    case "works":
    case "upper":
      machinery = paintWorks(front, room.id);
      break;
    case "summit":
      paintLookout(front);
      break;
    default:
      paintPass(front, room.id, setting);
  }
  if (design && setting !== "summit") trailMark(front, world, room, design.shaft);
  const grass = paintTerrain(ground, world, room, setting);
  const lamps = front.lamps.filter(
    ({ x, y }) =>
      tileAt(world, Math.floor((room.bounds.x + x) / 8), Math.floor((room.bounds.y + y) / 8)) !== TILE_SOLID,
  );
  return {
    room,
    setting,
    lamps,
    scenery: new RoomScenery(
      grass,
      lamps.filter((lamp) => lamp instanceof HangingLamp),
    ),
    machinery,
    sky: sky?.c.canvas,
    forest: forest?.c.canvas,
    front: front.c.canvas,
    ground: ground.c.canvas,
  };
}

type RoomArt = ReturnType<typeof paintRoom>;
function ambience(p: Studio, art: RoomArt, t: number) {
  const { w, h } = art.room.bounds;
  const { alpha, r, dot, glow } = p;
  const snow = art.setting === "ice" || art.setting === "summit";
  const inside = ["hall", "works", "upper", "glass"].includes(art.setting);
  if (art.setting === "summit") paintFlag(p, 232, 8, t);
  for (const { x, y } of art.lamps) {
    glow(x, y, 16, "#ffbb50", 0.09 + 0.04 * Math.sin(t * 2 + x) + 0.016 * Math.cos(t * 5 + y));
  }
  for (let i = 0; i < (snow ? 54 : 32); i++) {
    const f = hash(i, 23);
    const drift = snow ? -t * (5 + 6 * f) : 0;
    const x = (hash(i, 71) * w + Math.sin(i + t * 0.6) * 5 + (drift % w) + 2 * w) % w;
    const y = (hash(i, 15) * h + (((inside ? -1 : 1) * t * (snow ? 9 + f * 13 : 2 + f * 4)) % h) + h) % h;
    const twinkle = (0.72 + 0.28 * Math.sin(t * 2 + i * 0.5)) * (0.15 + 0.49 * f);
    alpha(twinkle, () => dot(x, y, inside ? "#ffcf88" : snow ? "#e3edff" : "#ffe5ad"));
  }
  if (art.room.id === "drain") {
    for (const a of [96, 213, 325])
      for (let i = 0; i < 10; i++) {
        const k = (hash(i, a) * 74 + t * 65) % 74;
        alpha(Math.sin((Math.PI * k) / 74) * 0.3, () =>
          r(a - 24 + hash(i, a, 5) * 48, 106 + k, 1, 3 + hash(i, 68) * 6, "#b1c5e7"),
        );
      }
  }
  if (art.setting === "works" || art.room.id === "cables") {
    for (const a of [45, w - 108])
      for (let i = 0; i < 6; i++) {
        const u = (i / 6 + t * 0.26) % 1;
        const px = a + Math.sin(5 * u) * 8;
        alpha(Math.sin(Math.PI * u) * 0.1, () => r(px, h - 57 - 34 * u, 5 + u * 11, 2, "#efb68d"));
      }
  }
}

// A viewport-sized upload keeps the graphics independent of maximum GPU
// texture size. Only rooms that intersect the camera contribute to a frame.
export class StationPainter {
  private cache = new Map<LevelRoom, RoomArt>();
  readonly lights: LightingSource[] = [];
  private p: Studio;
  constructor(
    private world: EntityWorld,
    private rooms: readonly LevelRoom[],
    ctx: CanvasRenderingContext2D,
  ) {
    this.p = studio(brush(ctx));
  }
  prepare(room: LevelRoom) {
    let art = this.cache.get(room);
    if (!art) {
      art = paintRoom(this.world, room);
      this.cache.set(room, art);
    }
    return art;
  }
  step(room: LevelRoom, player: PlayerSnapshot | undefined, dt: number) {
    const { x, y } = room.bounds;
    const body = player && {
      left: player.left - x,
      right: player.right - x,
      top: player.top - y,
      bottom: player.bottom - y,
      vx: player.vx,
      vy: player.vy,
    };
    this.prepare(room).scenery.step(body, dt);
  }
  resetScenery(room?: LevelRoom) {
    if (room) this.cache.get(room)?.scenery.reset();
    else for (const art of this.cache.values()) art.scenery.reset();
  }
  paint(cx: number, cy: number, time: number, signal = 0) {
    const { c, r, at } = this.p;
    this.lights.length = 0;
    r(0, 0, width, height, "#171424");
    for (const room of this.rooms) {
      const { x, y, w, h } = room.bounds;
      const dx = cx - x,
        dy = cy - y;
      if (dx >= w || dy >= h || dx <= -width || dy <= -height) continue;
      const art = this.prepare(room);
      at(-dx, -dy, () => {
        c.beginPath();
        c.rect(0, 0, w, h);
        c.clip();
        const travelX = Math.max(0, Math.min(dx, w - width)),
          travelY = Math.max(0, Math.min(dy, h - height));
        if (art.sky) c.drawImage(art.sky, Math.round(travelX * 0.84), Math.round(travelY * 0.82));
        if (art.forest) c.drawImage(art.forest, Math.round(travelX * 0.48), Math.round(travelY * 0.52));
        art.machinery?.(this.p, time);
        c.drawImage(art.front, 0, 0);
        if (art.setting === "summit" && signal > 0) paintSignal(this.p, signal);
        art.scenery.draw(this.p);
        ambience(this.p, art, time);
        c.drawImage(art.ground, 0, 0);
      });
      for (const lamp of art.lamps) {
        if (lamp.x < dx - 24 || lamp.x > dx + width + 24 || lamp.y < dy - 24 || lamp.y > dy + height + 24)
          continue;
        this.lights.push({ x: x + lamp.x, y: y + lamp.y, radius: 31, intensity: 0.23, color: 0xffab56 });
      }
    }
    at(-cx, -cy, () => {
      for (const entity of this.world.refills) {
        if (
          Math.abs(entity.x - cx - width / 2) <= width / 2 + 12 &&
          Math.abs(entity.y - cy - height / 2) <= height / 2 + 12
        )
          crystal(this.p, entity, time);
      }
    });
  }
}

export class StationView {
  private texture: Phaser.Textures.CanvasTexture;
  private painter: StationPainter;
  private lastRoom?: LevelRoom;
  private preload?: number;
  private last?: { x: number; y: number; t: number; signal: number };

  constructor(private scene: Phaser.Scene, world: EntityWorld, private rooms: readonly LevelRoom[]) {
    this.texture = scene.textures.createCanvas(KEY, width, height)!;
    this.painter = new StationPainter(world, rooms, this.texture.getContext());
    scene.add.image(0, 0, KEY).setDepth(-5).setOrigin(0).setScrollFactor(0);
  }
  get lights() {
    return this.painter.lights;
  }
  step(room: LevelRoom, player: PlayerSnapshot | undefined, dt: number) {
    this.painter.step(room, player, dt);
  }
  resetScenery() {
    this.painter.resetScenery();
    this.last = undefined;
  }
  render(time: number, room: LevelRoom, signal = 0) {
    if (this.lastRoom !== room) {
      // Finish the outgoing room's motion so returning to a cached room
      // cannot resume a swing left over from an earlier visit.
      if (this.lastRoom) this.painter.resetScenery(this.lastRoom);
      this.lastRoom = room;
      // Paint the next view on a quiet frame so the first pan doesn't have
      // to build several hundred tiles and the landscape at once.
      const next = this.rooms[this.rooms.indexOf(room) + 1];
      window.clearTimeout(this.preload);
      if (next) this.preload = window.setTimeout(() => this.painter.prepare(next), 120);
    }
    const { scrollX: x, scrollY: y } = this.scene.cameras.main;
    const last = this.last;
    if (last && last.x === x && last.y === y && last.t === time && last.signal === signal) return;
    this.painter.paint(x, y, time, signal);
    this.texture.refresh();
    this.last = { x, y, t: time, signal };
  }
  destroy() {
    window.clearTimeout(this.preload);
    this.scene.textures.remove(KEY);
  }
}
