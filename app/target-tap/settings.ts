import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";
import { SIZE_CHOICES, type Size } from "./target-tap";

export const ROUND_CHOICES = [1, 2] as const;

export type Settings = { size: Size; rounds: number };
const DEFAULTS: Settings = { size: "medium", rounds: 1 };

export const bestKey = (s: Settings) => `brain-dumbell:target-tap-best:${s.size}|${s.rounds}`;

/** Smaller targets mean more misses; throughput takes them into account. */
export const targetTapSettings = defineSettings({
  id: "target-tap",
  presets: {
    easy: { ...DEFAULTS, size: "large" },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, size: "small" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      size: pickOne(r.size, SIZE_CHOICES, DEFAULTS.size),
      rounds: pickOne(r.rounds, ROUND_CHOICES, DEFAULTS.rounds),
    };
  },
  bestKey,
});
