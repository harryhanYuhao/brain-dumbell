import { defineSettings } from "../lib/levels";
import { asRecord, pickBool, pickInt } from "../lib/sanitize";

export type Settings = {
  size: number;
  markFound: boolean;
  reshuffle: boolean;
};

export const SIZE_RANGE = [3, 9] as const;

/** The classic 5 × 5 table, with found numbers marked. */
export const DEFAULT_SCHULTE: Settings = {
  size: 5,
  markFound: true,
  reshuffle: false,
};

export const bestKey = (s: Settings) =>
  `brain-dumbell:schulte-best:${s.size}|${s.markFound ? "mark" : "nomark"}|${s.reshuffle ? "shuffle" : "fixed"}`;

/**
 * Two rows and columns more at each level. Easy is the 3 × 3 board the game
 * used to start on, so bests from back then count as Easy.
 */
export const schulteSettings = defineSettings({
  id: "schulte",
  presets: {
    easy: { ...DEFAULT_SCHULTE, size: 3 },
    standard: DEFAULT_SCHULTE,
    hard: { ...DEFAULT_SCHULTE, size: 7 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      size: pickInt(r.size, SIZE_RANGE, DEFAULT_SCHULTE.size),
      markFound: pickBool(r.markFound, DEFAULT_SCHULTE.markFound),
      reshuffle: pickBool(r.reshuffle, DEFAULT_SCHULTE.reshuffle),
    };
  },
  bestKey,
});
