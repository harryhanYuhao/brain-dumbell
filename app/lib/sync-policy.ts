// Shared by the browser and the sync API, so it must not touch browser APIs.

/** Every synced localStorage key starts with this. */
export const KEY_PREFIX = "brain-dumbell:";

export type Policy = "latest" | "max" | "min";

export type SyncEntry = { key: string; value: unknown; updatedAt: number };

/** Exercises whose best score is a time or an error, so lower is better. */
const LOWER_IS_BETTER = [
  "schulte",
  "go-no-go",
  "pairs",
  "time-sense",
  "trails",
  "flash-field",
  "number-sense",
  "spot-the-change",
  "gem-hunt",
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
