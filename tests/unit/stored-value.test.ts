import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  applyRemoteEntries,
  asRecord,
  CHANGE_EVENT,
  clearAllEntries,
  createStoredValue,
  pickBool,
  pickInt,
  pickOne,
  readAllEntries,
  readNumber,
  recordBest,
  writeNumber,
} from "../../app/lib/stored-value";

describe("readNumber / writeNumber", () => {
  it("round-trips a number", () => {
    writeNumber("best", 42);
    expect(readNumber("best")).toBe(42);
    writeNumber("best", -3.5);
    expect(readNumber("best")).toBe(-3.5);
  });

  it("returns null for missing or unreadable values", () => {
    expect(readNumber("missing")).toBeNull();
    localStorage.setItem("junk", "abc");
    expect(readNumber("junk")).toBeNull();
    localStorage.setItem("empty", "");
    expect(readNumber("empty")).toBeNull();
  });

  it("survives unavailable storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readNumber("anything")).toBeNull();
    expect(() => writeNumber("anything", 1)).not.toThrow();
  });
});

describe("recordBest", () => {
  it("keeps the highest score", () => {
    expect(recordBest("high", 5)).toEqual({ value: 5, isNew: true });
    expect(recordBest("high", 3)).toEqual({ value: 5, isNew: false });
    expect(recordBest("high", 7)).toEqual({ value: 7, isNew: true });
  });

  it("keeps the lowest score when lower is better", () => {
    const LOW = "brain-dumbell:trails-best:t";
    expect(recordBest(LOW, 300)).toEqual({ value: 300, isNew: true });
    expect(recordBest(LOW, 400)).toEqual({ value: 300, isNew: false });
    expect(recordBest(LOW, 250)).toEqual({ value: 250, isNew: true });
  });

  it("does not treat a first zero as a new best for higher-is-better scores", () => {
    expect(recordBest("zero", 0)).toEqual({ value: 0, isNew: false });
    expect(readNumber("zero")).toBeNull();
  });

  it("reads a corrupted best as no best at all", () => {
    localStorage.setItem("corrupt", "");
    expect(recordBest("corrupt", 10)).toEqual({ value: 10, isNew: true });
  });
});

describe("createStoredValue", () => {
  it("returns the fallback until something is saved", () => {
    const store = createStoredValue("settings:a", { size: 4 }, asRecord);
    const { result } = renderHook(() => store.useValue());
    expect(result.current).toEqual({ size: 4 });
  });

  it("re-renders every subscriber on save and persists the value", () => {
    let sanitized: unknown = null;
    const store = createStoredValue("settings:b", { size: 4 }, (raw) => {
      sanitized = raw;
      return raw as { size: number };
    });
    const first = renderHook(() => store.useValue());
    const second = renderHook(() => store.useValue());

    act(() => store.save({ size: 6 }));

    expect(first.result.current).toEqual({ size: 6 });
    expect(second.result.current).toEqual({ size: 6 });
    expect(sanitized).toEqual({ size: 6 });
    expect(JSON.parse(localStorage.getItem("settings:b")!)).toEqual({ size: 6 });
  });

  it("sanitizes values already in storage", () => {
    localStorage.setItem("settings:c", JSON.stringify({ size: 99, extra: true }));
    const store = createStoredValue("settings:c", { size: 4 }, (raw) => {
      const record = asRecord(raw);
      return { size: pickInt(record.size, [3, 9], 4) };
    });
    const { result } = renderHook(() => store.useValue());
    expect(result.current).toEqual({ size: 9 });
  });

  it("falls back when stored JSON is corrupt", () => {
    localStorage.setItem("settings:d", "{not json");
    const store = createStoredValue("settings:d", { size: 4 }, asRecord);
    const { result } = renderHook(() => store.useValue());
    expect(result.current).toEqual({ size: 4 });
  });

  it("keeps working when localStorage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const store = createStoredValue("settings:e", { size: 4 }, asRecord);
    const { result } = renderHook(() => store.useValue());

    act(() => store.save({ size: 8 }));

    expect(result.current).toEqual({ size: 8 });
    expect(setItem).toHaveBeenCalled();
  });

  it("shows the newest value when storage is full, not the last one that fitted", () => {
    const key = "brain-dumbell:full-test-settings";
    localStorage.setItem(key, JSON.stringify({ size: 5 }));
    const store = createStoredValue(key, { size: 4 }, asRecord);
    const { result } = renderHook(() => store.useValue());
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });

    act(() => store.save({ size: 8 }));
    expect(result.current).toEqual({ size: 8 });

    // Once writing works again, what's stored counts, whoever wrote it.
    setItem.mockRestore();
    act(() => {
      applyRemoteEntries([{ key, value: { size: 6 }, updatedAt: 10 }]);
    });
    expect(result.current).toEqual({ size: 6 });
  });

  it("forgets a saved value once another tab removes it, e.g. by signing out", () => {
    const store = createStoredValue("settings:g", { size: 4 }, asRecord);
    const { result } = renderHook(() => store.useValue());
    act(() => store.save({ size: 9 }));

    act(() => {
      localStorage.removeItem("settings:g");
      window.dispatchEvent(new StorageEvent("storage", { key: "settings:g" }));
    });

    expect(result.current).toEqual({ size: 4 });
  });

  it("reacts to a storage event from another tab", () => {
    const store = createStoredValue("settings:f", { size: 4 }, asRecord);
    const { result } = renderHook(() => store.useValue());

    act(() => {
      localStorage.setItem("settings:f", JSON.stringify({ size: 7 }));
      window.dispatchEvent(new StorageEvent("storage", { key: "settings:f" }));
    });

    expect(result.current).toEqual({ size: 7 });
  });
});

describe("sanitizing helpers", () => {
  it("pickInt only accepts integers and clamps them", () => {
    expect(pickInt(5, [1, 6], 2)).toBe(5);
    expect(pickInt(0, [1, 6], 2)).toBe(1);
    expect(pickInt(99, [1, 6], 2)).toBe(6);
    expect(pickInt(2.5, [1, 6], 2)).toBe(2);
    expect(pickInt("3", [1, 6], 2)).toBe(2);
    expect(pickInt(NaN, [1, 6], 2)).toBe(2);
    expect(pickInt(undefined, [1, 6], 2)).toBe(2);
  });

  it("pickOne only accepts known options", () => {
    expect(pickOne("dark", ["light", "dark"], "light")).toBe("dark");
    expect(pickOne("blue", ["light", "dark"], "light")).toBe("light");
    expect(pickOne(20, [10, 20], 10)).toBe(20);
    expect(pickOne(null, [10, 20], 10)).toBe(10);
  });

  it("pickBool only accepts booleans", () => {
    expect(pickBool(true, false)).toBe(true);
    expect(pickBool("true", true)).toBe(true);
    expect(pickBool(0, true)).toBe(true);
  });

  it("asRecord turns anything else into an empty object", () => {
    expect(asRecord({ a: 1 })).toEqual({ a: 1 });
    expect(asRecord(null)).toEqual({});
    expect(asRecord("x")).toEqual({});
    expect(asRecord(3)).toEqual({});
  });
});

describe("sync helpers", () => {
  const BEST = "brain-dumbell:corsi-best:t";

  it("stamps a change time on every write", () => {
    vi.spyOn(Date, "now").mockReturnValue(1234);
    writeNumber(BEST, 6);
    const entry = readAllEntries().find((e) => e.key === BEST);
    expect(entry).toEqual({ key: BEST, value: 6, updatedAt: 1234 });
  });

  it("only reads brain-dumbell keys, and never the times record", () => {
    localStorage.setItem("other-app", "1");
    writeNumber(BEST, 6);
    const keys = readAllEntries().map((e) => e.key);
    expect(keys).toContain(BEST);
    expect(keys).not.toContain("other-app");
    expect(keys.some((k) => k.startsWith("brain-dumbell-sync"))).toBe(false);
  });

  it("gives values saved before syncing existed a time of 0", () => {
    localStorage.setItem(BEST, "4");
    expect(readAllEntries().find((e) => e.key === BEST)?.updatedAt).toBe(0);
  });

  it("applies remote bests only when they are better", () => {
    writeNumber(BEST, 6);
    expect(applyRemoteEntries([{ key: BEST, value: 4, updatedAt: Date.now() + 1000 }])).toBe(0);
    expect(readNumber(BEST)).toBe(6);
    expect(applyRemoteEntries([{ key: BEST, value: 8, updatedAt: 1 }])).toBe(1);
    expect(readNumber(BEST)).toBe(8);
  });

  it("ignores remote keys outside the app's prefix", () => {
    expect(applyRemoteEntries([{ key: "evil", value: 1, updatedAt: 1 }])).toBe(0);
    expect(localStorage.getItem("evil")).toBeNull();
  });

  it("marks remote changes as coming from sync", () => {
    const seen: unknown[] = [];
    const listener = (e: Event) => seen.push((e as CustomEvent).detail);
    window.addEventListener(CHANGE_EVENT, listener);
    writeNumber(BEST, 1);
    applyRemoteEntries([{ key: BEST, value: 2, updatedAt: 5 }]);
    window.removeEventListener(CHANGE_EVENT, listener);
    expect(seen).toEqual([
      { key: BEST, fromSync: false },
      { key: BEST, fromSync: true },
    ]);
  });

  it("updates open screens when a remote value arrives", () => {
    const key = "brain-dumbell:sync-test-settings";
    const store = createStoredValue(key, { size: 4 }, (raw) => raw as { size: number });
    const { result } = renderHook(() => store.useValue());
    act(() => {
      applyRemoteEntries([{ key, value: { size: 7 }, updatedAt: 10 }]);
    });
    expect(result.current).toEqual({ size: 7 });
  });

  it("clears every synced value and resets open screens", () => {
    const key = "brain-dumbell:clear-test-settings";
    const store = createStoredValue(key, { size: 4 }, (raw) => raw as { size: number });
    const { result } = renderHook(() => store.useValue());
    act(() => store.save({ size: 9 }));
    localStorage.setItem("other-app", "1");
    act(() => clearAllEntries());
    expect(result.current).toEqual({ size: 4 });
    expect(readAllEntries()).toEqual([]);
    expect(localStorage.getItem("other-app")).toBe("1");
  });
});
