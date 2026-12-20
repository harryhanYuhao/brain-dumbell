import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const DURATIONS = [30, 60, 90] as const;
const RULES = ["follow", "reverse"] as const;

export type Settings = {
  durationSec: number;
  rule: (typeof RULES)[number];
};
const DEFAULTS: Settings = { durationSec: 30, rule: "follow" };

export const bestKey = (s: Settings) => `brain-dumbell:two-hands-best:${s.durationSec}|${s.rule}`;

/** Following the arrows, or reversing them, for 30 seconds. Following is already the easy rule. */
export const twoHandsSettings = defineSettings({
  id: "two-hands",
  presets: {
    standard: DEFAULTS,
    hard: { ...DEFAULTS, rule: "reverse" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      durationSec: pickOne(r.durationSec, DURATIONS, DEFAULTS.durationSec),
      rule: pickOne(r.rule, RULES, DEFAULTS.rule),
    };
  },
  bestKey,
});
