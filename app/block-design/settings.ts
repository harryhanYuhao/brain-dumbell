import { defineSettings } from "../lib/levels";
import { asRecord, pickBool, pickOne } from "../lib/sanitize";

export const SIZES = [2, 3, 4] as const;
export const DESIGN_CHOICES = [3, 4, 5, 6, 8] as const;

export type Settings = {
  /** Blocks along each side of the design. */
  size: (typeof SIZES)[number];
  /** Lines on the pattern showing where the blocks meet. */
  guides: boolean;
  designs: number;
};
const DEFAULTS: Settings = { size: 3, guides: false, designs: 5 };

export const bestKey = (s: Settings) =>
  `brain-dumbell:block-design-best:${s.size}|${s.guides ? "lines" : "plain"}|${s.designs}`;

/** Four blocks with guide lines, nine without, then sixteen. */
export const blockDesignSettings = defineSettings({
  id: "block-design",
  presets: {
    easy: { size: 2, guides: true, designs: 6 },
    standard: DEFAULTS,
    hard: { size: 4, guides: false, designs: 4 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      size: pickOne(r.size, SIZES, DEFAULTS.size),
      guides: pickBool(r.guides, DEFAULTS.guides),
      designs: pickOne(r.designs, DESIGN_CHOICES, DEFAULTS.designs),
    };
  },
  bestKey,
});
