import { Entity } from "../entities/core/Entity";
import { CollisionWorld } from "../entities/CollisionWorld";
import type { Aabb } from "../entities/types";
import { addFloat, approach, roundToEvenInt, sign, subFloat, type Vec2Like } from "./math";

export abstract class Actor extends Entity {
  protected readonly world: CollisionWorld;

  private remX = 0;
  private remY = 0;

  protected constructor(x: number, y: number, world: CollisionWorld) {
    super(x, y);
    this.world = world;
  }

  protected moveH(amount: number, handleCollision = true): boolean {
    this.remX = addFloat(this.remX, amount);
    const move = roundToEvenInt(this.remX);
    this.remX = subFloat(this.remX, move);
    return this.moveHExact(move, handleCollision);
  }

  protected moveV(amount: number, handleCollision = true): boolean {
    this.remY = addFloat(this.remY, amount);
    const move = roundToEvenInt(this.remY);
    this.remY = subFloat(this.remY, move);
    return this.moveVExact(move, handleCollision);
  }

  protected moveTowards(target: Readonly<Vec2Like>, maxAmount: number): void {
    // MoveTowardsX/Y approach the exact position, including subpixel carry.
    // Transition motion respects tiles without firing gameplay callbacks.
    const x = addFloat(this.x, this.remX);
    const y = addFloat(this.y, this.remY);
    this.moveH(subFloat(approach(x, target.x, maxAmount), x), false);
    this.moveV(subFloat(approach(y, target.y, maxAmount), y), false);
  }

  protected moveHExact(move: number, handleCollision = true): boolean {
    while (move !== 0) {
      const step = sign(move);
      const nextX = this.x + step;
      const currentBounds = this.getCollisionBoundsAt(this.x, this.y);
      const nextBounds = this.getCollisionBoundsAt(nextX, this.y);

      if (!this.world.collideAt(nextBounds.x, nextBounds.y, nextBounds.w, nextBounds.h, currentBounds.y, false)) {
        this.x = nextX;
        move -= step;
        continue;
      }

      // A correction in the callback replaces the rest of this axis move.
      this.remX = 0;
      if (handleCollision) this.onCollideH(step);
      return true;
    }

    return false;
  }

  protected moveVExact(move: number, handleCollision = true): boolean {
    while (move !== 0) {
      const step = sign(move);
      const nextY = this.y + step;
      const currentBounds = this.getCollisionBoundsAt(this.x, this.y);
      const nextBounds = this.getCollisionBoundsAt(this.x, nextY);

      if (
        !this.world.collideAt(
          nextBounds.x,
          nextBounds.y,
          nextBounds.w,
          nextBounds.h,
          currentBounds.y,
          step > 0,
        )
      ) {
        this.y = nextY;
        move -= step;
        continue;
      }

      this.remY = 0;
      if (handleCollision) this.onCollideV(step);
      return true;
    }

    return false;
  }

  protected clearMovementRemainders(): void {
    this.remX = 0;
    this.remY = 0;
  }

  protected clearVerticalRemainder(): void {
    this.remY = 0;
  }

  protected onCollideH(_step: number): void {
  }

  protected onCollideV(_step: number): void {
  }

  protected getCollisionBoundsAt(x: number, y: number): Aabb {
    const collider = this.collider;
    if (collider === null) {
      throw new Error("Actor movement requires an attached collider");
    }

    return {
      x: x + collider.left,
      y: y + collider.top,
      w: collider.width,
      h: collider.height,
    };
  }
}
