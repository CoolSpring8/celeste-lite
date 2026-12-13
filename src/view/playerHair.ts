import type { PlayerSnapshot } from "../player/types";
import { SQRT11_GLYPHS, type Sqrt11Pose } from "./playerGlyph";

export interface HairPoint {
  x: number;
  y: number;
}

export interface HairLayout {
  anchor: HairPoint;
  segmentOffset: HairPoint;
  maxDistance: number;
  followRate: number;
  wavePhase?: number;
}

export type HairSnapshotLike = Pick<PlayerSnapshot, "x" | "y" | "facing" | "isCrouched" | "dashesLeft">;

const DEFAULT_HAIR_NODE_COUNT = 5;

// Attachment points in the two local bang frames.
const HAIR_ANCHORS: Record<Sqrt11Pose, HairPoint> = {
  idle: { x: -1.5, y: -8.5 },
  duck: { x: -1, y: -4.5 },
};

export function resolveHairLayout(snapshot: HairSnapshotLike, time = 0): HairLayout {
  const { x, y, facing, isCrouched, dashesLeft } = snapshot;
  const offset = HAIR_ANCHORS[isCrouched ? "duck" : "idle"];
  const anchor = { x: x + offset.x * facing, y: y + offset.y };
  const maxDistance = isCrouched ? 1.7 : 2;

  // Player.cs, Hair update. The crouch spacing and ripple phase are local
  // to the small glyph. Time advances on simulation ticks, including at rest.
  if (dashesLeft > 1) {
    return {
      anchor,
      segmentOffset: { x: Math.sin(time * 2) * 0.7 - facing * 3, y: Math.sin(time) },
      maxDistance,
      followRate: 90,
      wavePhase: time * 4,
    };
  }

  return {
    anchor,
    segmentOffset: { x: -0.5 * facing, y: isCrouched ? 1 : 2 },
    maxDistance,
    followRate: 64,
  };
}

export function snapHairChain(layout: HairLayout, count = DEFAULT_HAIR_NODE_COUNT): HairPoint[] {
  return stepHairChain([], layout, 0, count);
}

export function stepHairChain(
  currentPoints: readonly HairPoint[],
  layout: HairLayout,
  dt: number,
  count = Math.max(currentPoints.length, DEFAULT_HAIR_NODE_COUNT),
): HairPoint[] {
  if (count <= 0) return [];

  // Only the root moves rigidly with the head. The other points retain
  // their world positions between ticks, so collisions and turns count too.
  const next = [{ ...layout.anchor }];
  const maxStep = Math.max(0, dt * layout.followRate);
  for (let i = 1; i < count; i++) {
    const previous = next[i - 1];
    const wave = layout.wavePhase === undefined ? 0 : Math.sin(layout.wavePhase - i);
    const target = {
      x: previous.x + layout.segmentOffset.x,
      y: previous.y + layout.segmentOffset.y + wave,
    };
    const source = currentPoints[i];
    const point = source ? approachPoint(source, target, maxStep) : target;
    next.push(approachPoint(previous, point, layout.maxDistance));
  }
  return next;
}

function approachPoint(from: HairPoint, to: HairPoint, limit: number): HairPoint {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= limit) return to;

  const scale = limit / distance;
  return { x: from.x + dx * scale, y: from.y + dy * scale };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function sampleChain(points: readonly HairPoint[], position: number): HairPoint {
  const index = position * (points.length - 1);
  const i = Math.floor(index);
  const a = points[i];
  const b = points[i + 1] ?? a;
  const root = points[0];
  // Interpolate in local pixels so rounding isn't tied to the room origin.
  return {
    x: lerp(a.x - root.x, b.x - root.x, index - i),
    y: lerp(a.y - root.y, b.y - root.y, index - i),
  };
}

// Ignore the pinned root so a turn doesn't immediately flip the whole hook.
function hairAxis(points: readonly HairPoint[]): HairPoint {
  const first = points[1] ?? points[0];
  const tip = points[points.length - 1];
  const x = tip.x - first.x;
  const y = tip.y - first.y;
  const length = Math.hypot(x, y);
  return length > 0 ? { x: x / length, y: y / length } : { x: 0, y: 1 };
}

// Bind each hook pixel to the resting chain once. Store offsets along
// and across the strand so the same artwork can bend in either direction.
function buildHook(
  pose: Sqrt11Pose,
  straightenAt: number,
  profile: readonly (readonly [spread: number, radius: number])[],
) {
  const glyph = SQRT11_GLYPHS[pose];
  const layout = resolveHairLayout({ x: 0, y: 0, facing: 1, isCrouched: pose === "duck", dashesLeft: 1 });
  const rest = snapHairChain(layout);
  const axis = hairAxis(rest);
  const restTip = sampleChain(rest, 1);
  const firstRow = glyph.height + Math.floor(layout.anchor.y);
  const pixels = [];
  const edges: [number, number][] = [];
  const indices: number[] = [];

  for (let row = firstRow; row < glyph.height; row++) {
    const position = (row - firstRow) / (glyph.height - firstRow - 1);
    const center = sampleChain(rest, position);
    const [spread, radius] = profile[row - firstRow];
    for (const [start, width] of glyph.hairRows[row]) {
      for (let col = start; col < start + width; col++) {
        const x = col + 0.5 - glyph.width / 2;
        // Only the attachment under the bar moves with the hook.
        if (row === firstRow && Math.abs(x - layout.anchor.x) > 0.5) continue;
        const dx = x - layout.anchor.x - center.x;
        const dy = row - firstRow - center.y;
        const index = row * glyph.width + col;
        const id = pixels.length;
        indices[index] = id;
        if (col > 0 && indices[index - 1] !== undefined) edges.push([indices[index - 1], id]);
        if (indices[index - glyph.width] !== undefined) edges.push([indices[index - glyph.width], id]);
        pixels.push({
          position,
          along: dx * axis.x + dy * axis.y,
          across: dx * axis.y - dy * axis.x,
          spread: (col - 1) * spread, // The tip sits in column 1.
          radius,
        });
      }
    }
  }
  return { pixels, edges, restTip, straightenAt };
}

// One pair per row from the attachment to the tip, in glyph pixels.
// These widths and radii describe the fully extended silhouette.
const HOOKS = {
  idle: buildHook("idle", 5.5, [
    [0, 0.94], [0, 0.95], [0, 1.07], [0.32, 1.07], [0.57, 1.06],
    [0.53, 1.03], [0.4, 0.96], [0, 0.93], [0, 0.78],
  ]),
  duck: buildHook("duck", 3.5, [
    [0, 1], [0.25, 1.1], [0.47, 1.05], [0.38, 0.99], [0, 0.78],
  ]),
};

interface HairRun {
  y: number;
  left: number;
  right: number;
}

// Merge touching runs so translucent afterimages paint each pixel once,
// including the join between the moving hook and the fixed bar.
function addRun(runs: HairRun[], y: number, left: number, right: number): void {
  if (right < left) return;
  for (let i = runs.length - 1; i >= 0; i--) {
    const run = runs[i];
    if (run.y !== y || run.right + 1 < left || run.left > right + 1) continue;
    if (run.left <= left && run.right >= right) return;
    left = Math.min(left, run.left);
    right = Math.max(right, run.right);
    runs[i] = runs[runs.length - 1];
    runs.pop();
  }
  runs.push({ y, left, right });
}

// Nearest-neighbor scaling of the fixed rows around the sprite's bottom
// center. A single pixel layer keeps the bar and hook the same color on Canvas too.
function addBangs(runs: HairRun[], pose: Sqrt11Pose, facing: 1 | -1, scaleX: number, scaleY: number): void {
  const glyph = SQRT11_GLYPHS[pose];
  const width = Math.round(glyph.width * scaleX);
  const height = Math.round(glyph.height * scaleY);
  const edge = (col: number) => Math.ceil(col * width / glyph.width - 0.5) - Math.round(width / 2);
  for (let y = 0; y < height; y++) {
    const row = Math.floor((y + 0.5) * glyph.height / height);
    if (row >= glyph.bangRowCount) break;
    for (const [start, length] of glyph.hairRows[row]) {
      const left = edge(start);
      const end = edge(start + length);
      if (facing === 1) addRun(runs, y - height, left, end - 1);
      else addRun(runs, y - height, -end, -left - 1);
    }
  }
}

// Fill only pixels whose centers are inside the circle. Keep fractional
// positions and radii until this step so the small tail tapers smoothly.
function addDisc(runs: HairRun[], x: number, y: number, radius: number): void {
  for (let row = Math.ceil(y - radius - 0.5); row <= y + radius - 0.5; row++) {
    const dy = row + 0.5 - y;
    // A tangent row can round just outside the circle in world coordinates.
    const halfWidth = Math.sqrt(Math.max(0, radius * radius - dy * dy));
    addRun(runs, row, Math.ceil(x - halfWidth - 0.5), Math.floor(x + halfWidth - 0.5));
  }
}

export function rasterizeHair(
  points: readonly HairPoint[],
  pose: Sqrt11Pose,
  facing: 1 | -1,
  scaleX = 1,
  scaleY = 1,
): HairRun[] {
  if (points.length === 0) return [];
  const hook = HOOKS[pose];
  const root = points[0];
  const tip = points[points.length - 1];
  const anchor = HAIR_ANCHORS[pose];
  const axis = hairAxis(points);
  const displacement = Math.hypot(
    tip.x - root.x - hook.restTip.x * facing,
    tip.y - root.y - hook.restTip.y,
  );
  const stretch = Math.min(1, displacement / hook.straightenAt);
  const runs: HairRun[] = [];
  addBangs(runs, pose, facing, scaleX, scaleY);

  // At rest the pixels form the exact √. As the tip trails away, pull
  // the notch into the strand and taper the brush toward the end.
  const rootX = anchor.x * facing * scaleX;
  const rootY = anchor.y * scaleY;
  const compression = Math.min(1, scaleY);
  const pixels = hook.pixels.map((pixel) => {
    const center = sampleChain(points, pixel.position);
    const along = pixel.along * (1 - stretch);
    const across = lerp(pixel.across, pixel.spread, stretch) * facing;
    const dx = center.x + axis.x * along + axis.y * across;
    const dy = center.y + axis.y * along - axis.x * across;
    return {
      x: rootX + dx,
      y: rootY + dy * compression,
      radius: lerp(0.75, pixel.radius, stretch),
    };
  });

  // Join the original neighbors, including the two sides of the hook.
  // Quarter-pixel sampling keeps the thin diagonal strokes connected.
  for (const [from, to] of hook.edges) {
    const a = pixels[from];
    const b = pixels[to];
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 4));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      addDisc(runs, lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.radius, b.radius, t));
    }
  }
  return runs;
}
