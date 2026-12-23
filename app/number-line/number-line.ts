import { shuffle, type Rng } from "../lib/random";

/**
 * Number line estimation (Siegler & Opfer, 2003): mark where a number belongs
 * on a line with only its ends labelled. Young children squash the big numbers
 * together, as if the line were logarithmic; accuracy grows with maths skill,
 * and a meta-analysis of 10,000 children found it correlates about .44 with
 * maths achievement (Schneider et al., 2018). Fractions (Siegler et al., 2011)
 * and very large numbers (Landy et al., 2013) still trip up adults.
 */

export const SCALES = ["100", "1000", "fraction1", "fraction5", "billion"] as const;
export type Scale = (typeof SCALES)[number];

export const SCALE_INFO: Record<Scale, { max: number; ends: readonly [string, string]; name: string }> = {
  "100": { max: 100, ends: ["0", "100"], name: "0 to 100" },
  "1000": { max: 1000, ends: ["0", "1,000"], name: "0 to 1,000" },
  fraction1: { max: 1, ends: ["0", "1"], name: "Fractions, 0 to 1" },
  fraction5: { max: 5, ends: ["0", "5"], name: "Fractions, 0 to 5" },
  billion: { max: 1e9, ends: ["0", "1 billion"], name: "0 to 1 billion" },
};

export type Target = { value: number; label: string };

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

function fractions(maxDenominator: number, below: number): Target[] {
  const out: Target[] = [];
  for (let b = 2; b <= maxDenominator; b++) {
    for (let a = 1; a < b * below; a++) {
      if (gcd(a, b) === 1) out.push({ value: a / b, label: `${a}/${b}` });
    }
  }
  return out;
}

/** "250 thousand", "8 million": how big numbers are said aloud. */
export function bigLabel(value: number) {
  return value < 1e6 ? `${value / 1e3} thousand` : `${value / 1e6} million`;
}

const SMALL_BIG = [
  2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2.5e5, 5e5, 7.5e5, 1e6, 2e6, 5e6, 1e7, 2.5e7, 5e7, 7.5e7,
].map((value) => ({ value, label: bigLabel(value) }));

/** Pools of candidate fractions, built once. */
const POOLS = { fraction1: fractions(12, 1), fraction5: fractions(9, 5) };

/** One candidate from each equal slice of the line, so the whole line gets used. */
function stratified(pool: readonly Target[], count: number, max: number, rng: Rng): Target[] {
  const picked: Target[] = [];
  for (let i = 0; i < count; i++) {
    const lo = (i * max) / count;
    const hi = ((i + 1) * max) / count;
    const inBin = pool.filter((t) => t.value > lo && t.value <= hi && !picked.includes(t));
    const options = inBin.length ? inBin : pool.filter((t) => !picked.includes(t));
    if (options.length) picked.push(options[Math.floor(rng() * options.length)]);
  }
  return picked;
}

/** Whole numbers from each slice, steering clear of the ends and the quarter marks. */
function wholeNumbers(max: number, count: number, rng: Rng): Target[] {
  const picked: number[] = [];
  const easy = new Set([0, max / 4, max / 2, (3 * max) / 4, max]);
  for (let i = 0; i < count; i++) {
    const lo = Math.ceil((i * max) / count);
    const hi = Math.floor(((i + 1) * max) / count);
    let value = lo;
    for (let tries = 0; tries < 12; tries++) {
      value = lo + Math.floor(rng() * (hi - lo + 1));
      if (!easy.has(value) && !picked.includes(value)) break;
    }
    picked.push(Math.min(max - 1, Math.max(1, value)));
  }
  return [...new Set(picked)].map((value) => ({ value, label: value.toLocaleString("en-GB") }));
}

/** `count` numbers to place, spread over the whole line, in a random order. */
export function makeTargets(scale: Scale, count: number, rng: Rng = Math.random): Target[] {
  const { max } = SCALE_INFO[scale];
  let targets: Target[];
  if (scale === "fraction1" || scale === "fraction5") {
    targets = stratified(POOLS[scale], count, max, rng);
  } else if (scale === "billion") {
    // A third of them in the bottom tenth, where intuition about millions goes wrong.
    const small = shuffle(SMALL_BIG, rng).slice(0, Math.round(count / 3));
    const rest = count - small.length;
    const large = Array.from({ length: rest }, (_, i) => {
      const lo = 1e8 + (i * 9e8) / rest;
      const value = Math.round((lo + rng() * (9e8 / rest)) / 1e7) * 1e7;
      return { value: Math.min(9.9e8, Math.max(1.1e8, value)), label: "" };
    }).map((t) => ({ ...t, label: bigLabel(t.value) }));
    targets = [...small, ...large];
  } else {
    targets = wholeNumbers(max, count, rng);
  }
  return shuffle(targets, rng);
}

/** Error as a share of the whole line, in percent. */
export function percentError(estimate: number, value: number, max: number) {
  return (Math.abs(estimate - value) / max) * 100;
}

/** How well a straight line through the estimates fits them: R² from 0 to 1. */
export function linearFit(points: readonly { value: number; estimate: number }[]) {
  const n = points.length;
  if (n < 2) return null;
  const mx = points.reduce((s, p) => s + p.value, 0) / n;
  const my = points.reduce((s, p) => s + p.estimate, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (const p of points) {
    sxy += (p.value - mx) * (p.estimate - my);
    sxx += (p.value - mx) ** 2;
    syy += (p.estimate - my) ** 2;
  }
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx, r2: syy === 0 ? 1 : (sxy * sxy) / (sxx * syy) };
}
