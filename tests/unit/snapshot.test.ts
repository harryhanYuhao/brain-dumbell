import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import {
  changePlan,
  COLORS,
  cowanK,
  FIELD_H,
  makeTrial,
  placeSquares,
  rates,
  SIZE,
  type Answer,
} from "../../app/snapshot/snapshot";

const answers = (hits: number, changes: number, falseAlarms: number, sames: number): Answer[] => [
  ...Array.from({ length: changes }, (_, i) => ({ change: true, saidChange: i < hits })),
  ...Array.from({ length: sames }, (_, i) => ({ change: false, saidChange: i < falseAlarms })),
];

describe("Colour Snapshot", () => {
  it("colours every square differently and changes the probe to an unseen colour", () => {
    const rng = seededRng(8);
    for (let i = 0; i < 50; i++) {
      const change = i % 2 === 0;
      const t = makeTrial(8, change, rng);
      const colours = t.squares.map((s) => s.color);
      expect(new Set(colours).size).toBe(8);
      expect(t.change).toBe(change);
      if (change) expect(colours).not.toContain(t.probeColor);
      else expect(t.probeColor).toBe(colours[t.probe]);
      expect(COLORS).toContain(t.probeColor);
    }
  });

  it("spreads squares out, inside the field and off the fixation cross", () => {
    const rng = seededRng(9);
    for (let i = 0; i < 50; i++) {
      const squares = placeSquares(8, rng);
      for (const s of squares) {
        expect(s.x - SIZE / 2).toBeGreaterThan(0);
        expect(s.x + SIZE / 2).toBeLessThan(100);
        expect(s.y - SIZE / 2).toBeGreaterThan(0);
        expect(s.y + SIZE / 2).toBeLessThan(FIELD_H);
        expect(Math.hypot(s.x - 50, s.y - FIELD_H / 2)).toBeGreaterThan(SIZE);
      }
      for (let a = 0; a < squares.length; a++) {
        for (let b = a + 1; b < squares.length; b++) {
          expect(Math.hypot(squares[a].x - squares[b].x, squares[a].y - squares[b].y)).toBeGreaterThan(SIZE * 1.4);
        }
      }
    }
    // Still a full set, even when the random source is stuck.
    expect(placeSquares(8, () => 0)).toHaveLength(8);
  });

  it("makes exactly half the rounds changes", () => {
    const plan = changePlan(40, seededRng(10));
    expect(plan).toHaveLength(40);
    expect(plan.filter(Boolean)).toHaveLength(20);
  });

  it("scores capacity as Cowan's K", () => {
    // 6 squares, 75% of changes spotted, 25% false alarms: K = 6 × 0.5 = 3.
    expect(cowanK(6, answers(15, 20, 5, 20))).toBe(3);
    expect(cowanK(4, answers(20, 20, 0, 20))).toBe(4);
    // Saying "changed" to everything is no better than chance.
    expect(cowanK(6, answers(20, 20, 20, 20))).toBe(0);
    // Worse than chance doesn't go negative.
    expect(cowanK(6, answers(2, 20, 15, 20))).toBe(0);
    expect(cowanK(6, answers(3, 3, 0, 0))).toBe(0);
    expect(rates(answers(15, 20, 5, 20))).toEqual({ hits: 0.75, falseAlarms: 0.25 });
  });
});
