import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

const PACES = ["calm", "brisk", "fast"] as const;
export type Pace = (typeof PACES)[number];

export type Settings = { pace: Pace };

export const bestKey = (s: Settings) => `brain-dumbell:twin-lanes-best:${s.pace}`;

/** The three starting paces are the levels, so there is nothing left to customise. */
export const twinLanesSettings = defineSettings({
  id: "twin-lanes",
  presets: {
    easy: { pace: "calm" },
    standard: { pace: "brisk" },
    hard: { pace: "fast" },
  },
  customizable: false,
  sanitize: (raw): Settings => ({ pace: pickOne(asRecord(raw).pace, PACES, "brisk") }),
  bestKey,
});
