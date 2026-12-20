import type { Rng } from "../lib/random";
import { mean } from "../lib/stats";

/**
 * A useful-field-of-view style task, like the speed training in the ACTIVE
 * study: one brief flash shows a ring in the centre and a star out at the
 * edge, then a mask of noise wipes it. You report the ring's gap and where the
 * star was, and the flash gets shorter as you get both right.
 */

/** Flash lengths, longest (easiest) first: whole frames at 60 Hz. */
export const DURATIONS = [500, 400, 317, 250, 200, 167, 133, 100, 83, 67, 50, 33, 17] as const;

/** Directions out from the centre, clockwise from the top. */
export const SPOKES = ["top", "top right", "right", "bottom right", "bottom", "bottom left", "left", "top left"] as const;
export const SPOKE_COUNT = SPOKES.length;
/** How far out the star sits, in a 100 × 100 field. */
export const TARGET_RING = 40;
const CLUTTER_RINGS = [20, 30, 40];

export type Gap = "up" | "down";
export type Point = { x: number; y: number };
export type Stroke = { x1: number; y1: number; x2: number; y2: number };
export type Trial = {
  gap: Gap;
  spoke: number;
  /** Outline triangles crowding the field; empty without clutter. */
  distractors: Point[];
  /** The noise that wipes the flash. */
  mask: Stroke[];
};

export function spokePoint(spoke: number, ring: number): Point {
  const angle = (spoke * Math.PI * 2) / SPOKE_COUNT;
  return { x: 50 + ring * Math.sin(angle), y: 50 - ring * Math.cos(angle) };
}

function maskStrokes(rng: Rng): Stroke[] {
  const strokes: Stroke[] = [];
  // Long strokes everywhere, plus short dense ones over the centre ring.
  for (let i = 0; i < 150; i++) {
    const centre = i < 40;
    const x = centre ? 50 + (rng() - 0.5) * 18 : rng() * 100;
    const y = centre ? 50 + (rng() - 0.5) * 18 : rng() * 100;
    const length = centre ? 3 + rng() * 4 : 6 + rng() * 8;
    const angle = rng() * Math.PI;
    const dx = (Math.cos(angle) * length) / 2;
    const dy = (Math.sin(angle) * length) / 2;
    strokes.push({ x1: x - dx, y1: y - dy, x2: x + dx, y2: y + dy });
  }
  return strokes;
}

export function makeTrial(clutter: boolean, rng: Rng = Math.random): Trial {
  const spoke = Math.floor(rng() * SPOKE_COUNT);
  const distractors = clutter
    ? CLUTTER_RINGS.flatMap((ring) =>
        Array.from({ length: SPOKE_COUNT }, (_, s) => s)
          .filter((s) => !(ring === TARGET_RING && s === spoke))
          .map((s) => spokePoint(s, ring)),
      )
    : [];
  return { gap: rng() < 0.5 ? "up" : "down", spoke, distractors, mask: maskStrokes(rng) };
}

/** Path for a ring of radius `r` around (cx, cy) with its gap at the top or bottom. */
export function ringPath(cx: number, cy: number, r: number, gap: Gap) {
  const half = (24 * Math.PI) / 180;
  const sign = gap === "up" ? -1 : 1;
  const x1 = cx + r * Math.sin(half);
  const x2 = cx - r * Math.sin(half);
  const y = cy + sign * r * Math.cos(half);
  // The long way round from one side of the gap to the other.
  return `M ${x1} ${y} A ${r} ${r} 0 1 ${gap === "up" ? 1 : 0} ${x2} ${y}`;
}

/** Five-pointed star centred on (cx, cy). */
export function starPath(cx: number, cy: number, r: number) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? r : r * 0.45;
    return `${cx + radius * Math.sin(angle)},${cy - radius * Math.cos(angle)}`;
  });
  return `M ${points.join(" L ")} Z`;
}

/** Upward outline triangle centred on (cx, cy). */
export function trianglePath(cx: number, cy: number, r: number) {
  return `M ${cx} ${cy - r} L ${cx + r * 0.87} ${cy + r * 0.5} L ${cx - r * 0.87} ${cy + r * 0.5} Z`;
}

/**
 * The flash length you handle about 71% of the time: the average at the
 * staircase's turning points, skipping the first two while it finds its
 * level. With too few turning points, the average of the last few flashes.
 */
export function threshold(levels: readonly number[], reversals: readonly number[]) {
  const settled = reversals.slice(2).slice(-6);
  const used = settled.length >= 2 ? settled : levels.slice(-6);
  return Math.round(mean(used.map((l) => DURATIONS[l])) ?? DURATIONS[0]);
}
