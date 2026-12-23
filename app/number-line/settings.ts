import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";
import { SCALES, type Scale } from "./number-line";

export const ITEM_CHOICES = [10, 15, 20] as const;

export type Settings = { scale: Scale; items: number };
const DEFAULTS: Settings = { scale: "1000", items: 15 };

export const bestKey = (s: Settings) => `brain-dumbell:number-line-best:${s.scale}|${s.items}`;

/** 0–100, then 0–1,000, then fractions up to 5: the steps children's estimation goes through. */
export const numberLineSettings = defineSettings({
  id: "number-line",
  presets: {
    easy: { ...DEFAULTS, scale: "100" },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, scale: "fraction5" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      scale: pickOne(r.scale, SCALES, DEFAULTS.scale),
      items: pickOne(r.items, ITEM_CHOICES, DEFAULTS.items),
    };
  },
  bestKey,
});
