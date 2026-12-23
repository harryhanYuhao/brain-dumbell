import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { keyIdFor } from "../../app/account/best-scores";
import { exercises } from "../../app/exercises";
import { GAME_SETTINGS, gameSettingsFor } from "../../app/game-settings";
import { nbackSettings } from "../../app/n-back/settings";

const roundTrip = (value: unknown) => JSON.parse(JSON.stringify(value));

describe("game difficulty levels", () => {
  it("has one entry per game, by the id in its storage keys", () => {
    const ids = GAME_SETTINGS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    const storageIds = exercises.map(keyIdFor);
    for (const id of ids) expect(storageIds).toContain(id);
    expect(gameSettingsFor("nback")).toBe(nbackSettings);
    expect(gameSettingsFor("reaction")).toBeUndefined();
  });

  it("registers every exercise that has settings", () => {
    const missing = exercises.filter(
      (e) => existsSync(`app${e.href}/settings.ts`) && !gameSettingsFor(keyIdFor(e)),
    );
    expect(missing.map((e) => e.name)).toEqual([]);
  });

  describe.each(GAME_SETTINGS.map((game) => [game.id, game] as const))("%s", (id, game) => {
    it("starts new players on Standard", () => {
      expect(game.levels).toContain("standard");
      expect(game.levels.length).toBeGreaterThan(1);
      expect(game.sanitize(undefined)).toEqual(game.presets.standard);
      expect(game.sanitize({})).toEqual(game.presets.standard);
    });

    it("keeps every level's settings through storage", () => {
      for (const level of game.levels) {
        const preset = game.presets[level];
        expect(game.sanitize(roundTrip(preset))).toEqual(preset);
      }
    });

    it("gives every level its own best score", () => {
      const keys = game.levels.map((level) => game.bestKey(game.presets[level]));
      expect(new Set(keys).size).toBe(keys.length);
      for (const [i, level] of game.levels.entries()) {
        expect(keys[i].startsWith(`brain-dumbell:${id}-best:`)).toBe(true);
        expect(game.levelOf(game.presets[level])).toBe(level);
        expect(game.levelOfKey(keys[i])).toBe(level);
      }
    });
  });
});
