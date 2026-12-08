import { describe, expect, it } from "vitest";
import { centreLine, type Snake } from "../../app/two-snakes/TwoSnakesGame";

const snake = (body: [number, number][], prev: [number, number][]): Snake => ({
  body: body.map(([x, y]) => ({ x, y })),
  prev: prev.map(([x, y]) => ({ x, y })),
  dir: "up",
  queue: [],
  food: null,
  eaten: 0,
  crash: null,
});

describe("centreLine", () => {
  // Moved up one square: (5,7)(5,8)(5,9) → (5,6)(5,7)(5,8).
  const moved = snake([[5, 6], [5, 7], [5, 8]], [[5, 7], [5, 8], [5, 9]]);

  it("starts from the old position and ends at the new one", () => {
    expect(centreLine(moved, 0, 10)).toEqual([{ x: 5, y: 7 }, { x: 5, y: 7 }, { x: 5, y: 8 }, { x: 5, y: 9 }]);
    expect(centreLine(moved, 1, 10)).toEqual([{ x: 5, y: 6 }, { x: 5, y: 7 }, { x: 5, y: 8 }, { x: 5, y: 8 }]);
  });

  it("glides head and tail part of the way in between", () => {
    expect(centreLine(moved, 0.5, 10)).toEqual([{ x: 5, y: 6.5 }, { x: 5, y: 7 }, { x: 5, y: 8 }, { x: 5, y: 8.5 }]);
  });

  it("keeps the tail still while the snake grows", () => {
    const grew = snake([[5, 6], [5, 7], [5, 8], [5, 9]], [[5, 7], [5, 8], [5, 9]]);
    expect(centreLine(grew, 0.5, 10).at(-1)).toEqual({ x: 5, y: 9 });
  });

  it("keeps the tail on the corner it is going round", () => {
    // L-shaped: tail at (4,9) turning up through the corner at (5,9).
    const cornered = snake([[5, 7], [5, 8], [5, 9]], [[5, 8], [5, 9], [4, 9]]);
    // Halfway, the line still bends at the corner rather than cutting across it.
    expect(centreLine(cornered, 0.5, 10)).toEqual([{ x: 5, y: 7.5 }, { x: 5, y: 8 }, { x: 5, y: 9 }, { x: 4.5, y: 9 }]);
  });

  it("slides off the edge instead of jumping across a wrapped board", () => {
    // Head wrapped from the top row (y 0) to the bottom row (y 9).
    const wrapped = snake([[5, 9], [5, 0], [5, 1]], [[5, 0], [5, 1], [5, 2]]);
    // One continuous line running past the bottom edge; the board draws a copy
    // shifted up a whole board, so the rest shows at the top.
    expect(centreLine(wrapped, 0.5, 10)).toEqual([{ x: 5, y: 9.5 }, { x: 5, y: 10 }, { x: 5, y: 11 }, { x: 5, y: 11.5 }]);
  });
});
