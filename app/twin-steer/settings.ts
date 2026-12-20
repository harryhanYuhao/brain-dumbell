import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const DURATIONS = [30, 60, 90] as const;
const SPEEDS = ["steady", "quick"] as const;

export type Settings = { durationSec: number; speed: (typeof SPEEDS)[number] };
const DEFAULTS: Settings = { durationSec: 60, speed: "steady" };

export const bestKey = (s: Settings) => `brain-dumbell:twin-steer-best:${s.durationSec}|${s.speed}`;

/** Steady or quick dots for a minute. Steady is already the slower speed, so no Easy level. */
export const twinSteerSettings = defineSettings({
  id: "twin-steer",
  presets: {
    standard: DEFAULTS,
    hard: { ...DEFAULTS, speed: "quick" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      durationSec: pickOne(r.durationSec, DURATIONS, DEFAULTS.durationSec),
      speed: pickOne(r.speed, SPEEDS, DEFAULTS.speed),
    };
  },
  bestKey,
});
