import { shuffle, type Rng } from "../lib/random";

/**
 * The spatial working memory task from the CANTAB battery (Owen et al.,
 * 1990). A gem is hidden in one of the chests; once it's found, the next one
 * is hidden in a chest that has never held a gem. Going back to a chest that
 * already gave up its gem is a "between-search" error: the memory slip the
 * task is built to catch. Opening a chest twice in the same search is a
 * "within-search" error. The fewest errors come from a fixed search order.
 */

/** Chest centres, in % of the board. */
export type Point = { x: number; y: number };

/** Chest width and height, in % of the board. */
export const CHEST = 15;

/** The grid the chests are scattered over: always some cells to spare. */
export function gridFor(n: number) {
  if (n <= 6) return { cols: 3, rows: 3 };
  if (n <= 9) return { cols: 4, rows: 3 };
  return { cols: 4, rows: 4 };
}

/**
 * Places `n` chests in random cells of a grid, each nudged within its cell,
 * so the layout looks scattered but chests never overlap.
 */
export function layout(n: number, rng: Rng = Math.random): Point[] {
  const { cols, rows } = gridFor(n);
  const w = 100 / cols;
  const h = 100 / rows;
  const cells = shuffle(
    Array.from({ length: cols * rows }, (_, i) => i),
    rng,
  ).slice(0, n);
  const jitterX = Math.max(0, (w - CHEST - 3) / 2);
  const jitterY = Math.max(0, (h - CHEST - 3) / 2);
  return cells.map((cell) => {
    const col = cell % cols;
    const row = Math.floor(cell / cols);
    return {
      x: (col + 0.5) * w + (rng() * 2 - 1) * jitterX,
      y: (row + 0.5) * h + (rng() * 2 - 1) * jitterY,
    };
  });
}

export type Hunt = {
  /** Chests that have already given up their gem. */
  emptied: boolean[];
  /** Chests opened so far in the current search. */
  opened: boolean[];
  /** The chest the gem is in now. */
  gem: number;
  found: number;
  /** Visits to a chest that already gave up its gem. */
  between: number;
  /** Second looks in a chest already checked during the same search. */
  within: number;
  /** The first chest opened in each search, for judging the strategy. */
  starts: number[];
};

function hide(emptied: readonly boolean[], rng: Rng) {
  const free = emptied.flatMap((e, i) => (e ? [] : [i]));
  return free[Math.min(free.length - 1, Math.floor(rng() * free.length))] ?? -1;
}

export function startHunt(n: number, rng: Rng = Math.random): Hunt {
  const emptied = Array<boolean>(n).fill(false);
  return { emptied, opened: Array<boolean>(n).fill(false), gem: hide(emptied, rng), found: 0, between: 0, within: 0, starts: [] };
}

export type Outcome = "gem" | "empty" | "between" | "within";

/** Opens chest `i`: what was inside, and the hunt after it. */
export function openChest(hunt: Hunt, i: number, rng: Rng = Math.random): { hunt: Hunt; outcome: Outcome } {
  const starts = hunt.opened.some(Boolean) ? hunt.starts : [...hunt.starts, i];
  const opened = [...hunt.opened];
  if (hunt.emptied[i]) {
    opened[i] = true;
    return { hunt: { ...hunt, opened, starts, between: hunt.between + 1 }, outcome: "between" };
  }
  if (hunt.opened[i]) return { hunt: { ...hunt, starts, within: hunt.within + 1 }, outcome: "within" };
  if (i === hunt.gem) {
    const emptied = [...hunt.emptied];
    emptied[i] = true;
    const found = hunt.found + 1;
    return {
      hunt: {
        ...hunt,
        emptied,
        opened: Array<boolean>(emptied.length).fill(false),
        gem: found < emptied.length ? hide(emptied, rng) : -1,
        found,
        starts,
      },
      outcome: "gem",
    };
  }
  opened[i] = true;
  return { hunt: { ...hunt, opened, starts }, outcome: "empty" };
}

/**
 * Share of searches that started from the board's favourite starting chest,
 * 0–1; null with too few searches to say. Systematic searchers start every
 * search in the same place, which the CANTAB strategy score rewards.
 */
export function steadyStarts(starts: readonly number[]) {
  if (starts.length < 2) return null;
  const counts = new Map<number, number>();
  for (const s of starts) counts.set(s, (counts.get(s) ?? 0) + 1);
  return Math.max(...counts.values()) / starts.length;
}
