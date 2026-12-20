import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const SHOW_TIMES = [
  { value: 500, label: "Quick" },
  { value: 750, label: "Normal" },
  { value: 1200, label: "Relaxed" },
] as const;
export const TRIAL_COUNTS = [24, 40, 60] as const;

export type Settings = { showMs: number; trials: number };
const DEFAULTS: Settings = { showMs: 750, trials: 40 };

export const bestKey = (s: Settings) => `brain-dumbell:number-sense-best:${s.showMs}|${s.trials}`;

/** One level per show time, 40 pairs each. */
export const numberSenseSettings = defineSettings({
  id: "number-sense",
  presets: {
    easy: { ...DEFAULTS, showMs: 1200 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, showMs: 500 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      showMs: pickOne(r.showMs, SHOW_TIMES.map((s) => s.value), DEFAULTS.showMs),
      trials: pickOne(r.trials, TRIAL_COUNTS, DEFAULTS.trials),
    };
  },
  bestKey,
});
