import { describe, expect, it } from "vitest";
import {
  dealCards,
  describe as describeCard,
  DIMENSIONS,
  KEY_CARDS,
  makeDeck,
  matchFor,
  sortCard,
  startSort,
  type Card,
} from "../../app/card-sort/card-sort";
import { seededRng } from "../../app/lib/random";

const card = (colour: number, shape: number, count: number): Card => ({ colour, shape, count });

describe("makeDeck", () => {
  it("has the 24 cards that match each key card one way only in the clear deck", () => {
    const deck = makeDeck("clear");
    expect(deck).toHaveLength(24);
    for (const c of deck) {
      expect(new Set(DIMENSIONS.map((d) => matchFor(c, d))).size).toBe(3);
    }
  });

  it("has every card but the key cards themselves in the full deck", () => {
    const deck = makeDeck("full");
    expect(deck).toHaveLength(60);
    for (const k of KEY_CARDS) expect(deck).not.toContainEqual(k);
  });
});

describe("describe", () => {
  it("reads a card aloud", () => {
    expect(describeCard(card(0, 0, 0))).toBe("1 red triangle");
    expect(describeCard(card(2, 2, 2))).toBe("3 yellow crosses");
    expect(describeCard(card(3, 1, 3))).toBe("4 blue stars");
  });
});

describe("dealCards", () => {
  it("deals the asked-for number, never the same card twice running", () => {
    const cards = dealCards(64, "clear", seededRng(1));
    expect(cards).toHaveLength(64);
    for (let i = 1; i < cards.length; i++) expect(cards[i]).not.toEqual(cards[i - 1]);
  });
});

describe("sortCard", () => {
  // Red, star, three: colour says key card 0, shape 1, number 2.
  const c = card(0, 1, 2);

  it("starts on colour and scores a match on the current rule as right", () => {
    const state = startSort();
    expect(state.rule).toBe("colour");
    expect(sortCard(state, c, 0, 6).correct).toBe(true);
    const wrong = sortCard({ ...state, streak: 3 }, c, 1, 6);
    expect(wrong.correct).toBe(false);
    expect(wrong.state.streak).toBe(0);
  });

  it("switches to another rule after a run of right answers", () => {
    let state = startSort();
    for (let i = 0; i < 5; i++) {
      const r = sortCard(state, c, 0, 6);
      expect(r.changed).toBe(false);
      state = r.state;
    }
    const r = sortCard(state, c, 0, 6, () => 0.99);
    expect(r.changed).toBe(true);
    expect(r.state).toEqual({ rule: "number", previous: "colour", streak: 0, found: 1 });
  });

  it("flags errors that follow the old rule as perseverative", () => {
    const state = { rule: "shape" as const, previous: "colour" as const, streak: 0, found: 1 };
    expect(sortCard(state, c, 0, 6).perseverative).toBe(true); // by colour, the old rule
    expect(sortCard(state, c, 2, 6).perseverative).toBe(false); // by number, just wrong
    expect(sortCard(state, c, 1, 6).correct).toBe(true);
  });
});
