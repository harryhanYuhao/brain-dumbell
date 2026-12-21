import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

/** Tick speeds in milliseconds; faster leaves less time to catch a skip. */
export const TICK_CHOICES = [900, 700, 500] as const;
/** Run lengths in ticks. */
export const LENGTH_CHOICES = [48, 72, 96] as const;

export type Settings = { tickMs: number; ticks: number };
const DEFAULTS: Settings = { tickMs: 700, ticks: 72 };

export const bestKey = (s: Settings) => `brain-dumbell:vigilance-best:${s.tickMs}|${s.ticks}`;

export const vigilanceSettings = defineSettings({
  id: "vigilance",
  presets: {
    easy: { tickMs: 900, ticks: 48 },
    standard: DEFAULTS,
    hard: { tickMs: 500, ticks: 96 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      tickMs: pickOne(r.tickMs, TICK_CHOICES, DEFAULTS.tickMs),
      ticks: pickOne(r.ticks, LENGTH_CHOICES, DEFAULTS.ticks),
    };
  },
  bestKey,
});
