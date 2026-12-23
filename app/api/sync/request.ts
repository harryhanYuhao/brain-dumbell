import { isSyncable, MAX_ENTRIES, type SyncEntry } from "@/app/lib/sync-policy";

export type SyncRequest = { since: number; entries: SyncEntry[] };

/**
 * Reads a sync request; null means it isn't one. Entries that can't be stored
 * are left out rather than failing the request, or a single bad value on a
 * device would keep everything else on it from ever being saved.
 */
export function parseRequest(raw: string, now = Date.now()): SyncRequest | null {
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!body || typeof body !== "object") return null;
  const { since, entries } = body as Record<string, unknown>;
  if (typeof since !== "number" || !Number.isFinite(since) || since < 0) return null;
  if (!Array.isArray(entries) || entries.length > MAX_ENTRIES) return null;

  // Keyed, because Postgres rejects one insert touching the same row twice.
  const valid = new Map<string, SyncEntry>();
  for (const entry of entries as unknown[]) {
    if (!isSyncable(entry) || valid.has(entry.key)) continue;
    const { key, value, updatedAt } = entry;
    // A device clock can't put a change in the future to make it win.
    valid.set(key, { key, value, updatedAt: Math.min(updatedAt, now) });
  }
  return { since: Math.min(since, now), entries: [...valid.values()] };
}
