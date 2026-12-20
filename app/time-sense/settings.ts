import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const TARGETS = [3, 5, 10, 0] as const; // 0 = a random target each round
export const ROUND_COUNTS = [3, 5, 8] as const;

export type Settings = { targetSec: number; rounds: number };
const DEFAULTS: Settings = { targetSec: 5, rounds: 5 };

export const bestKey = (s: Settings) => `brain-dumbell:time-sense-best:${s.targetSec}|${s.rounds}`;

/**
 * Hard gives a new target every round instead of the same five seconds. A
 * shorter or longer fixed target isn't clearly easier, so there's no Easy.
 */
export const timeSenseSettings = defineSettings({
  id: "time-sense",
  presets: {
    standard: DEFAULTS,
    hard: { ...DEFAULTS, targetSec: 0 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      targetSec: pickOne(r.targetSec, TARGETS, DEFAULTS.targetSec),
      rounds: pickOne(r.rounds, ROUND_COUNTS, DEFAULTS.rounds),
    };
  },
  bestKey,
});
