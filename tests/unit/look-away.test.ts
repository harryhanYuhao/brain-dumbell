import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import { accuracy, DIRECTIONS, FIXATION_MS, makeTrials, opposite, type Response } from "../../app/look-away/look-away";

describe("makeTrials", () => {
  it("flashes each side equally often and points every way equally often", () => {
    const trials = makeTrials(36, seededRng(1));
    expect(trials).toHaveLength(36);
    expect(trials.filter((t) => t.cue === "left")).toHaveLength(18);
    for (const d of DIRECTIONS) expect(trials.filter((t) => t.arrow === d)).toHaveLength(12);
    for (const t of trials) expect(FIXATION_MS).toContain(t.fixationMs);
  });

  it("varies the wait before the flash", () => {
    const waits = new Set(makeTrials(36, seededRng(2)).map((t) => t.fixationMs));
    expect(waits.size).toBeGreaterThan(2);
  });
});

describe("opposite", () => {
  it("puts the arrow on the other side from the flash", () => {
    expect(opposite("left")).toBe("right");
    expect(opposite("right")).toBe("left");
  });
});

describe("accuracy", () => {
  const trial = { cue: "left" as const, arrow: "up" as const, fixationMs: 1000 };
  const r = (answer: Response["answer"]): Response => ({ trial, answer, rt: answer ? 400 : null });

  it("is the share read right, counting no answer as wrong", () => {
    expect(accuracy([r("up"), r("up"), r("left")])).toBe(67);
    expect(accuracy([r("up"), r(null)])).toBe(50);
    expect(accuracy([])).toBe(0);
  });
});
