import { shuffle, type Rng } from "../lib/random";

/**
 * The automated operation span task (Turner & Engle, 1989; Unsworth et al.,
 * 2005). Letters to remember alternate with sums to check, and at the end of
 * each set the letters are recalled in order. Holding things in mind while
 * doing something else is what working memory is for, and this measure of it
 * tracks reasoning ability far more closely than simply repeating a list back.
 */

/** The letter set from the published task: no vowels, nothing that sounds alike. */
export const LETTERS = ["F", "H", "J", "K", "L", "N", "P", "Q", "R", "S", "T", "Y"] as const;

/** How long each letter stays up, as in the published task. */
export const LETTER_MS = 800;

/**
 * The share of sums that must be right for a run to count. Ignoring the sums
 * makes remembering the letters easy, so the published task set this bar too.
 */
export const SUM_CRITERION = 0.85;

export type Sum = { text: string; truth: boolean };

const int = (lo: number, hi: number, rng: Rng) => lo + Math.floor(rng() * (hi - lo + 1));

/** A sum like "(8 ÷ 2) + 3 = 7", right or wrong with equal odds. */
export function makeSum(rng: Rng = Math.random): Sum {
  let first: string;
  let value: number;
  if (rng() < 0.5) {
    const a = int(1, 9, rng);
    const b = int(2, 9, rng);
    first = `(${a} × ${b})`;
    value = a * b;
  } else {
    const b = int(2, 9, rng);
    const q = int(1, 9, rng);
    first = `(${b * q} ÷ ${b})`;
    value = q;
  }
  const c = int(1, 9, rng);
  const plus = rng() < 0.5 || value - c < 0;
  const answer = plus ? value + c : value - c;
  const truth = rng() < 0.5;
  let shown = answer;
  if (!truth) {
    const off = int(1, 3, rng);
    shown = rng() < 0.5 && answer - off >= 0 ? answer - off : answer + off;
  }
  return { text: `${first} ${plus ? "+" : "−"} ${c} = ${shown}`, truth };
}

/** `count` different letters for one set. */
export function pickLetters(count: number, rng: Rng = Math.random): string[] {
  return shuffle(LETTERS, rng).slice(0, Math.min(count, LETTERS.length));
}

/** Every set size from `min` to `max`, `rounds` times each, in a random order. */
export function planSets(min: number, max: number, rounds: number, rng: Rng = Math.random): number[] {
  const sizes = Array.from({ length: Math.max(0, max - min + 1) }, (_, i) => min + i);
  return shuffle(
    Array.from({ length: rounds }, () => sizes).flat(),
    rng,
  );
}

/** Letters recalled in their right place; null marks a position left blank. */
export function scoreRecall(shown: readonly string[], recalled: readonly (string | null)[]) {
  return shown.filter((letter, i) => recalled[i] === letter).length;
}
