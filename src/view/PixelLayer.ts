import type Phaser from "phaser";
import { VIEWPORT } from "../constants";
import { brush, type Brush } from "./station/pixels";

// Scene-owned surfaces use a single texture update per changed screen.
export class PixelLayer {
  readonly image: Phaser.GameObjects.Image;
  private texture: Phaser.Textures.CanvasTexture;
  readonly brush: Brush;
  constructor(private scene: Phaser.Scene, private key: string, depth: number) {
    this.texture = scene.textures.createCanvas(key, VIEWPORT.width, VIEWPORT.height)!;
    this.brush = brush(this.texture.getContext());
    this.image = scene.add.image(0, 0, key).setDepth(depth).setOrigin(0).setScrollFactor(0);
  }
  refresh() {
    this.texture.refresh();
  }
  destroy() {
    this.image.destroy();
    this.scene.textures.remove(this.key);
  }
}
