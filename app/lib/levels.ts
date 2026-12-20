// Shared by the games, the account page and anything server-side that ranks
// scores, so it must not touch browser APIs or React.

/** The standard levels, easiest first. */
export const LEVELS = ["easy", "standard", "hard"] as const;
export type Level = (typeof LEVELS)[number];
/** The level a setup counts as, or "custom" for any setup that isn't one. */
export type Difficulty = Level | "custom";

export const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  easy: "Easy",
  standard: "Standard",
  hard: "Hard",
  custom: "Custom",
};

/**
 * A game's levels: fixed setups that are the same for every player, so scores
 * set on them can be compared. Standard is what the game starts on. A game
 * leaves out Easy or Hard when its options have nothing easier or harder.
 */
export type Presets<S> = { standard: S } & Partial<Record<Exclude<Level, "standard">, S>>;

// Methods rather than function properties, so any game's settings fit
// GameSettings<unknown> (see GAMES in app/game-settings.ts).
export interface GameSettings<S> {
  /** The id in the game's storage keys, e.g. "nback" for brain-dumbell:nback-settings. */
  readonly id: string;
  readonly presets: Presets<S>;
  /** The levels this game has, easiest first. */
  readonly levels: readonly Level[];
  /** False when every possible setup is one of the levels. */
  readonly customizable: boolean;
  /** Turns a stored value back into valid settings. */
  sanitize(raw: unknown): S;
  /** Where the best score for a setup is kept. */
  bestKey(s: S): string;
  /** The level `s` counts as. */
  levelOf(s: S): Difficulty;
  /** The level the best score stored under `key` was set on. */
  levelOfKey(key: string): Difficulty;
}

/**
 * Defines a game's settings and levels. A setup counts as a level when it has
 * that level's best-score key. The key holds everything that shapes the score,
 * so options it leaves out (how many rounds to play, say) don't change the
 * level, and bests set before levels existed already count.
 */
export function defineSettings<S>(def: {
  id: string;
  presets: Presets<S>;
  sanitize: (raw: unknown) => S;
  bestKey: (s: S) => string;
  customizable?: boolean;
}): GameSettings<S> {
  const levels = LEVELS.filter((level) => def.presets[level] !== undefined);
  const byKey = new Map(levels.map((level) => [def.bestKey(def.presets[level]!), level]));
  const levelOfKey = (key: string): Difficulty => byKey.get(key) ?? "custom";
  return {
    id: def.id,
    presets: def.presets,
    levels,
    customizable: def.customizable ?? true,
    sanitize: def.sanitize,
    bestKey: def.bestKey,
    levelOf: (s) => levelOfKey(def.bestKey(s)),
    levelOfKey,
  };
}

/** "Easy, Standard and Hard", or "Standard and Hard". */
export function listLevels(levels: readonly Level[]) {
  const names = levels.map((level) => DIFFICULTY_NAMES[level]);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
}
