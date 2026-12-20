import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const DURATIONS = [30, 60, 90] as const;
export const SIZES = [5, 6, 7] as const;
const ANGLES = ["right", "any"] as const;

export type Settings = {
  durationSec: number;
  cells: number;
  angles: (typeof ANGLES)[number];
};
const DEFAULTS: Settings = { durationSec: 60, cells: 6, angles: "right" };

export const bestKey = (s: Settings) =>
  `brain-dumbell:rotation-best:${s.durationSec}|${s.cells}|${s.angles}`;

/** Bigger shapes at each level, and Hard turns them by any angle, all for a minute. */
export const rotationSettings = defineSettings({
  id: "rotation",
  presets: {
    easy: { ...DEFAULTS, cells: 5 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, cells: 7, angles: "any" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      durationSec: pickOne(r.durationSec, DURATIONS, DEFAULTS.durationSec),
      cells: pickOne(r.cells, SIZES, DEFAULTS.cells),
      angles: pickOne(r.angles, ANGLES, DEFAULTS.angles),
    };
  },
  bestKey,
});
