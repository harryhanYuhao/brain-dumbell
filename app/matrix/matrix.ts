/**
 * Matrix Logic: Raven-style 3×3 matrices built from rules, the way the RAVEN
 * and I-RAVEN datasets make them. Each cell is a group of identical shapes
 * with four attributes (shape, number, size, shade), and each attribute
 * follows one rule along every row: it stays the same, steps up or down,
 * adds up (number only), or cycles through three values.
 */
import { shuffle, type Rng } from "../lib/random";

export const SHAPES = ["triangle", "square", "pentagon", "hexagon", "circle"] as const;
/** The shapes that can step up or down, by one side at a time: 3 to 6 sides. */
const SIDED = 4;
export const SIZES = [0.55, 0.75, 0.95] as const;
const SIZE_NAMES = ["small", "medium", "large"] as const;
/** Fill opacity of each shade, from white to black. */
export const SHADES = [0, 0.3, 0.62, 1] as const;
const SHADE_NAMES = ["white", "light grey", "dark grey", "black"] as const;
export const MAX_COUNT = 9;

export const ATTRIBUTES = ["shape", "count", "size", "shade"] as const;
export type Attribute = (typeof ATTRIBUTES)[number];
/** Indexes into SHAPES, SIZES and SHADES; count is the number of shapes. */
export type Cell = Record<Attribute, number>;

export type Rule =
  | { kind: "constant" }
  | { kind: "progression"; step: number }
  | { kind: "arithmetic"; sign: 1 | -1 }
  | { kind: "distribute" };

export type Puzzle = {
  level: number;
  /** The nine cells row by row; the last one is the answer. */
  cells: Cell[];
  rules: Record<Attribute, Rule>;
  /** Eight candidates for the missing cell. */
  options: Cell[];
  /** Which option is right. */
  answer: number;
};

export const LEVELS = 6;

const DOMAIN: Record<Attribute, readonly [number, number]> = {
  shape: [0, SHAPES.length - 1],
  count: [1, MAX_COUNT],
  size: [0, SIZES.length - 1],
  shade: [0, SHADES.length - 1],
};

/** The values an attribute can step through. */
const stepDomain = (attr: Attribute) => (attr === "shape" ? ([0, SIDED - 1] as const) : DOMAIN[attr]);

const CONSTANT: Rule = { kind: "constant" };

const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const between = (lo: number, hi: number, rng: Rng) => lo + Math.floor(rng() * (hi - lo + 1));
const pickFrom = <T>(items: readonly T[], rng: Rng) => items[Math.floor(rng() * items.length)];

/** Which level each puzzle of a round is, rising from 1 to LEVELS. */
export const levelFor = (index: number, count: number) => 1 + Math.floor((index * LEVELS) / count);

/** How many attributes vary at each level (the rest stay the same along rows). */
const VARYING = [1, 1, 2, 2, 3, 4];

function chooseRule(attr: Attribute, level: number, rng: Rng, mustAdd: boolean): Rule {
  if (mustAdd && attr === "count") return { kind: "arithmetic", sign: rng() < 0.6 ? 1 : -1 };
  const steps = attr === "count" && level > 1 ? [-2, -1, 1, 2] : [-1, 1];
  if (level === 1) return { kind: "progression", step: pickFrom(steps, rng) };
  const kinds: Rule["kind"][] = ["progression", "distribute"];
  if (attr === "count" && level >= 5) kinds.push("arithmetic");
  const kind = pickFrom(kinds, rng);
  if (kind === "arithmetic") return { kind, sign: rng() < 0.6 ? 1 : -1 };
  if (kind === "distribute") return { kind };
  return { kind: "progression", step: pickFrom(steps, rng) };
}

/** The 3×3 values of one attribute under `rule`; null when the rule can't fit. */
function fill(attr: Attribute, rule: Rule, rng: Rng, sameRows: boolean): number[][] | null {
  const [lo, hi] = rule.kind === "progression" ? stepDomain(attr) : DOMAIN[attr];
  switch (rule.kind) {
    case "constant": {
      const v = between(lo, hi, rng);
      return [0, 1, 2].map(() => {
        const w = sameRows ? v : between(lo, hi, rng);
        return [w, w, w];
      });
    }
    case "progression": {
      const s = rule.step;
      const min = s > 0 ? lo : lo - 2 * s;
      const max = s > 0 ? hi - 2 * s : hi;
      if (min > max) return null;
      return [0, 1, 2].map(() => {
        const a = between(min, max, rng);
        return [a, a + s, a + 2 * s];
      });
    }
    case "arithmetic":
      return [0, 1, 2].map(() => {
        if (rule.sign > 0) {
          const a = between(1, MAX_COUNT - 1, rng);
          const b = between(1, MAX_COUNT - a, rng);
          return [a, b, a + b];
        }
        const a = between(2, MAX_COUNT, rng);
        const b = between(1, a - 1, rng);
        return [a, b, a - b];
      });
    case "distribute": {
      const values = shuffle(range(lo, hi), rng).slice(0, 3);
      const turn = rng() < 0.5 ? 1 : 2;
      return [0, 1, 2].map((r) => [0, 1, 2].map((c) => values[(c + r * turn) % 3]));
    }
  }
}

/**
 * Every value the missing (bottom right) cell could take under some rule that
 * fits the eight cells shown. A fair puzzle has exactly one.
 */
export function predictions(attr: Attribute, grid: readonly (readonly number[])[]): Set<number> {
  const [r1, r2, [a, b]] = grid;
  const out = new Set<number>();
  const shown = [...r1, ...r2, a, b];

  if (r1.every((v) => v === r1[0]) && r2.every((v) => v === r2[0]) && a === b) out.add(a);

  const [lo, hi] = stepDomain(attr);
  if (shown.every((v) => v >= lo && v <= hi)) {
    for (const s of [-2, -1, 1, 2]) {
      const steps = (row: readonly number[]) => row[1] - row[0] === s && row[2] - row[1] === s;
      if (steps(r1) && steps(r2) && b - a === s && b + s >= lo && b + s <= hi) out.add(b + s);
    }
  }

  if (attr === "count") {
    for (const sign of [1, -1]) {
      const adds = (row: readonly number[]) => row[2] === row[0] + sign * row[1];
      const v = a + sign * b;
      if (adds(r1) && adds(r2) && v >= 1 && v <= MAX_COUNT) out.add(v);
    }
  }

  const set = new Set(r1);
  if (set.size === 3 && r2.every((v) => set.has(v)) && new Set(r2).size === 3 && a !== b && set.has(a) && set.has(b)) {
    out.add([...set].find((v) => v !== a && v !== b)!);
  }
  return out;
}

export const sameCell = (x: Cell, y: Cell) => ATTRIBUTES.every((a) => x[a] === y[a]);

/** A value near `value` for a wrong answer to differ by. */
function alternative(attr: Attribute, value: number, rng: Rng) {
  const [lo, hi] = DOMAIN[attr];
  if (attr === "shape") return pickFrom(range(lo, hi).filter((v) => v !== value), rng);
  const near = [value - 1, value + 1].filter((v) => v >= lo && v <= hi);
  const far = [value - 2, value + 2].filter((v) => v >= lo && v <= hi);
  return pickFrom(rng() < 0.75 || far.length === 0 ? near : far, rng);
}

/**
 * Eight options as I-RAVEN builds them (an attribute bisection tree): three
 * attributes each take either the right value or one wrong one, in all eight
 * combinations. Every right value then turns up in exactly half the options,
 * so counting which values are most common can't find the answer.
 */
function makeOptions(answer: Cell, rules: Record<Attribute, Rule>, rng: Rng) {
  const varying = shuffle(ATTRIBUTES.filter((a) => rules[a].kind !== "constant"), rng);
  const steady = shuffle(ATTRIBUTES.filter((a) => rules[a].kind === "constant"), rng);
  const changed = [...varying, ...steady].slice(0, 3);
  const wrong = changed.map((a) => alternative(a, answer[a], rng));
  const all = range(0, 7).map((mask) => {
    const cell = { ...answer };
    changed.forEach((a, i) => {
      if (mask & (1 << i)) cell[a] = wrong[i];
    });
    return cell;
  });
  const order = shuffle(range(0, 7), rng);
  return { options: order.map((i) => all[i]), answer: order.indexOf(0) };
}

/** A puzzle for `level` (1 to LEVELS): more attributes vary as it rises. */
export function makePuzzle(level: number, rng: Rng = Math.random): Puzzle {
  const lvl = Math.min(LEVELS, Math.max(1, level));
  for (let attempt = 0; attempt < 500; attempt++) {
    // Level 1 only steps things that get bigger or darker, never shape.
    const pool = lvl === 1 ? (["count", "size", "shade"] as const) : ATTRIBUTES;
    const mustAdd = lvl === 4;
    let varying = shuffle(pool, rng).slice(0, VARYING[lvl - 1]) as Attribute[];
    if (mustAdd && !varying.includes("count")) varying = ["count", ...varying.slice(1)];

    const rules = {} as Record<Attribute, Rule>;
    const grid = {} as Record<Attribute, number[][]>;
    let ok = true;
    for (const attr of ATTRIBUTES) {
      const rule = varying.includes(attr) ? chooseRule(attr, lvl, rng, mustAdd) : CONSTANT;
      const values = fill(attr, rule, rng, lvl <= 2);
      if (!values) {
        ok = false;
        break;
      }
      rules[attr] = rule;
      grid[attr] = values;
    }
    if (!ok) continue;
    const fair = ATTRIBUTES.every((attr) => {
      const p = predictions(attr, grid[attr]);
      return p.size === 1 && p.has(grid[attr][2][2]);
    });
    if (!fair) continue;

    const cells = range(0, 8).map((i) => {
      const cell = {} as Cell;
      for (const attr of ATTRIBUTES) cell[attr] = grid[attr][Math.floor(i / 3)][i % 3];
      return cell;
    });
    return { level: lvl, cells, rules, ...makeOptions(cells[8], rules, rng) };
  }
  throw new Error("Couldn't build a fair matrix");
}

/** The name of one value of an attribute, e.g. "pentagon" or "light grey". */
export function valueName(attr: Attribute, value: number) {
  if (attr === "shape") return SHAPES[value];
  if (attr === "size") return SIZE_NAMES[value];
  if (attr === "shade") return SHADE_NAMES[value];
  return String(value);
}

/** A cell in words, e.g. "3 large dark grey triangles". */
export function describeCell(cell: Cell) {
  const plural = cell.count === 1 ? "" : "s";
  return `${cell.count} ${SIZE_NAMES[cell.size]} ${SHADE_NAMES[cell.shade]} ${SHAPES[cell.shape]}${plural}`;
}

/** The attributes on which two cells differ. */
export const differences = (x: Cell, y: Cell) => ATTRIBUTES.filter((a) => x[a] !== y[a]);

const LABELS: Record<Attribute, string> = { shape: "Shape", count: "Number", size: "Size", shade: "Shade" };
export const attributeLabel = (attr: Attribute) => LABELS[attr];

/** "a", "a and b", "a, b and c". */
export const listOf = (items: readonly string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** One line explaining a rule, for after the puzzle is answered. */
export function describeRule(attr: Attribute, rule: Rule, firstRow: readonly number[]) {
  const label = LABELS[attr];
  switch (rule.kind) {
    case "constant":
      return `${label}: the same all along each row`;
    case "progression": {
      const up = rule.step > 0;
      if (attr === "count") return `${label}: ${up ? "goes up" : "goes down"} by ${Math.abs(rule.step)} each step`;
      if (attr === "shape") return `${label}: one ${up ? "more" : "fewer"} side each step`;
      if (attr === "size") return `${label}: ${up ? "bigger" : "smaller"} each step`;
      return `${label}: ${up ? "darker" : "lighter"} each step`;
    }
    case "arithmetic":
      return rule.sign > 0
        ? `${label}: the first two add up to the third`
        : `${label}: the first take away the second leaves the third`;
    case "distribute": {
      const names = firstRow.map((v) => valueName(attr, v));
      const what = attr === "count" ? `${listOf(names)} shapes` : listOf(names);
      return `${label}: every row has ${what}, in a different order`;
    }
  }
}

// Drawing: where the shapes of a cell go in its 100×100 box, and how big.

const SPOTS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[50, 50]],
  2: [[28, 50], [72, 50]],
  3: [[50, 27], [27, 71], [73, 71]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]],
  6: [[20, 32], [50, 32], [80, 32], [20, 68], [50, 68], [80, 68]],
  7: [[20, 20], [50, 20], [80, 20], [50, 50], [20, 80], [50, 80], [80, 80]],
  8: [[20, 20], [50, 20], [80, 20], [20, 50], [80, 50], [20, 80], [50, 80], [80, 80]],
  9: [[20, 20], [50, 20], [80, 20], [20, 50], [50, 50], [80, 50], [20, 80], [50, 80], [80, 80]],
};

/** Centre of each shape in a cell with `count` shapes. */
export const spots = (count: number) => SPOTS[Math.min(MAX_COUNT, Math.max(1, count))];

/** Room for each shape in a cell holding up to `maxCount` of them. */
export const slotFor = (maxCount: number) => (maxCount <= 1 ? 38 : maxCount <= 4 ? 20 : 13);

/**
 * One slot for the whole puzzle, options included, so a "large" shape is the
 * same size in every cell however many shapes share it.
 */
export const puzzleSlot = (p: Puzzle) =>
  slotFor(Math.max(...p.cells.map((c) => c.count), ...p.options.map((o) => o.count)));

/** The radius of a shape at `size` in a slot. */
export const shapeRadius = (slot: number, size: number) => slot * SIZES[size];

/** Points of a regular polygon sitting flat, for the sided shapes. */
export function polygonPoints(shape: number, cx: number, cy: number, r: number) {
  const sides = shape + 3;
  const start = sides === 4 ? -Math.PI / 4 : sides === 6 ? 0 : -Math.PI / 2;
  // Triangles and pentagons point up, so nudge them down to look centred.
  const dy = sides === 3 ? r * 0.2 : sides === 5 ? r * 0.08 : 0;
  return Array.from({ length: sides }, (_, i) => {
    const t = start + (i * 2 * Math.PI) / sides;
    return `${(cx + r * Math.cos(t)).toFixed(2)},${(cy + dy + r * Math.sin(t)).toFixed(2)}`;
  }).join(" ");
}

export const isCircle = (shape: number) => SHAPES[shape] === "circle";
