import { useSyncExternalStore } from "react";
import { KEY_PREFIX, policyFor, shouldReplace, type SyncEntry } from "./sync-policy";

// When each key last changed on this device (ms since epoch). It sits outside
// the "brain-dumbell:" prefix so it is never synced itself.
const TIMES_KEY = "brain-dumbell-sync:times";

/** Fired on window whenever a stored value changes; detail says whether sync did it. */
export const CHANGE_EVENT = "brain-dumbell:change";
export type ChangeDetail = { key: string | null; fromSync: boolean };

// Resets each store's in-memory fallback, so cleared values don't linger.
const resetters = new Set<() => void>();

function readTimes(): Record<string, number> {
  try {
    return asRecord(JSON.parse(localStorage.getItem(TIMES_KEY) ?? "{}")) as Record<string, number>;
  } catch {
    return {};
  }
}

function announce(key: string | null, fromSync: boolean) {
  window.dispatchEvent(
    new CustomEvent<ChangeDetail>(CHANGE_EVENT, { detail: { key, fromSync } }),
  );
}

/** Stores a raw value and stamps its change time. Throws if storage is unavailable. */
function writeRaw(key: string, raw: string, updatedAt = Date.now(), fromSync = false) {
  localStorage.setItem(key, raw);
  try {
    const times = readTimes();
    times[key] = updatedAt;
    localStorage.setItem(TIMES_KEY, JSON.stringify(times));
  } catch {
    // Without a time the value still works; it just loses ties when syncing.
  }
  announce(key, fromSync);
}

/**
 * A JSON value persisted in localStorage and shared by every component that
 * reads it. The server render (and any unreadable value) uses `fallback`.
 */
export function createStoredValue<T>(
  key: string,
  fallback: T,
  sanitize: (raw: unknown) => T,
) {
  const listeners = new Set<() => void>();
  // Used when localStorage is unavailable, so changes still apply this visit.
  let memory: string | null = null;
  let cachedRaw: string | null | undefined;
  let cached = fallback;
  resetters.add(() => {
    memory = null;
  });

  function readRaw() {
    try {
      return localStorage.getItem(key) ?? memory;
    } catch {
      return memory;
    }
  }

  function getSnapshot(): T {
    const raw = readRaw();
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      try {
        cached = raw ? sanitize(JSON.parse(raw)) : fallback;
      } catch {
        cached = fallback;
      }
    }
    return cached;
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    window.addEventListener("storage", listener);
    window.addEventListener(CHANGE_EVENT, listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
      window.removeEventListener(CHANGE_EVENT, listener);
    };
  }

  function save(value: T) {
    memory = JSON.stringify(value);
    try {
      writeRaw(key, memory);
    } catch {
      // Fall back to `memory` only.
    }
    listeners.forEach((l) => l());
  }

  function useValue() {
    return useSyncExternalStore(subscribe, getSnapshot, () => fallback);
  }

  return { useValue, save };
}

/** Reads a number from localStorage, e.g. a best score; null if missing. */
export function readNumber(key: string): number | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw.trim() === "") return null;
    const value = Number(raw);
    return Number.isNaN(value) ? null : value;
  } catch {
    return null;
  }
}

export function writeNumber(key: string, value: number) {
  try {
    writeRaw(key, String(value));
  } catch {
    // Storage unavailable (private mode etc.) — the value just isn't kept.
  }
}

/**
 * Stores `score` under `key` if it beats the saved best, and returns the best
 * so far. Whether lower is better comes from the key (see `policyFor`). A first
 * score only counts as a best when it is above zero (or, for lower-is-better
 * scores, whenever there is no saved one).
 */
export function recordBest(key: string, score: number) {
  const lowerIsBetter = policyFor(key) === "min";
  const previous = readNumber(key);
  const isNew = lowerIsBetter
    ? previous === null || score < previous
    : score > (previous ?? 0);
  if (isNew) writeNumber(key, score);
  return { value: isNew ? score : (previous ?? score), isNew };
}

// Helpers for sanitizing settings read back from storage.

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

// Whole-device access for syncing with an account.

/** Every synced value on this device, with when it last changed (0 if unknown). */
export function readAllEntries(): SyncEntry[] {
  const times = readTimes();
  const entries: SyncEntry[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(KEY_PREFIX)) continue;
      try {
        entries.push({ key, value: JSON.parse(localStorage.getItem(key)!), updatedAt: times[key] ?? 0 });
      } catch {
        // Unreadable value: skip it rather than sync junk.
      }
    }
  } catch {
    // Storage unavailable.
  }
  return entries;
}

/** Applies server values where they win. Returns how many changed. */
export function applyRemoteEntries(remote: SyncEntry[]): number {
  const local = new Map(readAllEntries().map((e) => [e.key, e]));
  let changed = 0;
  for (const entry of remote) {
    if (!entry.key.startsWith(KEY_PREFIX) || !shouldReplace(local.get(entry.key), entry)) continue;
    try {
      writeRaw(entry.key, JSON.stringify(entry.value), entry.updatedAt, true);
      changed++;
    } catch {
      // Storage unavailable: nothing to apply to.
    }
  }
  return changed;
}

/** Removes every synced value from this device, e.g. on sign-out. */
export function clearAllEntries() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(KEY_PREFIX)) keys.push(key);
    }
    keys.forEach((k) => localStorage.removeItem(k));
    localStorage.removeItem(TIMES_KEY);
  } catch {
    // Storage unavailable.
  }
  resetters.forEach((reset) => reset());
  announce(null, true);
}

const NO_ENTRIES: SyncEntry[] = [];
let entriesCache: { signature: string; entries: SyncEntry[] } | null = null;

// Same array back until something changes, as useSyncExternalStore requires.
function entriesSnapshot() {
  const entries = readAllEntries();
  const signature = JSON.stringify(entries);
  if (entriesCache?.signature !== signature) entriesCache = { signature, entries };
  return entriesCache.entries;
}

function subscribeAll(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

/** Every synced value on this device, re-rendering when any of them changes. */
export function useAllEntries() {
  return useSyncExternalStore(subscribeAll, entriesSnapshot, () => NO_ENTRIES);
}
