import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";
import { LEVELS, SHEETS, type Level } from "./folding";

export type Settings = { level: Level };

export const bestKey = (s: Settings) => `brain-dumbell:paper-folding-best:${s.level}|${SHEETS}`;

/** The game's own three schedules are the levels, so there is nothing left to customise. */
export const paperFoldingSettings = defineSettings({
  id: "paper-folding",
  presets: {
    easy: { level: "easy" },
    standard: { level: "medium" },
    hard: { level: "hard" },
  },
  customizable: false,
  sanitize: (raw): Settings => ({ level: pickOne(asRecord(raw).level, LEVELS, "medium") }),
  bestKey,
});
