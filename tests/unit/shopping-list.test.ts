import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import {
  ITEMS,
  MAX_ITEMS,
  MIN_ITEMS,
  makeRound,
  scorePicks,
} from "../../app/shopping-list/shopping-list";

describe("Shopping List", () => {
  it("keeps a bank of lower-case grocery words, all distinct", () => {
    expect(ITEMS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(ITEMS).size).toBe(ITEMS.length);
    for (const item of ITEMS) {
      expect(item).toBe(item.toLowerCase());
      expect(item).toBe(item.trim());
      expect(item).not.toBe("");
    }
  });

  it("deals as many lures as targets, drawn from the same bank", () => {
    const rng = seededRng(7);
    for (const size of [MIN_ITEMS, 8, MAX_ITEMS]) {
      const { targets, options } = makeRound(size, rng);
      expect(targets).toHaveLength(size);
      expect(options).toHaveLength(size * 2);
      for (const target of targets) expect(options).toContain(target);
      // Distinct options mean the lures never repeat a target or each other.
      expect(new Set(options).size).toBe(size * 2);
      const lures = options.filter((o) => !targets.includes(o));
      expect(lures).toHaveLength(size);
      expect(lures.every((lure) => ITEMS.includes(lure))).toBe(true);
    }
  });

  it("shuffles targets and lures together, deterministically for a seed", () => {
    const first = makeRound(12, seededRng(3));
    expect(makeRound(12, seededRng(3))).toEqual(first);
    const lures = first.options.filter((o) => !first.targets.includes(o));
    // The shuffle interleaves them rather than listing the studied words first.
    expect(first.options).not.toEqual([...first.targets, ...lures]);
    // A different seed draws a different list in a different order.
    const other = makeRound(12, seededRng(4));
    expect(other.targets).not.toEqual(first.targets);
    expect(other.options).not.toEqual(first.options);
  });

  it("counts hits, misses and false picks against the studied list", () => {
    const targets = ["apple", "bread", "milk", "jam"];
    expect(scorePicks(targets, targets)).toEqual({ hits: 4, misses: 0, falsePicks: 0 });
    // Two words right, two lures taken: the two left behind are misses.
    expect(scorePicks(targets, ["apple", "bread", "soap", "foil"])).toEqual({
      hits: 2,
      misses: 2,
      falsePicks: 2,
    });
    // One recalled, nothing wrong picked.
    expect(scorePicks(targets, ["milk"])).toEqual({ hits: 1, misses: 3, falsePicks: 0 });
    // Nothing picked at all.
    expect(scorePicks(targets, [])).toEqual({ hits: 0, misses: 4, falsePicks: 0 });
    // A pick beyond the list adds a false pick without changing the hits.
    expect(scorePicks(targets, [...targets, "soap"])).toEqual({
      hits: 4,
      misses: 0,
      falsePicks: 1,
    });
  });
});
