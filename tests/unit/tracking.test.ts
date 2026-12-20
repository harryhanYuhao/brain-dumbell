import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import { DOT_R, dotCountFor, FIELD_H, scorePicks, spawn, speedFor, step } from "../../app/tracking/tracking";

const inside = (d: { x: number; y: number }) =>
  d.x >= DOT_R - 1e-9 && d.x <= 100 - DOT_R + 1e-9 && d.y >= DOT_R - 1e-9 && d.y <= FIELD_H - DOT_R + 1e-9;

describe("Object Tracking", () => {
  it("speeds up 15% a level and adds four spare dots per round", () => {
    expect(speedFor(2) / speedFor(1)).toBeCloseTo(1.15);
    expect(speedFor(11) / speedFor(1)).toBeCloseTo(1.15 ** 10);
    expect(dotCountFor(3)).toBe(10);
  });

  it("spawns dots spread apart, inside the field, at the given speed", () => {
    const dots = spawn(16, 20, seededRng(16));
    expect(dots).toHaveLength(16);
    for (const d of dots) {
      expect(inside(d)).toBe(true);
      expect(Math.hypot(d.vx, d.vy)).toBeCloseTo(20);
    }
    for (let i = 0; i < dots.length; i++) {
      for (let j = i + 1; j < dots.length; j++) {
        expect(Math.hypot(dots[i].x - dots[j].x, dots[i].y - dots[j].y)).toBeGreaterThan(DOT_R * 2);
      }
    }
    // A stuck random source still gets a full, separate set.
    const stuck = spawn(16, 20, () => 0);
    expect(new Set(stuck.map((d) => `${d.x},${d.y}`)).size).toBe(16);
  });

  it("keeps fast dots inside the walls and apart from each other", () => {
    const rng = seededRng(17);
    const speed = speedFor(15);
    const dots = spawn(16, speed, rng);
    let closest = Infinity;
    for (let frame = 0; frame < 60 * 10; frame++) {
      step(dots, 1 / 60, speed, rng);
      for (const d of dots) expect(inside(d)).toBe(true);
      for (let i = 0; i < dots.length; i++) {
        for (let j = i + 1; j < dots.length; j++) {
          closest = Math.min(closest, Math.hypot(dots[i].x - dots[j].x, dots[i].y - dots[j].y));
        }
      }
    }
    // Bounces happen before dots touch; crowding may squeeze them a little.
    expect(closest).toBeGreaterThan(DOT_R * 1.5);
  });

  it("moves every dot at the level's speed, never further", () => {
    const rng = seededRng(18);
    const dots = spawn(4, 10, rng);
    const before = dots.map((d) => ({ ...d }));
    step(dots, 0.1, 30, rng);
    dots.forEach((d, i) => {
      expect(Math.hypot(d.vx, d.vy)).toBeCloseTo(30);
      expect(Math.hypot(d.x - before[i].x, d.y - before[i].y)).toBeLessThanOrEqual(30 * 0.1 + 1e-9);
    });
  });

  it("only clears a round when every target is picked", () => {
    const targets = new Set([1, 4, 7]);
    expect(scorePicks(targets, new Set([7, 1, 4]))).toEqual({ hits: 3, correct: true });
    expect(scorePicks(targets, new Set([1, 4, 2]))).toEqual({ hits: 2, correct: false });
  });
});
