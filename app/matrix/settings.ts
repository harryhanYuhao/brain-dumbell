import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const MODES = [
  { value: "pick", label: "Pick from 8" },
  { value: "build", label: "Build it" },
] as const;
type Mode = (typeof MODES)[number]["value"];
export const PUZZLE_COUNTS = [8, 12, 16] as const;

export type Settings = { mode: Mode; puzzles: number };
const DEFAULTS: Settings = { mode: "pick", puzzles: 12 };

export const bestKey = (s: Settings) => `brain-dumbell:matrix-best:${s.mode}|${s.puzzles}`;

/**
 * Picking the answer from eight, or building it yourself, over twelve puzzles
 * that already get harder as you go. There is no easier mode, so no Easy level.
 */
export const matrixSettings = defineSettings({
  id: "matrix",
  presets: {
    standard: DEFAULTS,
    hard: { ...DEFAULTS, mode: "build" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      mode: pickOne(r.mode, MODES.map((m) => m.value), DEFAULTS.mode),
      puzzles: pickOne(r.puzzles, PUZZLE_COUNTS, DEFAULTS.puzzles),
    };
  },
  bestKey,
});
