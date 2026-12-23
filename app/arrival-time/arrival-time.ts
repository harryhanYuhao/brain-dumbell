import type { Rng } from "../lib/random";

/**
 * The prediction-motion task: a ball rolls towards a finish line, disappears
 * into a tunnel, and you press when you think it crosses the line. You have to
 * keep its motion going in your head; the longer it stays hidden, the more the
 * timing spreads (Tresilian, 1995).
 */

/** The track, in board units: the ball starts near `start` and the line is at `finish`. */
export const TRACK = { width: 400, start: 14, finish: 370 } as const;
/** The ball is always in view for at least this far, to judge its speed. */
export const MIN_VISIBLE = 100;
const SPEEDS = [60, 140] as const; // board units per second
/** Errors count up to this much either way, so one wild press can't swamp a round. */
export const MAX_ERROR_MS = 1000;

export type Run = {
  /** Where the ball sets off from. */
  from: number;
  /** Board units per second. */
  speed: number;
  /** Where the tunnel starts; it hides everything from here on. */
  tunnelAt: number;
  /** How long the ball is out of sight before it reaches the line. */
  hiddenMs: number;
  /** When the ball reaches the line, counted from when it starts moving. */
  arriveMs: number;
};

/** A run with the ball hidden for between `minMs` and `maxMs` before it arrives. */
export function makeRun([minMs, maxMs]: readonly [number, number], rng: Rng = Math.random): Run {
  const hiddenMs = Math.round(minMs + rng() * (maxMs - minMs));
  const room = TRACK.finish - TRACK.start - MIN_VISIBLE;
  const fastest = Math.min(SPEEDS[1], room / (hiddenMs / 1000));
  const slowest = Math.min(SPEEDS[0], fastest);
  const speed = slowest + rng() * (fastest - slowest);
  const tunnelAt = TRACK.finish - (speed * hiddenMs) / 1000;
  // In view for 100 to 220 units, so a run never drags on.
  const from = Math.max(TRACK.start, tunnelAt - (MIN_VISIBLE + rng() * 120));
  return { from, speed, tunnelAt, hiddenMs, arriveMs: ((TRACK.finish - from) / speed) * 1000 };
}

/** Where the ball is `ms` after it sets off. */
export const positionAt = (run: Run, ms: number) => run.from + (run.speed * ms) / 1000;

/** How early (negative) or late a press `ms` after the start was, capped either way. */
export function timingError(run: Run, ms: number) {
  return Math.max(-MAX_ERROR_MS, Math.min(MAX_ERROR_MS, Math.round(ms - run.arriveMs)));
}

/** Mean of the errors ignoring their sign: the score. */
export function meanAbsolute(errors: readonly number[]) {
  return errors.length ? Math.round(errors.reduce((s, e) => s + Math.abs(e), 0) / errors.length) : 0;
}
