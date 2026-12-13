import { browserStorage, type StorageLike } from "../options";
import { STATION_ROOMS, SUMMIT } from "./rooms";

export const PROGRESS_KEY = "celeste-lite.summit-lantern";

// Save room IDs only. Replays always begin at the authored checkpoint, with
// fresh movement, refill, camera and input state. Practice never writes here.
export class ChapterProgress {
  private index = 0;
  private complete = false;
  constructor(private storage: StorageLike | null = browserStorage()) {
    this.restore();
  }

  private restore() {
    try {
      const saved = JSON.parse(this.storage?.getItem(PROGRESS_KEY) ?? "null");
      const i = STATION_ROOMS.findIndex((room) => room.id === saved?.room);
      if (i >= this.index) {
        this.index = i;
        this.complete ||= saved.room === SUMMIT.id && saved.lit === true;
      }
    } catch {
      // A damaged save should not prevent a new game.
    }
  }
  get furthest() {
    return this.index;
  }
  get lit() {
    return this.complete;
  }

  reach(id: string, lit = false) {
    const index = STATION_ROOMS.findIndex((room) => room.id === id);
    if (index < 0 || index < this.index) return;
    // Another tab may have climbed farther since we opened the title.
    this.restore();
    if (index < this.index) return;
    const complete = this.complete || (id === SUMMIT.id && lit);
    if (this.index === index && this.complete === complete) return;
    this.index = index;
    this.complete = complete;
    try {
      this.storage?.setItem(PROGRESS_KEY, JSON.stringify({ room: id, lit: complete }));
    } catch {
      // Keep the in-memory unlocks in browsers with restricted storage.
    }
  }
}

export type TrailAction = "start" | "continue" | "practice";
export class TrailMenu {
  readonly choices: TrailAction[];
  selection = 0;
  room: number;

  constructor(readonly progress: ChapterProgress) {
    this.room = progress.furthest;
    this.choices = progress.lit
      ? ["start", "continue", "practice"]
      : this.room > 0
      ? ["continue", "start", "practice"]
      : ["start", "practice"];
  }
  get action() {
    return this.choices[this.selection];
  }
  move(direction: number) {
    this.selection = (this.selection + direction + this.choices.length) % this.choices.length;
  }
  selectRoom(direction: number) {
    if (this.action !== "continue") return;
    this.room = Math.max(0, Math.min(this.progress.furthest, this.room + direction));
  }
  get start() {
    return {
      practice: this.action === "practice",
      checkpoint: this.action === "continue" ? STATION_ROOMS[this.room].id : undefined,
    };
  }
}
