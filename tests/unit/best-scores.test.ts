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

  it("formats capacity, acuity, flash time and solve counts", () => {
    const games = summariseGames([
      { key: "brain-dumbell:snapshot-best:6|250", value: 3.4, updatedAt: 1 },
      { key: "brain-dumbell:number-sense-best:750|40", value: 0.183, updatedAt: 1 },
      { key: "brain-dumbell:flash-field-best:clear|30", value: 83, updatedAt: 1 },
      { key: "brain-dumbell:tower-best:move|medium|10", value: 7, updatedAt: 1 },
      { key: "brain-dumbell:rapid-stream-best:100|30", value: 63, updatedAt: 1 },
      { key: "brain-dumbell:tracking-best:3|8", value: 9, updatedAt: 1 },
    ]);
    expect(game(games, "/snapshot").records[0].display).toBe("3.4");
    expect(game(games, "/number-sense").records[0].display).toBe("0.18");
    expect(game(games, "/flash-field").records[0].display).toBe("83 ms");
    expect(game(games, "/tower").records[0].display).toBe("7/10");
    expect(game(games, "/rapid-stream").records[0].display).toBe("63%");
    expect(game(games, "/tracking").records[0].display).toBe("9");
    expect(game(games, "/flash-field").lowerIsBetter).toBe(true);
    expect(game(games, "/number-sense").lowerIsBetter).toBe(true);
    expect(game(games, "/snapshot").lowerIsBetter).toBe(false);
  });

  it("formats the reasoning, memory and attention scores added later", () => {
    const games = summariseGames([
      { key: "brain-dumbell:paper-folding-best:hard|10", value: 6, updatedAt: 1 },
      { key: "brain-dumbell:hidden-pattern-best:9", value: 48, updatedAt: 1 },
      { key: "brain-dumbell:spot-the-change-best:flicker|18", value: 4300, updatedAt: 1 },
    ]);
    expect(game(games, "/paper-folding").records[0].display).toBe("6/10");
    expect(game(games, "/hidden-pattern").records[0].display).toBe("+48 ms");
    expect(game(games, "/spot-the-change").records[0].display).toBe("4.3s");
    expect(game(games, "/spot-the-change").lowerIsBetter).toBe(true);
    expect(game(games, "/hidden-pattern").lowerIsBetter).toBe(false);
  });

  it("shows series scores out of the question count", () => {
    const games = summariseGames([{ key: "brain-dumbell:series-best:easy|10", value: 7, updatedAt: 1 }]);
    expect(game(games, "/series").records[0].display).toBe("7/10");
  });

  it("formats the scores the newest games record", () => {
    const games = summariseGames([
      { key: "brain-dumbell:code-breaker-best:4|6|9|3|unique", value: 2, updatedAt: 1 },
      { key: "brain-dumbell:shopping-list-best:12|900", value: 9, updatedAt: 1 },
      { key: "brain-dumbell:vigilance-best:700|72", value: 5, updatedAt: 1 },
    ]);
    // Codes cracked out of the puzzles set, and items recalled out of the list.
    expect(game(games, "/code-breaker").records[0].display).toBe("2/3");
    expect(game(games, "/shopping-list").records[0].display).toBe("9/12");
    expect(game(games, "/vigilance").records[0].display).toBe("5");
    // All three count things you want more of.
    expect(game(games, "/code-breaker").lowerIsBetter).toBe(false);
    expect(game(games, "/shopping-list").lowerIsBetter).toBe(false);
    expect(game(games, "/vigilance").lowerIsBetter).toBe(false);
  });

  it("formats the scores of the ten games added in December 2026", () => {
    const games = summariseGames([
      { key: "brain-dumbell:juggle-best:3-6|1|4500", value: 15, updatedAt: 1 },
      { key: "brain-dumbell:juggle-best:4-7|2|3500", value: 30, updatedAt: 0 },
      { key: "brain-dumbell:homeward-best:3|6", value: 27, updatedAt: 1 },
      { key: "brain-dumbell:look-away-best:150|36", value: 83, updatedAt: 1 },
      { key: "brain-dumbell:arrival-time-best:medium|10", value: 74, updatedAt: 1 },
      { key: "brain-dumbell:target-tap-best:medium|1", value: 4.5, updatedAt: 1 },
      { key: "brain-dumbell:number-line-best:1000|15", value: 3.2, updatedAt: 1 },
      { key: "brain-dumbell:block-design-best:3|plain|5", value: 61234, updatedAt: 1 },
      { key: "brain-dumbell:missing-link-best:10|30", value: 7, updatedAt: 1 },
      { key: "brain-dumbell:letter-logic-best:baddeley|90", value: 31, updatedAt: 1 },
      { key: "brain-dumbell:mirror-trace-best:updown|normal|2", value: 23456, updatedAt: 1 },
    ]);
    const shown = (href: string) => game(games, href).records[0].display;
    expect(shown("/juggle")).toBe("15/18");
    // Out of every letter shown: 4 + 5 + 6 + 7, twice.
    expect(game(games, "/juggle").records[1].display).toBe("30/44");
    expect(shown("/homeward")).toBe("27°");
    expect(shown("/look-away")).toBe("83%");
    expect(shown("/arrival-time")).toBe("74 ms");
    expect(shown("/target-tap")).toBe("4.50 bits/s");
    expect(shown("/number-line")).toBe("3.2%");
    expect(shown("/block-design")).toBe("61.2s");
    expect(shown("/missing-link")).toBe("7/10");
    expect(shown("/letter-logic")).toBe("31");
    expect(shown("/mirror-trace")).toBe("23.5s");
    // Errors and times are better low; the rest are better high.
    const lower = ["/homeward", "/arrival-time", "/number-line", "/block-design", "/mirror-trace"];
    for (const href of ["/juggle", "/look-away", "/target-tap", "/missing-link", "/letter-logic", ...lower]) {
      expect(game(games, href).lowerIsBetter, href).toBe(lower.includes(href));
      expect(game(games, href).records[0].level, href).toBe("standard");
    }
  });

  it("keeps similarly named games apart", () => {
    const games = summariseGames([{ key: "brain-dumbell:two-snakes-best:fast:9:on", value: 12, updatedAt: 1 }]);
    expect(game(games, "/two-snakes").records).toHaveLength(1);
    expect(game(games, "/two-hands").records).toHaveLength(0);
  });

  it("knows what every exercise's best measures", () => {
    const unnamed = summariseGames([]).filter((g) => !g.metric);
    expect(unnamed.map((g) => g.exercise.name)).toEqual([]);
  });

  it("shows the reaction time best, which has no difficulty levels", () => {
    const reaction = game(
      summariseGames([{ key: "brain-dumbell:reaction-best:5", value: 243, updatedAt: 1 }]),
      "/reaction",
    );
    expect(reaction.records[0]).toMatchObject({ display: "243 ms", level: null });
    expect(reaction.lowerIsBetter).toBe(true);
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
