import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import {
  CAPACITY,
  canMove,
  makeProblem,
  MAX_MOVES,
  minMoves,
  move,
  moveSchedule,
  sameTower,
  solution,
  TOWERS,
  towerKey,
  type Tower,
} from "../../app/tower/tower";

const ballCount = (t: Tower) => t.reduce((n, peg) => n + peg.length, 0);

describe("Tower of London", () => {
  it("has all 36 arrangements of three balls on pegs of 3, 2 and 1", () => {
    expect(TOWERS).toHaveLength(36);
    expect(new Set(TOWERS.map(towerKey)).size).toBe(36);
    for (const t of TOWERS) {
      expect(ballCount(t)).toBe(3);
      t.forEach((peg, i) => expect(peg.length).toBeLessThanOrEqual(CAPACITY[i]));
    }
  });

  it("only moves the top ball, onto a peg with room", () => {
    const t: Tower = [[0, 1], [2], []];
    expect(canMove(t, 0, 2)).toBe(true);
    expect(move(t, 0, 2)).toEqual([[0], [2], [1]]);
    expect(canMove(t, 2, 0)).toBe(false); // nothing to lift
    expect(canMove([[0], [1, 2], []], 0, 1)).toBe(false); // the middle peg is full
    expect(canMove(t, 1, 1)).toBe(false);
  });

  it("finds the shortest route between every pair, at most 8 moves", () => {
    let pairs = 0;
    for (const a of TOWERS) {
      for (const b of TOWERS) {
        const d = minMoves(a, b);
        expect(d).toBe(minMoves(b, a)); // every move can be undone
        if (d > 0) pairs++;
      }
    }
    // The classic count of distinct problems (Berg & Byrd, 2002).
    expect(pairs).toBe(1260);
    expect(MAX_MOVES).toBe(8);
  });

  it("gives a solution of legal single moves", () => {
    const rng = seededRng(1);
    for (let moves = 1; moves <= MAX_MOVES; moves++) {
      const p = makeProblem(moves, rng);
      expect(minMoves(p.start, p.goal)).toBe(moves);
      const route = solution(p.start, p.goal);
      expect(route).toHaveLength(moves + 1);
      expect(sameTower(route[0], p.start)).toBe(true);
      expect(sameTower(route.at(-1)!, p.goal)).toBe(true);
      for (let i = 1; i < route.length; i++) {
        const options = [0, 1, 2].flatMap((from) =>
          [0, 1, 2].filter((to) => canMove(route[i - 1], from, to)).map((to) => move(route[i - 1], from, to)),
        );
        expect(options.some((o) => sameTower(o, route[i]))).toBe(true);
      }
    }
  });

  it("carries on from where the last problem ended when it can", () => {
    const from: Tower = [[0, 1, 2], [], []];
    const p = makeProblem(3, seededRng(2), from);
    expect(sameTower(p.start, from)).toBe(true);
    expect(p.min).toBe(3);
  });

  it("still finds a problem with a stuck random source", () => {
    for (let moves = 1; moves <= MAX_MOVES; moves++) {
      expect(makeProblem(moves, () => 0).min).toBe(moves);
    }
  });

  it("ramps a session from easy to hard", () => {
    expect(moveSchedule([3, 6], 10)).toEqual([3, 3, 4, 4, 4, 5, 5, 5, 6, 6]);
    expect(moveSchedule([2, 4], 1)).toEqual([2]);
  });
});
