import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

const PARTS = ["A", "B"] as const;
export const COUNTS = [16, 24] as const;

export type Settings = { part: (typeof PARTS)[number]; count: number };
const DEFAULTS: Settings = { part: "A", count: 16 };

export const bestKey = (s: Settings) => `brain-dumbell:trails-best:${s.part}|${s.count}`;

/**
 * Standard is Part A, numbers only, the easiest the options go, so there's no
 * Easy. Hard is Part B on the same number of circles: switching is the change.
 */
export const trailsSettings = defineSettings({
  id: "trails",
  presets: {
    standard: DEFAULTS,
    hard: { ...DEFAULTS, part: "B" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      part: pickOne(r.part, PARTS, DEFAULTS.part),
      count: pickOne(r.count, COUNTS, DEFAULTS.count),
    };
  },
  bestKey,
});
