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

  it("sends an upload again if the page closed before the server confirmed it", async () => {
    // Fresh modules stand in for the page being closed and opened again.
    const openPage = async () => {
      vi.resetModules();
      return {
        ...(await import("../../app/lib/sync-client")),
        ...(await import("../../app/lib/stored-value")),
      };
    };
    const first = await openPage();
    const stop = first.trackLocalChanges(() => {});
    fakeServer();
    await first.syncNow("u1");
    first.writeNumber(BEST, 9);
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {}))); // never answers
    void first.syncNow("u1");
    stop();

    const second = await openPage();
    expect(second.hasPendingChanges()).toBe(true);
    const { sent } = fakeServer();
    await second.syncNow("u1");
    expect(sent[0].entries.map((e) => e.key)).toEqual([BEST]);
    expect(second.hasPendingChanges()).toBe(false);
  });

  it("ignores a reply that arrives after signing out", async () => {
    fakeServer();
    await syncNow("u1");
    let reply: (response: Response) => void = () => {};
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => (reply = resolve))));

    const sync = syncNow("u1");
    forgetDevice();
    reply(Response.json({ entries: [{ key: OTHER, value: 12, updatedAt: 50 }], cursor: 900 }));

    expect(await sync).toBe(false);
    expect(readAllEntries()).toEqual([]);
    // A guest from here on: the next account must not start from this cursor.
    const { sent } = fakeServer();
    await syncNow("u2");
    expect(sent[0].since).toBe(0);
  });

  it("leaves out values the server can't store", async () => {
    writeNumber(BEST, 5);
    localStorage.setItem("brain-dumbell:odd", "null");
    const { sent } = fakeServer();
    expect(await syncNow("u1")).toBe(true);
    const keys = sent[0].entries.map((e) => e.key);
    expect(keys).toContain(BEST);
    expect(keys).not.toContain("brain-dumbell:odd");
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
