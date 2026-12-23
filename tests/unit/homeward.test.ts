import { describe, expect, it } from "vitest";
import {
  angleDiff,
  corners,
  endPose,
  homeDirection,
  makeWalk,
  MIN_END_DISTANCE,
  pointingError,
  poseAt,
  START_MS,
  step,
  walkMs,
} from "../../app/homeward/homeward";
import { seededRng } from "../../app/lib/random";

describe("angleDiff", () => {
  it("wraps differences into −180 to 180", () => {
    expect(angleDiff(10, 350)).toBe(20);
    expect(angleDiff(350, 10)).toBe(-20);
    expect(angleDiff(180, 0)).toBe(180);
    expect(angleDiff(-540, 0)).toBe(180);
  });
});

describe("step", () => {
  it("walks north at 0° and east at 90°", () => {
    const north = step({ x: 0, y: 0, heading: 0 }, 10);
    expect(north.x).toBeCloseTo(0);
    expect(north.y).toBeCloseTo(-10);
    const east = step({ x: 0, y: 0, heading: 90 }, 10);
    expect(east.x).toBeCloseTo(10);
    expect(east.y).toBeCloseTo(0);
  });
});

describe("makeWalk", () => {
  it("makes walks with the asked-for legs that end well away from home", () => {
    const rng = seededRng(1);
    for (const legs of [2, 3, 4, 5]) {
      for (let i = 0; i < 50; i++) {
        const walk = makeWalk(legs, rng);
        expect(walk.legs).toHaveLength(legs);
        expect(walk.legs[0].turn).toBe(0);
        for (const leg of walk.legs) {
          expect(leg.distance).toBeGreaterThanOrEqual(20);
          expect(leg.distance).toBeLessThanOrEqual(40);
        }
        for (const leg of walk.legs.slice(1)) {
          expect(Math.abs(leg.turn)).toBeGreaterThanOrEqual(40);
          expect(Math.abs(leg.turn)).toBeLessThanOrEqual(150);
        }
        const end = endPose(walk);
        expect(Math.hypot(end.x, end.y)).toBeGreaterThanOrEqual(MIN_END_DISTANCE);
        expect(corners(walk)).toHaveLength(legs + 1);
      }
    }
  });

  it("doesn't hang when every draw is the same", () => {
    expect(makeWalk(3, () => 0).legs).toHaveLength(3);
  });
});

describe("poseAt", () => {
  const walk = { heading: 0, legs: [{ turn: 0, distance: 28 }, { turn: 90, distance: 14 }] };

  it("waits at home, walks, turns on the spot, then walks again", () => {
    expect(poseAt(walk, START_MS / 2)).toEqual({ x: 0, y: 0, heading: 0 });
    const halfway = poseAt(walk, START_MS + 1000); // 14 units into the 28-unit leg
    expect(halfway.y).toBeCloseTo(-14);
    const turning = poseAt(walk, START_MS + 2000 + 450); // half of a 900 ms turn
    expect(turning.heading).toBeCloseTo(45);
    expect(turning.y).toBeCloseTo(-28);
    const end = poseAt(walk, walkMs(walk));
    expect(end.x).toBeCloseTo(14);
    expect(end.y).toBeCloseTo(-28);
    expect(walkMs(walk)).toBeCloseTo(START_MS + 2000 + 900 + 1000);
  });
});

describe("homeDirection and pointingError", () => {
  it("gives home's direction relative to the way you face", () => {
    expect(homeDirection({ x: 0, y: 10, heading: 0 })).toBeCloseTo(0); // home dead ahead
    expect(homeDirection({ x: 10, y: 0, heading: 0 })).toBeCloseTo(-90); // to the left
    expect(homeDirection({ x: 0, y: -10, heading: 0 })).toBeCloseTo(180); // behind
    expect(homeDirection({ x: 0, y: -10, heading: 90 })).toBeCloseTo(90); // facing east: on the right
  });

  it("measures how far off a pointing was", () => {
    const walk = { heading: 0, legs: [{ turn: 0, distance: 30 }] }; // walk north; home is behind you
    expect(pointingError(walk, 180)).toBe(0);
    expect(pointingError(walk, -170)).toBe(10);
    expect(pointingError(walk, 0)).toBe(180);
  });
});
