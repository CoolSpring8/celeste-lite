import { expect, test } from "bun:test";
import { ChapterProgress, TrailMenu } from "../../src/chapter/progress.ts";
import { listenForTaps, stickDirection, TouchInput, type TouchAction } from "../../src/input/touch.ts";
import { DEFAULT_TOUCH_OPTIONS, loadTouchOptions, touchOptionsMenu } from "../../src/input/touchOptions.ts";
import { PauseMenuController } from "../../src/pause/menu.ts";
import { padLayout } from "../../src/view/TouchPad.ts";
import { titleTap } from "../../src/view/titleArt.ts";
import { createSceneHarness } from "../support/game-scene.ts";

test("a fitted canvas maps a single touch tap and ignores mouse, drags, cancellation and shutdown", () => {
  const canvas = Object.assign(new EventTarget(), {
    width: 320, height: 180,
    getBoundingClientRect: () => ({ left: 80, top: 12, width: 640, height: 360 }),
    classList: { toggle() {}, add() {}, remove() {} },
  });
  const taps: number[][] = [];
  const stop = listenForTaps(canvas as unknown as HTMLCanvasElement, false, (x, y) => taps.push([x, y]));
  const send = (type: string, clientX = 260, pointerType = "touch") => {
    canvas.dispatchEvent(Object.assign(new Event(type), {
      pointerId: 1, isPrimary: true, pointerType, clientX, clientY: 234,
    }));
  };
  send("pointerdown", 260, "mouse");
  send("pointerup", 260, "mouse");
  send("pointerdown");
  send("pointercancel");
  send("pointerup");
  send("pointerdown");
  send("pointerup", 301);
  expect(taps).toEqual([]);
  send("pointerdown");
  send("pointerup");
  stop();
  send("pointerdown");
  send("pointerup");
  expect(taps).toEqual([[90, 111]]);
});

test("title taps reach Practice, Back, and only unlocked room previews", () => {
  const progress = new ChapterProgress(null);
  progress.reach("weights");
  const menu = new TrailMenu(progress);
  const tap = (x: number, y: number) => titleTap(menu, x, y) ? menu.confirm() : null;
  expect(tap(90, 111)).toEqual({ practice: false });
  expect(tap(90, 159)).toEqual({ practice: true });
  expect(tap(90, 135)).toBeNull();
  expect(menu.pickingRoom).toBeTrue();
  tap(172, 91);
  expect(tap(215, 157)).toEqual({ checkpoint: "weights" });
  tap(8, 91);
  expect(tap(90, 90)).toEqual({ checkpoint: "dynamo" });
  tap(280, 157);
  expect(menu.pickingRoom).toBeFalse();
});

test("pause taps cycle options, respect arrow limits, save the pad and resume through recovery", async () => {
  const scene = await createSceneHarness();
  scene.pauseMenu = new PauseMenuController();
  scene.player.setAssistOptions = () => {};
  scene.playerView.setDynamicHairEnabled = () => {};
  scene.touchPad = {};
  scene.touchOptions = { ...DEFAULT_TOUCH_OPTIONS };
  scene.openPauseMenu();
  const tap = (x: number, y: number) => {
    scene.onTap(x, y);
    scene.updatePauseInput();
  };
  tap(160, 108);
  expect(scene.pauseMenu.current.title).toBe("OPTIONS");
  tap(160, 81);
  expect(scene.pauseMenu.current.title).toBe("TOUCH CONTROLS");
  tap(204, 45);
  expect(scene.pauseMenu.current.items[0].valueIndex).toBe(0);
  tap(269, 45);
  tap(120, 63);
  expect(scene.touchOptions).toEqual(DEFAULT_TOUCH_OPTIONS);
  tap(160, 164);
  expect(scene.touchOptions).toMatchObject({ grab: "Toggle", crouchDash: "On" });
  tap(160, 164);
  tap(160, 56);
  expect(scene.pauseMenu.isOpen).toBeFalse();
  expect(scene.unpauseRecovery.active).toBeTrue();
});

test("the stick has a neutral center and eight discrete sectors extending beyond its rim", () => {
  expect(stickDirection(0.12, -0.12)).toEqual({ x: 0, y: 0 });
  expect(stickDirection(1, -0.41)).toEqual({ x: 1, y: 0 });
  expect(stickDirection(1, -0.42)).toEqual({ x: 1, y: -1 });
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      for (const radius of [0.25, 1, 3]) {
        expect(stickDirection(x * radius, y * radius)).toEqual({ x, y });
      }
    }
  }
});

function controller(grab: "Hold" | "Toggle" = "Hold") {
  const held = new Set<TouchAction>();
  const pad = new TouchInput((action, down) => {
    if (down) held.add(action);
    else held.delete(action);
  }, { grab });
  return { held, pad };
}

test("a second finger cannot steal the stick or release another finger's button", () => {
  const { held, pad } = controller();
  pad.press(1, "stick");
  pad.aim(1, -0.6, -0.7);
  expect(pad.press(2, "stick")).toBeFalse();
  pad.aim(2, 1, 0);
  pad.release(2);
  pad.press(3, "jump");
  pad.press(4, "jump");
  pad.press(5, "grab");
  pad.slide(4, "dash");
  pad.slide(5, "pause");
  expect(held).toEqual(new Set(["left", "up", "jump", "dash", "grab"]));
  pad.release(3);
  pad.aim(1, 0.9, 0);
  pad.release(4);
  expect(held).toEqual(new Set(["right", "grab"]));
  pad.clear();
  pad.aim(1, 0, 1);
  pad.slide(4, "dash");
  expect(held.size).toBe(0);
  expect(pad.press(2, "stick")).toBeTrue();
});

test("toggle Grab latches on a tap and releases on the next tap or interruption", () => {
  const { held, pad } = controller("Toggle");
  const tap = () => {
    pad.press(7, "grab");
    pad.release(7);
    pad.release(7, true); // lost capture after a normal pointerup
  };
  tap();
  expect(held.has("grab")).toBeTrue();
  tap();
  expect(held.has("grab")).toBeFalse();
  tap();
  pad.clear();
  expect(held.has("grab")).toBeFalse();
});

test("touch settings ignore damaged fields, persist separately and work without storage", () => {
  let raw = '{"grab":"Toggle","height":"Invalid","opacity":0}';
  const storage = {
    getItem: () => raw,
    setItem(key: string, value: string) {
      expect(key).toBe("celeste-lite.touch");
      raw = value;
    },
  };
  const options = loadTouchOptions(storage);
  expect(options).toEqual({ ...DEFAULT_TOUCH_OPTIONS, grab: "Toggle" });
  const menu = new PauseMenuController();
  menu.open(touchOptionsMenu(options, storage));
  menu.moveVertical(1);
  menu.moveHorizontal(1);
  menu.cancel();
  expect(loadTouchOptions(storage)).toEqual({ ...options, crouchDash: "On" });
  const blocked = () => { throw Error("blocked"); };
  const preferences = loadTouchOptions({ getItem: blocked, setItem: blocked });
  expect(preferences).toEqual(DEFAULT_TOUCH_OPTIONS);
  menu.open(touchOptionsMenu(preferences, { getItem: blocked, setItem: blocked }));
  menu.moveHorizontal(1);
  menu.cancel();
  expect(preferences.grab).toBe("Toggle");
});

test("all controls stay reachable and separate on phones and tablets in either hand", () => {
  for (const [width, height] of [[320, 568], [568, 270], [812, 375], [390, 844], [1024, 768]]) {
    for (const stick of ["Left", "Right"] as const) {
      for (const size of ["Small", "Medium", "Large"] as const) {
        for (const lift of ["Low", "Middle", "High"] as const) {
          const layout = padLayout(width, height, {
            ...DEFAULT_TOUCH_OPTIONS, stick, size, height: lift, crouchDash: "On",
          });
          expect(layout.stick.x < layout.jump.x).toBe(stick === "Left");
          const rects = Object.values(layout);
          for (const [i, r] of rects.entries()) {
            expect(r.size).toBeGreaterThanOrEqual(44);
            expect(r.x >= 0 && r.y >= 0 && r.x + r.size <= width && r.y + r.size <= height).toBeTrue();
            for (const b of rects.slice(0, i)) {
              expect(r.x + r.size <= b.x || b.x + b.size <= r.x ||
                r.y + r.size <= b.y || b.y + b.size <= r.y).toBeTrue();
            }
          }
        }
      }
    }
  }
});
