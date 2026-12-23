import type { Rng } from "../lib/random";

/**
 * Path integration: keeping track of where you started by adding up your own
 * turns and steps, with no landmarks to go by. Loomis et al. (1993) tested it
 * by having people walk two legs of a triangle and point back; it relies on
 * grid cells in the entorhinal cortex, and is one of the first abilities that
 * Alzheimer's disease affects (Howett et al., 2019).
 */

/** Where you are, in field units with y pointing south, and which way you face (degrees clockwise from north). */
export type Pose = { x: number; y: number; heading: number };
/** Turn by `turn` degrees (clockwise is positive), then walk `distance` units. */
export type Leg = { turn: number; distance: number };
export type Walk = { heading: number; legs: Leg[] };

/** Units per second, and degrees per second when turning. */
export const WALK_SPEED = 14;
export const TURN_SPEED = 100;
/** The pause at home before setting off. */
export const START_MS = 1200;
/** You always end at least this far from home, so pointing there means something. */
export const MIN_END_DISTANCE = 15;

const rad = (deg: number) => (deg * Math.PI) / 180;

/** The difference a − b as an angle from −180 to 180 degrees. */
export function angleDiff(a: number, b: number) {
  const d = (((a - b) % 360) + 360) % 360;
  return d > 180 ? d - 360 : d;
}

export const step = (pose: Pose, distance: number): Pose => ({
  ...pose,
  x: pose.x + distance * Math.sin(rad(pose.heading)),
  y: pose.y - distance * Math.cos(rad(pose.heading)),
});

/** Every corner of the walk, from home to where it ends. */
export function corners(walk: Walk): Pose[] {
  const poses: Pose[] = [{ x: 0, y: 0, heading: walk.heading }];
  for (const leg of walk.legs) {
    const last = poses[poses.length - 1];
    poses.push(step({ ...last, heading: last.heading + leg.turn }, leg.distance));
  }
  return poses;
}

export const endPose = (walk: Walk) => corners(walk).at(-1)!;

/** A walk of `count` legs of 20–40 units with turns of 40–150 degrees either way. */
export function makeWalk(count: number, rng: Rng = Math.random): Walk {
  let walk: Walk = { heading: 0, legs: [] };
  for (let tries = 0; tries < 50; tries++) {
    walk = {
      heading: Math.floor(rng() * 360),
      legs: Array.from({ length: count }, (_, i) => ({
        turn: i === 0 ? 0 : (rng() < 0.5 ? -1 : 1) * Math.round(40 + rng() * 110),
        distance: Math.round(20 + rng() * 20),
      })),
    };
    const end = endPose(walk);
    if (Math.hypot(end.x, end.y) >= MIN_END_DISTANCE) break;
  }
  return walk;
}

type Segment = { ms: number; from: Pose; turn: number; distance: number };

function segments(walk: Walk): Segment[] {
  const out: Segment[] = [];
  let pose: Pose = { x: 0, y: 0, heading: walk.heading };
  out.push({ ms: START_MS, from: pose, turn: 0, distance: 0 });
  for (const leg of walk.legs) {
    if (leg.turn) {
      out.push({ ms: (Math.abs(leg.turn) / TURN_SPEED) * 1000, from: pose, turn: leg.turn, distance: 0 });
      pose = { ...pose, heading: pose.heading + leg.turn };
    }
    out.push({ ms: (leg.distance / WALK_SPEED) * 1000, from: pose, turn: 0, distance: leg.distance });
    pose = step(pose, leg.distance);
  }
  return out;
}

/** How long the walk takes to watch, pause included. */
export const walkMs = (walk: Walk) => segments(walk).reduce((s, seg) => s + seg.ms, 0);

/** Where you are `ms` into watching the walk. */
export function poseAt(walk: Walk, ms: number): Pose {
  let left = ms;
  for (const seg of segments(walk)) {
    if (left < seg.ms) {
      const f = left / seg.ms;
      return step({ ...seg.from, heading: seg.from.heading + seg.turn * f }, seg.distance * f);
    }
    left -= seg.ms;
  }
  return endPose(walk);
}

/** Which way home is from `pose`, relative to the way you face: 0 is straight ahead, 90 to the right. */
export function homeDirection(pose: Pose) {
  const bearing = (Math.atan2(-pose.x, pose.y) * 180) / Math.PI;
  return angleDiff(bearing, pose.heading);
}

/** A pebble on the field: a dot `r` across, at (x, y). */
export type Stone = { x: number; y: number; r: number };

/**
 * Pebbles scattered at random over the field, `extent` units each way from
 * home. They show you moving and turning, but, being round and in no pattern,
 * give no clue to which way you face.
 */
export function scatterStones(count: number, extent: number, rng: Rng = Math.random): Stone[] {
  return Array.from({ length: count }, () => ({
    x: (rng() * 2 - 1) * extent,
    y: (rng() * 2 - 1) * extent,
    r: 0.35 + rng() * 0.5,
  }));
}

/** How far off pointing `pointed` degrees (relative to your heading) is, in whole degrees. */
export const pointingError = (walk: Walk, pointed: number) =>
  Math.round(Math.abs(angleDiff(pointed, homeDirection(endPose(walk)))));
