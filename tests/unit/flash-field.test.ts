import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import {
  DURATIONS,
  makeTrial,
  SPOKE_COUNT,
  spokePoint,
  TARGET_RING,
  threshold,
} from "../../app/flash-field/flash-field";

describe("Flash Field", () => {
  it("shortens the flash level by level, down to a single 60 Hz frame", () => {
    for (let i = 1; i < DURATIONS.length; i++) expect(DURATIONS[i]).toBeLessThan(DURATIONS[i - 1]);
    expect(DURATIONS.at(-1)).toBe(17);
  });

  it("lays the spokes out clockwise from the top", () => {
    const top = spokePoint(0, 40);
    expect(top.x).toBeCloseTo(50);
    expect(top.y).toBeCloseTo(10);
    const right = spokePoint(2, 40);
    expect(right.x).toBeCloseTo(90);
    expect(right.y).toBeCloseTo(50);
  });

  it("crowds every other spot with triangles when clutter is on", () => {
    const rng = seededRng(12);
    for (let i = 0; i < 20; i++) {
      const clear = makeTrial(false, rng);
      expect(clear.distractors).toHaveLength(0);
      const busy = makeTrial(true, rng);
      expect(busy.spoke).toBeGreaterThanOrEqual(0);
      expect(busy.spoke).toBeLessThan(SPOKE_COUNT);
      expect(busy.distractors).toHaveLength(3 * SPOKE_COUNT - 1);
      const star = spokePoint(busy.spoke, TARGET_RING);
      expect(busy.distractors.some((p) => Math.hypot(p.x - star.x, p.y - star.y) < 1)).toBe(false);
      expect(busy.mask.length).toBeGreaterThan(100);
    }
  });

  it("scores the average flash at the staircase's settled turning points", () => {
    // Skips the first two turns, then averages 167, 100, 133 and 83 ms.
    expect(threshold([], [0, 3, 5, 7, 6, 8])).toBe(121);
  });

  it("falls back to the last few flashes when the staircase barely turned", () => {
    expect(threshold([0, 1, 2, 3, 4, 5, 6, 7], [3])).toBe(Math.round((317 + 250 + 200 + 167 + 133 + 100) / 6));
    expect(threshold([], [])).toBe(DURATIONS[0]);
  });
});
