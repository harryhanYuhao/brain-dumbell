import { describe, expect, it } from "vitest";
import { LETTERS, makeSum, pickLetters, planSets, scoreRecall } from "../../app/juggle/juggle";
import { totalLetters } from "../../app/juggle/settings";
import { seededRng } from "../../app/lib/random";

/** Works out "(8 ÷ 2) + 3 = 7" independently. */
function check(text: string) {
  const m = /^\((\d+) ([×÷]) (\d+)\) ([+−]) (\d+) = (\d+)$/.exec(text);
  if (!m) throw new Error(`bad sum: ${text}`);
  const [, a, op, b, sign, c, shown] = m;
  const first = op === "×" ? Number(a) * Number(b) : Number(a) / Number(b);
  expect(Number.isInteger(first)).toBe(true);
  const value = sign === "+" ? first + Number(c) : first - Number(c);
  return value === Number(shown);
}

describe("makeSum", () => {
  it("writes sums whose truth matches what they say, with whole, non-negative answers", () => {
    const rng = seededRng(1);
    let right = 0;
    for (let i = 0; i < 500; i++) {
      const sum = makeSum(rng);
      expect(check(sum.text)).toBe(sum.truth);
      expect(sum.text).not.toMatch(/= -/);
      if (sum.truth) right++;
    }
    expect(right).toBeGreaterThan(200);
    expect(right).toBeLessThan(300);
  });
});

describe("pickLetters", () => {
  it("picks different letters from the task's twelve", () => {
    const rng = seededRng(2);
    for (let n = 2; n <= 7; n++) {
      const letters = pickLetters(n, rng);
      expect(letters).toHaveLength(n);
      expect(new Set(letters).size).toBe(n);
      for (const l of letters) expect(LETTERS).toContain(l);
    }
  });
});

describe("planSets", () => {
  it("has every set size once per round", () => {
    const sets = planSets(3, 6, 2, seededRng(3));
    expect([...sets].sort()).toEqual([3, 3, 4, 4, 5, 5, 6, 6]);
  });

  it("adds up to the letters the settings promise", () => {
    const s = { span: "medium" as const, rounds: 2, sumMs: 4500 };
    expect(planSets(3, 6, 2).reduce((a, b) => a + b, 0)).toBe(totalLetters(s));
    expect(totalLetters({ ...s, rounds: 1 })).toBe(18);
  });
});

describe("scoreRecall", () => {
  it("counts letters recalled in their right place only", () => {
    expect(scoreRecall(["F", "H", "J"], ["F", "H", "J"])).toBe(3);
    expect(scoreRecall(["F", "H", "J"], ["H", "F", "J"])).toBe(1);
    expect(scoreRecall(["F", "H", "J"], ["F", null, "J"])).toBe(2);
    expect(scoreRecall(["F", "H", "J"], ["F"])).toBe(1);
  });
});
