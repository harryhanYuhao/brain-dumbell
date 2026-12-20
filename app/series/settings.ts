import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const SEQUENCE_KINDS = ["easy", "medium", "hard"] as const;
export type SequenceKind = (typeof SEQUENCE_KINDS)[number];
export const QUESTION_COUNTS = [10, 20] as const;

export type Settings = { level: SequenceKind; questions: number };
const DEFAULTS: Settings = { level: "medium", questions: 10 };

export const bestKey = (s: Settings) => `brain-dumbell:series-best:${s.level}|${s.questions}`;

/** One level per kind of sequence, ten questions each. Twenty questions is a custom setup. */
export const seriesSettings = defineSettings({
  id: "series",
  presets: {
    easy: { ...DEFAULTS, level: "easy" },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, level: "hard" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      level: pickOne(r.level, SEQUENCE_KINDS, DEFAULTS.level),
      questions: pickOne(r.questions, QUESTION_COUNTS, DEFAULTS.questions),
    };
  },
  bestKey,
});
