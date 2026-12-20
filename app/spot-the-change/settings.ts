import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const MODES = [
  { value: "flicker", label: "Flicker", hint: "The scenes take turns with a blank in between" },
  { value: "mudsplash", label: "Mudsplash", hint: "No blank: splotches land on the scene each time it swaps" },
] as const;
export type Mode = (typeof MODES)[number]["value"];
export const OBJECT_COUNTS = [12, 18, 24] as const;
export const SCENE_COUNTS = [8, 12] as const;

export type Settings = { mode: Mode; objects: number; scenes: number };
const DEFAULTS: Settings = { mode: "flicker", objects: 18, scenes: 8 };

export const bestKey = (s: Settings) => `brain-dumbell:spot-the-change-best:${s.mode}|${s.objects}`;

/** More things in each scene at each level. The number of scenes doesn't change the level. */
export const spotTheChangeSettings = defineSettings({
  id: "spot-the-change",
  presets: {
    easy: { ...DEFAULTS, objects: 12 },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, objects: 24 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      mode: pickOne(r.mode, MODES.map((m) => m.value), DEFAULTS.mode),
      objects: pickOne(r.objects, OBJECT_COUNTS, DEFAULTS.objects),
      scenes: pickOne(r.scenes, SCENE_COUNTS, DEFAULTS.scenes),
    };
  },
  bestKey,
});
