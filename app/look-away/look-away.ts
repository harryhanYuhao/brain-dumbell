import { shuffle, type Rng } from "../lib/random";

/**
 * The antisaccade task (Hallett, 1978), as used by Miyake et al. (2000) to
 * measure inhibition: a flash on one side pulls the eyes towards it, but an
 * arrow appears on the other side, briefly, then is covered. Only by looking
 * away from the flash at once can you see which way it points.
 */

export const DIRECTIONS = ["left", "up", "right"] as const;
export type Direction = (typeof DIRECTIONS)[number];
export type Side = "left" | "right";

/** How long the flash is up before the arrow appears, as in Miyake et al. (2000). */
export const CUE_MS = 225;
/** The wait before each flash varies, so it can't be anticipated. */
export const FIXATION_MS = [1000, 1250, 1500, 1750, 2000] as const;

export type Trial = { cue: Side; arrow: Direction; fixationMs: number };

export const opposite = (side: Side): Side => (side === "left" ? "right" : "left");

/** `count` trials with the flash on each side equally often and every arrow direction in turn. */
export function makeTrials(count: number, rng: Rng = Math.random): Trial[] {
  const trials = Array.from({ length: count }, (_, i) => ({
    cue: (i % 2 ? "right" : "left") as Side,
    arrow: DIRECTIONS[Math.floor(i / 2) % DIRECTIONS.length],
    fixationMs: FIXATION_MS[Math.floor(rng() * FIXATION_MS.length)],
  }));
  return shuffle(trials, rng);
}

export type Response = { trial: Trial; answer: Direction | null; rt: number | null };

export const isCorrect = (r: Response) => r.answer === r.trial.arrow;

/** Share of arrows read correctly, as a whole percentage. */
export function accuracy(responses: readonly Response[]) {
  if (!responses.length) return 0;
  return Math.round((responses.filter(isCorrect).length / responses.length) * 100);
}
