import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import {
  blinkCurve,
  blinkDepth,
  DIGITS,
  LAGS,
  lagPlan,
  LETTERS,
  makeStream,
  scoreReport,
  STREAM_LENGTH,
  type Report,
} from "../../app/rapid-stream/rapid-stream";

const reports = (lag: number, firstSeen: number, bothSeen: number, missed = 0): Report[] => [
  ...Array.from({ length: firstSeen }, (_, i) => ({ lag, first: true, second: i < bothSeen })),
  ...Array.from({ length: missed }, () => ({ lag, first: false, second: true })),
];

describe("Rapid Stream", () => {
  it("hides two different digits among letters, the second `lag` items after the first", () => {
    const rng = seededRng(13);
    for (const lag of LAGS) {
      for (let n = 0; n < 20; n++) {
        const s = makeStream(lag, rng);
        expect(s.items).toHaveLength(STREAM_LENGTH);
        expect(s.items[s.first]).toBe(s.digits[0]);
        expect(s.items[s.first + lag]).toBe(s.digits[1]);
        expect(s.digits[0]).not.toBe(s.digits[1]);
        const digitsAt = s.items.flatMap((item, i) => (DIGITS.includes(item) ? [i] : []));
        expect(digitsAt).toEqual([s.first, s.first + lag]);
        s.items.forEach((item, i) => {
          if (!digitsAt.includes(i)) expect(LETTERS).toContain(item);
          if (i >= 1) expect(item).not.toBe(s.items[i - 1]);
          if (i >= 2) expect(item).not.toBe(s.items[i - 2]);
        });
        // Letters both before and after the targets.
        expect(s.first).toBeGreaterThanOrEqual(4);
        expect(s.first + lag).toBeLessThan(STREAM_LENGTH - 4);
      }
    }
  });

  it("plays every lag equally often", () => {
    const plan = lagPlan(30, seededRng(14));
    expect(plan).toHaveLength(30);
    for (const lag of LAGS) expect(plan.filter((l) => l === lag)).toHaveLength(6);
  });

  it("scores each digit whichever order it was picked in", () => {
    const s = makeStream(2, seededRng(15));
    const [d1, d2] = s.digits;
    expect(scoreReport(s, [d2, d1])).toEqual({ lag: 2, first: true, second: true });
    const wrong = DIGITS.find((d) => d !== d1 && d !== d2)!;
    expect(scoreReport(s, [wrong, d2])).toEqual({ lag: 2, first: false, second: true });
  });

  it("draws the blink curve from streams where the first digit was caught", () => {
    const curve = blinkCurve([
      ...reports(1, 4, 3),
      ...reports(2, 4, 1, 2),
      ...reports(3, 5, 2),
      ...reports(5, 4, 3),
      ...reports(7, 4, 4),
    ]);
    expect(curve.map((p) => p.caught)).toEqual([0.75, 0.25, 0.4, 0.75, 1]);
    expect(curve.map((p) => p.trials)).toEqual([4, 4, 5, 4, 4]);
    // From 100% at the longest lag down to 25% at lag 2.
    expect(blinkDepth(curve)).toBe(75);
  });

  it("has no blink depth without the lags it is measured from", () => {
    expect(blinkDepth(blinkCurve(reports(1, 4, 4)))).toBeNull();
    expect(blinkCurve([])[0]).toEqual({ lag: 1, caught: null, trials: 0 });
  });
});
