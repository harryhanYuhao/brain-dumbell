import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const PAIR_COUNTS = [6, 8, 10, 12] as const;

export type Settings = { pairs: number };
const DEFAULTS: Settings = { pairs: 8 };

export const bestKey = (s: Settings) => `brain-dumbell:pairs-best:${s.pairs}`;

export const pairsSettings = defineSettings({
  id: "pairs",
  presets: {
    easy: { pairs: 6 },
    standard: DEFAULTS,
    hard: { pairs: 12 },
  },
  sanitize: (raw): Settings => ({ pairs: pickOne(asRecord(raw).pairs, PAIR_COUNTS, DEFAULTS.pairs) }),
  bestKey,
});
