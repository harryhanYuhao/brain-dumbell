import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";
import { FORMS, type Forms } from "./letter-logic";

export const DURATIONS = [60, 90, 180] as const;

export type Settings = { forms: Forms; seconds: number };
const DEFAULTS: Settings = { forms: "baddeley", seconds: 90 };

export const bestKey = (s: Settings) => `brain-dumbell:letter-logic-best:${s.forms}|${s.seconds}`;

/**
 * Standard is Baddeley's own sentence set. Easy leaves out the negatives, and
 * Hard wraps some sentences in a second "not" and swaps A and B for other letters.
 */
export const letterLogicSettings = defineSettings({
  id: "letter-logic",
  presets: {
    easy: { ...DEFAULTS, forms: "plain" },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, forms: "twisted" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      forms: pickOne(r.forms, FORMS, DEFAULTS.forms),
      seconds: pickOne(r.seconds, DURATIONS, DEFAULTS.seconds),
    };
  },
  bestKey,
});
