import { defineSettings } from "../lib/levels";
import { asRecord, pickInt, pickOne } from "../lib/sanitize";

export const BOARD_SIZES = [
  { value: "standard", label: "Standard", grid: 3, block: 16, maxWidth: "26rem" },
  { value: "large", label: "Large", grid: 4, block: 12, maxWidth: "36rem" },
  { value: "huge", label: "Huge", grid: 5, block: 10, maxWidth: "46rem" },
] as const;
export type BoardSize = (typeof BOARD_SIZES)[number]["value"];

const LAYOUTS = ["random", "grid"] as const;
type Layout = (typeof LAYOUTS)[number];

export const SPEEDS = [
  { value: 1000, label: "Slow" },
  { value: 800, label: "Normal" },
  { value: 600, label: "Fast" },
] as const;
const DIRECTIONS = ["forward", "backward"] as const;
export const START_RANGE = [2, 5] as const;

export type Settings = {
  direction: (typeof DIRECTIONS)[number];
  stepMs: number;
  startSpan: number;
  size: BoardSize;
  layout: Layout;
};
const DEFAULTS: Settings = {
  direction: "forward",
  stepMs: 800,
  startSpan: 3,
  size: "standard",
  layout: "random",
};

export const bestKey = (s: Settings) =>
  `brain-dumbell:corsi-best:${s.direction}|${s.stepMs}|${s.size}|${s.layout}`;

/**
 * Easy is slower with the blocks in tidy rows; Hard is the classic backward
 * span. The starting length isn't in the best key, so it never changes the level.
 */
export const corsiSettings = defineSettings({
  id: "corsi",
  presets: {
    easy: { ...DEFAULTS, stepMs: 1000, layout: "grid" },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, direction: "backward" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      direction: pickOne(r.direction, DIRECTIONS, DEFAULTS.direction),
      stepMs: pickOne(r.stepMs, SPEEDS.map((s) => s.value), DEFAULTS.stepMs),
      startSpan: pickInt(r.startSpan, START_RANGE, DEFAULTS.startSpan),
      size: pickOne(r.size, BOARD_SIZES.map((b) => b.value), DEFAULTS.size),
      layout: pickOne(r.layout, LAYOUTS, DEFAULTS.layout),
    };
  },
  bestKey,
});
