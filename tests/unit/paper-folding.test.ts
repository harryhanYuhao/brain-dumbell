import { describe, expect, it } from "vitest";
import {
  answerOf,
  area,
  cellOf,
  chord,
  describeFold,
  GRID,
  isDiagonal,
  LEVELS,
  lineDistance,
  makeSheet,
  planFor,
  reflect,
  SHEETS,
  SQUARE,
  tryFold,
  unfold,
  type Line,
  type Point,
} from "../../app/paper-folding/folding";
import { seededRng } from "../../app/lib/random";

const RIGHT_ONTO_LEFT: Line = { a: 1, b: 0, c: 2 }; // x > 2 folds over
const BOTTOM_ONTO_TOP: Line = { a: 0, b: 1, c: 2 }; // y > 2 folds over
const DIAGONAL: Line = { a: 1, b: -1, c: 0 }; // the top-right half folds onto the bottom-left
const keys = (points: readonly Point[]) => points.map(cellOf).sort();

describe("folding", () => {
  it("folds the right half onto the left", () => {
    const fold = tryFold(SQUARE, RIGHT_ONTO_LEFT)!;
    expect(area(fold.after)).toBe(8);
    expect(area(fold.flap)).toBe(8);
    expect(fold.flap.every(([x]) => x <= 2)).toBe(true);
  });

  it("won't fold a flap that would hang off the paper", () => {
    // Folding everything left of x = 3 onto the strip to its right.
    expect(tryFold(SQUARE, { a: -1, b: 0, c: -3 })).toBeNull();
  });

  it("mirrors points across a fold line", () => {
    expect(reflect(RIGHT_ONTO_LEFT, [3.5, 1.5])).toEqual([0.5, 1.5]);
    expect(reflect(DIAGONAL, [2.5, 0.5])).toEqual([0.5, 2.5]);
  });
});

describe("unfold", () => {
  it("doubles a hole punched through two layers", () => {
    const fold = tryFold(SQUARE, RIGHT_ONTO_LEFT)!;
    expect(keys(unfold([fold], [[1.5, 0.5]])[0])).toEqual(["1,0", "2,0"]);
  });

  it("makes four holes from one punch through a sheet folded twice", () => {
    const first = tryFold(SQUARE, RIGHT_ONTO_LEFT)!;
    const second = tryFold(first.after, BOTTOM_ONTO_TOP)!;
    const holes = unfold([first, second], [[0.5, 1.5]]);
    expect(keys(holes[2])).toEqual(["0,1"]);
    expect(keys(holes[1])).toEqual(["0,1", "0,2"]);
    expect(keys(holes[0])).toEqual(["0,1", "0,2", "3,1", "3,2"]);
  });

  it("mirrors across a diagonal fold", () => {
    const fold = tryFold(SQUARE, DIAGONAL)!;
    expect(keys(unfold([fold], [[0.5, 3.5]])[0])).toEqual(["0,3", "3,0"]);
  });

  it("only doubles a hole where the flap actually covers it", () => {
    // Fold a one-square strip on the right over; a punch near the left edge goes through one layer.
    const strip = tryFold(SQUARE, { a: 1, b: 0, c: 3 })!;
    expect(keys(unfold([strip], [[0.5, 0.5]])[0])).toEqual(["0,0"]);
    expect(keys(unfold([strip], [[2.5, 0.5]])[0])).toEqual(["2,0", "3,0"]);
  });
});

describe("makeSheet", () => {
  const sheets = LEVELS.flatMap((level) =>
    Array.from({ length: SHEETS }, (_, i) =>
      [0, 1, 2].map((seed) => ({ plan: planFor(level, i), sheet: makeSheet(planFor(level, i), seededRng(seed * 100 + i)) })),
    ).flat(),
  );

  it("folds and punches as planned", () => {
    for (const { plan, sheet } of sheets) {
      expect(sheet.folds).toHaveLength(plan.folds);
      expect(sheet.punches).toHaveLength(plan.punches);
      expect(sheet.folds.some((f) => isDiagonal(f.line))).toBe(plan.diagonal);
    }
  });

  it("lands every hole in the middle of a grid square, off every crease", () => {
    for (const { sheet } of sheets) {
      for (const [x, y] of sheet.holes[0]) {
        expect(Number.isInteger(x - 0.5) && Number.isInteger(y - 0.5)).toBe(true);
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(GRID);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(GRID);
        for (const fold of sheet.folds) expect(lineDistance(fold.line, [x, y])).toBeGreaterThanOrEqual(0.25);
      }
      expect(answerOf(sheet).size).toBe(sheet.holes[0].length);
    }
  });

  it("makes the folding matter: at least two holes per punch", () => {
    for (const { sheet } of sheets) expect(sheet.holes[0].length).toBeGreaterThanOrEqual(2 * sheet.punches.length);
  });

  it("keeps every hole as the sheet opens, adding the mirrored ones", () => {
    for (const { sheet } of sheets) {
      for (let k = sheet.folds.length; k >= 1; k--) {
        const before = new Set(keys(sheet.holes[k - 1]));
        for (const key of keys(sheet.holes[k])) expect(before.has(key)).toBe(true);
      }
    }
  });

  it("makes the same sheet from the same seed", () => {
    const plan = planFor("hard", 9);
    expect(makeSheet(plan, seededRng(4))).toEqual(makeSheet(plan, seededRng(4)));
  });
});

describe("planFor", () => {
  it("gets harder through a round and punches twice at the end of a hard one", () => {
    expect(Array.from({ length: SHEETS }, (_, i) => planFor("easy", i).folds)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 2, 2]);
    expect(planFor("medium", 9)).toEqual({ folds: 3, diagonal: false, punches: 1 });
    expect(planFor("hard", 5).punches).toBe(1);
    expect(planFor("hard", 6).punches).toBe(2);
  });
});

describe("describeFold", () => {
  it("says which part folds and where to", () => {
    expect(describeFold(RIGHT_ONTO_LEFT)).toBe("the right side folds over to the left");
    expect(describeFold(BOTTOM_ONTO_TOP)).toBe("the bottom folds up");
    expect(describeFold({ a: 0, b: -1, c: -1 })).toBe("the top folds down");
    expect(describeFold(DIAGONAL)).toBe("the top-right part folds over to the bottom left");
    expect(describeFold({ a: -1, b: -1, c: -3 })).toBe("the top-left part folds over to the bottom right");
  });
});

describe("chord", () => {
  it("finds where a fold line crosses the paper", () => {
    expect(chord(SQUARE, RIGHT_ONTO_LEFT)?.map((p) => [...p]).sort()).toEqual([
      [2, 0],
      [2, 4],
    ]);
    expect(chord(SQUARE, DIAGONAL)?.map((p) => [...p]).sort()).toEqual([
      [0, 0],
      [4, 4],
    ]);
  });
});
