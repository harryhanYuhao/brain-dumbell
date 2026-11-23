import { describe, expect, it } from "vitest";
import { seededRng, shuffle } from "../../app/lib/random";

describe("seededRng", () => {
  it("is deterministic for the same seed", () => {
    const a = seededRng(42);
    const b = seededRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("stays within [0, 1)", () => {
    const rng = seededRng(7);
    for (let i = 0; i < 1000; i++) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("produces different streams for different seeds", () => {
    expect(seededRng(1)()).not.toBe(seededRng(2)());
  });
});

describe("shuffle", () => {
  it("keeps every element exactly once", () => {
    const input = Array.from({ length: 50 }, (_, i) => i);
    const output = shuffle(input);

    expect(output).toEqual(expect.arrayContaining(input));
    expect(output).toHaveLength(input.length);
    expect(new Set(output).size).toBe(input.length);
  });

  it("does not mutate the input array", () => {
    const input = [1, 2, 3, 4, 5];
    const copy = [...input];
    shuffle(input);
    expect(input).toEqual(copy);
  });

  it("is driven by the supplied rng", () => {
    // rng always 0 → every swap targets index 0, which is a valid permutation.
    const output = shuffle([1, 2, 3], () => 0);
    expect(new Set(output)).toEqual(new Set([1, 2, 3]));
  });
});
