import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

/** How long the arrow stays up before it's covered. */
export const TARGET_TIMES = [300, 200, 150, 100] as const;
export const TRIAL_CHOICES = [24, 36, 48] as const;

export type Settings = { targetMs: number; trials: number };
const DEFAULTS: Settings = { targetMs: 150, trials: 36 };

export const bestKey = (s: Settings) => `brain-dumbell:look-away-best:${s.targetMs}|${s.trials}`;

/** 150 ms is the arrow time in Miyake et al. (2000); Easy doubles it. */
export const lookAwaySettings = defineSettings({
  id: "look-away",
  presets: {
    easy: { ...DEFAULTS, targetMs: 300 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, targetMs: 100 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      targetMs: pickOne(r.targetMs, TARGET_TIMES, DEFAULTS.targetMs),
      trials: pickOne(r.trials, TRIAL_CHOICES, DEFAULTS.trials),
    };
  },
  bestKey,
});
