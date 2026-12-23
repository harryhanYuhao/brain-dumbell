import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const HIDDEN_CHOICES = ["short", "medium", "long"] as const;
export type Hidden = (typeof HIDDEN_CHOICES)[number];
/** How long the ball stays out of sight before it reaches the line, in ms. */
export const HIDDEN_RANGES: Record<Hidden, readonly [number, number]> = {
  short: [300, 700],
  medium: [600, 1200],
  long: [1000, 2000],
};
export const TRIAL_CHOICES = [10, 15, 20] as const;

export type Settings = { hidden: Hidden; trials: number };
const DEFAULTS: Settings = { hidden: "medium", trials: 10 };

export const bestKey = (s: Settings) => `brain-dumbell:arrival-time-best:${s.hidden}|${s.trials}`;

/** The longer the ball is hidden, the harder it is to time. */
export const arrivalTimeSettings = defineSettings({
  id: "arrival-time",
  presets: {
    easy: { ...DEFAULTS, hidden: "short" },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, hidden: "long" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      hidden: pickOne(r.hidden, HIDDEN_CHOICES, DEFAULTS.hidden),
      trials: pickOne(r.trials, TRIAL_CHOICES, DEFAULTS.trials),
    };
  },
  bestKey,
});
