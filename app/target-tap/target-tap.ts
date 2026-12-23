import { shuffle, type Rng } from "../lib/random";

/**
 * Fitts' law (Fitts, 1954) measured the ISO 9241-9 way: tap targets in a ring,
 * each across from the last. Throughput, in bits per second, rolls speed and
 * accuracy into one number using the spread of your actual taps (the
 * "effective width"), as recommended by Soukoreff & MacKenzie (2004).
 */

/** Targets in the ring; an odd number, so each move crosses the ring. */
export const RING_SIZE = 9;
/** Board units: the board is 100 × 100. */
export const AMPLITUDES = [50, 80] as const;
export const SIZE_CHOICES = ["large", "medium", "small"] as const;
export type Size = (typeof SIZE_CHOICES)[number];
/** Target diameters for each size, in board units. */
export const WIDTHS: Record<Size, readonly [number, number]> = {
  large: [12, 8],
  medium: [10, 5],
  small: [6, 3],
};
/** The spread of hits that covers 96% of them: √(2πe) standard deviations. */
const EFFECTIVE = 4.133;

export type Point = { x: number; y: number };
export type Condition = { amplitude: number; width: number };
export type Tap = Point & { t: number };

/** Every distance with every width, shuffled, once per round. */
export function makeConditions(size: Size, rounds: number, rng: Rng = Math.random): Condition[] {
  const all = AMPLITUDES.flatMap((amplitude) => WIDTHS[size].map((width) => ({ amplitude, width })));
  return Array.from({ length: rounds }, () => shuffle(all, rng)).flat();
}

/** Centre of target `i` in a ring `amplitude` across. */
export function ringPoint(i: number, amplitude: number): Point {
  const angle = (i / RING_SIZE) * 2 * Math.PI - Math.PI / 2;
  return { x: 50 + (amplitude / 2) * Math.cos(angle), y: 50 + (amplitude / 2) * Math.sin(angle) };
}

/** The order the targets light up in, each across the ring from the last, ending where it began. */
export const SEQUENCE = Array.from({ length: RING_SIZE + 1 }, (_, k) => (k * Math.ceil(RING_SIZE / 2)) % RING_SIZE);

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

export type Movement = {
  /** Time since the previous tap. */
  ms: number;
  hit: boolean;
  /** How far past (positive) or short of the target centre the tap landed, along the line of the move. */
  dx: number;
  /** How far the tap really travelled along that line. */
  travelled: number;
};

/** The moves in one ring: `taps[0]` is the starting tap, `taps[k]` aims at target SEQUENCE[k]. */
export function measure(condition: Condition, taps: readonly Tap[]): Movement[] {
  const moves: Movement[] = [];
  for (let k = 1; k < taps.length && k < SEQUENCE.length; k++) {
    const from = ringPoint(SEQUENCE[k - 1], condition.amplitude);
    const to = ringPoint(SEQUENCE[k], condition.amplitude);
    const length = distance(from, to);
    const ux = (to.x - from.x) / length;
    const uy = (to.y - from.y) / length;
    const tap = taps[k];
    const previous = taps[k - 1];
    moves.push({
      ms: tap.t - previous.t,
      hit: distance(tap, to) <= condition.width / 2,
      dx: (tap.x - to.x) * ux + (tap.y - to.y) * uy,
      travelled: (tap.x - previous.x) * ux + (tap.y - previous.y) * uy,
    });
  }
  return moves;
}

function sd(values: readonly number[]) {
  if (values.length < 2) return 0;
  const m = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((s, v) => s + (v - m) ** 2, 0) / (values.length - 1));
}

export type RingResult = {
  condition: Condition;
  /** Effective index of difficulty, in bits. */
  ide: number;
  /** Mean time per move, in ms. */
  ms: number;
  /** Bits per second. */
  throughput: number;
  misses: number;
  moves: number;
};

/** Throughput for one ring of moves, from where the taps really landed. */
export function summarize(condition: Condition, moves: readonly Movement[]): RingResult {
  const we = Math.max(condition.width * 0.1, EFFECTIVE * sd(moves.map((m) => m.dx)));
  const ae = moves.reduce((s, m) => s + m.travelled, 0) / Math.max(1, moves.length);
  const ide = Math.log2(Math.max(0, ae) / we + 1);
  const ms = moves.reduce((s, m) => s + m.ms, 0) / Math.max(1, moves.length);
  return {
    condition,
    ide,
    ms,
    throughput: ms > 0 ? ide / (ms / 1000) : 0,
    misses: moves.filter((m) => !m.hit).length,
    moves: moves.length,
  };
}

/** The score: mean throughput over the rings, to two decimal places. */
export function overallThroughput(rings: readonly RingResult[]) {
  if (!rings.length) return 0;
  return Math.round((rings.reduce((s, r) => s + r.throughput, 0) / rings.length) * 100) / 100;
}

/** Index of difficulty for a distance and width, in bits (Shannon's form). */
export const nominalId = (c: Condition) => Math.log2(c.amplitude / c.width + 1);
