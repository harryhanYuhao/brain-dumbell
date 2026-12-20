import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const SET_SIZES = [3, 4, 6, 8] as const;
export const SHOW_TIMES = [
  { value: 100, label: "Blink" },
  { value: 250, label: "Quick" },
  { value: 500, label: "Relaxed" },
] as const;
export const TRIAL_COUNTS = [24, 40, 60] as const;

export type Settings = { setSize: number; showMs: number; trials: number };
const DEFAULTS: Settings = { setSize: 6, showMs: 250, trials: 40 };

export const bestKey = (s: Settings) => `brain-dumbell:snapshot-best:${s.setSize}|${s.showMs}`;

/** Fewer squares shown for longer, or more for a blink. Rounds don't change the level. */
export const snapshotSettings = defineSettings({
  id: "snapshot",
  presets: {
    easy: { ...DEFAULTS, setSize: 4, showMs: 500 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, setSize: 8, showMs: 100 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      setSize: pickOne(r.setSize, SET_SIZES, DEFAULTS.setSize),
      showMs: pickOne(r.showMs, SHOW_TIMES.map((s) => s.value), DEFAULTS.showMs),
      trials: pickOne(r.trials, TRIAL_COUNTS, DEFAULTS.trials),
    };
  },
  bestKey,
});
