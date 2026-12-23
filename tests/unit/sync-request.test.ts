import { describe, expect, it } from "vitest";
import { parseRequest } from "../../app/api/sync/request";

const NOW = 1_000_000;
const KEY = "brain-dumbell:corsi-best:t";
const parse = (body: unknown) => parseRequest(JSON.stringify(body), NOW);

describe("parseRequest", () => {
  it("reads a well-formed request", () => {
    const entries = [{ key: KEY, value: 7, updatedAt: 500 }];
    expect(parse({ since: 10, entries })).toEqual({ since: 10, entries });
  });

  it("refuses anything that isn't a sync request", () => {
    expect(parseRequest("{not json", NOW)).toBeNull();
    expect(parse(null)).toBeNull();
    expect(parse({ since: -1, entries: [] })).toBeNull();
    expect(parse({ since: "0", entries: [] })).toBeNull();
    expect(parse({ since: 0, entries: {} })).toBeNull();
    expect(parse({ since: 0, entries: Array(501).fill({ key: KEY, value: 1, updatedAt: 1 }) })).toBeNull();
  });

  it("leaves out entries it can't store, and keeps the rest", () => {
    const good = { key: KEY, value: 7, updatedAt: 500 };
    const bad = [
      null,
      "text",
      { key: "other-app", value: 1, updatedAt: 1 },
      { key: `brain-dumbell:${"x".repeat(200)}`, value: 1, updatedAt: 1 },
      { key: "brain-dumbell:empty", value: null, updatedAt: 1 },
      { key: "brain-dumbell:missing", updatedAt: 1 },
      { key: "brain-dumbell:long", value: "x".repeat(8_001), updatedAt: 1 },
      { key: "brain-dumbell:untimed", value: 1 },
      { key: "brain-dumbell:negative", value: 1, updatedAt: -1 },
    ];
    expect(parse({ since: 0, entries: [...bad, good] })).toEqual({ since: 0, entries: [good] });
  });

  it("keeps one entry per key", () => {
    const entries = [
      { key: KEY, value: 7, updatedAt: 500 },
      { key: KEY, value: 9, updatedAt: 600 },
    ];
    expect(parse({ since: 0, entries })?.entries).toEqual([entries[0]]);
  });

  it("doesn't accept times from the future", () => {
    const entries = [{ key: KEY, value: 7, updatedAt: NOW * 2 }];
    expect(parse({ since: 1e300, entries })).toEqual({
      since: NOW,
      entries: [{ key: KEY, value: 7, updatedAt: NOW }],
    });
  });
});
