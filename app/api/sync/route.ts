import { and, eq, gt, sql } from "drizzle-orm";
import { auth } from "@/app/lib/auth";
import { db } from "@/app/lib/db";
import { userData } from "@/app/lib/db/schema";
import { KEY_PREFIX, policyFor, type SyncEntry } from "@/app/lib/sync-policy";

const MAX_BODY_BYTES = 1_000_000;
const MAX_ENTRIES = 500;
const MAX_KEY_LENGTH = 200;
const MAX_VALUE_BYTES = 8_000;
// Rows written while a read is in flight can carry a slightly older synced_at,
// so each read looks back a little. Re-applying a row is harmless.
const CURSOR_OVERLAP_MS = 5_000;

type SyncRequest = { since: number; entries: SyncEntry[] };

/**
 * One round trip: saves the device's changed values (keeping whichever side
 * wins, see `shouldReplace`), then returns every row changed since `since`.
 */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "Not signed in" }, { status: 401 });

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return Response.json({ error: "Too large" }, { status: 413 });
  const body = parseRequest(raw);
  if (!body) return Response.json({ error: "Bad request" }, { status: 400 });

  const userId = session.user.id;
  const now = Date.now();

  if (body.entries.length > 0) {
    await db
      .insert(userData)
      .values(
        body.entries.map((e) => ({
          userId,
          key: e.key,
          value: e.value,
          policy: policyFor(e.key),
          // A device clock can't put a change in the future to make it win.
          updatedAt: new Date(Math.min(e.updatedAt, now)),
        })),
      )
      .onConflictDoUpdate({
        target: [userData.userId, userData.key],
        set: {
          value: sql`excluded.value`,
          policy: sql`excluded.policy`,
          updatedAt: sql`excluded.updated_at`,
          syncedAt: sql`now()`,
        },
        // Mirrors shouldReplace() in sync-policy.ts, atomically.
        setWhere: sql`case
          when excluded.policy = 'latest'
            or jsonb_typeof(excluded.value) <> 'number'
            or jsonb_typeof(${userData.value}) <> 'number'
            or excluded.value = ${userData.value}
            then excluded.updated_at > ${userData.updatedAt}
          when excluded.policy = 'max'
            then (excluded.value)::numeric > (${userData.value})::numeric
          else (excluded.value)::numeric < (${userData.value})::numeric
        end`,
      });
  }

  const rows = await db
    .select({
      key: userData.key,
      value: userData.value,
      updatedAt: userData.updatedAt,
      syncedAt: userData.syncedAt,
    })
    .from(userData)
    .where(
      and(
        eq(userData.userId, userId),
        gt(userData.syncedAt, new Date(Math.max(0, body.since - CURSOR_OVERLAP_MS))),
      ),
    );

  const cursor = rows.reduce((max, r) => Math.max(max, r.syncedAt.getTime()), body.since);
  const entries: SyncEntry[] = rows.map((r) => ({
    key: r.key,
    value: r.value,
    updatedAt: r.updatedAt.getTime(),
  }));
  return Response.json({ entries, cursor });
}

function parseRequest(raw: string): SyncRequest | null {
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

  const valid: SyncEntry[] = [];
  const seen = new Set<string>();
  for (const e of entries) {
    if (!e || typeof e !== "object") return null;
    const { key, value, updatedAt } = e as Record<string, unknown>;
    if (
      typeof key !== "string" ||
      !key.startsWith(KEY_PREFIX) ||
      key.length > MAX_KEY_LENGTH ||
      typeof updatedAt !== "number" ||
      !Number.isFinite(updatedAt) ||
      updatedAt < 0 ||
      value === undefined ||
      value === null ||
      JSON.stringify(value).length > MAX_VALUE_BYTES
    ) {
      return null;
    }
    // Postgres rejects one insert touching the same row twice.
    if (seen.has(key)) continue;
    seen.add(key);
    valid.push({ key, value, updatedAt });
  }
  return { since, entries: valid };
}
