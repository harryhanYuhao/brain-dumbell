import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const SPEEDS = [
  { value: 133, label: "Slow" },
  { value: 100, label: "Normal" },
  { value: 83, label: "Fast" },
] as const;
export const TRIAL_COUNTS = [20, 30, 40] as const;

export type Settings = { soa: number; trials: number };
const DEFAULTS: Settings = { soa: 100, trials: 30 };

export const bestKey = (s: Settings) => `brain-dumbell:rapid-stream-best:${s.soa}|${s.trials}`;

/** The letters race past faster at each level. */
export const rapidStreamSettings = defineSettings({
  id: "rapid-stream",
  presets: {
    easy: { ...DEFAULTS, soa: 133 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, soa: 83 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      soa: pickOne(r.soa, SPEEDS.map((s) => s.value), DEFAULTS.soa),
      trials: pickOne(r.trials, TRIAL_COUNTS, DEFAULTS.trials),
    };
  },
  bestKey,
});
