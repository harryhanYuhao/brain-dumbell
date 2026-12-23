import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const CHEST_CHOICES = [4, 5, 6, 8, 10, 12] as const;
export const BOARD_CHOICES = [2, 3, 4, 5] as const;

export type Settings = { chests: number; boards: number };
const DEFAULTS: Settings = { chests: 6, boards: 3 };

export const bestKey = (s: Settings) => `brain-dumbell:gem-hunt-best:${s.chests}|${s.boards}`;

/** Three boards at each level; more chests means more to keep track of. */
export const gemHuntSettings = defineSettings({
  id: "gem-hunt",
  presets: {
    easy: { ...DEFAULTS, chests: 4 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, chests: 8 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      chests: pickOne(r.chests, CHEST_CHOICES, DEFAULTS.chests),
      boards: pickOne(r.boards, BOARD_CHOICES, DEFAULTS.boards),
    };
  },
  bestKey,
});
