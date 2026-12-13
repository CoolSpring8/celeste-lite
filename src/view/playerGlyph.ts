export type Sqrt11Pose = "idle" | "duck";
export type PixelRun = readonly [x: number, width: number];

interface PixelGlyph {
  width: number;
  height: number;
  bangRowCount: number;
  hairRows: readonly (readonly PixelRun[])[];
  bodyRows: readonly (readonly PixelRun[])[];
}

// Both modes share the original √11 artwork. The leading hair rows stay
// fixed to the body while the rest of the hook follows the moving chain.
export const SQRT11_GLYPHS: Record<Sqrt11Pose, PixelGlyph> = {
  idle: {
    width: 8,
    height: 11,
    bangRowCount: 5,
    hairRows: [
      [],
      [[2, 6]],
      [[2, 6]],
      [[2, 1]],
      [[2, 1]],
      [[0, 1], [2, 1]],
      [[0, 3]],
      [[0, 3]],
      [[0, 3]],
      [[1, 1]],
      [[1, 1]],
    ],
    bodyRows: [
      [],
      [],
      [],
      [],
      [[4, 1], [6, 1]],
      [[4, 1], [6, 1]],
      [[4, 1], [6, 1]],
      [[4, 1], [6, 1]],
      [[4, 1], [6, 1]],
      [[4, 1], [6, 1]],
      [[4, 1], [6, 1]],
    ],
  },
  duck: {
    width: 8,
    height: 6,
    bangRowCount: 2,
    hairRows: [
      [[3, 5]],
      [[2, 6]],
      [[0, 1], [2, 2]],
      [[0, 3]],
      [[0, 3]],
      [[1, 1]],
    ],
    bodyRows: [
      [],
      [],
      [],
      [[4, 1], [6, 1]],
      [[4, 1], [6, 1]],
      [[4, 1], [6, 1]],
    ],
  },
};
