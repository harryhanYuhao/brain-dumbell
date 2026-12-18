import { describe, expect, it } from "vitest";
import { keyIdFor, summariseGames, timeAgo } from "../../app/account/best-scores";
import { exercises } from "../../app/exercises";

const game = (games: ReturnType<typeof summariseGames>, href: string) =>
  games.find((g) => g.exercise.href === href)!;

describe("summariseGames", () => {
  it("lists every exercise, played or not", () => {
    const games = summariseGames([]);
    expect(games).toHaveLength(exercises.length);
    expect(games.every((g) => g.records.length === 0)).toBe(true);
  });

  it("groups bests per setup, most recent first, with units", () => {
    const games = summariseGames([
      { key: "brain-dumbell:nback-best:2|single|2500", value: 80, updatedAt: 100 },
      { key: "brain-dumbell:nback-best:3|dual|2000", value: 65, updatedAt: 300 },
      { key: "brain-dumbell:nback-settings", value: { n: 2 }, updatedAt: 400 },
    ]);
    const nback = game(games, "/n-back");
    expect(nback.metric).toBe("Accuracy");
    expect(nback.records.map((r) => r.display)).toEqual(["65%", "80%"]);
    expect(nback.records[0].setup).toEqual(["3", "dual", "2000"]);
  });

  it("formats times and knows when lower is better", () => {
    const games = summariseGames([
      { key: "brain-dumbell:schulte-best:5|mark|fixed", value: 23456, updatedAt: 1 },
      { key: "brain-dumbell:trails-best:a|25", value: 31234, updatedAt: 1 },
      { key: "brain-dumbell:go-no-go-best:20|500", value: 412, updatedAt: 1 },
    ]);
    expect(game(games, "/schulte").records[0].display).toBe("23.46s");
    expect(game(games, "/trails").records[0].display).toBe("31.2s");
    expect(game(games, "/go-no-go").records[0].display).toBe("412 ms");
    expect(game(games, "/schulte").lowerIsBetter).toBe(true);
    expect(game(games, "/corsi").lowerIsBetter).toBe(false);
  });

  it("shows series scores out of the question count", () => {
    const games = summariseGames([{ key: "brain-dumbell:series-best:easy|10", value: 7, updatedAt: 1 }]);
    expect(game(games, "/series").records[0].display).toBe("7/10");
  });

  it("keeps similarly named games apart", () => {
    const games = summariseGames([{ key: "brain-dumbell:two-snakes-best:fast:9:on", value: 12, updatedAt: 1 }]);
    expect(game(games, "/two-snakes").records).toHaveLength(1);
    expect(game(games, "/two-hands").records).toHaveLength(0);
  });

  it("marks exercises that keep no best", () => {
    expect(game(summariseGames([]), "/reaction").metric).toBeNull();
  });

  it("has a storage id for every exercise", () => {
    expect(keyIdFor(exercises.find((e) => e.href === "/n-back")!)).toBe("nback");
    expect(keyIdFor(exercises.find((e) => e.href === "/corsi")!)).toBe("corsi");
  });
});

describe("timeAgo", () => {
  const now = Date.UTC(2026, 11, 18, 12);
  it("reads naturally", () => {
    expect(timeAgo(now - 10_000, now)).toBe("just now");
    expect(timeAgo(now - 5 * 60_000, now)).toBe("5 minutes ago");
    expect(timeAgo(now - 26 * 3600_000, now)).toBe("yesterday");
    expect(timeAgo(now - 3 * 86400_000, now)).toBe("3 days ago");
    expect(timeAgo(0, now)).toBe("a while ago");
  });
});
