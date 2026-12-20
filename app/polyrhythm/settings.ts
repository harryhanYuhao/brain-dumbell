import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const RHYTHMS = ["1:2", "2:3", "3:4", "3:5"] as const;
export const TEMPOS = ["slow", "medium", "fast"] as const;
const GUIDES = ["on", "count-in"] as const;

export type Settings = {
  rhythm: (typeof RHYTHMS)[number];
  tempo: (typeof TEMPOS)[number];
  guide: (typeof GUIDES)[number];
};
const DEFAULTS: Settings = { rhythm: "2:3", tempo: "slow", guide: "on" };

export const bestKey = (s: Settings) => `brain-dumbell:polyrhythm-best:${s.rhythm}|${s.tempo}|${s.guide}`;

/** One level per rhythm, slow and with the guide clicks on. */
export const polyrhythmSettings = defineSettings({
  id: "polyrhythm",
  presets: {
    easy: { ...DEFAULTS, rhythm: "1:2" },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, rhythm: "3:4" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      rhythm: pickOne(r.rhythm, RHYTHMS, DEFAULTS.rhythm),
      tempo: pickOne(r.tempo, TEMPOS, DEFAULTS.tempo),
      guide: pickOne(r.guide, GUIDES, DEFAULTS.guide),
    };
  },
  bestKey,
});
