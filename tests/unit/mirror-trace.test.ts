import { describe, expect, it } from "vitest";
import {
  advance,
  arc,
  isComplete,
  LENGTH,
  mirrored,
  moveDot,
  nearest,
  NO_PROGRESS,
  pointAt,
  STAR,
  startTrace,
  type TraceState,
} from "../../app/mirror-trace/mirror-trace";

describe("mirrored", () => {
  it("turns the hand's movement into the dot's", () => {
    expect(mirrored("leftright", 2, 3)).toEqual([-2, 3]);
    expect(mirrored("updown", 2, 3)).toEqual([2, -3]);
    expect(mirrored("both", 2, 3)).toEqual([-2, -3]);
    expect(mirrored("swap", 2, 3)).toEqual([3, 2]);
  });
});

describe("the star", () => {
  it("has ten corners and starts at the top", () => {
    expect(STAR).toHaveLength(10);
    expect(STAR[0].x).toBeCloseTo(50);
    expect(Math.min(...STAR.map((p) => p.y))).toBe(STAR[0].y);
    expect(LENGTH).toBeGreaterThan(250);
  });

  it("finds the nearest point along the star", () => {
    for (let i = 0; i < 100; i++) {
      const along = (i / 100) * LENGTH;
      const n = nearest(pointAt(along));
      expect(n.distance).toBeCloseTo(0);
      expect(n.along).toBeCloseTo(along);
    }
    expect(pointAt(LENGTH)).toEqual(pointAt(0));
  });

  it("draws arcs from one point to another, corners included", () => {
    const points = arc(0, LENGTH / 4);
    expect(points[0]).toEqual(STAR[0]);
    expect(points).toContainEqual(STAR[1]);
    expect(points).toContainEqual(STAR[2]);
    expect(points).not.toContainEqual(STAR[4]);
  });
});

describe("advance", () => {
  it("grows either way round, but only along the star, never in a jump", () => {
    let p = advance(NO_PROGRESS, 3);
    expect(p.clockwise).toBe(3);
    p = advance(p, 40);
    expect(p.clockwise).toBe(3);
    p = advance(p, LENGTH - 4);
    expect(p.anticlockwise).toBeCloseTo(4);
    expect(isComplete(p)).toBe(false);
    expect(isComplete({ clockwise: LENGTH - 50, anticlockwise: 50 })).toBe(true);
  });
});

/** Steers the dot along the star from `from` to `to`, a unit at a time. */
function steer(state: TraceState, from: number, to: number, halfWidth = 4) {
  let s = state;
  let t = 0;
  const dir = Math.sign(to - from);
  for (let along = from + dir; dir > 0 ? along <= to : along >= to; along += dir) {
    const p = pointAt(along);
    s = moveDot(s, p.x - s.dot.x, p.y - s.dot.y, (t += 20), halfWidth);
  }
  return s;
}

describe("moveDot", () => {
  it("completes a trace once round the star, timed from the first move", () => {
    const s = steer(startTrace(), 0, Math.ceil(LENGTH));
    expect(s.startedAt).toBe(20);
    expect(s.endedAt).not.toBeNull();
    expect(s.slips).toBe(0);
  });

  it("counts each trip off the path as one slip, and makes no progress off it", () => {
    let s = steer(startTrace(), 0, 20);
    const before = s.progress.clockwise;
    // Straight out from the line, at right angles to it, then along it while off.
    const a = pointAt(19);
    const b = pointAt(21);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const [tx, ty] = [(b.x - a.x) / length, (b.y - a.y) / length];
    const [nx, ny] = [-ty, tx];
    s = moveDot(s, nx * 10, ny * 10, 1000, 4);
    s = moveDot(s, tx * 5, ty * 5, 1010, 4);
    expect(s.onPath).toBe(false);
    expect(s.slips).toBe(1);
    expect(s.progress.clockwise).toBeCloseTo(before);
    s = moveDot(s, -nx * 10, -ny * 10, 1020, 4); // back on
    expect(s.onPath).toBe(true);
    expect(s.slips).toBe(1);
  });

  it("can't skip across the star in one big move", () => {
    const bottom = STAR[5]; // the inner corner straight below the top point
    const s = moveDot(startTrace(), bottom.x - STAR[0].x, bottom.y - STAR[0].y, 10, 4);
    expect(s.dot.x).toBeCloseTo(bottom.x);
    expect(s.dot.y).toBeCloseTo(bottom.y);
    expect(s.onPath).toBe(true);
    expect(s.slips).toBe(1);
    expect(s.progress.clockwise).toBeLessThan(15);
    expect(s.progress.anticlockwise).toBeLessThan(15);
  });

  it("works going anticlockwise too", () => {
    const s = steer(startTrace(), Math.ceil(LENGTH), 0);
    expect(s.endedAt).not.toBeNull();
  });
});
