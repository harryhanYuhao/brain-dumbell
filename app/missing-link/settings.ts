import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

/** Seconds allowed per puzzle; the published norms use 2, 7, 15 and 30. */
export const TIME_CHOICES = [15, 30, 45, 60] as const;
export const COUNT_CHOICES = [8, 10, 15] as const;

export type Settings = { seconds: number; count: number };
const DEFAULTS: Settings = { seconds: 30, count: 10 };

export const bestKey = (s: Settings) => `brain-dumbell:missing-link-best:${s.count}|${s.seconds}`;

/** The levels differ only in thinking time: insight can't be rushed, but it can be squeezed. */
export const missingLinkSettings = defineSettings({
  id: "missing-link",
  presets: {
    easy: { ...DEFAULTS, seconds: 45 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, seconds: 15 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      seconds: pickOne(r.seconds, TIME_CHOICES, DEFAULTS.seconds),
      count: pickOne(r.count, COUNT_CHOICES, DEFAULTS.count),
    };
  },
  bestKey,
});
