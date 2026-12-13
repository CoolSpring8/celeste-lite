import type Phaser from "phaser";
import type { InputMode } from "../input/keybindings";
import { PixelLayer } from "./PixelLayer";
import { gold, ink, keycap, lettering, paper, star } from "./lettering";

// Allow the last lights to come on in the hall before adding any text.
export const COMPLETION_DELAY = 2.8;

export class CompletionView {
  private layer: PixelLayer;

  private mode?: InputMode;

  constructor(scene: Phaser.Scene) {
    this.layer = new PixelLayer(scene, "summit-complete", 19);
  }

  private paint(mode: InputMode) {
    this.mode = mode;
    const p = this.layer.brush;
    p.c.clearRect(0, 0, 320, 180);
    // Keep the horizon, the character and the lamp entirely unobscured.
    for (let y = 140; y < 180; y++) {
      p.alpha(Math.min(0.88, (y - 140) / 12), () => p.r(0, y, 320, 1, ink));
    }
    lettering(p, "Climb complete", 160, 147, paper, { bold: true, spacing: 2, shadow: ink });
    star(p, 92, 150, gold, 3);
    star(p, 228, 150, gold, 3);
    if (mode === "touch") {
      keycap(p, 74, 161, "Start climb");
      keycap(p, 194, 161, "Title");
    } else {
      const controller = mode === "controller";
      keycap(p, 78, 161, controller ? "A" : "C");
      lettering(p, "Start climb", 96, 164, gold, { align: "left" });
      keycap(p, controller ? 192 : 184, 161, controller ? "B" : "Esc");
      lettering(p, "Title", 210, 164, paper, { align: "left" });
    }
    this.layer.refresh();
  }

  show(elapsed: number, mode: InputMode) {
    if (mode !== this.mode) this.paint(mode);
    this.layer.image.setAlpha(Math.min(1, (elapsed - COMPLETION_DELAY) * 3));
  }

  destroy() {
    this.layer.destroy();
  }
}
