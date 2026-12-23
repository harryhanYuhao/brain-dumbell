import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

/** Set sizes, smallest to largest: every size in the range comes up. */
export const SPANS = {
  short: [2, 5],
  medium: [3, 6],
  long: [4, 7],
} as const;
export type Span = keyof typeof SPANS;
const SPAN_IDS = Object.keys(SPANS) as Span[];

export const ROUND_CHOICES = [1, 2] as const;
/** Time allowed for each sum; the published task fits it to each person. */
export const SUM_TIMES = [3500, 4500, 6000] as const;

export type Settings = { span: Span; rounds: number; sumMs: number };
const DEFAULTS: Settings = { span: "medium", rounds: 1, sumMs: 4500 };

const range = (s: Settings) => `${SPANS[s.span][0]}-${SPANS[s.span][1]}`;

export const bestKey = (s: Settings) => `brain-dumbell:juggle-best:${range(s)}|${s.rounds}|${s.sumMs}`;

/** How many letters a run shows in all. */
export function totalLetters(s: Settings) {
  const [min, max] = SPANS[s.span];
  return ((min + max) * (max - min + 1) * s.rounds) / 2;
}

/** Longer sets and less time per sum as the levels go up. */
export const juggleSettings = defineSettings({
  id: "juggle",
  presets: {
    easy: { span: "short", rounds: 1, sumMs: 6000 },
    standard: DEFAULTS,
    hard: { span: "long", rounds: 1, sumMs: 3500 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      span: pickOne(r.span, SPAN_IDS, DEFAULTS.span),
      rounds: pickOne(r.rounds, ROUND_CHOICES, DEFAULTS.rounds),
      sumMs: pickOne(r.sumMs, SUM_TIMES, DEFAULTS.sumMs),
    };
  },
  bestKey,
});
