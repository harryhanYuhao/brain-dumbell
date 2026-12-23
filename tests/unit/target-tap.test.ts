import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import {
  makeConditions,
  measure,
  nominalId,
  overallThroughput,
  RING_SIZE,
  ringPoint,
  SEQUENCE,
  summarize,
  type Condition,
  type Tap,
} from "../../app/target-tap/target-tap";

describe("the ring", () => {
  it("lights the targets up across the ring, ending where it began", () => {
    expect(SEQUENCE).toEqual([0, 5, 1, 6, 2, 7, 3, 8, 4, 0]);
    expect(new Set(SEQUENCE).size).toBe(RING_SIZE);
  });

  it("puts every target on a circle the distance across", () => {
    for (let i = 0; i < RING_SIZE; i++) {
      const p = ringPoint(i, 80);
      expect(Math.hypot(p.x - 50, p.y - 50)).toBeCloseTo(40);
    }
    expect(ringPoint(0, 80)).toEqual({ x: 50, y: 10 });
  });
});

describe("makeConditions", () => {
  it("has every distance with every width, once per round", () => {
    const conditions = makeConditions("medium", 2, seededRng(1));
    expect(conditions).toHaveLength(8);
    const keys = conditions.map((c) => `${c.amplitude}/${c.width}`).sort();
    expect(keys).toEqual(["50/10", "50/10", "50/5", "50/5", "80/10", "80/10", "80/5", "80/5"]);
  });
});

/** Taps a whole ring, each `ms` after the last, landing `off(k)` past the target along the line of the move. */
function tapRing(c: Condition, ms: number, off: (k: number) => number): Tap[] {
  return SEQUENCE.map((target, k) => {
    const to = ringPoint(target, c.amplitude);
    if (k === 0) return { ...to, t: 0 };
    const from = ringPoint(SEQUENCE[k - 1], c.amplitude);
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const d = off(k);
    return { x: to.x + ((to.x - from.x) / length) * d, y: to.y + ((to.y - from.y) / length) * d, t: k * ms };
  });
}

describe("measure and summarize", () => {
  const c = { amplitude: 80, width: 10 };

  it("times each move and spots the misses", () => {
    const moves = measure(c, tapRing(c, 400, (k) => (k === 3 ? 7 : 0)));
    expect(moves).toHaveLength(RING_SIZE);
    expect(moves.every((m) => m.ms === 400)).toBe(true);
    expect(moves.filter((m) => !m.hit)).toHaveLength(1);
    expect(moves[2].dx).toBeCloseTo(7);
  });

  it("works out throughput from the real spread of the taps", () => {
    // Alternating 2 units long and 2 short: a spread (SD) of about 2.1 units.
    const moves = measure(c, tapRing(c, 500, (k) => (k % 2 ? 2 : -2)));
    const ring = summarize(c, moves);
    const dxs = moves.map((m) => m.dx);
    const mean = dxs.reduce((a, b) => a + b, 0) / dxs.length;
    const sd = Math.sqrt(dxs.reduce((s, v) => s + (v - mean) ** 2, 0) / (dxs.length - 1));
    const ae = moves.reduce((s, m) => s + m.travelled, 0) / moves.length;
    expect(ring.ide).toBeCloseTo(Math.log2(ae / (4.133 * sd) + 1), 6);
    expect(ring.ms).toBe(500);
    expect(ring.throughput).toBeCloseTo(ring.ide / 0.5, 6);
    expect(ring.misses).toBe(0);
  });

  it("stays finite when every tap is dead centre", () => {
    const ring = summarize(c, measure(c, tapRing(c, 500, () => 0)));
    expect(Number.isFinite(ring.throughput)).toBe(true);
    expect(ring.ide).toBeGreaterThan(nominalId(c));
  });
});

describe("overallThroughput", () => {
  it("averages the rings to two decimal places", () => {
    const ring = (throughput: number) => ({ condition: { amplitude: 50, width: 5 }, ide: 3, ms: 600, throughput, misses: 0, moves: 9 });
    expect(overallThroughput([ring(4.123), ring(5.0)])).toBe(4.56);
    expect(overallThroughput([])).toBe(0);
  });
});
