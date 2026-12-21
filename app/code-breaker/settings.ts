import { defineSettings } from "../lib/levels";
import { asRecord, pickBool, pickOne } from "../lib/sanitize";

export const PEG_CHOICES = [3, 4, 5] as const;
export const COLOUR_CHOICES = [4, 5, 6, 7, 8] as const;
export const GUESS_CHOICES = [6, 8, 9, 10, 12] as const;
export const PUZZLE_CHOICES = [1, 2, 3, 4, 5, 6] as const;

export type Settings = {
  pegs: number;
  colours: number;
  guesses: number;
  puzzles: number;
  repeats: boolean;
};

const DEFAULTS: Settings = { pegs: 4, colours: 6, guesses: 9, puzzles: 3, repeats: false };

export const bestKey = (s: Settings) =>
  `brain-dumbell:code-breaker-best:${s.pegs}|${s.colours}|${s.guesses}|${s.puzzles}|${s.repeats ? "repeats" : "unique"}`;

/**
 * Hard adds the eighth colour and allows a colour to appear twice, which
 * multiplies the codes to consider; Easy lengthens nothing but shortens the
 * code and thins the palette.
 */
export const codeBreakerSettings = defineSettings({
  id: "code-breaker",
  presets: {
    easy: { pegs: 3, colours: 4, guesses: 8, puzzles: 3, repeats: false },
    standard: DEFAULTS,
    hard: { pegs: 4, colours: 8, guesses: 8, puzzles: 3, repeats: true },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    const pegs = pickOne(r.pegs, PEG_CHOICES, DEFAULTS.pegs);
    const repeats = pickBool(r.repeats, DEFAULTS.repeats);
    const picked = pickOne(r.colours, COLOUR_CHOICES, DEFAULTS.colours);
    return {
      pegs,
      // Without repeats a code needs at least as many colours as pegs.
      colours: repeats ? picked : Math.max(picked, pegs),
      guesses: pickOne(r.guesses, GUESS_CHOICES, DEFAULTS.guesses),
      puzzles: pickOne(r.puzzles, PUZZLE_CHOICES, DEFAULTS.puzzles),
      repeats,
    };
  },
  bestKey,
});
