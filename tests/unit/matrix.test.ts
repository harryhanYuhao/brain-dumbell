import { describe, expect, it } from "vitest";
import {
  ATTRIBUTES,
  describeRule,
  LEVELS,
  levelFor,
  makePuzzle,
  predictions,
  sameCell,
  puzzleSlot,
  shapeRadius,
  slotFor,
  spots,
  type Puzzle,
} from "../../app/matrix/matrix";
import { seededRng } from "../../app/lib/random";

const puzzles = (level: number, n = 40) => Array.from({ length: n }, (_, i) => makePuzzle(level, seededRng(i + 1)));
const varying = (p: Puzzle) => ATTRIBUTES.filter((a) => p.rules[a].kind !== "constant");
const column = (p: Puzzle, attr: (typeof ATTRIBUTES)[number]) =>
  [0, 1, 2].map((r) => [0, 1, 2].map((c) => p.cells[r * 3 + c][attr]));

describe("makePuzzle", () => {
  it("varies one more attribute as the levels rise", () => {
    const expected = [1, 1, 2, 2, 3, 4];
    for (let level = 1; level <= LEVELS; level++) {
      for (const p of puzzles(level, 15)) expect(varying(p)).toHaveLength(expected[level - 1]);
    }
  });

  it("only ever has one answer that fits every row", () => {
    for (let level = 1; level <= LEVELS; level++) {
      for (const p of puzzles(level)) {
        for (const attr of ATTRIBUTES) {
          expect([...predictions(attr, column(p, attr))]).toEqual([p.cells[8][attr]]);
        }
      }
    }
  });

  it("offers eight different options with the answer among them exactly once", () => {
    for (let level = 1; level <= LEVELS; level++) {
      for (const p of puzzles(level)) {
        expect(p.options).toHaveLength(8);
        expect(sameCell(p.options[p.answer], p.cells[8])).toBe(true);
        expect(p.options.filter((o) => sameCell(o, p.cells[8]))).toHaveLength(1);
        const distinct = new Set(p.options.map((o) => ATTRIBUTES.map((a) => o[a]).join()));
        expect(distinct.size).toBe(8);
      }
    }
  });

  it("can't be solved by picking the most common values", () => {
    for (const p of puzzles(6)) {
      const shares = ATTRIBUTES.map((a) => p.options.filter((o) => o[a] === p.cells[8][a]).length).sort();
      // Three attributes split the options in half; the fourth is the same in all of them.
      expect(shares).toEqual([4, 4, 4, 8]);
    }
  });

  it("starts gently: level 1 steps a number, size or shade and keeps the rest identical", () => {
    for (const p of puzzles(1)) {
      const [attr] = varying(p);
      expect(["count", "size", "shade"]).toContain(attr);
      expect(p.rules[attr].kind).toBe("progression");
      for (const other of ATTRIBUTES.filter((a) => a !== attr)) {
        expect(new Set(p.cells.map((c) => c[other])).size).toBe(1);
      }
    }
  });

  it("brings in adding up at level 4", () => {
    for (const p of puzzles(4)) expect(p.rules.count.kind).toBe("arithmetic");
  });

  it("makes the same puzzle from the same seed", () => {
    expect(makePuzzle(5, seededRng(9))).toEqual(makePuzzle(5, seededRng(9)));
  });
});

describe("predictions", () => {
  it("reads each kind of rule", () => {
    expect([...predictions("count", [[2, 2, 2], [5, 5, 5], [3, 3, 0]])]).toEqual([3]);
    expect([...predictions("count", [[1, 3, 5], [2, 4, 6], [4, 6, 0]])]).toEqual([8]);
    expect([...predictions("count", [[1, 2, 3], [4, 1, 5], [2, 5, 0]])]).toEqual([7]);
    expect([...predictions("count", [[7, 3, 4], [5, 1, 4], [6, 4, 0]])]).toEqual([2]);
    expect([...predictions("shape", [[0, 4, 2], [4, 2, 0], [2, 0, 0]])]).toEqual([4]);
    expect([...predictions("shade", [[3, 2, 1], [2, 1, 0], [3, 2, 0]])]).toEqual([1]);
  });

  it("finds every answer when the rows fit more than one rule", () => {
    // Every row holds 1, 2 and 3 (so 1), steps up by one (4), or adds up (5).
    expect([...predictions("count", [[1, 2, 3], [1, 2, 3], [2, 3, 0]])].sort()).toEqual([1, 4, 5]);
  });

  it("steps shapes from triangle to hexagon, never on to a circle", () => {
    expect(predictions("shape", [[1, 2, 3], [0, 1, 2], [2, 3, 0]]).size).toBe(0);
    expect([...predictions("shape", [[3, 2, 1], [2, 1, 0], [3, 2, 0]])]).toEqual([1]);
  });

  it("keeps answers inside each attribute's range", () => {
    // Ten shapes won't fit in a cell, whether by stepping or adding up.
    expect(predictions("count", [[3, 5, 7], [5, 7, 9], [6, 8, 0]]).size).toBe(0);
    expect(predictions("count", [[5, 4, 9], [3, 6, 9], [4, 6, 0]]).size).toBe(0);
  });
});

describe("levelFor", () => {
  it("rises evenly from level 1 to the top over a round", () => {
    expect(Array.from({ length: 12 }, (_, i) => levelFor(i, 12))).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
    expect(Array.from({ length: 8 }, (_, i) => levelFor(i, 8))).toEqual([1, 1, 2, 3, 4, 4, 5, 6]);
  });
});

describe("describeRule", () => {
  it("explains each rule in a sentence", () => {
    expect(describeRule("count", { kind: "progression", step: 2 }, [1, 3, 5])).toBe("Number: goes up by 2 each step");
    expect(describeRule("shape", { kind: "progression", step: -1 }, [3, 2, 1])).toBe("Shape: one fewer side each step");
    expect(describeRule("shade", { kind: "progression", step: 1 }, [0, 1, 2])).toBe("Shade: darker each step");
    expect(describeRule("count", { kind: "arithmetic", sign: 1 }, [1, 2, 3])).toBe(
      "Number: the first two add up to the third",
    );
    expect(describeRule("shape", { kind: "distribute" }, [0, 4, 1])).toBe(
      "Shape: every row has triangle, circle and square, in a different order",
    );
    expect(describeRule("count", { kind: "distribute" }, [2, 5, 7])).toBe(
      "Number: every row has 2, 5 and 7 shapes, in a different order",
    );
  });
});

describe("drawing", () => {
  it("draws every cell of a puzzle at one scale", () => {
    const counts = (level: number) => puzzles(level).map((p) => [puzzleSlot(p), Math.max(...p.cells.map((c) => c.count))]);
    for (let level = 1; level <= LEVELS; level++) {
      for (const [slot, most] of counts(level)) expect(slot).toBeLessThanOrEqual(slotFor(most));
    }
    expect(slotFor(1)).toBeGreaterThan(slotFor(4));
    expect(slotFor(4)).toBeGreaterThan(slotFor(9));
  });

  it("fits every shape in its cell without touching its neighbours", () => {
    for (let count = 1; count <= 9; count++) {
      const at = spots(count);
      expect(at).toHaveLength(count);
      // A puzzle's slot is never bigger than the slot for any count in it.
      const r = shapeRadius(slotFor(count), 2);
      for (const [x, y] of at) {
        expect(x - r).toBeGreaterThanOrEqual(0);
        expect(x + r).toBeLessThanOrEqual(100);
        expect(y - r).toBeGreaterThanOrEqual(0);
        expect(y + r).toBeLessThanOrEqual(100);
      }
      for (const [i, [x1, y1]] of at.entries()) {
        for (const [x2, y2] of at.slice(i + 1)) expect(Math.hypot(x1 - x2, y1 - y2)).toBeGreaterThan(2 * r);
      }
    }
  });
});
