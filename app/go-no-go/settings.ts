import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const TRIAL_COUNTS = [15, 30, 60] as const;
export const WINDOWS = [
  { value: 900, label: "Relaxed" },
  { value: 650, label: "Normal" },
  { value: 450, label: "Quick" },
] as const;

export type Settings = { trials: number; windowMs: number };
const DEFAULTS: Settings = { trials: 15, windowMs: 650 };

export const bestKey = (s: Settings) =>
  `brain-dumbell:go-no-go-best:${s.trials}|${s.windowMs}`;

/** Each level gives the shapes less time on screen. */
export const goNoGoSettings = defineSettings({
  id: "go-no-go",
  presets: {
    easy: { ...DEFAULTS, windowMs: 900 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, windowMs: 450 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      trials: pickOne(r.trials, TRIAL_COUNTS, DEFAULTS.trials),
      windowMs: pickOne(
        r.windowMs,
        WINDOWS.map((w) => w.value),
        DEFAULTS.windowMs,
      ),
    };
  },
  bestKey,
});
