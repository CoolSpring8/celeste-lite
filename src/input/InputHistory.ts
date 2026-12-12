import type { InputState } from "../player/types";

type HeldInput = Pick<InputState, "x" | "y" | "jump" | "dash" | "grab" | "crouchDash">;
export type InputHistoryRow = HeldInput & { frames: number };

export class InputHistory {
  private readonly entries: InputHistoryRow[] = [];

  constructor(private readonly capacity: number) {}

  get rows(): readonly InputHistoryRow[] {
    return this.entries;
  }

  record({ x, y, jump, dash, grab, crouchDash }: HeldInput): void {
    const head = this.entries[0];
    if (
      head &&
      head.x === x &&
      head.y === y &&
      head.jump === jump &&
      head.dash === dash &&
      head.grab === grab &&
      head.crouchDash === crouchDash
    ) {
      head.frames++;
      return;
    }

    this.entries.unshift({ x, y, jump, dash, grab, crouchDash, frames: 1 });
    if (this.entries.length > this.capacity) {
      this.entries.pop();
    }
  }
}
