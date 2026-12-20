import { describe, expect, it } from "vitest";
import {
  BLANK_MS,
  CHANGES,
  changeSchedule,
  CYCLES,
  describeChange,
  FIELD,
  hitsChange,
  IMAGE_MS,
  makeScene,
  MAX_MS,
  placeThings,
  RADIUS,
  type Scene,
  type Thing,
} from "../../app/spot-the-change/spot-the-change";
import { seededRng } from "../../app/lib/random";

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const apart = (things: readonly Thing[]) =>
  things.every((a, i) => things.slice(i + 1).every((b) => dist(a, b) >= 2 * RADIUS + 3));
const inside = (t: { x: number; y: number }) => t.x - RADIUS >= 0 && t.x + RADIUS <= FIELD.w && t.y - RADIUS >= 0 && t.y + RADIUS <= FIELD.h;

describe("placeThings", () => {
  it("scatters things inside the field without overlaps", () => {
    for (const count of [12, 18, 24]) {
      for (let seed = 1; seed <= 10; seed++) {
        const things = placeThings(count, seededRng(seed));
        expect(things).toHaveLength(count);
        expect(apart(things)).toBe(true);
        expect(things.every(inside)).toBe(true);
      }
    }
  });
});

describe("makeScene", () => {
  const scenes = (change: (typeof CHANGES)[number]) =>
    Array.from({ length: 15 }, (_, i) => makeScene(24, change, seededRng(i + 100)));
  const changed = (s: Scene) =>
    s.before.flatMap((t, i) => (["x", "y", "shape", "colour"] as const).filter((k) => s.after[i]?.[k] !== t[k]).map((k) => `${i}:${k}`));

  it("changes just the colour, or just the shape, of one thing", () => {
    for (const s of scenes("colour")) expect(changed(s)).toEqual([`${s.target}:colour`]);
    for (const s of scenes("shape")) expect(changed(s)).toEqual([`${s.target}:shape`]);
  });

  it("takes one thing away", () => {
    for (const s of scenes("gone")) {
      expect(s.after).toEqual(s.before.filter((_, i) => i !== s.target));
    }
  });

  it("moves one thing somewhere clear and nearby", () => {
    for (const s of scenes("moved")) {
      const from = s.before[s.target];
      expect(s.movedTo).toBeDefined();
      expect(dist(from, s.movedTo!)).toBeGreaterThanOrEqual(9);
      expect(dist(from, s.movedTo!)).toBeLessThanOrEqual(15);
      expect(apart(s.after)).toBe(true);
      expect(s.after.every(inside)).toBe(true);
    }
  });

  it("keeps the mudsplashes off the change", () => {
    for (const change of CHANGES) {
      for (const s of scenes(change)) {
        const places = [s.before[s.target], ...(s.movedTo ? [s.movedTo] : [])];
        for (const splash of s.splashes.flat()) for (const p of places) expect(dist(splash, p)).toBeGreaterThanOrEqual(12);
        expect(s.splashes[0].length).toBeGreaterThan(0);
      }
    }
  });
});

describe("hitsChange", () => {
  it("accepts taps on or near the change, where it was or where it went", () => {
    const s = makeScene(18, "moved", seededRng(3));
    const from = s.before[s.target];
    expect(hitsChange(s, from)).toBe(true);
    expect(hitsChange(s, { x: from.x + RADIUS + 2, y: from.y })).toBe(true);
    expect(hitsChange(s, s.movedTo!)).toBe(true);
    const other = s.before.find((t, i) => i !== s.target && dist(t, from) > 12 && dist(t, s.movedTo!) > 12)!;
    expect(hitsChange(s, other)).toBe(false);
  });
});

describe("schedule and words", () => {
  it("mixes the four changes evenly", () => {
    const schedule = changeSchedule(12, seededRng(1));
    for (const change of CHANGES) expect(schedule.filter((c) => c === change)).toHaveLength(3);
  });

  it("flickers for at least the time limit", () => {
    expect(CYCLES * 2 * (IMAGE_MS + BLANK_MS)).toBeGreaterThanOrEqual(MAX_MS);
  });

  it("describes each change", () => {
    const base: Thing = { x: 10, y: 10, shape: 4, colour: 0 };
    const scene = (change: Scene["change"], after: Thing[]): Scene => ({
      before: [base],
      after,
      target: 0,
      change,
      splashes: [[], []],
    });
    expect(describeChange(scene("colour", [{ ...base, colour: 1 }]))).toBe("The red star turned blue");
    expect(describeChange(scene("shape", [{ ...base, shape: 0 }]))).toBe("The red star became a circle");
    expect(describeChange(scene("gone", []))).toBe("The red star disappeared");
    expect(describeChange(scene("moved", [{ ...base, x: 20 }]))).toBe("The red star moved");
  });
});
