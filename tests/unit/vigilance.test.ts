import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import {
  assess,
  makeRun,
  markerAt,
  RING,
  signalsFor,
  STEPS,
  type Tick,
} from "../../app/vigilance/vigilance";

describe("Vigilance", () => {
  it("places exactly the asked-for skips, spread out and never touching", () => {
    const ticks = 72;
    const signals = signalsFor(ticks);
    const run = makeRun(ticks, signals, seededRng(7));

    expect(signals).toBe(6);
    expect(run).toHaveLength(ticks);
    expect(run.filter((t) => t === 2)).toHaveLength(signals);
    expect(run.every((t) => t === 1 || t === 2)).toBe(true);
    expect(run[0]).toBe(1);
    run.forEach((t, i) => {
      if (t === 2) expect(run[i - 1]).not.toBe(2);
    });
    // One skip per block of the run, so the first is early and the last is late.
    const first = run.indexOf(2);
    const last = run.lastIndexOf(2);
    expect(first).toBeLessThan(ticks / 4);
    expect(last).toBeGreaterThanOrEqual((ticks * 3) / 4);
  });

  it("spreads the skips over the whole run rather than clumping them", () => {
    const run = makeRun(96, signalsFor(96), seededRng(11));
    const at = run.flatMap((t, i) => (t === 2 ? [i] : []));
    expect(at).toHaveLength(8);
    // Even spacing: no gap is much wider than the block the skips come from.
    at.slice(1).forEach((i, k) => expect(i - at[k]).toBeLessThanOrEqual(24));
  });

  it("gives the same run back for the same rng", () => {
    expect(makeRun(48, 4, seededRng(3))).toEqual(makeRun(48, 4, seededRng(3)));
    expect(makeRun(48, 4, () => 0)).toEqual(makeRun(48, 4, () => 0));
    expect(makeRun(48, 4, seededRng(3))).not.toEqual(makeRun(48, 4, seededRng(4)));
  });

  it("walks the marker round the ring, wrapping past the top", () => {
    expect(markerAt([1, 1, 2], 0)).toBe(0);
    expect(markerAt([1, 1, 2], 3)).toBe(4);
    // Eight double jumps cover sixteen steps: one full turn and four on.
    const skips: Tick[] = Array.from({ length: 8 }, () => 2);
    expect(markerAt(skips, 8)).toBe(4);
    // Ticks past the end of the run are ignored rather than throwing.
    expect(markerAt([1, 2], 5)).toBe(3);
  });

  it("lays the ring out clockwise from the top", () => {
    expect(RING).toHaveLength(STEPS);
    expect(RING[0].x).toBeCloseTo(50);
    expect(RING[0].y).toBeCloseTo(10);
    // Index 3 is a quarter turn clockwise: out to the right.
    expect(RING[3].x).toBeCloseTo(90);
    expect(RING[3].y).toBeCloseTo(50);
  });

  it("counts catches, false alarms and misses, and clamps the score at zero", () => {
    const run: Tick[] = [1, 2, 1, 2, 1, 1];
    expect(assess(run, [true, true, true, false, false, false])).toEqual({
      hits: 1,
      falseAlarms: 2,
      misses: 1,
      signals: 2,
      score: 0,
    });
    expect(assess(run, [false, true, false, true, false, false])).toEqual({
      hits: 2,
      falseAlarms: 0,
      misses: 0,
      signals: 2,
      score: 2,
    });
  });

  it("scores nothing when every tick is pressed", () => {
    const run: Tick[] = [1, 2, 1, 1, 2, 1];
    const pressed = Array.from({ length: run.length }, () => true);
    expect(assess(run, pressed)).toEqual({
      hits: 2,
      falseAlarms: 4,
      misses: 0,
      signals: 2,
      score: 0,
    });
  });

  it("derives the skip count from the run length", () => {
    expect(signalsFor(48)).toBe(4);
    expect(signalsFor(72)).toBe(6);
    expect(signalsFor(96)).toBe(8);
  });
});
