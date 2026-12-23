import {
  applyRemoteEntries,
  CHANGE_EVENT,
  clearAllEntries,
  readAllEntries,
  type ChangeDetail,
} from "./stored-value";
import { isSyncable, MAX_ENTRIES, type SyncEntry } from "./sync-policy";

// Sync bookkeeping for this device. It sits outside the "brain-dumbell:"
// prefix so it is never synced itself.
const STATE_KEY = "brain-dumbell-sync:state";

type Keys = string[] | "all";

type SyncState = {
  /** The account this device last synced with; null for a guest. */
  userId: string | null;
  /** Server time of the newest row this device has seen. */
  cursor: number;
  /** Keys changed here since the last upload, or "all" before the first one. */
  dirty: Keys;
  /**
   * Keys in an upload the server hasn't confirmed. Still set after the page was
   * closed halfway through one, so the next sync sends them again.
   */
  sending: Keys;
};

const FRESH: SyncState = { userId: null, cursor: 0, dirty: "all", sending: [] };

function union(a: Keys, b: Keys): Keys {
  return a === "all" || b === "all" ? "all" : [...new Set([...a, ...b])];
}

function readState(): SyncState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? { ...FRESH, ...(JSON.parse(raw) as Partial<SyncState>) } : FRESH;
  } catch {
    return FRESH;
  }
}

/** Returns whether it was saved; without storage there is nothing to sync anyway. */
function writeState(state: SyncState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Whether this device has changes the account hasn't received yet. */
export function hasPendingChanges() {
  const { dirty, sending } = readState();
  const pending = union(dirty, sending);
  return pending === "all" || pending.length > 0;
}

/**
 * Queues every value changed on this device for upload, and calls `onChange`
 * after each one. Values written by sync itself are ignored. Returns a stop
 * function.
 */
export function trackLocalChanges(onChange: () => void) {
  const listener = (event: Event) => {
    const { key, fromSync } = (event as CustomEvent<ChangeDetail>).detail;
    if (fromSync || !key) return;
    const state = readState();
    if (state.dirty !== "all" && !state.dirty.includes(key)) {
      writeState({ ...state, dirty: [...state.dirty, key] });
    }
    onChange();
  };
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}

let running: Promise<boolean> | null = null;
let queued: Promise<boolean> | null = null;

/**
 * Uploads this device's changes and applies the account's. Calls made while
 * one is running collapse into a single follow-up. Resolves to whether it
 * succeeded; on failure the changes stay queued for the next try.
 */
export function syncNow(userId: string, options: { keepalive?: boolean } = {}): Promise<boolean> {
  if (!running) {
    running = run(userId, options.keepalive ?? false).finally(() => {
      running = null;
    });
    return running;
  }
  queued ??= running.then(() => {
    queued = null;
    return syncNow(userId, options);
  });
  return queued;
}

async function run(userId: string, keepalive: boolean): Promise<boolean> {
  let state = readState();
  if (state.userId !== userId) {
    // Another account's values must not leak into this one. A guest's values
    // (userId null) are kept and merged into the account.
    if (state.userId !== null) clearAllEntries();
    state = { ...FRESH, userId };
  }
  const sending = union(state.sending, state.dirty);
  const entries = readAllEntries().filter(
    (e) => (sending === "all" || sending.includes(e.key)) && isSyncable(e),
  );
  // Move the queue aside before sending, so changes made meanwhile queue anew.
  const tracked = writeState({ ...state, dirty: [], sending });
  // Someone may sign out here, or in another tab, while a reply is on its way.
  // What it holds must not land on the device after that.
  const signedOut = () => tracked && readState().userId !== userId;

  try {
    let cursor = state.cursor;
    for (let i = 0; i === 0 || i < entries.length; i += MAX_ENTRIES) {
      const response = await fetch("/api/sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ since: cursor, entries: entries.slice(i, i + MAX_ENTRIES) }),
        keepalive,
      });
      if (!response.ok) throw new Error(`Sync failed with ${response.status}`);
      const result = (await response.json()) as { entries: SyncEntry[]; cursor: number };
      if (signedOut()) return false;
      applyRemoteEntries(result.entries);
      cursor = result.cursor;
    }
    writeState({ ...readState(), cursor, sending: [] });
    return true;
  } catch {
    if (signedOut()) return false;
    const now = readState();
    writeState({ ...now, dirty: union(now.dirty, sending), sending: [] });
    return false;
  }
}

/** Removes the account's values and sync bookkeeping from this device. */
export function forgetDevice() {
  clearAllEntries();
  try {
    localStorage.removeItem(STATE_KEY);
  } catch {
    // Storage unavailable.
  }
}
