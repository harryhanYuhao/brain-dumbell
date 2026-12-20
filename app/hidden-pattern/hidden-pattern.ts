/**
 * Hidden Pattern: a serial reaction time task (Nissen & Bullemer, 1987). One
 * of four lamps lights at a time and you press its key. Unannounced, the lamps
 * follow a 12-step loop; near the end one block switches to a different loop,
 * and how much that slows you down measures what your fingers learned.
 *
 * The two loops are Reed & Johnson's (1994) second-order conditional
 * sequences: each has every ordered pair of lamps exactly once, so neither
 * how often a lamp lights nor which lamp tends to follow which gives anything
 * away. Only the last two lamps predict the next, and no run of three is
 * shared between the loops.
 */
import { shuffle, type Rng } from "../lib/random";
import { median } from "../lib/stats";

export const LAMPS = 4;
export const KEYS = ["d", "f", "j", "k"] as const;

/** 1-2-1-3-4-2-3-1-4-3-2-4 and 1-2-3-4-1-3-2-1-4-2-4-3, counted from 0. */
export const SEQUENCE_A: readonly number[] = [0, 1, 0, 2, 3, 1, 2, 0, 3, 2, 1, 3];
export const SEQUENCE_B: readonly number[] = [0, 1, 2, 3, 0, 2, 1, 0, 3, 1, 3, 2];

export const BLOCK_TRIALS = 48;
/** How many presses the recall test asks for at the end. */
export const RECALL_PRESSES = 12;

export type Plan = {
  /** The lamp lit on each trial, block by block. */
  blocks: number[][];
  /** The block that switches to the other loop: the second to last. */
  transfer: number;
  /** The loop practised in every other block, as lamps. */
  trained: number[];
};

/**
 * A session of `blockCount` blocks. Which loop is practised, which lamp plays
 * which part, and where in the loop each block starts are all shuffled.
 */
export function makePlan(blockCount: number, rng: Rng = Math.random): Plan {
  const [practised, switched] = rng() < 0.5 ? [SEQUENCE_A, SEQUENCE_B] : [SEQUENCE_B, SEQUENCE_A];
  const lampFor = shuffle([0, 1, 2, 3], rng);
  const asLamps = (seq: readonly number[]) => seq.map((p) => lampFor[p]);
  const transfer = blockCount - 2;
  const blocks = Array.from({ length: blockCount }, (_, b) => {
    const loop = asLamps(b === transfer ? switched : practised);
    const offset = Math.floor(rng() * loop.length);
    return Array.from({ length: BLOCK_TRIALS }, (_, i) => loop[(offset + i) % loop.length]);
  });
  return { blocks, transfer, trained: asLamps(practised) };
}

export type Trial = {
  lamp: number;
  /** From the lamp lighting to the right key. */
  rt: number;
  /** Wrong keys pressed before the right one. */
  errors: number;
};

/**
 * A block's typical response time: the median over trials answered right
 * first time, leaving out the first trial, which waits on you getting ready.
 */
export const blockSpeed = (block: readonly Trial[]) =>
  median(block.slice(1).filter((t) => t.errors === 0).map((t) => t.rt));

/**
 * How much slower the switched block was than the blocks either side of it:
 * the time the learned loop was saving you.
 */
export function learningEffect(speeds: readonly (number | null)[], transfer: number): number | null {
  const before = speeds[transfer - 1];
  const during = speeds[transfer];
  const after = speeds[transfer + 1];
  if (before == null || during == null || after == null) return null;
  return during - (before + after) / 2;
}

const tripletKey = (a: number, b: number, c: number) => `${a}${b}${c}`;

/** Every run of three in a loop, including those wrapping round. */
export function triplets(loop: readonly number[]): Set<string> {
  const n = loop.length;
  return new Set(loop.map((_, i) => tripletKey(loop[i], loop[(i + 1) % n], loop[(i + 2) % n])));
}

/**
 * How many runs of three in the recalled presses come from the practised loop.
 * Guessing gets about a third of them.
 */
export function recallScore(presses: readonly number[], trained: readonly number[]) {
  const known = triplets(trained);
  let hits = 0;
  for (let i = 0; i + 2 < presses.length; i++) {
    if (known.has(tripletKey(presses[i], presses[i + 1], presses[i + 2]))) hits++;
  }
  return { hits, of: Math.max(0, presses.length - 2) };
}
