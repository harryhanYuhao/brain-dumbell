import type { Rng } from "../lib/random";
import { normalCdf } from "../lib/stats";

/**
 * Number sense is measured the way Panamath (Halberda et al., 2008) does it:
 * two clouds of dots flash too briefly to count, you say which has more, and
 * a Weber fraction w is fitted to your answers. w is how noisy your sense of
 * "how many" is: the smallest difference you notice, as a share of the amount.
 */

/** Larger ÷ smaller count, easiest first. The staircase walks along these. */
export const RATIOS = [2, 1.6, 1.4, 1.3, 1.22, 1.16, 1.12, 1.09, 1.06] as const;

export type Side = "left" | "right";
export type Dot = { x: number; y: number; r: number };
/**
 * "size": dots are the same size on both sides, so the side with more dots
 * also has more ink. "area": both sides have the same total ink, so the side
 * with more dots has smaller ones. Mixing the two stops ink being a shortcut.
 */
export type Control = "size" | "area";
export type Trial = {
  ratioIndex: number;
  counts: Record<Side, number>;
  dots: Record<Side, Dot[]>;
  more: Side;
  control: Control;
};

/** Each side's dots sit in a 100 × 100 panel, within this radius of its centre. */
const SPREAD = 44;
const BASE_R = 2.5;
const SMALLER = [12, 30] as const;

function scatter(radii: number[], rng: Rng): Dot[] {
  let gap = 1.5;
  for (let attempt = 0; attempt < 8; attempt++, gap *= 0.7) {
    const dots: Dot[] = [];
    for (let tries = 0; dots.length < radii.length && tries < 6000; tries++) {
      const r = radii[dots.length];
      const angle = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng()) * (SPREAD - r);
      const x = 50 + Math.cos(angle) * dist;
      const y = 50 + Math.sin(angle) * dist;
      if (dots.every((d) => Math.hypot(d.x - x, d.y - y) >= d.r + r + gap)) dots.push({ x, y, r });
    }
    if (dots.length === radii.length) return dots;
  }
  // Only reachable with a broken random source: a sunflower spiral, which
  // spaces dots evenly without any randomness.
  const step = (SPREAD - Math.max(...radii)) / Math.sqrt(radii.length);
  return radii.map((r, i) => {
    const angle = i * 2.39996; // the golden angle
    const dist = step * Math.sqrt(i + 0.5);
    return { x: 50 + Math.cos(angle) * dist, y: 50 + Math.sin(angle) * dist, r };
  });
}

export function makeTrial(ratioIndex: number, rng: Rng = Math.random): Trial {
  const ratio = RATIOS[Math.min(Math.max(ratioIndex, 0), RATIOS.length - 1)];
  const small = SMALLER[0] + Math.floor(rng() * (SMALLER[1] - SMALLER[0] + 1));
  const large = Math.max(small + 1, Math.round(small * ratio));
  const more: Side = rng() < 0.5 ? "left" : "right";
  const control: Control = rng() < 0.5 ? "size" : "area";
  const counts = more === "left" ? { left: large, right: small } : { left: small, right: large };
  const average = (small + large) / 2;
  const radii = (n: number) => {
    const r = control === "size" ? BASE_R : BASE_R * Math.sqrt(average / n);
    // ±20% per dot, so comparing single dots tells you nothing.
    return Array.from({ length: n }, () => r * (0.8 + rng() * 0.4));
  };
  return {
    ratioIndex,
    counts,
    dots: { left: scatter(radii(counts.left), rng), right: scatter(radii(counts.right), rng) },
    more,
    control,
  };
}

// A small chance of slipping on any trial, so one careless miss on an easy
// pair doesn't wreck the estimate.
const LAPSE = 0.02;
const W_RANGE = [0.05, 1] as const;
const W_STEP = 0.005;

/** Chance of picking the larger of `a` and `b` for someone with Weber fraction `w`. */
export function chanceRight(a: number, b: number, w: number) {
  const z = Math.abs(a - b) / (w * Math.sqrt(a * a + b * b));
  return LAPSE / 2 + (1 - LAPSE) * normalCdf(z);
}

export type Answer = { counts: Record<Side, number>; correct: boolean };

/** The Weber fraction that best explains `answers` (maximum likelihood). */
export function fitWeber(answers: readonly Answer[]) {
  let best: { w: number; logLikelihood: number } = { w: W_RANGE[1], logLikelihood: -Infinity };
  for (let i = 0; W_RANGE[0] + i * W_STEP <= W_RANGE[1] + 1e-9; i++) {
    const w = W_RANGE[0] + i * W_STEP;
    let logLikelihood = 0;
    for (const a of answers) {
      const p = chanceRight(a.counts.left, a.counts.right, w);
      logLikelihood += Math.log(a.correct ? p : 1 - p);
    }
    if (logLikelihood > best.logLikelihood) best = { w, logLikelihood };
  }
  return Math.round(best.w * 1000) / 1000;
}

/**
 * The ratio (larger ÷ smaller) someone with Weber fraction `w` tells apart
 * three times out of four.
 */
export function ratioAt75(w: number) {
  const k = 0.6745 * w; // the 75th percentile of the normal distribution, scaled by w
  const c = 1 - k * k;
  if (c <= 0) return Infinity;
  return (1 + Math.sqrt(1 - c * c)) / c;
}
