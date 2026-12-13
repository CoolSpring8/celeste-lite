import { expect, test } from "bun:test";
import { ChapterProgress, TrailMenu } from "../../src/chapter/progress.ts";
import { buildChapter, STATION_ROOMS, SUMMIT } from "../../src/chapter/rooms.ts";
import { DEFAULT_KEY_BINDINGS } from "../../src/input/keybindings.ts";
import { Player } from "../../src/player/Player.ts";
import { ControlGuide, guideKeys } from "../../src/view/ControlGuide.ts";
import { measure } from "../../src/view/lettering.ts";
import { createSceneHarness, createTitleHarness, keyDown, keyUp, runFrames } from "../support/game-scene.ts";

const fixedChoices = ["Start Climb", "Select Room", "Practice"];

test("one physical key press in a replayed Phaser queue cannot skip a screen", async () => {
  const progress = new ChapterProgress(null);
  progress.reach("charts");
  const menu = new TrailMenu(progress);
  const starts: string[] = [];
  const title = Object.assign(await createTitleHarness(), {
    menu,
    keys: DEFAULT_KEY_BINDINGS,
    scene: {
      start(_name: string, data: { checkpoint: string }) {
        starts.push(data.checkpoint);
      },
    },
  });
  const down = keyDown("ArrowDown");
  const confirm = keyDown("Enter");
  for (const event of [down, down, confirm, down, confirm]) title.onKeyDown(event);
  expect(starts).toBeEmpty();
  expect(menu.pickingRoom).toBeTrue();
  title.onKeyDown(keyDown("ArrowLeft"));
  title.onKeyDown(keyDown("Enter"));
  expect(starts).toEqual(["winding"]);
});

function openingGuide() {
  const image = {
    alpha: 0,
    visible: false,
    setAlpha(value: number) { this.alpha = value; },
    setVisible(value: boolean) { this.visible = value; },
  };
  const guide = Object.assign(Object.create(ControlGuide.prototype), {
    alpha: 0,
    layer: { image },
  });
  return { guide, image };
}

test("the guide stays translucent in motion and reverses its fade when the player stops", () => {
  const { guide, image } = openingGuide();
  const idle = { inControl: true, vx: 0, vy: 0, state: "normal" };
  const advance = (frames: number, changes = {}) => {
    for (let i = 0; i < frames; i++) guide.step({ ...idle, ...changes }, 1 / 60);
    guide.show(true);
  };
  advance(16, { inControl: false });
  expect(image.visible).toBeFalse();
  for (const movement of [{ vx: 90 }, { vy: -105 }, { state: "dash" }]) {
    advance(60, movement);
    expect(image.visible).toBeTrue();
    expect(image.alpha).toBe(0.25);
    advance(2);
    const partial = image.alpha;
    expect(partial).toBeGreaterThan(0.25);
    advance(1, movement);
    expect(image.alpha).toBeLessThan(partial);
    advance(12);
    expect(image.alpha).toBe(1);
  }
});

test("the guide leaves with Departure Hall and returns after crossing back from the Dynamo", async () => {
  const { guide, image } = openingGuide();
  const level = buildChapter();
  const [hall, dynamo] = level.rooms;
  const { x, y, w } = hall.bounds;
  const scene = Object.assign(await createSceneHarness(), level, {
    guide, guideRoom: hall, currentRoom: hall,
    player: new Player(x + w - 18, y + 112, level.world),
  });
  delete scene.updateRoomTransition;
  runFrames(scene, 20);
  expect(image.alpha).toBe(1);
  for (const [direction, room] of [["ArrowRight", dynamo], ["ArrowLeft", hall]] as const) {
    scene.onKeyDown(keyDown(direction));
    runFrames(scene, 70);
    expect(scene.currentRoom).toBe(room);
    expect(image.visible).toBe(room === hall);
    if (room === hall) expect(image.alpha).toBe(0.25);
    scene.onKeyUp(keyUp(direction));
    runFrames(scene, 28);
    expect(image.alpha).toBe(room === hall ? 1 : 0);
  }
  scene.pauseMenu.isOpen = true;
  scene.renderFrame();
  expect(image.visible).toBeFalse();
  scene.pauseMenu.isOpen = false;
  scene.renderFrame();
  expect(image.visible).toBeTrue();
  expect(image.alpha).toBe(1);
});

test("fresh and damaged saves start at the hall and preserve access to Practice", () => {
  for (const raw of [null, "{", '{"room":"missing","lit":true}']) {
    const menu = new TrailMenu(new ChapterProgress({ getItem: () => raw, setItem() {} }));
    expect(menu.choices.map(({ label }) => label)).toEqual(fixedChoices);
    expect(menu.confirm()).toEqual({ practice: false });
    menu.move(-1);
    expect(menu.confirm()).toEqual({ practice: true });
    menu.move(-1);
    expect(menu.confirm()).toBeNull();
    menu.selectRoom(1);
    expect(menu.confirm()).toEqual({ checkpoint: "departure" });
  }
});

test("only unlocked rooms can be selected, replaying earlier rooms preserves the high point", () => {
  let raw: string | null = null;
  const store = {
    getItem: () => raw,
    setItem(_key: string, value: string) {
      raw = value;
    },
  };
  const climb = new ChapterProgress(store);
  climb.reach("viaduct");
  climb.reach("dynamo");
  climb.reach("foothills");
  const menu = new TrailMenu(new ChapterProgress(store));
  expect(menu.choices.map(({ label }) => label)).toEqual(fixedChoices);
  menu.selectRoom(-1);
  expect(menu.confirm()).toEqual({ practice: false });
  menu.move(1);
  expect(menu.confirm()).toBeNull();
  expect(menu.pickingRoom).toBeTrue();
  menu.selectRoom(1);
  expect(menu.confirm()).toEqual({ checkpoint: "viaduct" });
  menu.selectRoom(-1);
  expect(menu.confirm()).toEqual({ checkpoint: "meridian" });
  menu.cancel();
  expect(menu.pickingRoom).toBeFalse();
  expect(menu.selection).toBe(1);
  expect(menu.confirm()).toBeNull();
  expect(menu.room).toBe(6);
  menu.move(-1);
  expect(menu.room).toBe(5);
  menu.cancel();
  menu.move(-1);
  expect(menu.confirm()).toEqual({ practice: false });
  expect(new ChapterProgress(store).furthest).toBe(6);
  climb.reach(SUMMIT.id);
  expect(new ChapterProgress(store).lit).toBeFalse();
  climb.reach(SUMMIT.id, true);
  const end = new TrailMenu(new ChapterProgress(store));
  expect(end.choices.map(({ label }) => label)).toEqual(fixedChoices);
  expect(end.confirm()).toEqual({ practice: false });
  end.move(1);
  expect(end.confirm()).toBeNull();
  for (let i = STATION_ROOMS.length - 1; i >= 0; i--) {
    const room = STATION_ROOMS[i];
    expect(end.confirm()).toEqual({ checkpoint: room.id });
    expect(measure(room.title, { bold: true, spacing: 2 })).toBeLessThanOrEqual(150);
    end.move(-1);
  }
  expect(end.room).toBe(0);
  expect(end.progress.furthest).toBe(STATION_ROOMS.length - 1);
});

test("a second tab playing earlier rooms cannot erase a lit summit", () => {
  let raw: string | null = null;
  const store = {
    getItem: () => raw,
    setItem(_key: string, value: string) {
      raw = value;
    },
  };
  const first = new ChapterProgress(store);
  const second = new ChapterProgress(store);
  first.reach(SUMMIT.id, true);
  second.reach("charts");
  second.reach(SUMMIT.id);
  expect(second.lit).toBeTrue();
  expect(new ChapterProgress(store).lit).toBeTrue();
});

test("blocked storage still allows progress during the session", () => {
  const blocked = () => {
    throw Error("Storage unavailable");
  };
  const progress = new ChapterProgress({ getItem: blocked, setItem: blocked });
  progress.reach("dynamo");
  const menu = new TrailMenu(progress);
  menu.move(1);
  expect(menu.confirm()).toBeNull();
  expect(menu.confirm()).toEqual({ checkpoint: "dynamo" });
});

test("the in-game guide fits the active bindings into a single readable row", () => {
  const keys = (custom: Partial<typeof DEFAULT_KEY_BINDINGS>) => {
    const controls = guideKeys({ ...DEFAULT_KEY_BINDINGS, ...custom });
    let end = 0;
    for (const { x, width } of controls) {
      expect(x - end).toBeGreaterThanOrEqual(4);
      end = x + width;
    }
    expect(end).toBeLessThanOrEqual(312);
    expect(Math.abs(controls[0].x - (320 - end))).toBeLessThanOrEqual(1);
    return controls.map(({ key }) => key);
  };
  expect(keys({})).toEqual(["↔", "C", "X", "Z", "ESC"]);
  expect(
    keys({
      left: ["KeyA"],
      right: ["KeyD"],
      jump: ["Space"],
      dash: ["ShiftRight"],
      grab: ["ControlLeft"],
    }),
  ).toEqual(["A/D", "SPACE", "RSHF", "LCTL", "ESC"]);
  expect(keys({ jump: [], grab: ["ArrowUp"] })).toEqual(["↔", "-", "X", "↑", "ESC"]);
  keys({
    left: ["ShiftRight"],
    right: ["ShiftLeft"],
    jump: ["NumpadEnter"],
    dash: ["IntlBackslash"],
    grab: ["PageDown"],
    pause: ["Backspace"],
  });
});
