import { shuffle, type Rng } from "../lib/random";

/**
 * The attentional blink (Raymond, Shapiro & Arnell, 1992; Chun & Potter,
 * 1995): letters flash past about ten a second with two digits among them.
 * Spotting the first digit ties attention up for a few hundred milliseconds,
 * so a second digit arriving in that window is often missed, unless it comes
 * straight after the first.
 */

// No letters that look like digits (B, D, G, I, O, Q, S, Z).
export const LETTERS = [..."ACEFHJKLMNPRTUVWXY"];
export const DIGITS = [..."23456789"];
/** How many items after the first digit the second one comes. */
export const LAGS = [1, 2, 3, 5, 7] as const;
export const STREAM_LENGTH = 20;
/** Where in the stream the first digit can fall. */
const FIRST_AT = [4, 8] as const;

export type Stream = {
  items: string[];
  /** Index of the first digit. */
  first: number;
  lag: number;
  digits: [string, string];
};

export function makeStream(lag: number, rng: Rng = Math.random): Stream {
  const first = FIRST_AT[0] + Math.floor(rng() * (FIRST_AT[1] - FIRST_AT[0] + 1));
  const d1 = DIGITS[Math.floor(rng() * DIGITS.length)];
  const others = DIGITS.filter((d) => d !== d1);
  const d2 = others[Math.floor(rng() * others.length)];
  const items: string[] = [];
  for (let i = 0; i < STREAM_LENGTH; i++) {
    if (i === first) items.push(d1);
    else if (i === first + lag) items.push(d2);
    else {
      // No letter comes back within two places, so a digit is never
      // sandwiched between two copies of the same letter.
      const banned = new Set([items[i - 1], items[i - 2]]);
      const pool = LETTERS.filter((l) => !banned.has(l));
      items.push(pool[Math.floor(rng() * pool.length)]);
    }
  }
  return { items, first, lag, digits: [d1, d2] };
}

/** Every lag equally often, in random order. Assumes `count` divides evenly. */
export function lagPlan(count: number, rng: Rng = Math.random) {
  const each = Math.max(1, Math.round(count / LAGS.length));
  return shuffle(LAGS.flatMap((lag) => Array.from({ length: each }, () => lag)), rng);
}

export type Report = { lag: number; first: boolean; second: boolean };

export function scoreReport(stream: Stream, picks: readonly string[]): Report {
  return {
    lag: stream.lag,
    first: picks.includes(stream.digits[0]),
    second: picks.includes(stream.digits[1]),
  };
}

export type LagPoint = {
  lag: number;
  /** Share of trials where the second digit was caught, given the first was. */
  caught: number | null;
  /** Trials at this lag where the first digit was caught. */
  trials: number;
};

/** The blink curve: second-digit accuracy by lag, counting only trials where the first was seen. */
export function blinkCurve(reports: readonly Report[]): LagPoint[] {
  return LAGS.map((lag) => {
    const seen = reports.filter((r) => r.lag === lag && r.first);
    return {
      lag,
      caught: seen.length ? seen.filter((r) => r.second).length / seen.length : null,
      trials: seen.length,
    };
  });
}

/**
 * How deep the blink is: second-digit accuracy at the longest lag minus the
 * worst of lags 2 and 3, in percentage points. Null without enough data.
 */
export function blinkDepth(curve: readonly LagPoint[]) {
  const late = curve.find((p) => p.lag === LAGS.at(-1))?.caught;
  const dips = curve.filter((p) => (p.lag === 2 || p.lag === 3) && p.caught !== null).map((p) => p.caught!);
  if (late === null || late === undefined || dips.length === 0) return null;
  return Math.round((late - Math.min(...dips)) * 100);
}
