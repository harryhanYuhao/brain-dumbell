import { exercises, type Exercise } from "../exercises";
import { gameSettingsFor } from "../game-settings";
import type { Difficulty } from "../lib/levels";
import { KEY_PREFIX, policyFor, type SyncEntry } from "../lib/sync-policy";

type Metric = {
  /** What the number counts, as the exercise's own results screen says it. */
  label: string;
  /** Formats a best score; `setup` is the key's settings parts. */
  format?: (value: number, setup: string[]) => string;
};

const percent = (v: number) => `${v}%`;
const seconds = (decimals: number) => (v: number) => `${(v / 1000).toFixed(decimals)}s`;
/** "7/10", or just "7" when the total isn't known. */
const outOf = (v: number, total: number) => (total > 0 ? `${v}/${total}` : `${v}`);

/** Letters a Juggle run shows, from its key's "3-6" set sizes and rounds. */
function lettersShown([sizes = "", rounds = ""]: string[]) {
  const [min, max] = sizes.split("-").map(Number);
  const n = Number(rounds);
  return min > 0 && max >= min && n > 0 ? ((min + max) * (max - min + 1) * n) / 2 : 0;
}

/** What each exercise's best score measures, by the id in its storage key. */
const METRICS: Record<string, Metric> = {
  nback: { label: "Accuracy", format: percent },
  corsi: { label: "Longest span" },
  "pattern-memory": { label: "Levels cleared" },
  pairs: { label: "Fewest moves" },
  snapshot: { label: "Squares held", format: (v) => v.toFixed(1) },
  "hidden-pattern": { label: "Learning effect", format: (v) => `+${v} ms` },
  "shopping-list": { label: "Items recalled", format: (v, setup) => (setup[0] ? `${v}/${setup[0]}` : `${v}`) },
  stroop: { label: "Correct answers" },
  flanker: { label: "Correct answers" },
  "go-no-go": { label: "Average go time", format: (v) => `${v} ms` },
  schulte: { label: "Time", format: seconds(2) },
  tracking: { label: "Levels cleared" },
  "rapid-stream": { label: "Both digits caught", format: percent },
  "spot-the-change": { label: "Time to spot", format: seconds(1) },
  vigilance: { label: "Net catches" },
  "symbol-digit": { label: "Symbols matched" },
  trails: { label: "Time", format: seconds(1) },
  "time-sense": { label: "Average error", format: (v) => `${v.toFixed(1)}%` },
  "flash-field": { label: "Flash time", format: (v) => `${v} ms` },
  calculation: { label: "Correct answers" },
  series: { label: "Correct answers", format: (v, setup) => (setup[1] ? `${v}/${setup[1]}` : `${v}`) },
  rotation: { label: "Correct answers" },
  tower: { label: "Perfect solves", format: (v, setup) => (setup[2] ? `${v}/${setup[2]}` : `${v}`) },
  "number-sense": { label: "Weber fraction", format: (v) => v.toFixed(2) },
  matrix: { label: "Puzzles solved", format: (v, setup) => (setup[1] ? `${v}/${setup[1]}` : `${v}`) },
  "paper-folding": { label: "Sheets solved", format: (v, setup) => (setup[1] ? `${v}/${setup[1]}` : `${v}`) },
  "code-breaker": { label: "Codes cracked", format: (v, setup) => (setup[3] ? `${v}/${setup[3]}` : `${v}`) },
  "two-hands": { label: "Pairs cleared" },
  "twin-lanes": { label: "Circles caught" },
  "twin-steer": { label: "Rings collected" },
  "two-snakes": { label: "Food eaten" },
  polyrhythm: { label: "Beats on time", format: percent },
  "split-rules": { label: "Correct answers" },
  chords: { label: "Chords in sync" },
  "gem-hunt": { label: "Errors" },
  juggle: { label: "Letters recalled", format: (v, setup) => outOf(v, lettersShown(setup)) },
  homeward: { label: "Average error", format: (v) => `${v}°` },
  "card-sort": { label: "Rules found" },
  "look-away": { label: "Accuracy", format: percent },
  "arrival-time": { label: "Timing error", format: (v) => `${v} ms` },
  "target-tap": { label: "Throughput", format: (v) => `${v.toFixed(2)} bits/s` },
  "number-line": { label: "Average error", format: (v) => `${v.toFixed(1)}%` },
  "block-design": { label: "Time", format: seconds(1) },
  "missing-link": { label: "Links found", format: (v, setup) => outOf(v, Number(setup[0])) },
  "letter-logic": { label: "Net score" },
  "mirror-trace": { label: "Average time", format: seconds(1) },
};

// Storage ids that differ from the exercise's URL.
const KEY_IDS: Record<string, string> = { "/n-back": "nback" };

export function keyIdFor(exercise: Exercise) {
  return KEY_IDS[exercise.href] ?? exercise.href.slice(1);
}

export type BestRecord = {
  /** The settings this best was set with, e.g. ["2", "single", "2500"]. */
  setup: string[];
  /** The difficulty level those settings are, or null for a game without levels. */
  level: Difficulty | null;
  value: number;
  display: string;
  /** When it was set (ms since epoch); 0 if it predates syncing. */
  updatedAt: number;
};

export type GameSummary = {
  exercise: Exercise;
  /** Null for exercises that keep no best score. */
  metric: string | null;
  lowerIsBetter: boolean;
  /** One per setup: Easy, Standard and Hard first, then the rest, most recently set first. */
  records: BestRecord[];
  /** The most recently set of `records`, or null if there are none. */
  latest: BestRecord | null;
};

const ORDER: Record<Difficulty, number> = { easy: 0, standard: 1, hard: 2, custom: 3 };
const rank = (r: BestRecord) => (r.level ? ORDER[r.level] : ORDER.custom);

/** Every exercise with the best scores found in `entries`. */
export function summariseGames(entries: SyncEntry[]): GameSummary[] {
  return exercises.map((exercise) => {
    const id = keyIdFor(exercise);
    const metric = METRICS[id];
    const levels = gameSettingsFor(id);
    const prefix = `${KEY_PREFIX}${id}-best:`;
    const records: BestRecord[] = metric
      ? entries
          .filter((e) => e.key.startsWith(prefix) && typeof e.value === "number")
          .map((e) => {
            const value = e.value as number;
            const setup = e.key.slice(prefix.length).split(/[|:]/).filter(Boolean);
            return {
              setup,
              level: levels ? levels.levelOfKey(e.key) : null,
              value,
              display: metric.format ? metric.format(value, setup) : String(value),
              updatedAt: e.updatedAt,
            };
          })
          .sort((a, b) => rank(a) - rank(b) || b.updatedAt - a.updatedAt)
      : [];
    return {
      exercise,
      metric: metric?.label ?? null,
      lowerIsBetter: policyFor(`${prefix}x`) === "min",
      records,
      latest: records.reduce<BestRecord | null>(
        (last, r) => (!last || r.updatedAt > last.updatedAt ? r : last),
        null,
      ),
    };
  });
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** "3 days ago", "yesterday", "just now"; "a while ago" for unknown (0) times. */
export function timeAgo(at: number, now = Date.now()) {
  if (!at) return "a while ago";
  const secondsAgo = Math.max(0, (now - at) / 1000);
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  for (const [unit, size] of UNITS) {
    if (secondsAgo >= size) return format.format(-Math.floor(secondsAgo / size), unit);
  }
  return "just now";
}
