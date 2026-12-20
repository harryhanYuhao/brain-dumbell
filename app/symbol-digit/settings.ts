import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const DURATIONS = [60, 90, 120] as const;
const KEYS = ["shuffled", "fixed"] as const;

export type Settings = { durationSec: number; key: (typeof KEYS)[number] };
const DEFAULTS: Settings = { durationSec: 90, key: "shuffled" };

export const bestKey = (s: Settings) => `brain-dumbell:symbol-digit-best:${s.durationSec}|${s.key}`;

/**
 * Easy keeps the same key every run, so it can be learned. Standard shuffles
 * it, the hardest the options go, so there's no Hard.
 */
export const symbolDigitSettings = defineSettings({
  id: "symbol-digit",
  presets: {
    easy: { ...DEFAULTS, key: "fixed" },
    standard: DEFAULTS,
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      durationSec: pickOne(r.durationSec, DURATIONS, DEFAULTS.durationSec),
      key: pickOne(r.key, KEYS, DEFAULTS.key),
    };
  },
  bestKey,
});
