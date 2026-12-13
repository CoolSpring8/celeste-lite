import { expect, test } from "bun:test";
import { ChapterProgress, TrailMenu } from "../../src/chapter/progress.ts";
import { STATION_ROOMS, SUMMIT } from "../../src/chapter/rooms.ts";
import { DEFAULT_KEY_BINDINGS } from "../../src/input/keybindings.ts";
import { titleControls } from "../../src/view/titleArt.ts";

test("fresh and damaged saves start at the hall and preserve access to Practice", () => {
  for (const raw of [null, "{", '{"room":"missing","lit":true}']) {
    const menu = new TrailMenu(new ChapterProgress({ getItem: () => raw, setItem() {} }));
    expect(menu.choices).toEqual(["start", "practice"]);
    menu.move(-1);
    expect(menu.start.practice).toBeTrue();
    menu.move(1);
    expect(menu.start.checkpoint).toBeUndefined();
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
  expect(menu.action).toBe("continue");
  menu.selectRoom(1);
  expect(menu.start.checkpoint).toBe("viaduct");
  menu.selectRoom(-1);
  expect(menu.start.checkpoint).toBe("meridian");
  menu.move(1);
  expect(menu.start.checkpoint).toBeUndefined();
  expect(new ChapterProgress(store).furthest).toBe(6);
  climb.reach(SUMMIT.id);
  expect(new ChapterProgress(store).lit).toBeFalse();
  climb.reach(SUMMIT.id, true);
  const end = new TrailMenu(new ChapterProgress(store));
  expect(end.choices).toEqual(["start", "continue", "practice"]);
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
  expect(new TrailMenu(progress).start.checkpoint).toBe("dynamo");
});

test("the title fits the active bindings into a single readable row", () => {
  const keys = (custom: Partial<typeof DEFAULT_KEY_BINDINGS>) => {
    const controls = titleControls({ ...DEFAULT_KEY_BINDINGS, ...custom });
    let end = 0;
    for (const { x, width } of controls) {
      expect(x - end).toBeGreaterThanOrEqual(4);
      end = x + width;
    }
    expect(end).toBe(312);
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
