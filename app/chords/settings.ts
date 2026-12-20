import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const DURATIONS = [30, 60, 90] as const;
export const WINDOWS = [40, 80, 150] as const;

export type Settings = { durationSec: number; windowMs: number };
const DEFAULTS: Settings = { durationSec: 60, windowMs: 80 };

export const bestKey = (s: Settings) => `brain-dumbell:chords-best:${s.durationSec}|${s.windowMs}`;

/** One level per sync window, for a minute. */
export const chordsSettings = defineSettings({
  id: "chords",
  presets: {
    easy: { ...DEFAULTS, windowMs: 150 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, windowMs: 40 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      durationSec: pickOne(r.durationSec, DURATIONS, DEFAULTS.durationSec),
      windowMs: pickOne(r.windowMs, WINDOWS, DEFAULTS.windowMs),
    };
  },
  bestKey,
});
