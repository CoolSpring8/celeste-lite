import { WORLD } from "../constants";
import { buildLevelFromBlueprints, type LevelRoomBlueprint } from "../level";

// Room coordinates are in 8 px cells. An omitted block height extends down to
// the floor. Spikes occupy the empty cell next to their supporting surface.
type Block = [x: number, y: number, width: number, height?: number];
type Span = [x: number, y: number, width: number];
type Spikes = [x: number, y: number, count: number, direction?: "^" | "v" | "<" | ">"];
type Crystal = [x: number, y: number, charges: 1 | 2];

export interface StationRoom {
  id: string;
  title: string;
  area: string;
  setting: "hall" | "works" | "glass" | "bridge" | "pines" | "upper" | "ice" | "summit";
  width: number;
  height: number;
  spawn: [column: number, floor: number];
  blocks: Block[];
  spans?: Span[];
  spikes?: Spikes[];
  crystals?: Crystal[];
  // An ascent has a clear shaft into the one-way floor in the room above.
  shaft?: [column: number, width: number];
}

export const STATION_ROOMS: readonly StationRoom[] = [
  {
    id: "departure", title: "Departure Hall", area: "Departure Hall", setting: "hall",
    width: 40, height: 23, spawn: [5, 18],
    blocks: [[0,18,13], [13,21,6], [19,16,8], [27,19,6], [33,14,7],
      [0,0,8,2], [0,2,2,7], [37,0,3,4]],
    spans: [[27,16,4]],
    spikes: [[13,20,6]],
  },
  {
    id: "dynamo", title: "The Dynamo", area: "The Machinery", setting: "works",
    width: 44, height: 23, spawn: [3, 14],
    blocks: [[0,14,9], [9,21,8], [17,9,6], [23,20,12], [35,17,9],
      [0,0,10,3], [10,0,4,5], [14,0,30,2], [30,2,4,4]],
    spans: [[26,13,5]],
    spikes: [[9,20,8], [23,19,12]],
  },
  {
    id: "weights", title: "Counterweights", area: "The Machinery", setting: "works",
    width: 50, height: 23, spawn: [4,17],
    blocks: [[0,17,9], [9,22,32], [14,14,5,8], [25,9,4,7], [35,13,3,9], [41,17,9],
      [0,0,50,2], [19,2,3,4], [42,2,8,6]],
    spans: [[21,19,5], [29,18,5]],
    spikes: [[9,21,5], [19,21,16], [38,21,3], [19,6,3,"v"]],
    crystals: [[31,8,1]],
  },
  {
    id: "winding", title: "Winding Shaft", area: "The Machinery", setting: "works",
    width: 40, height: 33, spawn: [4,27], shaft: [18,8],
    blocks: [[0,27,11], [11,31,21], [32,18,8], [15,22,5,9], [27,17,5,4],
      [7,12,7,4], [0,0,18,2], [26,0,14,2], [36,2,4,9]],
    spans: [[19,14,5], [12,8,6], [18,5,7]],
    spikes: [[11,30,4], [20,30,12], [32,17,5]],
    crystals: [[23,18,1]],
  },
  {
    id: "charts", title: "Chart Room", area: "Lower Observatory", setting: "glass",
    width: 45, height: 32, spawn: [21,30],
    blocks: [[0,3,6,27], [6,23,7], [26,16,4], [37,23,8],
      [0,0,45,3], [33,3,4,8], [41,3,4,11]],
    spans: [[15,19,4], [11,14,4], [32,20,3]],
    spikes: [[30,29,7], [33,11,4,"v"]],
    crystals: [[21,14,1]],
  },
  {
    id: "meridian", title: "Meridian", area: "Lower Observatory", setting: "glass",
    width: 49, height: 23, spawn: [4,14],
    blocks: [[0,14,10], [10,22,30], [22,16,4,6], [31,11,3,3], [40,13,9],
      [0,0,49,2], [14,2,5,4], [36,2,3,3]],
    spikes: [[10,21,12], [26,21,14], [14,6,5,"v"]],
    crystals: [[16,12,1], [36,9,1]],
  },
  {
    id: "viaduct", title: "Broken Viaduct", area: "Broken Viaduct", setting: "bridge",
    width: 40, height: 23, spawn: [3,13],
    blocks: [[0,13,10], [22,16,4], [29,11,11], [10,22,12], [26,22,3]],
    spans: [[13,18,6]],
    spikes: [[10,21,12], [26,21,3]],
  },
  {
    id: "telegraph", title: "Telegraph Cut", area: "Broken Viaduct", setting: "bridge",
    width: 54, height: 24, spawn: [4,12],
    blocks: [[0,12,9], [9,23,37], [14,16,4,7], [28,11,4,12], [40,9,3,6], [46,19,8]],
    spans: [[21,19,4], [36,17,4]],
    spikes: [[9,22,5], [18,22,10], [32,22,14], [41,8,2]],
    crystals: [[23,11,1], [35,11,1]],
  },
  {
    id: "grove", title: "Fir Hollow", area: "Pine Ridge", setting: "pines",
    width: 40, height: 34, spawn: [4,29], shaft: [16,9],
    blocks: [[0,29,9], [9,33,22], [31,25,9], [13,24,5,9], [24,20,3,7], [31,13,5,5],
      [9,9,5,6], [0,0,16,2], [25,0,15,2], [0,2,4,14]],
    spans: [[20,13,5], [16,6,6]],
    spikes: [[9,32,4], [18,32,13], [31,24,5], [31,12,2]],
    crystals: [[17,15,1], [28,10,1]],
  },
  {
    id: "canopy", title: "Above the Pines", area: "Pine Ridge", setting: "pines",
    width: 46, height: 24, spawn: [20,22],
    blocks: [[0,14,8], [9,18,4], [16,11,5,3], [35,17,4], [39,13,7]],
    spans: [[25,18,5], [28,10,4]],
    spikes: [[30,21,5], [35,16,2]],
    crystals: [[33,12,1]],
  },
  {
    id: "gorge", title: "Echo Gorge", area: "Pine Ridge", setting: "pines",
    width: 48, height: 30, spawn: [4,19],
    blocks: [[0,19,8], [8,29,31], [18,11,4,11], [27,21,4,8], [39,15,9],
      [37,4,5,3], [18,8,4,3]],
    spans: [[12,25,5], [32,23,4]],
    spikes: [[8,28,19], [31,28,8], [18,7,4], [37,7,5,"v"]],
    crystals: [[22,24,1], [35,17,1]],
  },
  {
    id: "drain", title: "Spillway", area: "Upper Station", setting: "upper",
    width: 52, height: 24, spawn: [4,9],
    blocks: [[0,9,8], [8,23,34], [13,14,4,9], [23,18,5,5], [37,12,3,11],
      [42,18,10], [0,0,52,2], [17,2,6,8], [30,2,3,6], [46,2,6,10]],
    spans: [[30,19,4]],
    spikes: [[8,22,5], [17,22,6], [28,22,9], [40,22,2], [17,10,5,"v"], [30,8,3,"v"]],
    crystals: [[34,14,1]],
  },
  {
    id: "cables", title: "Cable Loft", area: "Upper Station", setting: "upper",
    width: 40, height: 35, spawn: [4,29], shaft: [13,9],
    blocks: [[0,29,10], [10,34,21], [31,19,9], [15,25,4,9], [24,16,3,9],
      [7,14,6,3], [2,9,4,5], [0,0,13,2], [22,0,18,2], [33,2,7,10]],
    spans: [[14,19,5], [22,11,6], [13,5,6]],
    spikes: [[10,33,5], [19,33,12], [31,18,4], [7,13,3], [23,18,4,"<"]],
    crystals: [[20,14,1], [17,8,1]],
  },
  {
    id: "lens", title: "The Great Lens", area: "Upper Station", setting: "glass",
    width: 53, height: 32, spawn: [17,30],
    blocks: [[0,0,53,2], [0,14,6], [7,23,4], [22,23,5], [43,17,10],
      [30,2,4,8], [47,2,6,5], [35,24,3,6]],
    spans: [[13,17,4], [38,21,3]],
    spikes: [[27,29,8], [38,29,5], [30,10,4,"v"], [35,23,3]],
    crystals: [[32,19,2]],
  },
  {
    id: "rime", title: "Rime Crossing", area: "Last Ascent", setting: "ice",
    width: 56, height: 24, spawn: [4,9],
    blocks: [[0,9,8], [8,23,39], [20,18,4,5], [36,13,3,10], [47,17,9]],
    spans: [[12,14,3], [28,18,3]],
    spikes: [[8,22,12], [24,22,12], [39,22,8], [20,17,2]],
    crystals: [[17,11,1], [30,10,2], [42,11,1]],
  },
  {
    id: "saddle", title: "The Saddle", area: "Last Ascent", setting: "ice",
    width: 48, height: 26, spawn: [3,19],
    blocks: [[0,19,8], [8,25,32], [18,14,5,11], [26,7,3,8], [40,13,8]],
    spans: [[12,21,4], [27,20,8], [34,14,4]],
    spikes: [[8,24,10], [23,24,17], [26,6,3], [25,7,4,"<"], [18,13,2]],
    crystals: [[13,13,1], [33,11,2]],
  },
  {
    id: "spire", title: "Needle Pass", area: "Last Ascent", setting: "ice",
    width: 40, height: 38, spawn: [4,25], shaft: [19,8],
    blocks: [[0,25,9], [9,37,23], [32,28,8], [15,29,4,8], [25,23,4,5],
      [10,14,3,7], [31,15,5,3], [0,0,19,2], [27,0,13,2], [0,2,4,12], [35,2,5,7]],
    spans: [[16,18,7], [19,6,8]],
    spikes: [[9,36,6], [19,36,13], [32,27,4], [9,15,4,"<"], [25,22,2], [31,14,2]],
    crystals: [[21,24,1], [23,12,2], [15,9,1]],
  },
  {
    id: "lantern-walk", title: "Lantern Walk", area: "Summit Lantern", setting: "ice",
    width: 45, height: 26, spawn: [23,24],
    blocks: [[0,15,8], [8,20,5], [13,22,3], [37,22,8]],
    spans: [[16,19,6], [7,11,5]],
  },
  {
    id: "beacon", title: "Summit Lantern", area: "Summit Lantern", setting: "summit",
    width: 40, height: 23, spawn: [3,19],
    blocks: [[0,19,7], [7,18,4], [11,17,29]],
  },
];

export const SUMMIT = STATION_ROOMS[STATION_ROOMS.length - 1];
export const LANTERN_X = 202;

function roomRows(room: StationRoom, previous?: StationRoom): string[] {
  const { height, width, spawn, shaft } = room;
  const rows = Array.from({ length: height }, () => Array<string>(width).fill("."));
  const fill = (x: number, y: number, w: number, h: number, tile: string) => {
    for (let j = y; j < y + h; j++) rows[j].fill(tile, x, x + w);
  };
  for (const [x,y,w,h] of room.blocks) fill(x, y, w, h ?? height-y, "X");
  // End stops and door lintels leave a generous, matching passage on both sides.
  if (!previous || previous.shaft) fill(0, 0, 1, height, "X");
  else fill(0, 0, 1, Math.max(1, spawn[1]-8), "X");
  if (shaft || room === SUMMIT) fill(width-1, 0, 1, height, "X");
  else {
    let floor = height;
    while (floor > 0 && rows[floor-1][width-1] === "X") floor--;
    fill(width-1, 0, 1, Math.max(1, floor-8), "X");
  }
  if (previous?.shaft) {
    const [x,w] = previous.shaft;
    fill(0, height-2, width, 2, "X");
    fill(x, height-2, w, 2, ".");
    fill(x, height-2, w, 1, "=");
  }
  for (const [x,y,w] of room.spans ?? []) fill(x, y, w, 1, "=");
  for (const [x,y,n,dir = "^"] of room.spikes ?? []) {
    const vertical = dir === ">" || dir === "<";
    fill(x, y, vertical ? 1 : n, vertical ? n : 1, dir);
  }
  for (const [x,y,charges] of room.crystals ?? []) rows[y][x] = String(charges);
  rows[spawn[1]-1][spawn[0]] = "S";
  return rows.map(row => row.join(""));
}

// Floors in adjacent rooms line up at their shared edge. Each new flight
// begins directly above its shaft, so camera pans and re-entry stay physical.
export function chapterBlueprints(): LevelRoomBlueprint[] {
  let x = 0;
  let floor = STATION_ROOMS.reduce((n, room) => n + (room.shaft ? room.height : 0), 0)
    + Math.max(...STATION_ROOMS.map(room => room.height));
  return STATION_ROOMS.map((room, i) => {
    const previous = STATION_ROOMS[i-1];
    if (previous?.shaft) floor -= previous.height;
    else if (previous) x += previous.width;
    const bounds = {
      x: x * WORLD.tile, y: (floor - room.height) * WORLD.tile,
      w: room.width * WORLD.tile, h: room.height * WORLD.tile,
    };
    return { id: room.id, bounds, rows: roomRows(room, previous) };
  });
}

export function buildChapter() {
  return buildLevelFromBlueprints(chapterBlueprints());
}
