import { defineSettings } from "../lib/levels";
import { asRecord, pickInt, pickOne } from "../lib/sanitize";

export const TARGET_RANGE = [2, 6] as const;
export const TRACK_TIMES = [5, 8, 12] as const;

export type Settings = { targets: number; trackSec: number };
const DEFAULTS: Settings = { targets: 3, trackSec: 8 };

export const bestKey = (s: Settings) => `brain-dumbell:tracking-best:${s.targets}|${s.trackSec}`;

/** One more dot to follow at each level. */
export const trackingSettings = defineSettings({
  id: "tracking",
  presets: {
    easy: { ...DEFAULTS, targets: 2 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, targets: 4 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      targets: pickInt(r.targets, TARGET_RANGE, DEFAULTS.targets),
      trackSec: pickOne(r.trackSec, TRACK_TIMES, DEFAULTS.trackSec),
    };
  },
  bestKey,
});
