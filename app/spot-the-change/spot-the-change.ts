/**
 * Spot the Change: the flicker paradigm of change blindness (Rensink,
 * O'Regan & Clark, 1997). A scene and a copy with one thing changed take
 * turns, 240 ms each, with an 80 ms blank between. Without the blank the
 * change would jump out as motion; with it you have to hunt, often for far
 * longer than seems possible. Mudsplash mode (O'Regan, Rensink & Clark, 1999)
 * leaves the scene up and scatters splotches at each swap instead.
 */
import { shuffle, type Rng } from "../lib/random";

export const FIELD = { w: 100, h: 70 } as const;
/** Size of each thing, and the extra room a tap may miss it by. */
export const RADIUS = 4;
export const TAP_SLACK = 3;
const MIN_GAP = 2 * RADIUS + 3;
const MARGIN = RADIUS + 2;

export const SHAPES = ["circle", "square", "triangle", "diamond", "star", "cross", "ring", "half circle"] as const;
/** Paint tokens (var(--stroop-…)). */
export const COLOURS = ["red", "blue", "green", "yellow", "purple", "orange"] as const;
export const CHANGES = ["colour", "shape", "gone", "moved"] as const;
export type Change = (typeof CHANGES)[number];

export type Thing = { x: number; y: number; shape: number; colour: number };
export type Splash = { x: number; y: number; rx: number; ry: number; turn: number };
export type Scene = {
  before: Thing[];
  /** The same things, one changed (or, if it's gone, missing). */
  after: Thing[];
  /** Which thing in `before` changes. */
  target: number;
  change: Change;
  /** Where a moved thing ends up. */
  movedTo?: { x: number; y: number };
  /** Two sets of splotches for mudsplash mode, kept clear of the change. */
  splashes: [Splash[], Splash[]];
};

export const IMAGE_MS = 240;
export const BLANK_MS = 80;
/** The longest a scene flickers before the change is shown. */
export const MAX_MS = 30_000;
export const CYCLES = Math.ceil(MAX_MS / (2 * (IMAGE_MS + BLANK_MS)));

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const pick = (n: number, rng: Rng) => Math.floor(rng() * n);
const spot = (rng: Rng) => ({
  x: MARGIN + rng() * (FIELD.w - 2 * MARGIN),
  y: MARGIN + rng() * (FIELD.h - 2 * MARGIN),
});

/** `count` things scattered so that none overlap. */
export function placeThings(count: number, rng: Rng): Thing[] {
  for (let attempt = 0; attempt < 50; attempt++) {
    const things: Thing[] = [];
    for (let tries = 0; things.length < count && tries < count * 400; tries++) {
      const p = spot(rng);
      if (things.every((t) => dist(t, p) >= MIN_GAP)) things.push({ ...p, shape: pick(SHAPES.length, rng), colour: pick(COLOURS.length, rng) });
    }
    if (things.length === count) return things;
  }
  throw new Error("Couldn't place the things");
}

function splashes(avoid: readonly { x: number; y: number }[], rng: Rng): Splash[] {
  const out: Splash[] = [];
  for (let tries = 0; out.length < 6 && tries < 2000; tries++) {
    const p = spot(rng);
    if (avoid.every((a) => dist(a, p) >= 12) && out.every((s) => dist(s, p) >= 10)) {
      out.push({ ...p, rx: 3 + rng() * 3, ry: 2 + rng() * 2.5, turn: rng() * 180 });
    }
  }
  return out;
}

/** A scene of `count` things with one change of the given kind. */
export function makeScene(count: number, change: Change, rng: Rng = Math.random): Scene {
  for (let attempt = 0; attempt < 100; attempt++) {
    const before = placeThings(count, rng);
    const target = pick(count, rng);
    const thing = before[target];
    let after: Thing[];
    let movedTo: Scene["movedTo"];
    if (change === "colour") {
      const colour = (thing.colour + 1 + pick(COLOURS.length - 1, rng)) % COLOURS.length;
      after = before.map((t, i) => (i === target ? { ...t, colour } : t));
    } else if (change === "shape") {
      const shape = (thing.shape + 1 + pick(SHAPES.length - 1, rng)) % SHAPES.length;
      after = before.map((t, i) => (i === target ? { ...t, shape } : t));
    } else if (change === "gone") {
      after = before.filter((_, i) => i !== target);
    } else {
      // Somewhere clear, far enough to see but not across the field.
      let to: { x: number; y: number } | undefined;
      for (let tries = 0; !to && tries < 500; tries++) {
        const angle = rng() * 2 * Math.PI;
        const step = 9 + rng() * 6;
        const p = { x: thing.x + step * Math.cos(angle), y: thing.y + step * Math.sin(angle) };
        const inside = p.x >= MARGIN && p.x <= FIELD.w - MARGIN && p.y >= MARGIN && p.y <= FIELD.h - MARGIN;
        if (inside && before.every((t, i) => i === target || dist(t, p) >= MIN_GAP)) to = p;
      }
      if (!to) continue;
      movedTo = to;
      after = before.map((t, i) => (i === target ? { ...t, ...to } : t));
    }
    const clear = movedTo ? [thing, movedTo] : [thing];
    return { before, after, target, change, movedTo, splashes: [splashes(clear, rng), splashes(clear, rng)] };
  }
  throw new Error("Couldn't make a scene");
}

/** An even mix of the four kinds of change, shuffled. */
export function changeSchedule(scenes: number, rng: Rng = Math.random): Change[] {
  return shuffle(Array.from({ length: scenes }, (_, i) => CHANGES[i % CHANGES.length]), rng);
}

/** Whether a tap at `p` (field units) lands on the change: where it was, or where it moved to. */
export function hitsChange(scene: Scene, p: { x: number; y: number }) {
  const places = [scene.before[scene.target], ...(scene.movedTo ? [scene.movedTo] : [])];
  return places.some((q) => dist(q, p) <= RADIUS + TAP_SLACK);
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What changed, e.g. "The red star turned blue". */
export function describeChange(scene: Scene) {
  const t = scene.before[scene.target];
  const name = `the ${COLOURS[t.colour]} ${SHAPES[t.shape]}`;
  // Only a thing that's gone shifts the others' places in `after`.
  const after = scene.after[scene.target];
  switch (scene.change) {
    case "colour":
      return capitalise(`${name} turned ${COLOURS[after.colour]}`);
    case "shape":
      return capitalise(`${name} became a ${SHAPES[after.shape]}`);
    case "gone":
      return capitalise(`${name} disappeared`);
    case "moved":
      return capitalise(`${name} moved`);
  }
}
