// Successful inputs from each checkpoint with default assists. Each token
// holds the indicated buttons for N 60 Hz ticks. A bare number releases all.
export const ROOM_ROUTES: Record<string, string> = {
  departure: "R29 RJ13 RX8 R53 RJ22 R45",
  dynamo: "R23 RJ13 RXU7 R180",
  weights: "R27 RJ18 R18 RJ12 RXU6 R20 18 RJ12 RX6 R100",
  winding: "R19 RJ14 RXU6 R38 RJ14 RXU6 R25 12 LJ14 LXU6 L19 23 J12 UX7 43 J14 UX10 35",
  charts: "L7 LJ13 LXU6 LGU41 R9 RJ13 RXU6 R19 23 RJ12 RXU6 R136",
  meridian: "R25 RJ14 RX7 R37 RJ13 RXU7 R14 19 RJ14 RX6 R75",
  viaduct: "R71 RJ20 R15 RJ13 RXU6 R88",
  telegraph: "R20 RJ22 R30 RJ13 RXU7 R37 RJ18 RXU7 R111",
  grove: "R11 RJ13 RXU7 R23 21 RJ13 RXU6 R21 20 LJ12 UX6 L25 19 J13 UX7 42 J14 UX10 35",
  canopy: "R19 RJ15 RXU7 R25 RXU7 R65",
  gorge: "R56 RX12 R8 RXU8 RGU45 R17 RJ14 RXU7 RGU33 R53",
  drain: "R13 RJ6 R48 RX8 R36 RJ14 RXU6 R25 13 RJ20 R100",
  cables: "R9 RJ14 RXU7 R29 17 J12 UX6 44 J13 UX7 22 UX8 56 J14 UX10 34",
  lens: "R7 RJ13 RXU7 R27 RJ13 RX7 R12 RXU8 R15 RX7 R100",
  rime: "R54 RJ14 RX6 R40 RJ13 RXU7 R17 27 RJ13 RX7 R89",
  saddle: "R26 RJ14 RXU7 R9 RX10 43 R23 RX8 R9 21 RJ14 RXU7 R87",
  spire: "R28 RJ13 RX8 R18 6 UX9 46 RJ11 UX9 15 UX8 48 J14 UX8 35",
  "lantern-walk": "R49 RJ16 R80",
  beacon: "R10 RJ23 R100",
};

export function* routeFrames(sequence: string): Generator<string> {
  for (const part of sequence.split(" ")) {
    const match = /^([LRUDJXG]*)(\d+)$/.exec(part);
    if (!match) throw new Error("Invalid input " + part);
    for (let i = 0; i < Number(match[2]); i++) yield match[1];
  }
}

// Entries are physically different from retry points. Reuse the same jumps,
// varying only the initial approach and releasing the controls at each pan.
// Times are fixed, so a late exit cannot silently adjust the following run.
const entrances: Record<string, [approach: number, exit: number]> = {
  departure: [29, 161],
  dynamo: [37, 222],
  weights: [46, 248],
  winding: [38, 298],
  charts: [8, 282],
  meridian: [44, 224],
  viaduct: [85, 200],
  telegraph: [39, 265],
  grove: [30, 301],
  canopy: [20, 126],
  gorge: [75, 245],
  drain: [32, 271],
  cables: [28, 284],
  lens: [8, 171],
  rime: [73, 269],
  saddle: [40, 250],
  spire: [47, 261],
  "lantern-walk": [51, 115],
  beacon: [24, 130],
};

export function* climbFrames(): Generator<string> {
  let first = true;
  for (const [id, [approach, exit]] of Object.entries(entrances)) {
    yield* routeFrames(first ? "1" : "88");
    first = false;
    const sequence = ROOM_ROUTES[id].replace(/\d+/, String(approach));
    let remaining = exit;
    for (const input of routeFrames(sequence)) {
      yield input;
      if (--remaining === 0) break;
    }
    if (remaining > 0) throw Error("Short input trace for " + id);
  }
}
