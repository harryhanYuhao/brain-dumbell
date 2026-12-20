import { shuffle, type Rng } from "../lib/random";

/**
 * The Tower of London (Shallice, 1982): three balls on three pegs that hold
 * three, two and one ball. Only the top ball on a peg can move. There are 36
 * arrangements, so every shortest route is found by breadth-first search.
 */
export const CAPACITY = [3, 2, 1] as const;
export const BALL_COUNT = 3;

/** Ball ids on each peg, bottom first. */
export type Tower = readonly (readonly number[])[];
export type Problem = { start: Tower; goal: Tower; min: number };

export const towerKey = (t: Tower) => t.map((peg) => peg.join("")).join("|");
export const sameTower = (a: Tower, b: Tower) => towerKey(a) === towerKey(b);

function permutations(items: number[]): number[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((first, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [first, ...rest]),
  );
}

/** Every legal arrangement of the balls. */
function allTowers(): Tower[] {
  const out: Tower[] = [];
  for (const order of permutations([0, 1, 2])) {
    for (let a = 0; a <= CAPACITY[0]; a++) {
      for (let b = 0; b <= CAPACITY[1]; b++) {
        const c = BALL_COUNT - a - b;
        if (c < 0 || c > CAPACITY[2]) continue;
        out.push([order.slice(0, a), order.slice(a, a + b), order.slice(a + b)]);
      }
    }
  }
  return out;
}

/** Whether the top ball of peg `from` can go onto peg `to`. */
export function canMove(t: Tower, from: number, to: number) {
  return from !== to && t[from].length > 0 && t[to].length < CAPACITY[to];
}

/** `t` with the top ball of `from` moved onto `to`. Assumes the move is legal. */
export function move(t: Tower, from: number, to: number): Tower {
  const next = t.map((peg) => [...peg]);
  next[to].push(next[from].pop()!);
  return next;
}

function neighbours(t: Tower): Tower[] {
  const out: Tower[] = [];
  for (let from = 0; from < 3; from++) {
    for (let to = 0; to < 3; to++) if (canMove(t, from, to)) out.push(move(t, from, to));
  }
  return out;
}

export const TOWERS = allTowers();
const INDEX = new Map(TOWERS.map((t, i) => [towerKey(t), i]));
const LINKS = TOWERS.map((t) => neighbours(t).map((n) => INDEX.get(towerKey(n))!));

/** Shortest-route parents from tower `from` to every other one. */
function search(from: number) {
  const dist = TOWERS.map(() => -1);
  const parent = TOWERS.map(() => -1);
  dist[from] = 0;
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    for (const n of LINKS[at]) {
      if (dist[n] !== -1) continue;
      dist[n] = dist[at] + 1;
      parent[n] = at;
      queue.push(n);
    }
  }
  return { dist, parent };
}

const SEARCHES = TOWERS.map((_, i) => search(i));

/** Fewest moves that turn `start` into `goal`. */
export function minMoves(start: Tower, goal: Tower) {
  return SEARCHES[INDEX.get(towerKey(start))!].dist[INDEX.get(towerKey(goal))!];
}

/** The longest shortest route between any two arrangements. */
export const MAX_MOVES = Math.max(...SEARCHES.flatMap((s) => s.dist));

/** One shortest route, from `start` to `goal` inclusive. */
export function solution(start: Tower, goal: Tower): Tower[] {
  const { parent } = SEARCHES[INDEX.get(towerKey(start))!];
  const route: number[] = [];
  for (let at = INDEX.get(towerKey(goal))!; at !== -1; at = parent[at]) route.unshift(at);
  return route.map((i) => TOWERS[i]);
}

/**
 * A random problem whose shortest solution takes exactly `moves` moves. It
 * starts from `from` when some goal is that far from it (so a session can run
 * on from where the last problem ended), otherwise from a random arrangement.
 */
export function makeProblem(moves: number, rng: Rng = Math.random, from?: Tower): Problem {
  const wanted = Math.min(Math.max(moves, 1), MAX_MOVES);
  const fromIndex = from && INDEX.get(towerKey(from));
  const starts = shuffle(TOWERS.map((_, i) => i), rng);
  if (fromIndex !== undefined) starts.unshift(fromIndex);
  for (const s of starts) {
    const goals = SEARCHES[s].dist.flatMap((d, g) => (d === wanted ? [g] : []));
    if (goals.length === 0) continue;
    const g = goals[Math.floor(rng() * goals.length)];
    return { start: TOWERS[s], goal: TOWERS[g], min: wanted };
  }
  throw new Error(`No problem takes ${wanted} moves`); // unreachable: MAX_MOVES bounds it
}

/** Shortest-route lengths for a session of `count` problems, easiest first. */
export function moveSchedule([lo, hi]: readonly [number, number], count: number) {
  return Array.from({ length: count }, (_, i) =>
    Math.round(lo + ((hi - lo) * i) / Math.max(1, count - 1)),
  );
}
