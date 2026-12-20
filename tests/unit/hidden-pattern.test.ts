import { describe, expect, it } from "vitest";
import {
  BLOCK_TRIALS,
  blockSpeed,
  learningEffect,
  makePlan,
  recallScore,
  SEQUENCE_A,
  SEQUENCE_B,
  triplets,
  type Trial,
} from "../../app/hidden-pattern/hidden-pattern";
import { seededRng } from "../../app/lib/random";
import { median } from "../../app/lib/stats";

const pairs = (loop: readonly number[]) => loop.map((v, i) => `${v}${loop[(i + 1) % loop.length]}`);

describe("the two loops", () => {
  it.each([
    ["A", SEQUENCE_A],
    ["B", SEQUENCE_B],
  ])("loop %s has every ordered pair of lamps exactly once", (_, loop) => {
    expect(loop).toHaveLength(12);
    expect(new Set(pairs(loop)).size).toBe(12);
    expect(pairs(loop).every((p) => p[0] !== p[1])).toBe(true);
    for (let lamp = 0; lamp < 4; lamp++) expect(loop.filter((v) => v === lamp)).toHaveLength(3);
  });

  it("share no run of three, so only the practised loop can be anticipated", () => {
    const a = triplets(SEQUENCE_A);
    expect([...triplets(SEQUENCE_B)].filter((t) => a.has(t))).toEqual([]);
  });
});

describe("makePlan", () => {
  it("practises one loop and switches to the other in the second-to-last block", () => {
    for (const blocks of [6, 9]) {
      for (let seed = 1; seed <= 5; seed++) {
        const plan = makePlan(blocks, seededRng(seed));
        expect(plan.blocks).toHaveLength(blocks);
        expect(plan.transfer).toBe(blocks - 2);
        const known = triplets(plan.trained);
        plan.blocks.forEach((block, b) => {
          expect(block).toHaveLength(BLOCK_TRIALS);
          const runs = block.slice(2).map((v, i) => `${block[i]}${block[i + 1]}${v}`);
          const fromTrained = runs.filter((t) => known.has(t)).length;
          expect(fromTrained).toBe(b === plan.transfer ? 0 : runs.length);
        });
      }
    }
  });

  it("shuffles which lamp plays which part", () => {
    const firsts = new Set(Array.from({ length: 20 }, (_, s) => makePlan(6, seededRng(s)).trained.join("")));
    expect(firsts.size).toBeGreaterThan(5);
  });
});

describe("scoring", () => {
  const trial = (rt: number, errors = 0): Trial => ({ lamp: 0, rt, errors });

  it("takes the median of right-first-time trials, skipping the first", () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
    expect(blockSpeed([trial(2000), trial(300), trial(320), trial(900, 1), trial(340)])).toBe(320);
  });

  it("measures learning as the slow-down in the switched block", () => {
    expect(learningEffect([500, 450, 420, 400, 460, 380], 4)).toBe(70);
    expect(learningEffect([500, null, 420], 1)).toBeNull();
  });

  it("scores recall by runs of three from the practised loop", () => {
    const trained = [...SEQUENCE_A];
    // Typed from anywhere in the loop, it all counts.
    const rotated = [...trained.slice(5), ...trained.slice(0, 5)];
    expect(recallScore(rotated, trained)).toEqual({ hits: 10, of: 10 });
    expect(recallScore([...SEQUENCE_B], trained)).toEqual({ hits: 0, of: 10 });
    expect(recallScore([0, 0, 0], trained)).toEqual({ hits: 0, of: 1 });
  });
});
