import { describe, expect, it } from "vitest";
import { startStaircase, stepStaircase } from "../../app/lib/staircase";
import { mean, normalCdf, rate } from "../../app/lib/stats";

describe("stepStaircase", () => {
  it("steps harder on every right answer until the first mistake", () => {
    let s = startStaircase();
    s = stepStaircase(s, true, 5);
    s = stepStaircase(s, true, 5);
    expect(s.level).toBe(2);
    s = stepStaircase(s, false, 5);
    expect(s.level).toBe(1);
    expect(s.reversals).toEqual([2]);
  });

  it("then needs two right in a row to step harder, and one miss to step easier", () => {
    let s = stepStaircase(stepStaircase(startStaircase(), true, 5), false, 5); // slipped at level 0
    s = stepStaircase(s, true, 5);
    expect(s.level).toBe(0);
    s = stepStaircase(s, true, 5);
    expect(s.level).toBe(1);
    s = stepStaircase(s, true, 5);
    s = stepStaircase(s, false, 5);
    expect(s.level).toBe(0);
    // Turned at 1 (down), at 0 (up) and at 1 (down again).
    expect(s.reversals).toEqual([1, 0, 1]);
  });

  it("can ask for three in a row", () => {
    let s = stepStaircase(startStaircase(2), false, 5);
    for (let i = 0; i < 2; i++) s = stepStaircase(s, true, 5, 3);
    expect(s.level).toBe(1);
    s = stepStaircase(s, true, 5, 3);
    expect(s.level).toBe(2);
  });

  it("stays between the easiest and hardest levels", () => {
    let s = startStaircase();
    s = stepStaircase(s, false, 3);
    expect(s.level).toBe(0);
    for (let i = 0; i < 20; i++) s = stepStaircase(s, true, 3);
    expect(s.level).toBe(3);
  });
});

describe("stats", () => {
  it("computes the standard normal distribution", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 4);
    expect(normalCdf(-1)).toBeCloseTo(0.158655, 5);
    expect(normalCdf(4) + normalCdf(-4)).toBeCloseTo(1, 9);
  });

  it("averages and counts, with nothing to go on as null", () => {
    expect(mean([1, 2, 6])).toBe(3);
    expect(mean([])).toBeNull();
    expect(rate([1, 2, 3, 4], (n) => n % 2 === 0)).toBe(0.5);
    expect(rate([], () => true)).toBeNull();
  });
});
