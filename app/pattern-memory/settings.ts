import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

const SHOW_TIMES = [600, 1000, 1600] as const;

export type Settings = { showMs: number };
const DEFAULTS: Settings = { showMs: 1000 };

export const bestKey = (s: Settings) => `brain-dumbell:pattern-memory-best:${s.showMs}`;

/** The show time is the only setting, and each of its three values is a level. */
export const patternMemorySettings = defineSettings({
  id: "pattern-memory",
  presets: {
    easy: { showMs: 1600 },
    standard: DEFAULTS,
    hard: { showMs: 600 },
  },
  sanitize: (raw): Settings => ({ showMs: pickOne(asRecord(raw).showMs, SHOW_TIMES, DEFAULTS.showMs) }),
  bestKey,
  customizable: false,
});
