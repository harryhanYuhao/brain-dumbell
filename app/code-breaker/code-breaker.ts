import { shuffle, type Rng } from "../lib/random";

/**
 * Mastermind, as a reasoning exercise. The codemaker hides a row of coloured
 * pegs; every guess comes back with two counts and nothing else — how many pegs
 * are the right colour in the right place, and how many are the right colour in
 * the wrong place. The only way through is to reason about the set of codes
 * that still fit, which is exactly the hypothesis-testing the game is good at
 * teaching (see the PLoS Biology paper on Mastermind as a reasoning exercise).
 */

/** The palette, in the order the pegs are offered. Names decide the peg tokens. */
export const COLOURS = ["red", "blue", "green", "amber", "purple", "cyan", "brown", "pink"] as const;
export type Colour = (typeof COLOURS)[number];

/** A code is one colour index per peg. */
export type Code = readonly number[];
/** Right colour in the right place, and right colour in the wrong place. */
export type Feedback = { exact: number; partial: number };
export type Guess = { code: Code; feedback: Feedback };

export const MIN_PEGS = 3;
export const MAX_PEGS = 5;
export const MIN_COLOURS = 4;
export const MAX_COLOURS = COLOURS.length;

/** A secret code: `pegs` colours, all distinct unless `repeats`. */
export function makeSecret(
  pegs: number,
  colours: number,
  repeats: boolean,
  rng: Rng = Math.random,
): number[] {
  if (repeats) return Array.from({ length: pegs }, () => Math.floor(rng() * colours));
  // Sampling a shuffled palette rather than retrying keeps this bounded.
  return shuffle(
    Array.from({ length: colours }, (_, i) => i),
    rng,
  ).slice(0, pegs);
}

/** How `guess` scores against `secret`: pegs in place, then pegs misplaced. */
export function scoreGuess(secret: Code, guess: Code): Feedback {
  let exact = 0;
  const missing = new Map<number, number>();
  const extra = new Map<number, number>();
  for (let i = 0; i < guess.length; i++) {
    if (secret[i] === guess[i]) {
      exact++;
      continue;
    }
    missing.set(secret[i], (missing.get(secret[i]) ?? 0) + 1);
    extra.set(guess[i], (extra.get(guess[i]) ?? 0) + 1);
  }
  let partial = 0;
  // A colour can only be counted once, so take the smaller of the two counts.
  for (const [colour, count] of extra) partial += Math.min(count, missing.get(colour) ?? 0);
  return { exact, partial };
}

// The board asks for every code after each guess, and the set never changes
// within a run, so enumerating it once per setup is enough.
const codeCache = new Map<string, Code[]>();
// Only the setups in play are worth keeping: a curious player could otherwise
// pile up an enumeration for every palette and code length they try.
const CACHE_LIMIT = 8;

/** Every code the setup allows: colours^pegs with repeats, permutations without. */
export function allCodes(pegs: number, colours: number, repeats: boolean): Code[] {
  const key = `${pegs}|${colours}|${repeats}`;
  const cached = codeCache.get(key);
  if (cached) return cached;

  const codes: Code[] = [];
  if (repeats) {
    for (let i = 0; i < colours ** pegs; i++) {
      const code: number[] = [];
      let rest = i;
      for (let p = 0; p < pegs; p++) {
        code.push(rest % colours);
        rest = Math.floor(rest / colours);
      }
      codes.push(code);
    }
  } else {
    const build = (prefix: number[]) => {
      if (prefix.length === pegs) {
        codes.push(prefix);
        return;
      }
      for (let c = 0; c < colours; c++) if (!prefix.includes(c)) build([...prefix, c]);
    };
    build([]);
  }
  codeCache.set(key, codes);
  if (codeCache.size > CACHE_LIMIT) {
    // Map keeps insertion order, so the first key is the one to drop.
    const oldest = codeCache.keys().next().value;
    if (oldest !== undefined) codeCache.delete(oldest);
  }
  return codes;
}

/** The codes still possible once every guess so far is taken into account. */
export function candidates(
  pegs: number,
  colours: number,
  repeats: boolean,
  guesses: readonly Guess[],
): Code[] {
  return allCodes(pegs, colours, repeats).filter((code) =>
    guesses.every(({ code: guess, feedback }) => {
      const scored = scoreGuess(code, guess);
      return scored.exact === feedback.exact && scored.partial === feedback.partial;
    }),
  );
}
