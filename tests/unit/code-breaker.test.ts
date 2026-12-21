import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import { allCodes, candidates, makeSecret, scoreGuess } from "../../app/code-breaker/code-breaker";
import { bestKey, codeBreakerSettings, type Settings } from "../../app/code-breaker/settings";

describe("Code Breaker clues", () => {
  it("scores a guess the way the clue pegs read", () => {
    expect(scoreGuess([0, 1, 2, 3], [0, 1, 2, 3])).toEqual({ exact: 4, partial: 0 });
    expect(scoreGuess([0, 1, 2, 3], [1, 2, 3, 0])).toEqual({ exact: 0, partial: 4 });
    expect(scoreGuess([0, 1, 2, 3], [0, 0, 0, 0])).toEqual({ exact: 1, partial: 0 });
    // A colour only counts as many times as the code holds it.
    expect(scoreGuess([0, 0, 0, 1], [0, 0, 1, 1])).toEqual({ exact: 3, partial: 0 });
    expect(scoreGuess([0, 0, 0, 0], [0, 0, 0, 1])).toEqual({ exact: 3, partial: 0 });
    expect(scoreGuess([0, 1, 1, 1], [0, 0, 0, 0])).toEqual({ exact: 1, partial: 0 });
  });

  it("builds a secret with distinct colours, or repeated ones on demand", () => {
    const rng = seededRng(3);
    for (let i = 0; i < 50; i++) {
      const code = makeSecret(4, 6, false, rng);
      expect(code).toHaveLength(4);
      expect(new Set(code).size).toBe(4);
      expect(code.every((c) => c >= 0 && c < 6)).toBe(true);
    }
    const repeated = makeSecret(5, 2, true, seededRng(9));
    expect(repeated).toHaveLength(5);
    expect(repeated.every((c) => c >= 0 && c < 2)).toBe(true);
  });

  it("enumerates every code the setup allows", () => {
    expect(allCodes(3, 4, false)).toHaveLength(24);
    expect(allCodes(2, 4, true)).toHaveLength(16);
    const distinct = allCodes(3, 4, false);
    expect(new Set(distinct.map((c) => c.join())).size).toBe(distinct.length);
  });
});

describe("Code Breaker deduction", () => {
  it("keeps the hidden code among the ones that still fit", () => {
    const rng = seededRng(11);
    for (let i = 0; i < 30; i++) {
      const secret = makeSecret(4, 6, false, rng);
      const guess = makeSecret(4, 6, false, rng);
      const left = candidates(4, 6, false, [{ code: guess, feedback: scoreGuess(secret, guess) }]);
      expect(left).toContainEqual(secret);
      expect(left.length).toBeLessThan(allCodes(4, 6, false).length);
    }
  });

  it("rules out every code a clue contradicts", () => {
    const guess = [1, 2, 0, 5];
    const feedback = scoreGuess([1, 2, 3, 4], guess);
    expect(feedback).toEqual({ exact: 2, partial: 0 });
    const left = candidates(4, 6, false, [{ code: guess, feedback }]);
    expect(left).toHaveLength(12);
    expect(left.every((c) => {
      const scored = scoreGuess(c, guess);
      return scored.exact === feedback.exact && scored.partial === feedback.partial;
    })).toBe(true);
  });

  it("narrows to a single code once every clue is in", () => {
    const secret = [1, 2, 3, 4];
    expect(candidates(4, 6, false, [{ code: secret, feedback: scoreGuess(secret, secret) }])).toEqual([secret]);
  });

  it("handles codes that allow repeats", () => {
    const secret = [1, 1, 0, 1];
    const guess = [1, 0, 1, 1];
    expect(scoreGuess(secret, guess)).toEqual({ exact: 2, partial: 2 });
    expect(candidates(4, 3, true, [{ code: guess, feedback: scoreGuess(secret, guess) }])).toContainEqual(secret);
  });
});

describe("Code Breaker levels", () => {
  it("keeps a best per setup and recognises the presets", () => {
    expect(codeBreakerSettings.levels).toEqual(["easy", "standard", "hard"]);
    expect(bestKey(codeBreakerSettings.presets.hard as Settings)).toBe(
      "brain-dumbell:code-breaker-best:4|8|8|3|repeats",
    );
    expect(codeBreakerSettings.levelOf({ pegs: 4, colours: 8, guesses: 8, puzzles: 3, repeats: true })).toBe("hard");
    expect(codeBreakerSettings.levelOf({ pegs: 3, colours: 4, guesses: 8, puzzles: 3, repeats: false })).toBe("easy");
  });

  it("gives a code without repeats at least one colour per peg", () => {
    expect(codeBreakerSettings.sanitize({ pegs: 5, colours: 4, repeats: false })).toMatchObject({
      pegs: 5,
      colours: 5,
    });
    expect(codeBreakerSettings.sanitize("junk")).toEqual(codeBreakerSettings.presets.standard);
  });
});
