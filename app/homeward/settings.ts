import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const LEG_CHOICES = [2, 3, 4, 5] as const;
export const TRIAL_CHOICES = [4, 6, 8] as const;

export type Settings = { legs: number; trials: number };
const DEFAULTS: Settings = { legs: 3, trials: 6 };

export const bestKey = (s: Settings) => `brain-dumbell:homeward-best:${s.legs}|${s.trials}`;

/** Two legs is the classic triangle completion; every extra leg is another turn to keep track of. */
export const homewardSettings = defineSettings({
  id: "homeward",
  presets: {
    easy: { ...DEFAULTS, legs: 2 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, legs: 4 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      legs: pickOne(r.legs, LEG_CHOICES, DEFAULTS.legs),
      trials: pickOne(r.trials, TRIAL_CHOICES, DEFAULTS.trials),
    };
  },
  bestKey,
});
