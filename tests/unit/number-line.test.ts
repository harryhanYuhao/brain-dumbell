import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import { linearFit, makeTargets, percentError, SCALE_INFO, SCALES } from "../../app/number-line/number-line";

describe("makeTargets", () => {
  it("gives distinct numbers strictly between the ends of every line", () => {
    const rng = seededRng(1);
    for (const scale of SCALES) {
      for (const count of [10, 15, 20]) {
        const targets = makeTargets(scale, count, rng);
        const { max } = SCALE_INFO[scale];
        expect(targets).toHaveLength(count);
        expect(new Set(targets.map((t) => t.value)).size).toBe(count);
        for (const t of targets) {
          expect(t.value).toBeGreaterThan(0);
          expect(t.value).toBeLessThan(max);
        }
      }
    }
  });

  it("spreads whole numbers over the whole line, avoiding the easy landmarks", () => {
    const targets = makeTargets("1000", 10, seededRng(2));
    const tenths = new Set(targets.map((t) => Math.floor(t.value / 100)));
    expect(tenths.size).toBe(10);
    for (const t of targets) {
      expect([250, 500, 750]).not.toContain(t.value);
      expect(t.label).toBe(t.value.toLocaleString("en-GB"));
    }
  });

  it("labels fractions in lowest terms, with the label worth the value", () => {
    for (const scale of ["fraction1", "fraction5"] as const) {
      for (const t of makeTargets(scale, 20, seededRng(3))) {
        const [a, b] = t.label.split("/").map(Number);
        expect(a / b).toBeCloseTo(t.value, 12);
        const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x);
        expect(gcd(a, b)).toBe(1);
      }
    }
  });

  it("puts a third of the billion line's numbers in its bottom tenth, said in words", () => {
    const targets = makeTargets("billion", 15, seededRng(4));
    expect(targets.filter((t) => t.value < 1e8)).toHaveLength(5);
    for (const t of targets) expect(t.label).toMatch(/^\d+(\.\d+)? (thousand|million)$/);
  });

  it("doesn't hang when every draw is the same", () => {
    for (const scale of SCALES) expect(makeTargets(scale, 15, () => 0).length).toBeGreaterThan(0);
  });
});

describe("percentError", () => {
  it("is the miss as a share of the whole line", () => {
    expect(percentError(300, 250, 1000)).toBe(5);
    expect(percentError(0.5, 0.75, 1)).toBe(25);
  });
});

describe("linearFit", () => {
  it("finds a perfect straight line", () => {
    const fit = linearFit([1, 2, 3, 4].map((v) => ({ value: v, estimate: 2 * v + 1 })));
    expect(fit?.slope).toBeCloseTo(2);
    expect(fit?.intercept).toBeCloseTo(1);
    expect(fit?.r2).toBeCloseTo(1);
  });

  it("scores a bent, logarithmic pattern as less straight", () => {
    const points = [2, 10, 50, 250, 900].map((v) => ({ value: v, estimate: (Math.log(v) / Math.log(1000)) * 1000 }));
    expect(linearFit(points)!.r2).toBeLessThan(0.9);
  });

  it("needs two different numbers", () => {
    expect(linearFit([{ value: 1, estimate: 2 }])).toBeNull();
    expect(linearFit([{ value: 1, estimate: 2 }, { value: 1, estimate: 3 }])).toBeNull();
  });
});
