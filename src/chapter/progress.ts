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

export class TrailMenu {
  readonly choices = [
    { action: "start", label: "Start Climb" },
    { action: "select", label: "Select Room" },
    { action: "practice", label: "Practice" },
  ] as const;
  selection = 0;
  pickingRoom = false;
  room: number;

  constructor(readonly progress: ChapterProgress) {
    this.room = progress.furthest;
  }

  move(direction: number) {
    if (this.pickingRoom) this.selectRoom(direction);
    else this.selection = (this.selection + direction + this.choices.length) % this.choices.length;
  }

  selectRoom(direction: number) {
    if (!this.pickingRoom) return;
    this.room = Math.max(0, Math.min(this.progress.furthest, this.room + direction));
  }

  confirm() {
    if (this.pickingRoom) return { checkpoint: STATION_ROOMS[this.room].id };
    const { action } = this.choices[this.selection];
    if (action === "select") {
      this.room = this.progress.furthest;
      this.pickingRoom = true;
      return null;
    }
    return { practice: action === "practice" };
  }

  cancel() {
    this.pickingRoom = false;
  }
}
