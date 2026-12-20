import { shuffle, type Rng } from "../lib/random";

/**
 * Visual working memory by change detection (Luck & Vogel, 1997): a set of
 * coloured squares flashes up, and after a pause one comes back, either the
 * same colour or a new one. Capacity is Cowan's K = N × (hits − false alarms).
 */

/** Ink colours (the --stroop-* palette), picked to be easy to tell apart at a glance. */
export const COLORS = ["red", "blue", "green", "yellow", "purple", "orange", "pink", "cyan", "gray"] as const;
export type ColorId = (typeof COLORS)[number];
export const colorVar = (c: ColorId) => `var(--stroop-${c})`;

/** The field is 100 units wide and FIELD_H tall; squares are SIZE units across. */
export const FIELD_H = 70;
export const SIZE = 9;
const MIN_GAP = SIZE * 1.6;
const EDGE = SIZE / 2 + 3;
// Keeps squares off the fixation cross.
const CENTRE_CLEAR = 9 + SIZE / 2;

export type Square = { x: number; y: number; color: ColorId };
export type Trial = {
  squares: Square[];
  /** Which square comes back. */
  probe: number;
  change: boolean;
  /** The colour it comes back in. */
  probeColor: ColorId;
};

/** `n` square centres, spread out and clear of the middle. */
export function placeSquares(n: number, rng: Rng = Math.random) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const placed: { x: number; y: number }[] = [];
    for (let tries = 0; placed.length < n && tries < 2000; tries++) {
      const x = EDGE + rng() * (100 - 2 * EDGE);
      const y = EDGE + rng() * (FIELD_H - 2 * EDGE);
      if (Math.hypot(x - 50, y - FIELD_H / 2) < CENTRE_CLEAR) continue;
      if (placed.every((p) => Math.hypot(p.x - x, p.y - y) >= MIN_GAP)) placed.push({ x, y });
    }
    if (placed.length === n) return placed;
  }
  // Only reachable with a broken random source: evenly round an oval.
  return Array.from({ length: n }, (_, i) => {
    const angle = (i * Math.PI * 2) / n;
    return { x: 50 + 32 * Math.cos(angle), y: FIELD_H / 2 + 22 * Math.sin(angle) };
  });
}

/** A memory array of `n` differently coloured squares and its probe. */
export function makeTrial(n: number, change: boolean, rng: Rng = Math.random): Trial {
  const colors = shuffle(COLORS, rng).slice(0, n);
  const squares = placeSquares(n, rng).map((p, i) => ({ ...p, color: colors[i] }));
  const probe = Math.floor(rng() * n);
  // A change always brings in a colour that wasn't on screen.
  const unused = COLORS.filter((c) => !colors.includes(c));
  const probeColor = change ? unused[Math.floor(rng() * unused.length)] : squares[probe].color;
  return { squares, probe, change, probeColor };
}

/** Exactly half of `count` trials (rounded down) are changes, in random order. */
export function changePlan(count: number, rng: Rng = Math.random) {
  return shuffle(
    Array.from({ length: count }, (_, i) => i < Math.floor(count / 2)),
    rng,
  );
}

export type Answer = { change: boolean; saidChange: boolean };

/** Hit and false-alarm rates; null when there were no trials of that kind. */
export function rates(answers: readonly Answer[]) {
  const changes = answers.filter((a) => a.change);
  const sames = answers.filter((a) => !a.change);
  return {
    hits: changes.length ? changes.filter((a) => a.saidChange).length / changes.length : null,
    falseAlarms: sames.length ? sames.filter((a) => a.saidChange).length / sames.length : null,
  };
}

/** Cowan's K: how many of the `n` squares you held, never below zero. */
export function cowanK(n: number, answers: readonly Answer[]) {
  const { hits, falseAlarms } = rates(answers);
  if (hits === null || falseAlarms === null) return 0;
  return Math.max(0, n * (hits - falseAlarms));
}
