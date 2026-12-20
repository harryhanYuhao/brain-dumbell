import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";

export const MODES = ["move", "plan"] as const;
type Mode = (typeof MODES)[number];
export const PROBLEM_SETS = [
  { value: "easy", label: "Easy", range: [2, 4] },
  { value: "medium", label: "Medium", range: [3, 6] },
  { value: "hard", label: "Hard", range: [5, 8] },
] as const;
type ProblemSet = (typeof PROBLEM_SETS)[number]["value"];
/** The fewest moves the first and last problems of a set need. */
export const movesRange = (set: ProblemSet) => PROBLEM_SETS.find((l) => l.value === set)!.range;
export const PROBLEMS = 10;

export type Settings = { mode: Mode; level: ProblemSet };
const DEFAULTS: Settings = { mode: "move", level: "medium" };

export const bestKey = (s: Settings) => `brain-dumbell:tower-best:${s.mode}|${s.level}|${PROBLEMS}`;

/** One level per problem set, moving the balls. Planning without moving is a custom setup. */
export const towerSettings = defineSettings({
  id: "tower",
  presets: {
    easy: { ...DEFAULTS, level: "easy" },
    standard: DEFAULTS,
    hard: { ...DEFAULTS, level: "hard" },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      mode: pickOne(r.mode, MODES, DEFAULTS.mode),
      level: pickOne(r.level, PROBLEM_SETS.map((l) => l.value), DEFAULTS.level),
    };
  },
  bestKey,
});
