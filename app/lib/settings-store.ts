import type { Difficulty, GameSettings, Level } from "./levels";
import { createStoredValue } from "./stored-value";

/** What a level picker needs: see SetupCard. */
export type LevelState = {
  /** The level the current settings count as. */
  level: Difficulty;
  levels: readonly Level[];
  customizable: boolean;
  /** Whether there is a custom setup for Custom to bring back. */
  hasCustom: boolean;
  choose: (level: Difficulty) => void;
};

/**
 * A game's saved settings, plus the last custom setup it was played on, so a
 * player can try a level and then pick Custom to get their own setup back.
 */
export function createSettingsStore<S>(game: GameSettings<S>) {
  const settings = createStoredValue(`brain-dumbell:${game.id}-settings`, game.presets.standard, (raw) =>
    game.sanitize(raw),
  );
  // Junk sanitizes to Standard, which `hasCustom` then ignores.
  const custom = createStoredValue<S | null>(`brain-dumbell:${game.id}-custom`, null, (raw) =>
    raw === null ? null : game.sanitize(raw),
  );

  /** Saves new settings. Leaving a custom setup for a level keeps a copy of it. */
  function save(next: S) {
    const current = settings.read();
    if (game.levelOf(current) === "custom" && game.levelOf(next) !== "custom") custom.save(current);
    settings.save(next);
  }

  /** Switches to a level, or back to the last custom setup if there is one. */
  function choose(level: Difficulty) {
    if (level === game.levelOf(settings.read())) return;
    if (level !== "custom") {
      const preset = game.presets[level];
      if (preset) save(preset);
      return;
    }
    const saved = custom.read();
    if (saved && game.levelOf(saved) === "custom") save(saved);
  }

  function useLevel(): LevelState {
    const current = settings.useValue();
    const saved = custom.useValue();
    return {
      level: game.levelOf(current),
      levels: game.levels,
      customizable: game.customizable,
      hasCustom: saved !== null && game.levelOf(saved) === "custom",
      choose,
    };
  }

  return { useValue: settings.useValue, save, useLevel };
}
