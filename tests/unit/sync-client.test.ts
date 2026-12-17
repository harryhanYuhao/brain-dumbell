import { describe, expect, it, vi } from "vitest";
import { readAllEntries, readNumber, writeNumber } from "../../app/lib/stored-value";
import {
  forgetDevice,
  hasPendingChanges,
  syncNow,
  trackLocalChanges,
} from "../../app/lib/sync-client";
import type { SyncEntry } from "../../app/lib/sync-policy";

const BEST = "brain-dumbell:corsi-best:t";
const OTHER = "brain-dumbell:pairs-best:8";

type Sent = { since: number; entries: SyncEntry[] };

/** Stubs fetch with a server that returns `reply` and records what it was sent. */
function fakeServer(reply: { entries: SyncEntry[]; cursor: number } = { entries: [], cursor: 100 }) {
  const sent: Sent[] = [];
  const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(init.body as string));
    return Response.json(reply);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { sent, fetchMock };
}

describe("syncNow", () => {
  it("uploads everything on the first sync and applies the account's values", async () => {
    writeNumber(BEST, 5);
    const { sent } = fakeServer({ entries: [{ key: OTHER, value: 12, updatedAt: 50 }], cursor: 900 });

    expect(await syncNow("u1")).toBe(true);

    expect(sent[0].since).toBe(0);
    expect(sent[0].entries.map((e) => e.key)).toContain(BEST);
    expect(readNumber(OTHER)).toBe(12);
    expect(hasPendingChanges()).toBe(false);
  });

  it("afterwards uploads only what changed, from the last cursor", async () => {
    const stop = trackLocalChanges(() => {});
    writeNumber(BEST, 5);
    fakeServer({ entries: [], cursor: 900 });
    await syncNow("u1");

    writeNumber(OTHER, 20);
    const { sent } = fakeServer({ entries: [], cursor: 950 });
    await syncNow("u1");
    stop();

    expect(sent[0].since).toBe(900);
    expect(sent[0].entries.map((e) => e.key)).toEqual([OTHER]);
  });

  it("does not queue values that sync itself wrote", async () => {
    const stop = trackLocalChanges(() => {});
    fakeServer({ entries: [{ key: OTHER, value: 12, updatedAt: 50 }], cursor: 900 });
    await syncNow("u1");
    stop();
    expect(hasPendingChanges()).toBe(false);
  });

  it("keeps changes queued when the upload fails", async () => {
    const stop = trackLocalChanges(() => {});
    fakeServer();
    await syncNow("u1");
    writeNumber(BEST, 9);

    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 503 })));
    expect(await syncNow("u1")).toBe(false);
    expect(hasPendingChanges()).toBe(true);

    const { sent } = fakeServer();
    await syncNow("u1");
    stop();
    expect(sent[0].entries.map((e) => e.key)).toEqual([BEST]);
  });

  it("drops another account's values instead of merging them", async () => {
    fakeServer();
    writeNumber(BEST, 5);
    await syncNow("u1");

    const { sent } = fakeServer();
    await syncNow("u2");

    expect(sent[0].since).toBe(0);
    expect(sent[0].entries).toEqual([]);
    expect(readNumber(BEST)).toBeNull();
  });

  it("collapses overlapping calls into one follow-up", async () => {
    const { fetchMock } = fakeServer();
    await Promise.all([syncNow("u1"), syncNow("u1"), syncNow("u1")]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("forgetDevice", () => {
  it("removes values and bookkeeping so the next account starts fresh", async () => {
    fakeServer();
    writeNumber(BEST, 5);
    await syncNow("u1");

    forgetDevice();

    expect(readAllEntries()).toEqual([]);
    expect(hasPendingChanges()).toBe(true); // a new sign-in uploads everything
  });
});
