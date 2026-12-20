import { defineSettings } from "../lib/levels";
import { asRecord, pickInt, pickOne } from "../lib/sanitize";

export const SPEEDS = ["relaxed", "steady", "quick"] as const;
export type Speed = (typeof SPEEDS)[number];
const WALLS = ["solid", "wrap"] as const;
export type Walls = (typeof WALLS)[number];
export const SIZE_RANGE = [8, 30] as const;

export type Settings = { speed: Speed; size: number; walls: Walls };
const DEFAULTS: Settings = { speed: "relaxed", size: 18, walls: "solid" };

export const bestKey = (s: Settings) => `brain-dumbell:two-snakes-best:${s.speed}:${s.size}:${s.walls}`;

/** Wrap-around walls forgive a wrong turn; Hard keeps the walls and speeds the snakes up. */
export const twoSnakesSettings = defineSettings({
  id: "two-snakes",
  presets: {
    easy: { ...DEFAULTS, walls: "wrap" },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, speed: "steady" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      speed: pickOne(r.speed, SPEEDS, DEFAULTS.speed),
      size: pickInt(r.size, SIZE_RANGE, DEFAULTS.size),
      walls: pickOne(r.walls, WALLS, DEFAULTS.walls),
    };
  },
  bestKey,
});
