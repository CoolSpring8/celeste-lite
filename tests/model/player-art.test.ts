import { describe, expect, test } from "bun:test";
import { COLORS, PLAYER_GEOMETRY } from "../../src/constants.ts";
import { playerInk, stanceFor, type PlayerArt } from "../../src/view/playerArt.ts";
import { resolveHairLayout, snapHairChain } from "../../src/view/playerHair.ts";

function art(options: Partial<PlayerArt> = {}) {
  return playerInk({
    pose: "idle",
    stance: "idle",
    facing: 1,
    points: null,
    hair: COLORS.playerOneDash,
    body: COLORS.playerBody,
    scaleX: 1,
    scaleY: 1,
    ghost: false,
    ...options,
  });
}
function pixels(options: Partial<PlayerArt> = {}) {
  const cells = new Map<string, number>();
  for (const { x, y, width, color } of art(options)) {
    expect(x).toBeInteger();
    expect(width).toBeGreaterThan(0);
    expect(y).toBeInteger();
    for (let i = x; i < x + width; i++) {
      const key = i + "," + y;
      expect(cells.has(key)).toBeFalse();
      cells.set(key, color);
    }
  }
  return cells;
}

describe("√11 artwork", () => {
  test("the resting silhouette extends outside the collider and sits on the floor", () => {
    const rows = art();
    const width = Math.max(...rows.map((r) => r.x + r.width)) - Math.min(...rows.map((r) => r.x));
    expect([width, -Math.min(...rows.map((r) => r.y))]).toEqual([12, 13]);
    expect(Math.max(...rows.map((r) => r.y))).toBe(-1);
    expect([PLAYER_GEOMETRY.hitboxW, PLAYER_GEOMETRY.hitboxH]).toEqual([8, 11]);
  });
  for (const pose of ["idle", "duck"] as const) {
    test(pose + " has an identical static and resting chain and mirrors around the feet", () => {
      const forward = pixels({ pose, stance: pose });
      for (const facing of [1, -1] as const) {
        const points = snapHairChain(
          resolveHairLayout({ x: 32, y: 20, facing, isCrouched: pose === "duck", dashesLeft: 1 }),
        );
        const dynamic = pixels({ pose, stance: pose, facing, points });
        expect(dynamic).toEqual(pixels({ pose, stance: pose, facing }));
        for (const [pair, ink] of forward) {
          const [x, y] = pair.split(",").map(Number);
          expect(dynamic.get((facing === 1 ? x : -x - 1) + "," + y)).toBe(ink);
        }
      }
    });
  }
  test("dash color, recovery and exhaustion read through a squash", () => {
    for (const color of [
      COLORS.playerOneDash,
      COLORS.playerNoDash,
      COLORS.playerTwoDash,
      COLORS.playerHairFlash,
    ]) {
      const runs = art({
        scaleX: 0.7,
        scaleY: 1.4,
        hair: color,
        stance: "dash",
        body: COLORS.playerTiredFlash,
      });
      expect(runs.some((r) => r.color === color)).toBeTrue();
      expect(runs.some((r) => r.color === COLORS.playerTiredFlash)).toBeTrue();
    }
  });
  test("each trail pixel is painted once, with no opaque outline", () => {
    const trail = pixels({ stance: "dash", ghost: true, scaleX: 0.85, scaleY: 1.16 });
    expect([...trail.values()]).not.toContain(0x100e21);
  });
  test("poses are a read-only projection of movement", () => {
    const runner = {
      state: "normal",
      onGround: true,
      isCrouched: false,
      isFastFalling: false,
      wallDustDir: 0,
      vx: 90,
      vy: 0,
    } as const;
    expect(stanceFor(runner, 0)).toBe("push");
    expect(stanceFor(runner, 0.17)).toBe("reach");
    expect(stanceFor({ ...runner, vy: -100, onGround: false }, 0)).toBe("rise");
    expect(stanceFor({ ...runner, isCrouched: true, state: "dash" }, 0)).toBe("duck");
    expect(stanceFor({ ...runner, onGround: false, state: "climb" }, 0)).toBe("grip");
    expect(stanceFor({ ...runner, onGround: false, isFastFalling: true }, 0)).toBe("dive");
  });
});
