import type { Rng } from "../lib/random";
import { shuffle } from "../lib/random";

/**
 * Mackworth's clock: a marker steps around a ring, one position a tick, and
 * now and then two. Nothing is said until the end, so keeping the catch rate
 * up means holding attention on a task that is almost entirely waiting.
 */

/** Ring positions, 0 at the top and going clockwise. */
export const STEPS = 12;

/** How far the marker moves on a tick: 1 normally, 2 for the skip to catch. */
export type Tick = 1 | 2;

/** Roughly one skip every dozen ticks, about the rate on Mackworth's clock. */
export const SIGNALS_PER_TICKS = 12;

export function signalsFor(ticks: number) {
  return Math.round(ticks / SIGNALS_PER_TICKS);
}

/**
 * A run of `ticks` ticks holding exactly `signals` skips. The first tick is
 * never a skip and no two skips touch, so there is always a normal step in
 * between; each skip is drawn from its own block of the run, which spreads
 * them out rather than clumping them.
 */
export function makeRun(ticks: number, signals: number, rng: Rng = Math.random): Tick[] {
  const run = Array.from({ length: Math.max(0, ticks) }, () => 1 as Tick);
  // A skip needs a normal step on either side, so half the ticks is the most
  // that fit.
  const count = Math.max(0, Math.min(signals, Math.floor(ticks / 2)));
  let previous = -1;
  for (let i = 0; i < count; i++) {
    const first = Math.max(1, previous + 2, Math.floor((i * ticks) / count));
    const end = Math.floor(((i + 1) * ticks) / count);
    // Every block is at least two ticks wide, so one slot always survives the
    // "not next to the last skip" rule.
    const slots = shuffle(
      Array.from({ length: Math.max(0, end - first) }, (_, k) => first + k),
      rng,
    );
    const slot = slots[0];
    if (slot === undefined) continue;
    run[slot] = 2;
    previous = slot;
  }
  return run;
}

/** The position after `tick` ticks: the run so far, wrapped around the ring. */
export function markerAt(run: readonly Tick[], tick: number): number {
  let moved = 0;
  for (let i = 0; i < tick && i < run.length; i++) moved += run[i];
  return moved % STEPS;
}

/** The ring positions, first at the top and clockwise, matching `markerAt`. */
export const RING: readonly { x: number; y: number }[] = Array.from({ length: STEPS }, (_, i) => {
  const angle = (i * Math.PI * 2) / STEPS;
  return { x: 50 + 40 * Math.sin(angle), y: 50 - 40 * Math.cos(angle) };
});

/**
 * Scores a run: a press on a skip is a hit, a press anywhere else is a false
 * alarm that cancels a hit. Higher is better, and pressing everything scores
 * nothing.
 */
export function assess(run: readonly Tick[], presses: readonly boolean[]) {
  let hits = 0;
  let falseAlarms = 0;
  let signals = 0;
  for (let i = 0; i < run.length; i++) {
    const signal = run[i] === 2;
    if (signal) signals++;
    if (signal && presses[i]) hits++;
    else if (!signal && presses[i]) falseAlarms++;
  }
  return { hits, falseAlarms, misses: signals - hits, signals, score: Math.max(0, hits - falseAlarms) };
}
