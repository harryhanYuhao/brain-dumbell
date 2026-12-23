import { defineSettings } from "../lib/levels";
import { asRecord, pickBool, pickOne } from "../lib/sanitize";
import { DECKS, type Deck } from "./card-sort";

export const CARD_COUNTS = [36, 48, 64] as const;
/** Right answers in a row that complete a rule: Nelson used 6, the original 10. */
export const STREAKS = [5, 6, 8, 10] as const;

export type Settings = { cards: number; streak: number; deck: Deck; announce: boolean };
const DEFAULTS: Settings = { cards: 48, streak: 6, deck: "clear", announce: false };

export const bestKey = (s: Settings) =>
  `brain-dumbell:card-sort-best:${s.cards}|${s.streak}|${s.deck}|${s.announce ? "told" : "silent"}`;

/**
 * Easy says when the rule changes, as Nelson's version did. Standard keeps
 * quiet. Hard deals the full deck, where some cards match a key card two ways.
 */
export const cardSortSettings = defineSettings({
  id: "card-sort",
  presets: {
    easy: { ...DEFAULTS, announce: true },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, cards: 64, deck: "full" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      cards: pickOne(r.cards, CARD_COUNTS, DEFAULTS.cards),
      streak: pickOne(r.streak, STREAKS, DEFAULTS.streak),
      deck: pickOne(r.deck, DECKS, DEFAULTS.deck),
      announce: pickBool(r.announce, DEFAULTS.announce),
    };
  },
  bestKey,
});
