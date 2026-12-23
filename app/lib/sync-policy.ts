// Shared by the browser and the sync API, so it must not touch browser APIs.

/** Every synced localStorage key starts with this. */
export const KEY_PREFIX = "brain-dumbell:";

export type Policy = "latest" | "max" | "min";

export type SyncEntry = { key: string; value: unknown; updatedAt: number };

/** The sync API takes at most this many entries per request. */
export const MAX_ENTRIES = 500;
const MAX_KEY_LENGTH = 200;
const MAX_VALUE_LENGTH = 8_000;

/** Whether the sync API can store `entry`. Anything else stays on its device. */
export function isSyncable(entry: unknown): entry is SyncEntry {
  if (!entry || typeof entry !== "object") return false;
  const { key, value, updatedAt } = entry as Record<string, unknown>;
  return (
    typeof key === "string" &&
    key.startsWith(KEY_PREFIX) &&
    key.length <= MAX_KEY_LENGTH &&
    typeof updatedAt === "number" &&
    Number.isFinite(updatedAt) &&
    updatedAt >= 0 &&
    value !== undefined &&
    value !== null &&
    JSON.stringify(value).length <= MAX_VALUE_LENGTH
  );
}

/** Exercises whose best score is a time or an error, so lower is better. */
const LOWER_IS_BETTER = [
  "reaction",
  "schulte",
  "go-no-go",
  "pairs",
  "time-sense",
  "trails",
  "flash-field",
  "number-sense",
  "spot-the-change",
  "homeward",
  "arrival-time",
  "number-line",
  "block-design",
  "mirror-trace",
];

/** How two devices' values for `key` are reconciled. */
export function policyFor(key: string): Policy {
  const match = /^brain-dumbell:([a-z-]+)-best:/.exec(key);
  if (!match) return "latest";
  return LOWER_IS_BETTER.includes(match[1]) ? "min" : "max";
}

/** Whether `incoming` should replace `current` (which may not exist yet). */
export function shouldReplace(current: SyncEntry | undefined, incoming: SyncEntry): boolean {
  if (!current) return true;
  const policy = policyFor(incoming.key);
  if (
    policy !== "latest" &&
    typeof current.value === "number" &&
    typeof incoming.value === "number" &&
    current.value !== incoming.value
  ) {
    return policy === "max" ? incoming.value > current.value : incoming.value < current.value;
  }
  return incoming.updatedAt > current.updatedAt;
}
