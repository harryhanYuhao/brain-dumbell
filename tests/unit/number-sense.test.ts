import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import {
  chanceRight,
  fitWeber,
  makeTrial,
  RATIOS,
  ratioAt75,
  type Answer,
  type Dot,
} from "../../app/number-sense/number-sense";

const ink = (dots: Dot[]) => dots.reduce((sum, d) => sum + d.r * d.r, 0);

describe("makeTrial", () => {
  it("pairs counts at the asked-for ratio, with the larger on the `more` side", () => {
    const rng = seededRng(3);
    RATIOS.forEach((ratio, i) => {
      for (let n = 0; n < 20; n++) {
        const t = makeTrial(i, rng);
        const other = t.more === "left" ? "right" : "left";
        const large = t.counts[t.more];
        const small = t.counts[other];
        expect(large).toBeGreaterThan(small);
        expect(large === Math.round(small * ratio) || large === small + 1).toBe(true);
      }
    });
  });

  it("draws every dot inside its panel without overlaps", () => {
    const rng = seededRng(4);
    for (let n = 0; n < 30; n++) {
      const t = makeTrial(n % RATIOS.length, rng);
      for (const side of ["left", "right"] as const) {
        const dots = t.dots[side];
        expect(dots).toHaveLength(t.counts[side]);
        for (const d of dots) expect(Math.hypot(d.x - 50, d.y - 50) + d.r).toBeLessThanOrEqual(44.01);
        for (let i = 0; i < dots.length; i++) {
          for (let j = i + 1; j < dots.length; j++) {
            expect(Math.hypot(dots[i].x - dots[j].x, dots[i].y - dots[j].y)).toBeGreaterThan(dots[i].r + dots[j].r);
          }
        }
      }
    }
  });

  it("evens out the ink on same-ink trials, so only number tells them apart", () => {
    const rng = seededRng(5);
    let checked = 0;
    for (let n = 0; n < 60; n++) {
      const t = makeTrial(0, rng); // ratio 2, where ink would differ most
      const share = ink(t.dots[t.more]) / ink(t.dots[t.more === "left" ? "right" : "left"]);
      if (t.control === "area") {
        expect(share).toBeGreaterThan(0.75);
        expect(share).toBeLessThan(1.33);
        checked++;
      } else {
        expect(share).toBeGreaterThan(1.4);
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it("copes with a stuck random source", () => {
    const t = makeTrial(4, () => 0);
    expect(t.dots.left).toHaveLength(t.counts.left);
    expect(t.dots.right).toHaveLength(t.counts.right);
  });
});

describe("fitWeber", () => {
  it("recovers the Weber fraction that produced the answers", () => {
    const rng = seededRng(6);
    for (const w of [0.12, 0.25]) {
      // Enough answers that sampling noise is well under the tolerance.
      const answers: Answer[] = [];
      for (let i = 0; i < 10000; i++) {
        const small = 12 + Math.floor(rng() * 19);
        const large = Math.round(small * RATIOS[Math.floor(rng() * RATIOS.length)]);
        answers.push({ counts: { left: large, right: small }, correct: rng() < chanceRight(large, small, w) });
      }
      expect(Math.abs(fitWeber(answers) - w)).toBeLessThan(0.02);
    }
  });

  it("is sharpest with every answer right and bluntest with every one wrong", () => {
    const pair = { left: 20, right: 18 };
    expect(fitWeber(Array.from({ length: 10 }, () => ({ counts: pair, correct: true })))).toBe(0.05);
    expect(fitWeber(Array.from({ length: 10 }, () => ({ counts: pair, correct: false })))).toBe(1);
  });
});

describe("ratioAt75", () => {
  it("is the ratio told apart three times in four", () => {
    for (const w of [0.1, 0.2, 0.35]) {
      // Off by a hair because of the small allowance for slips.
      expect(chanceRight(20 * ratioAt75(w), 20, w)).toBeCloseTo(0.75, 1);
    }
    expect(ratioAt75(0.2)).toBeCloseTo(1.212, 3);
    expect(ratioAt75(2)).toBe(Infinity);
  });
});
