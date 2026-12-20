import { defineSettings } from "../lib/levels";
import { asRecord, pickInt, pickOne } from "../lib/sanitize";

export const N_RANGE = [1, 5] as const;
export const SPEEDS = [
  { value: 2500, label: "Slow" },
  { value: 2000, label: "Normal" },
  { value: 1500, label: "Fast" },
  { value: 1000, label: "Fastest" },
] as const;
const MODES = ["single", "dual"] as const;

export type Settings = { n: number; intervalMs: number; mode: (typeof MODES)[number] };
const DEFAULTS: Settings = { n: 2, intervalMs: 2000, mode: "single" };

export const bestKey = (s: Settings) => `brain-dumbell:nback-best:${s.n}|${s.mode}|${s.intervalMs}`;

/** One level per N, at normal speed, so "Try 3-back" after Standard lands on Hard. */
export const nbackSettings = defineSettings({
  id: "nback",
  presets: {
    easy: { ...DEFAULTS, n: 1 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, n: 3 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      n: pickInt(r.n, N_RANGE, DEFAULTS.n),
      intervalMs: pickOne(r.intervalMs, SPEEDS.map((s) => s.value), DEFAULTS.intervalMs),
      mode: pickOne(r.mode, MODES, DEFAULTS.mode),
    };
  },
  bestKey,
});
