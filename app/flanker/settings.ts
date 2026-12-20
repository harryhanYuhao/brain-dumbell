import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const DURATIONS = [30, 60, 90] as const;
const POSITIONS = ["fixed", "jitter"] as const;
export const SIDES = [2, 3] as const;

export type Settings = {
  durationSec: number;
  position: (typeof POSITIONS)[number];
  flankers: number;
};
const DEFAULTS: Settings = { durationSec: 30, position: "fixed", flankers: 2 };

export const bestKey = (s: Settings) =>
  `brain-dumbell:flanker-best:${s.durationSec}|${s.position}|${s.flankers}`;

/**
 * Standard is the classic five arrows in the centre, the easiest the options
 * go, so there's no Easy. Hard adds two arrows and makes them jump around.
 */
export const flankerSettings = defineSettings({
  id: "flanker",
  presets: {
    standard: DEFAULTS,
    hard: { ...DEFAULTS, position: "jitter", flankers: 3 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      durationSec: pickOne(r.durationSec, DURATIONS, DEFAULTS.durationSec),
      position: pickOne(r.position, POSITIONS, DEFAULTS.position),
      flankers: pickOne(r.flankers, SIDES, DEFAULTS.flankers),
    };
  },
  bestKey,
});
