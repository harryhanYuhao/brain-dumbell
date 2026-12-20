/**
 * Fold & Punch: a square sheet is folded one to three times, a hole is
 * punched through every layer, and you mark where the holes land once it's
 * opened out: the Paper Folding Test of spatial visualization.
 *
 * The sheet is GRID × GRID units with y pointing down. A fold reflects the
 * part of the paper on one side of a line onto the other side. Only folds
 * whose flap lands wholly on the paper are used, so the folded sheet is always
 * just the (convex) part that stayed put.
 */
import { shuffle, type Rng } from "../lib/random";

export const GRID = 4;
export type Point = readonly [number, number];
export type Polygon = readonly Point[];
/** The line a·x + b·y = c. The paper where a·x + b·y > c is what folds over. */
export type Line = { a: number; b: number; c: number };
export type Fold = {
  line: Line;
  /** The paper before this fold. */
  before: Polygon;
  /** The part that folds over, where it started… */
  moving: Polygon;
  /** …and where it ends up, lying on the rest. */
  flap: Polygon;
  /** The paper after the fold: the part that stayed put. */
  after: Polygon;
};
export type Sheet = {
  folds: Fold[];
  punches: Point[];
  /**
   * holes[k] are the holes through the paper as it is after k folds, so the
   * last entry is just the punches and holes[0] is the sheet opened out.
   */
  holes: Point[][];
};

export const SQUARE: Polygon = [
  [0, 0],
  [GRID, 0],
  [GRID, GRID],
  [0, GRID],
];

const EPS = 1e-9;
/** The smallest flap worth folding: one grid square. */
const MIN_FLAP = 1;
/** How far a punch stays from the folded paper's edge. */
const PUNCH_MARGIN = 0.3;
/** How far every hole stays from every crease, so none is cut in half. */
const CREASE_MARGIN = 0.25;

const side = (l: Line, [x, y]: Point) => l.a * x + l.b * y - l.c;

export function reflect(l: Line, p: Point): Point {
  const d = (2 * side(l, p)) / (l.a * l.a + l.b * l.b);
  return [p[0] - d * l.a, p[1] - d * l.b];
}

export const lineDistance = (l: Line, p: Point) => Math.abs(side(l, p)) / Math.hypot(l.a, l.b);

export const isDiagonal = (l: Line) => l.a !== 0 && l.b !== 0;

function signedArea(poly: Polygon) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

export const area = (poly: Polygon) => Math.abs(signedArea(poly));

/** Drops repeated corners that clipping through a vertex leaves behind. */
function tidy(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out.at(-1);
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 1e-7) out.push(p);
  }
  while (out.length > 1 && Math.hypot(out[0][0] - out.at(-1)![0], out[0][1] - out.at(-1)![1]) <= 1e-7) out.pop();
  return out;
}

/** The part of a convex polygon on one side of a line (Sutherland–Hodgman). */
export function clip(poly: Polygon, l: Line, keep: "moving" | "staying"): Point[] {
  const sign = keep === "moving" ? 1 : -1;
  const out: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const sp = sign * side(l, p);
    const sq = sign * side(l, q);
    if (sp >= -EPS) out.push(p);
    if ((sp > EPS && sq < -EPS) || (sp < -EPS && sq > EPS)) {
      const t = sp / (sp - sq);
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  }
  return tidy(out);
}

/**
 * How far `p` is inside a convex polygon: its distance to the nearest edge,
 * negative when it's outside.
 */
export function depth(poly: Polygon, p: Point) {
  const turn = signedArea(poly) > 0 ? 1 : -1;
  let min = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < EPS) continue;
    min = Math.min(min, (turn * ((x2 - x1) * (p[1] - y1) - (y2 - y1) * (p[0] - x1))) / len);
  }
  return min;
}

/** Every fold line on the grid: halves and quarters, plus diagonals if wanted. */
export function candidateLines(diagonal: boolean): Line[] {
  const lines: Line[] = [];
  for (let k = 1; k < GRID; k++) {
    lines.push({ a: 1, b: 0, c: k }, { a: -1, b: 0, c: -k }, { a: 0, b: 1, c: k }, { a: 0, b: -1, c: -k });
  }
  if (diagonal) {
    for (let c = 1 - GRID; c < GRID; c++) lines.push({ a: 1, b: -1, c }, { a: -1, b: 1, c: -c });
    for (let c = 1; c < 2 * GRID; c++) lines.push({ a: 1, b: 1, c }, { a: -1, b: -1, c: -c });
  }
  return lines;
}

/** Folds `before` along `line`, or null if the flap wouldn't land wholly on the paper. */
export function tryFold(before: Polygon, line: Line): Fold | null {
  const moving = clip(before, line, "moving");
  const after = clip(before, line, "staying");
  if (area(moving) < MIN_FLAP || area(after) < MIN_FLAP) return null;
  const flap = moving.map((p) => reflect(line, p));
  if (!flap.every((p) => depth(after, p) >= -1e-7)) return null;
  return { line, before, moving, flap, after };
}

/** Opens the paper back out, fold by fold, from holes punched through it. */
export function unfold(folds: readonly Fold[], punches: readonly Point[]): Point[][] {
  const holes: Point[][] = [];
  holes[folds.length] = [...punches];
  for (let k = folds.length; k >= 1; k--) {
    const { line, before } = folds[k - 1];
    const here = holes[k];
    // A layer of the flap lies over a hole wherever the hole's mirror image
    // was paper before the fold.
    const mirrored = here.map((h) => reflect(line, h)).filter((h) => depth(before, h) > 1e-7);
    holes[k - 1] = [...here, ...mirrored];
  }
  return holes;
}

/** The grid square a point is in, as "column,row". */
export const cellOf = ([x, y]: Point) => `${Math.floor(x)},${Math.floor(y)}`;

const centres = (): Point[] =>
  Array.from({ length: GRID * GRID }, (_, i) => [(i % GRID) + 0.5, Math.floor(i / GRID) + 0.5] as const);

export type SheetPlan = { folds: number; diagonal: boolean; punches: number };

/**
 * A sheet folded `plan.folds` times and punched `plan.punches` times, where
 * every hole lands in a grid square, off every crease, and the folding
 * matters (at least two holes per punch).
 */
export function makeSheet(plan: SheetPlan, rng: Rng = Math.random): Sheet {
  const lines = candidateLines(plan.diagonal);
  for (let attempt = 0; attempt < 400; attempt++) {
    const folds: Fold[] = [];
    let paper = SQUARE;
    for (let k = 0; k < plan.folds; k++) {
      const needDiagonal = plan.diagonal && k === plan.folds - 1 && !folds.some((f) => isDiagonal(f.line));
      let fold: Fold | null = null;
      for (const line of shuffle(lines, rng)) {
        if (needDiagonal && !isDiagonal(line)) continue;
        fold = tryFold(paper, line);
        if (fold) break;
      }
      if (!fold) break;
      folds.push(fold);
      paper = fold.after;
    }
    if (folds.length < plan.folds) continue;

    const offCreases = (h: Point) => folds.every((f) => lineDistance(f.line, h) >= CREASE_MARGIN);
    const spots = shuffle(centres(), rng).filter((p) => depth(paper, p) >= PUNCH_MARGIN && offCreases(p));
    const punches: Point[] = [];
    const taken = new Set<string>();
    for (const spot of spots) {
      if (punches.length === plan.punches) break;
      const holes = unfold(folds, [spot])[0];
      const keys = holes.map(cellOf);
      if (holes.length < 2 || !holes.every(offCreases) || keys.some((k) => taken.has(k))) continue;
      punches.push(spot);
      keys.forEach((k) => taken.add(k));
    }
    if (punches.length < plan.punches) continue;
    return { folds, punches, holes: unfold(folds, punches) };
  }
  throw new Error("Couldn't fold a sheet");
}

/** The grid squares with a hole once the sheet is opened out. */
export const answerOf = (sheet: Sheet) => new Set(sheet.holes[0].map(cellOf));

export const SHEETS = 10;
export const LEVELS = ["easy", "medium", "hard"] as const;
export type Level = (typeof LEVELS)[number];

const SCHEDULE: Record<Level, { folds: number[]; diagonal: boolean; twoPunches: number }> = {
  easy: { folds: [1, 1, 1, 1, 2, 2, 2, 2, 2, 2], diagonal: false, twoPunches: 0 },
  medium: { folds: [2, 2, 2, 2, 3, 3, 3, 3, 3, 3], diagonal: false, twoPunches: 0 },
  // Diagonal folds throughout, and the last four sheets are punched twice.
  hard: { folds: [2, 2, 2, 3, 3, 3, 3, 3, 3, 3], diagonal: true, twoPunches: 4 },
};

/** What the `index`th sheet of a round at `level` looks like. */
export function planFor(level: Level, index: number): SheetPlan {
  const s = SCHEDULE[level];
  const i = Math.min(SHEETS - 1, Math.max(0, index));
  return { folds: s.folds[i], diagonal: s.diagonal, punches: i >= SHEETS - s.twoPunches ? 2 : 1 };
}

const OPPOSITE: Record<string, string> = { left: "right", right: "left", top: "bottom", bottom: "top" };

/** A fold in words, e.g. "the bottom folds up". */
export function describeFold({ a, b }: Line) {
  if (b === 0) return a > 0 ? "the right side folds over to the left" : "the left side folds over to the right";
  if (a === 0) return b > 0 ? "the bottom folds up" : "the top folds down";
  // The side that moves is where a·x + b·y is largest (y points down).
  const across = a > 0 ? "right" : "left";
  const up = b > 0 ? "bottom" : "top";
  return `the ${up}-${across} part folds over to the ${OPPOSITE[up]} ${OPPOSITE[across]}`;
}

// Drawing helpers.

/** The stretch of `line` that crosses a convex polygon, for drawing a fold line. */
export function chord(poly: Polygon, l: Line): [Point, Point] | null {
  const hits: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const sp = side(l, p);
    const sq = side(l, q);
    if (Math.abs(sp) <= 1e-7) hits.push(p);
    if ((sp > 1e-7 && sq < -1e-7) || (sp < -1e-7 && sq > 1e-7)) {
      const t = sp / (sp - sq);
      hits.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  }
  if (hits.length < 2) return null;
  const along = (p: Point) => -l.b * p[0] + l.a * p[1];
  const sorted = [...hits].sort((p, q) => along(p) - along(q));
  return [sorted[0], sorted.at(-1)!];
}

export function centroid(poly: Polygon): Point {
  const n = poly.length;
  return [poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n];
}

export const pathOf = (poly: Polygon) =>
  `M${poly.map(([x, y]) => `${+x.toFixed(4)} ${+y.toFixed(4)}`).join("L")}Z`;
