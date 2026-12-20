import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { defineSettings, listLevels } from "../../app/lib/levels";
import { asRecord, pickInt, pickOne } from "../../app/lib/sanitize";
import { createSettingsStore } from "../../app/lib/settings-store";

type Demo = { size: number; marks: "on" | "off" };
const DEFAULTS: Demo = { size: 5, marks: "on" };

let games = 0;
/** A game with a fresh storage id each time, so tests never share saved settings. */
function demoGame(presets: Partial<Record<"easy" | "hard", Demo>> = { easy: { size: 3, marks: "on" }, hard: { size: 7, marks: "on" } }) {
  const id = `demo-${++games}`;
  return defineSettings({
    id,
    presets: { standard: DEFAULTS, ...presets },
    sanitize: (raw): Demo => {
      const r = asRecord(raw);
      return {
        size: pickInt(r.size, [3, 9], DEFAULTS.size),
        marks: pickOne(r.marks, ["on", "off"] as const, DEFAULTS.marks),
      };
    },
    // Marks don't change the score, so they stay out of the best key.
    bestKey: (s) => `brain-dumbell:${id}-best:${s.size}`,
  });
}

describe("defineSettings", () => {
  it("lists the levels a game has, easiest first", () => {
    expect(demoGame().levels).toEqual(["easy", "standard", "hard"]);
    expect(demoGame({ hard: { size: 7, marks: "on" } }).levels).toEqual(["standard", "hard"]);
  });

  it("names a setup by its best key, so settings outside it don't change the level", () => {
    const game = demoGame();
    expect(game.levelOf({ size: 7, marks: "on" })).toBe("hard");
    expect(game.levelOf({ size: 3, marks: "off" })).toBe("easy");
    expect(game.levelOf({ size: 4, marks: "on" })).toBe("custom");
  });

  it("reads the level of a stored best score", () => {
    const game = demoGame();
    expect(game.levelOfKey(`brain-dumbell:${game.id}-best:5`)).toBe("standard");
    expect(game.levelOfKey(`brain-dumbell:${game.id}-best:6`)).toBe("custom");
  });

  it("is customisable unless a game says otherwise", () => {
    expect(demoGame().customizable).toBe(true);
    const fixed = defineSettings({
      id: "fixed",
      presets: { standard: 1, hard: 2 },
      sanitize: () => 1,
      bestKey: (n) => `brain-dumbell:fixed-best:${n}`,
      customizable: false,
    });
    expect(fixed.customizable).toBe(false);
  });
});

describe("listLevels", () => {
  it("names the levels in a sentence", () => {
    expect(listLevels(["easy", "standard", "hard"])).toBe("Easy, Standard and Hard");
    expect(listLevels(["standard", "hard"])).toBe("Standard and Hard");
    expect(listLevels(["standard"])).toBe("Standard");
  });
});

describe("createSettingsStore", () => {
  function setup() {
    const game = demoGame();
    const store = createSettingsStore(game);
    const hook = renderHook(() => ({ settings: store.useValue(), level: store.useLevel() }));
    return { game, store, hook };
  }

  it("starts new players on Standard", () => {
    const { hook } = setup();
    expect(hook.result.current.settings).toEqual(DEFAULTS);
    expect(hook.result.current.level).toMatchObject({
      level: "standard",
      levels: ["easy", "standard", "hard"],
      customizable: true,
      hasCustom: false,
    });
  });

  it("switches to a level's settings", () => {
    const { hook } = setup();
    act(() => hook.result.current.level.choose("hard"));
    expect(hook.result.current.settings).toEqual({ size: 7, marks: "on" });
    expect(hook.result.current.level.level).toBe("hard");
  });

  it("keeps a custom setup when a level is picked, and Custom brings it back", () => {
    const { game, store, hook } = setup();
    act(() => store.save({ size: 8, marks: "off" }));
    expect(hook.result.current.level.level).toBe("custom");

    act(() => hook.result.current.level.choose("easy"));
    expect(hook.result.current.settings).toEqual({ size: 3, marks: "on" });
    expect(hook.result.current.level.hasCustom).toBe(true);
    // Saved under its own key, so it syncs to the account like the settings do.
    expect(JSON.parse(localStorage.getItem(`brain-dumbell:${game.id}-custom`)!)).toEqual({
      size: 8,
      marks: "off",
    });

    act(() => hook.result.current.level.choose("custom"));
    expect(hook.result.current.settings).toEqual({ size: 8, marks: "off" });
    expect(hook.result.current.level.level).toBe("custom");
  });

  it("only remembers custom setups", () => {
    const { hook } = setup();
    act(() => hook.result.current.level.choose("easy"));
    act(() => hook.result.current.level.choose("hard"));
    expect(hook.result.current.level.hasCustom).toBe(false);

    act(() => hook.result.current.level.choose("custom"));
    expect(hook.result.current.settings).toEqual({ size: 7, marks: "on" });
  });

  it("leaves settings alone when their level is picked again", () => {
    const { store, hook } = setup();
    act(() => store.save({ size: 5, marks: "off" }));
    act(() => hook.result.current.level.choose("standard"));
    expect(hook.result.current.settings).toEqual({ size: 5, marks: "off" });
  });

  it("ignores a saved custom setup that a level now covers", () => {
    const { game, hook } = setup();
    localStorage.setItem(`brain-dumbell:${game.id}-custom`, JSON.stringify({ size: 7, marks: "off" }));
    act(() => hook.result.current.level.choose("easy"));
    expect(hook.result.current.level.hasCustom).toBe(false);
  });
});
