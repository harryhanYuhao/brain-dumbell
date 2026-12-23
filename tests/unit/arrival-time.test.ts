import { describe, expect, it } from "vitest";
import {
  makeRun,
  MAX_ERROR_MS,
  meanAbsolute,
  MIN_VISIBLE,
  positionAt,
  timingError,
  TRACK,
} from "../../app/arrival-time/arrival-time";
import { HIDDEN_CHOICES, HIDDEN_RANGES } from "../../app/arrival-time/settings";
import { seededRng } from "../../app/lib/random";

describe("makeRun", () => {
  it("hides the ball for the asked-for time before it reaches the line", () => {
    const rng = seededRng(1);
    for (const hidden of HIDDEN_CHOICES) {
      const [lo, hi] = HIDDEN_RANGES[hidden];
      for (let i = 0; i < 100; i++) {
        const run = makeRun(HIDDEN_RANGES[hidden], rng);
        expect(run.hiddenMs).toBeGreaterThanOrEqual(lo);
        expect(run.hiddenMs).toBeLessThanOrEqual(hi);
        expect(((TRACK.finish - run.tunnelAt) / run.speed) * 1000).toBeCloseTo(run.hiddenMs, 6);
        expect(positionAt(run, run.arriveMs)).toBeCloseTo(TRACK.finish, 6);
        expect(run.from).toBeGreaterThanOrEqual(TRACK.start);
        expect(run.tunnelAt - run.from).toBeGreaterThanOrEqual(MIN_VISIBLE - 1e-9);
        expect(run.speed).toBeGreaterThanOrEqual(60);
        expect(run.speed).toBeLessThanOrEqual(140);
      }
    }
  });

  it("varies the speed, so counting won't do", () => {
    const rng = seededRng(2);
    const speeds = Array.from({ length: 20 }, () => makeRun(HIDDEN_RANGES.medium, rng).speed);
    expect(Math.max(...speeds) - Math.min(...speeds)).toBeGreaterThan(30);
  });
});

describe("timingError", () => {
  const run = makeRun(HIDDEN_RANGES.medium, seededRng(3));

  it("is negative for early presses and positive for late ones", () => {
    expect(timingError(run, run.arriveMs - 120)).toBe(-120);
    expect(timingError(run, run.arriveMs + 45)).toBe(45);
  });

  it("caps wild presses", () => {
    expect(timingError(run, 0)).toBe(-Math.min(MAX_ERROR_MS, Math.round(run.arriveMs)));
    expect(timingError(run, run.arriveMs + 5000)).toBe(MAX_ERROR_MS);
  });
});

describe("meanAbsolute", () => {
  it("averages the errors ignoring their sign", () => {
    expect(meanAbsolute([-100, 50, 30])).toBe(60);
    expect(meanAbsolute([])).toBe(0);
  });
});
