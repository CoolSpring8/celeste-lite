import Phaser from "phaser";
import { ChapterProgress, TrailMenu } from "./chapter/progress";
import type { KeyBindings } from "./input/keybindings";
import { loadGameOptions } from "./options";
import { PixelLayer } from "./view/PixelLayer";
import { paintTitle, paintTitleFrame } from "./view/titleArt";

export class StartScreenScene extends Phaser.Scene {
  private menu!: TrailMenu;
  private keys!: KeyBindings;
  private layer!: PixelLayer;
  private base!: HTMLCanvasElement;
  private started = false;
  private lastFrame = -1;

  constructor() {
    super("StartScreenScene");
  }

  create(data?: { progress?: ChapterProgress; keys?: KeyBindings }): void {
    this.menu = new TrailMenu(data?.progress ?? new ChapterProgress());
    this.keys = data?.keys ?? loadGameOptions().keyboardBindings;
    this.layer = new PixelLayer(this, "lantern-title", 1);
    this.base = paintTitle(this.keys);
    this.started = false;
    this.lastFrame = -1;
    this.update(0);
    this.input.keyboard?.on("keydown", this.onKeyDown, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off("keydown", this.onKeyDown, this);
      this.layer.destroy();
    });
  }

  update(time: number): void {
    // The static painting is cached. Snow, the flag and the lamp redraw at 20 Hz.
    const frame = Math.floor(time / 50);
    if (this.lastFrame === frame) return;
    this.lastFrame = frame;
    paintTitleFrame(this.layer.brush, this.base, this.menu, frame / 20);
    this.layer.refresh();
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.repeat || this.started) return;
    const { code } = event;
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
      this.started = true;
      this.scene.start("GameScene", { ...this.menu.start, progress: this.menu.progress });
    } else return;
    event.preventDefault();
    this.lastFrame = -1;
  }
}
