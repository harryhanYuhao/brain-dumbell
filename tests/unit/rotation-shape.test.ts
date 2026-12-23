import { describe, expect, it } from "vitest";
import { makeTrial, shapeBounds } from "../../app/rotation/RotationGame";
import { seededRng } from "../../app/lib/random";

type Cell = readonly [number, number];

const mirror = (cells: Cell[]): Cell[] => cells.map(([x, y]) => [-x, y]);

/** Largest distance from the view centre to any corner of any cell. */
function maxCornerDistance(cells: Cell[], cx: number, cy: number) {
  let max = 0;
  for (const [x, y] of cells) {
    for (const [px, py] of [
      [x, y],
      [x + 1, y],
      [x, y + 1],
      [x + 1, y + 1],
    ]) {
      max = Math.max(max, Math.hypot(px - cx, py - cy));
    }
  }
  return max;
}

/** Random connected shape, like the game builds. */
function randomShape(size: number, rng: () => number): Cell[] {
  const cells: Cell[] = [[0, 0]];
  while (cells.length < size) {
    const [x, y] = cells[Math.floor(rng() * cells.length)];
    const [dx, dy] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ][Math.floor(rng() * 4)];
    const next = [x + dx, y + dy] as const;
    if (!cells.some(([a, b]) => a === next[0] && b === next[1])) cells.push(next);
  }
  return cells;
}

describe("makeTrial", () => {
  it.each(["right", "any"] as const)("turns one shape well away from the other (%s angles)", (angles) => {
    const rng = seededRng(5);
    for (let i = 0; i < 2000; i++) {
      const { leftDeg, rightDeg } = makeTrial({ durationSec: 60, cells: 5, angles }, rng);
      const turn = (rightDeg - leftDeg + 360) % 360;
      // Regression: at any angle, the two could come out side by side at almost
      // the same angle, with nothing left to turn.
      expect(Math.min(turn, 360 - turn)).toBeGreaterThanOrEqual(30);
    }
  });
});

describe("shapeBounds", () => {
  it("fits every corner of the shape, at any angle", () => {
    const rng = seededRng(7);
    for (let i = 0; i < 300; i++) {
      const cells = randomShape(3 + (i % 5), rng);
      const { cx, cy, r } = shapeBounds(cells);
      // Rotating cannot move a point closer to the centre, so this radius is
      // sufficient for every rotation; the margin is the only slack.
      expect(maxCornerDistance(cells, cx, cy)).toBeLessThanOrEqual(r - 0.3 + 1e-9);
    }
  });

  it("gives a mirrored shape the same square view", () => {
    const rng = seededRng(11);
    for (let i = 0; i < 300; i++) {
      const cells = randomShape(3 + (i % 5), rng);
      expect(shapeBounds(mirror(cells)).r).toBeCloseTo(shapeBounds(cells).r, 12);
    }
  });

  it("uses the whole bounding box, not just two corners", () => {
    // Regression: only the top-left and bottom-right corners were measured,
    // so this shape's viewBox was too small and its mirrored panel was drawn
    // at a different scale.
    const cells: Cell[] = [
      [0, 0],
      [-1, 0],
      [1, 0],
      [0, -1],
      [-1, 1],
    ];
    const { cx, cy, r } = shapeBounds(cells);
    expect(r).toBeCloseTo(Math.hypot(3, 3) / 2 + 0.3, 12);
    expect(shapeBounds(mirror(cells)).r).toBeCloseTo(r, 12);
    expect(maxCornerDistance(cells, cx, cy)).toBeLessThanOrEqual(r);
  });

  it("centres the view on a single cell", () => {
    expect(shapeBounds([[4, -2]])).toEqual({ cx: 4.5, cy: -1.5, r: Math.hypot(1, 1) / 2 + 0.3 });
  });
});
