import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  FAVOURITES_KEY,
  sanitizeFavourites,
  toggleFavourite,
  useFavourites,
} from "../../app/lib/favourites";
import { applyRemoteEntries, readAllEntries } from "../../app/lib/stored-value";
import { KEY_PREFIX, policyFor } from "../../app/lib/sync-policy";

describe("sanitizeFavourites", () => {
  it("keeps known exercises once each, in order", () => {
    expect(sanitizeFavourites(["/schulte", "/n-back", "/schulte"])).toEqual(["/schulte", "/n-back"]);
  });

  it("drops unknown links and anything that isn't a list of strings", () => {
    expect(sanitizeFavourites(["/n-back", "/retired-game", 3, null, { href: "/corsi" }])).toEqual([
      "/n-back",
    ]);
    expect(sanitizeFavourites("/n-back")).toEqual([]);
    expect(sanitizeFavourites({ 0: "/n-back" })).toEqual([]);
    expect(sanitizeFavourites(null)).toEqual([]);
  });
});

describe("toggleFavourite", () => {
  it("adds to the end and removes again", () => {
    const { result } = renderHook(() => useFavourites());
    expect(result.current).toEqual([]);

    act(() => toggleFavourite("/stroop"));
    act(() => toggleFavourite("/corsi"));
    expect(result.current).toEqual(["/stroop", "/corsi"]);

    act(() => toggleFavourite("/stroop"));
    expect(result.current).toEqual(["/corsi"]);
  });
});

describe("favourites sync", () => {
  it("is stored under a synced key, newest list wins", () => {
    expect(FAVOURITES_KEY.startsWith(KEY_PREFIX)).toBe(true);
    expect(policyFor(FAVOURITES_KEY)).toBe("latest");

    toggleFavourite("/n-back");
    expect(readAllEntries()).toContainEqual(
      expect.objectContaining({ key: FAVOURITES_KEY, value: ["/n-back"] }),
    );
  });

  it("takes another device's newer list", () => {
    const { result } = renderHook(() => useFavourites());
    act(() => toggleFavourite("/n-back"));

    act(() => {
      applyRemoteEntries([
        { key: FAVOURITES_KEY, value: ["/tower", "/pairs"], updatedAt: Date.now() + 1_000 },
      ]);
    });
    expect(result.current).toEqual(["/tower", "/pairs"]);
  });
});
