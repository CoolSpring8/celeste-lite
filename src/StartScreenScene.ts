import Phaser from "phaser";
import { ChapterProgress, TrailMenu } from "./chapter/progress";
import type { KeyBindings } from "./input/keybindings";
import { listenForTaps, prefersTouch } from "./input/touch";
import { loadGameOptions } from "./options";
import { PixelLayer } from "./view/PixelLayer";
import { paintTitle, paintTitleFrame, titleTap } from "./view/titleArt";

export class StartScreenScene extends Phaser.Scene {
  private menu!: TrailMenu;
  private keys!: KeyBindings;
  private layer!: PixelLayer;
  private base?: ReturnType<typeof paintTitle>;
  private readonly seen = new WeakSet<KeyboardEvent>();
  private started = false;
  private touch = false;
  private lastFrame = -1;

  constructor() {
    super("StartScreenScene");
  }

  create(data?: { progress?: ChapterProgress; keys?: KeyBindings; touch?: boolean }): void {
    this.menu = new TrailMenu(data?.progress ?? new ChapterProgress());
    this.keys = data?.keys ?? loadGameOptions().keyboardBindings;
    this.layer = new PixelLayer(this, "lantern-title", 1);
    this.base = paintTitle();
    this.started = false;
    this.touch = data?.touch ?? prefersTouch();
    const stopTaps = listenForTaps(this.game.canvas, this.touch, (x, y) => {
      if (this.started) return;
      this.touch = true;
      if (titleTap(this.menu, x, y)) this.confirm();
      this.lastFrame = -1;
    });
    this.lastFrame = -1;
    this.update(0);
    this.input.keyboard?.on("keydown", this.onKeyDown, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopTaps();
      this.input.keyboard?.off("keydown", this.onKeyDown, this);
      this.layer.destroy();
      this.base = undefined;
    });
  }

  update(time: number): void {
    // The static painting is cached. Snow, the flag and the lamp redraw at 20 Hz.
    const frame = Math.floor(time / 50);
    if (!this.base || this.lastFrame === frame) return;
    this.lastFrame = frame;
    paintTitleFrame(this.layer.brush, this.base, this.menu, frame / 20, this.touch);
    this.layer.refresh();
  }

  private confirm() {
    const start = this.menu.confirm();
    if (!start) return;
    this.started = true;
    this.scene.start("GameScene", { ...start, progress: this.menu.progress, touch: this.touch });
  }

  private onKeyDown(event: KeyboardEvent): void {
    // Phaser can replay earlier events in the same queue when several
    // keys arrive between renders. Each physical press gets one action.
    if (event.repeat || this.started || this.seen.has(event)) return;
    this.seen.add(event);
    const { code } = event;
    this.touch = false;
    if (code === "ArrowUp" || this.keys.up.includes(code)) this.menu.move(-1);
    else if (code === "ArrowDown" || this.keys.down.includes(code)) this.menu.move(1);
    else if (code === "ArrowLeft" || this.keys.left.includes(code)) this.menu.selectRoom(-1);
    else if (code === "ArrowRight" || this.keys.right.includes(code)) this.menu.selectRoom(1);
    else if (
      code === "KeyC" ||
      code === "Enter" ||
      code === "NumpadEnter" ||
      this.keys.confirm.includes(code)
    ) {
      this.confirm();
    } else if (code === "Escape" || this.keys.cancel.includes(code)) this.menu.cancel();
    else return;
    event.preventDefault();
    this.lastFrame = -1;
  }
}
