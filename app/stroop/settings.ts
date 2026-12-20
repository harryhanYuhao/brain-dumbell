import { defineSettings } from "../lib/levels";
import { asRecord, pickInt, pickOne } from "../lib/sanitize";

export const COLORS = [
  { id: "red", name: "Red" },
  { id: "blue", name: "Blue" },
  { id: "green", name: "Green" },
  { id: "yellow", name: "Yellow" },
  { id: "purple", name: "Purple" },
  { id: "orange", name: "Orange" },
  { id: "pink", name: "Pink" },
  { id: "brown", name: "Brown" },
  { id: "cyan", name: "Cyan" },
  { id: "gray", name: "Gray" },
] as const;
export type ColorId = (typeof COLORS)[number]["id"];

export const DURATIONS = [20, 30, 60] as const;
const MODES = ["classic", "switch", "benchmark"] as const;

export type Settings = {
  colors: number;
  durationSec: number;
  mode: (typeof MODES)[number];
};
const DEFAULTS: Settings = { colors: 4, durationSec: 30, mode: "classic" };

export const bestKey = (s: Settings) => `brain-dumbell:stroop-best:${s.colors}|${s.durationSec}|${s.mode}`;

/** Easy has one colour fewer to choose from; Hard switches between ink and word. */
export const stroopSettings = defineSettings({
  id: "stroop",
  presets: {
    easy: { ...DEFAULTS, colors: 3 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, mode: "switch" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      colors: pickInt(r.colors, [3, COLORS.length], DEFAULTS.colors),
      durationSec: pickOne(r.durationSec, DURATIONS, DEFAULTS.durationSec),
      mode: pickOne(r.mode, MODES, DEFAULTS.mode),
    };
  },
  bestKey,
});
