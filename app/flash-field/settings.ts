import { defineSettings } from "../lib/levels";
import { asRecord, pickBool, pickOne } from "../lib/sanitize";

export const TRIAL_COUNTS = [20, 30, 40] as const;

export type Settings = { clutter: boolean; trials: number };
const DEFAULTS: Settings = { clutter: false, trials: 30 };

export const bestKey = (s: Settings) =>
  `brain-dumbell:flash-field-best:${s.clutter ? "clutter" : "clear"}|${s.trials}`;

/**
 * The flashes already shrink to fit the player, so clutter is the only real
 * difficulty: Hard hides the star among triangles. Nothing is easier than the
 * clear field, so there's no Easy.
 */
export const flashFieldSettings = defineSettings({
  id: "flash-field",
  presets: {
    standard: DEFAULTS,
    hard: { ...DEFAULTS, clutter: true },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      clutter: pickBool(r.clutter, DEFAULTS.clutter),
      trials: pickOne(r.trials, TRIAL_COUNTS, DEFAULTS.trials),
    };
  },
  bestKey,
});
