// Helpers for sanitizing settings read back from storage. Pure, so game
// settings modules can use them without pulling in React or the browser.

export function pickInt(
  v: unknown,
  [lo, hi]: readonly [number, number],
  fallback: number,
) {
  return typeof v === "number" && Number.isInteger(v)
    ? Math.min(hi, Math.max(lo, v))
    : fallback;
}

export function pickOne<T>(v: unknown, options: readonly T[], fallback: T): T {
  return options.includes(v as T) ? (v as T) : fallback;
}

export function pickBool(v: unknown, fallback: boolean) {
  return typeof v === "boolean" ? v : fallback;
}

export function asRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}
