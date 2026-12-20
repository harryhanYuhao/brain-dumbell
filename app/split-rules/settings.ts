import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const DURATIONS = [30, 60, 90] as const;
const LAYOUTS = ["fixed", "crossed"] as const;

export type Settings = { durationSec: number; layout: (typeof LAYOUTS)[number] };
const DEFAULTS: Settings = { durationSec: 60, layout: "fixed" };

export const bestKey = (s: Settings) => `brain-dumbell:split-rules-best:${s.durationSec}|${s.layout}`;

/** The fixed or crossed layout for a minute. Fixed is already the easy layout, so no Easy level. */
export const splitRulesSettings = defineSettings({
  id: "split-rules",
  presets: {
    standard: DEFAULTS,
    hard: { ...DEFAULTS, layout: "crossed" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      durationSec: pickOne(r.durationSec, DURATIONS, DEFAULTS.durationSec),
      layout: pickOne(r.layout, LAYOUTS, DEFAULTS.layout),
    };
  },
  bestKey,
});
