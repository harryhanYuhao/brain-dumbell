import { defineSettings } from "../lib/levels";
import { asRecord, pickInt, pickOne } from "../lib/sanitize";
import { MAX_ITEMS, MIN_ITEMS } from "./shopping-list";

export const WORD_MS_CHOICES = [1200, 900, 700] as const;

export type Settings = { items: number; wordMs: number };
const DEFAULTS: Settings = { items: 12, wordMs: 900 };

/** The recorded score is how many of the studied words were recalled, so higher is better. */
export const bestKey = (s: Settings) =>
  `brain-dumbell:shopping-list-best:${s.items}|${s.wordMs}`;

export const shoppingListSettings = defineSettings({
  id: "shopping-list",
  presets: {
    easy: { items: 8, wordMs: 1200 },
    standard: DEFAULTS,
    hard: { items: 16, wordMs: 700 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      items: pickInt(r.items, [MIN_ITEMS, MAX_ITEMS], DEFAULTS.items),
      wordMs: pickOne(r.wordMs, WORD_MS_CHOICES, DEFAULTS.wordMs),
    };
  },
  bestKey,
});
