import { describe, expect, test } from "bun:test";
import { PLAYER_CONFIG, SIMULATION_DT } from "../../src/constants.ts";
import { SQRT11_GLYPHS } from "../../src/view/playerGlyph.ts";
import {
  rasterizeHair,
  resolveHairLayout,
  snapHairChain,
  stepHairChain,
  type HairPoint,
} from "../../src/view/playerHair.ts";

const standing = { x: 100, y: 80, facing: 1, isCrouched: false, dashesLeft: 1 } as const;

function expectConnected(points: HairPoint[], limit: number): void {
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(limit + 1e-6);
  }
}

describe("sqrt(11) player hair", () => {
  test("snap builds the chain from the anchor and segment offset", () => {
    const layout = {
      anchor: { x: -1.5, y: -8.5 },
      segmentOffset: { x: -0.75, y: 1.5 },
      maxDistance: 2,
      followRate: 40,
    };

    expect(snapHairChain(layout, 4)).toEqual([
      { x: -1.5, y: -8.5 },
      { x: -2.25, y: -7 },
      { x: -3, y: -5.5 },
      { x: -3.75, y: -4 },
    ]);
  });

  test("the head stays pinned on the first tick of a turn or pose change", () => {
    let points = snapHairChain(resolveHairLayout(standing));
    for (const pose of [
      { facing: -1, isCrouched: false },
      { facing: -1, isCrouched: true },
      { facing: 1, isCrouched: false },
    ] as const) {
      const layout = resolveHairLayout({ ...standing, ...pose });
      points = stepHairChain(points, layout, SIMULATION_DT);
      expect(points[0]).toEqual(layout.anchor);
      expectConnected(points, layout.maxDistance);
    }
  });

  test("both poses mirror around the player and hang slightly back at rest", () => {
    for (const isCrouched of [false, true]) {
      const right = resolveHairLayout({ ...standing, isCrouched });
      const left = resolveHairLayout({ ...standing, isCrouched, facing: -1 });
      expect(left.anchor.x + right.anchor.x).toBe(2 * standing.x);
      expect(left.anchor.y).toBe(right.anchor.y);
      expect(left.segmentOffset.x).toBe(-right.segmentOffset.x);
      expect(right.segmentOffset.x).toBeLessThan(0);
      expect(right.segmentOffset.y).toBeGreaterThan(0);
    }
  });

  test("a moving head pulls the tail behind it and stopping lets it settle", () => {
    const idle = resolveHairLayout(standing);
    const initial = snapHairChain(idle);
    const moved = resolveHairLayout({ ...standing, x: standing.x + 4 });
    let points = stepHairChain(initial, moved, SIMULATION_DT);

    expect(points[0].x).toBe(initial[0].x + 4);
    expect(points[4].x).toBeLessThan(initial[4].x + 4);
    expectConnected(points, moved.maxDistance);
    for (let i = 0; i < 30; i++) {
      points = stepHairChain(points, moved, SIMULATION_DT);
    }
    expect(points).toEqual(snapHairChain(moved));
  });

  test("running trails the hair back and a forward dash flattens it further", () => {
    function tipOffset(speed: number): HairPoint {
      let points = snapHairChain(resolveHairLayout(standing));
      for (let tick = 1; tick <= 8; tick++) {
        const x = standing.x + Math.round(tick * speed * SIMULATION_DT);
        points = stepHairChain(points, resolveHairLayout({ ...standing, x }), SIMULATION_DT);
      }
      return { x: points[4].x - points[0].x, y: points[4].y - points[0].y };
    }

    const idle = tipOffset(0);
    const run = tipOffset(PLAYER_CONFIG.movement.maxRun);
    const dash = tipOffset(PLAYER_CONFIG.dash.speed);
    expect(run.x).toBeLessThan(idle.x);
    expect(dash.x).toBeLessThan(run.x);
    expect(dash.y).toBeLessThan(run.y);
  });

  test("a fast fall lifts the tail above the head", () => {
    let points = snapHairChain(resolveHairLayout(standing));
    for (let i = 1; i <= 8; i++) {
      const layout = resolveHairLayout({ ...standing, y: standing.y + i * 4 });
      points = stepHairChain(points, layout, SIMULATION_DT);
      expectConnected(points, layout.maxDistance);
    }
    expect(points[4].y).toBeLessThan(points[0].y);
  });

  test("distance is limited from the preceding point even when the rest offset exceeds it", () => {
    const layout = {
      anchor: { x: 0, y: 0 },
      segmentOffset: { x: -1, y: 2 },
      maxDistance: 1.25,
      followRate: 0,
    };
    const next = stepHairChain([{ x: 8, y: 5 }, { x: -7, y: 11 }], layout, SIMULATION_DT, 2);

    expectConnected(next, layout.maxDistance);
    expectConnected(snapHairChain(layout), layout.maxDistance);
  });

  test("ordinary hair hangs down, two dashes lift it into a moving wave", () => {
    const ordinary = resolveHairLayout(standing);
    expect(ordinary.segmentOffset).toEqual({ x: -0.5, y: 2 });
    expect(ordinary.followRate).toBe(64);
    expect(resolveHairLayout({ ...standing, dashesLeft: 0 }, 1)).toEqual(ordinary);

    const two = { ...standing, dashesLeft: 2 };
    const first = resolveHairLayout(two, 0);
    const later = resolveHairLayout(two, 1);
    expect(first.followRate).toBe(90);
    expect(first.segmentOffset).toEqual({ x: -3, y: 0 });
    expect(later.segmentOffset.x).toBeCloseTo(-3 + Math.sin(2) * 0.7);
    expect(later.segmentOffset.y).toBeCloseTo(Math.sin(1));
    expect(resolveHairLayout({ ...two, facing: -1 }).segmentOffset.x).toBe(3);
    expect(snapHairChain(first)[4].y).not.toBe(snapHairChain(later)[4].y);
    expectConnected(snapHairChain(later), later.maxDistance);
  });
});

describe("√ hook pixels", () => {
  test("the resting hook and bangs reproduce the original glyph in both directions", () => {
    for (const pose of ["idle", "duck"] as const) {
      const glyph = SQRT11_GLYPHS[pose];
      const original = new Set<string>();
      glyph.hairRows.forEach((runs, row) => {
        for (const [start, width] of runs) {
          for (let col = start; col < start + width; col++) {
            const pixel = `${col - glyph.width / 2},${row - glyph.height}`;
            original.add(pixel);
          }
        }
      });
      expect(original.size).toBe(pose === "idle" ? 27 : 21);

      for (const facing of [1, -1] as const) {
        for (const [x, y] of [[0, 0], [174, 160], [-28, 100]]) {
          const snapshot = { ...standing, facing, x, y, isCrouched: pose === "duck" };
          const points = snapHairChain(resolveHairLayout(snapshot));
          const pixels = new Set<string>();
          for (const run of rasterizeHair(points, pose, facing)) {
            for (let col = run.left; col <= run.right; col++) {
              pixels.add(`${facing === 1 ? col : -col - 1},${run.y}`);
            }
          }
          expect(pixels).toEqual(original);
        }
      }
    }
  });

  test("a horizontal dash draws a tapered strand with a one-pixel tip", () => {
    const points = Array.from({ length: 5 }, (_, i) => ({ x: -2 * i, y: 0 }));
    const rows = rasterizeHair(points, "idle", 1).sort((a, b) => a.y - b.y || a.left - b.left);
    expect(rows).toEqual([
      { y: -10, left: -8, right: -4 },
      { y: -10, left: -2, right: 3 },
      { y: -9, left: -10, right: 3 },
      { y: -8, left: -8, right: -4 },
      { y: -8, left: -2, right: -2 },
      { y: -7, left: -2, right: -2 },
    ]);
  });

  test("a spent second dash lets the wave settle into a stationary hook", () => {
    const two = { ...standing, dashesLeft: 2 };
    let points = snapHairChain(resolveHairLayout(two));
    const first = rasterizeHair(points, "idle", 1);
    for (let tick = 1; tick <= 60; tick++) {
      points = stepHairChain(points, resolveHairLayout(two, tick * SIMULATION_DT), SIMULATION_DT);
    }
    expect(rasterizeHair(points, "idle", 1)).not.toEqual(first);

    const resting = rasterizeHair(snapHairChain(resolveHairLayout(standing)), "idle", 1);
    for (let tick = 61; tick <= 180; tick++) {
      points = stepHairChain(points, resolveHairLayout(standing, tick * SIMULATION_DT), SIMULATION_DT);
      if (tick >= 90) expect(rasterizeHair(points, "idle", 1)).toEqual(resting);
    }
  });

  test("fully extended diagonals keep a continuous silhouette through squash and stretch", () => {
    const points = Array.from({ length: 5 }, (_, i) => ({ x: -i * Math.SQRT2, y: i * Math.SQRT2 }));
    for (const [sx, sy] of [[0.6, 1.4], [1, 1], [1.6, 0.4]]) {
      const rows = rasterizeHair(points, "idle", 1, sx, sy).sort((a, b) => a.y - b.y);
      expect(rows.length).toBeGreaterThan(3);
      for (let i = 1; i < rows.length; i++) {
        const prev = rows[i - 1];
        const next = rows[i];
        expect(next.y).toBe(prev.y + 1);
        expect(next.left).toBeLessThanOrEqual(prev.right);
        expect(next.right).toBeGreaterThanOrEqual(prev.left);
      }
    }
  });

  test("a dash afterimage uses local coordinates and paints each hook pixel only once", () => {
    const points = snapHairChain(resolveHairLayout({ ...standing, dashesLeft: 2 }, 0.5));
    const runs = rasterizeHair(points, "idle", 1);
    const shifted = points.map((p) => ({ x: p.x + 12, y: p.y - 40 }));
    expect(rasterizeHair(shifted, "idle", 1)).toEqual(runs);
    const pixels = new Set<string>();
    for (const { left, right, y } of runs) {
      for (let x = left; x <= right; x++) {
        expect(pixels.has(`${x},${y}`)).toBeFalse();
        pixels.add(`${x},${y}`);
      }
    }
  });
});
