import { describe, expect, it } from "vitest";
import { seededRng } from "../../app/lib/random";
import { LINKS } from "../../app/missing-link/links";
import { createDeck, isAnswer, normalize, splitForm } from "../../app/missing-link/missing-link";

describe("the puzzles", () => {
  it("spell out each compound with both its cue and the answer", () => {
    for (const link of LINKS) {
      link.forms.forEach((form, i) => {
        const lower = form.toLowerCase();
        expect(lower, `${link.answer}: ${form}`).toContain(link.cues[i].toLowerCase());
        expect(lower, `${link.answer}: ${form}`).toContain(link.answer.toLowerCase());
      });
    }
  });

  it("never repeat a puzzle or give a cue away", () => {
    const seen = new Set<string>();
    for (const link of LINKS) {
      const key = [...link.cues].map(normalize).sort().join("+");
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
      for (const cue of link.cues) expect(normalize(cue)).not.toBe(normalize(link.answer));
    }
    expect(LINKS.length).toBeGreaterThanOrEqual(100);
  });
});

describe("isAnswer", () => {
  const link = { cues: ["flower", "glasses", "burn"], answer: "sun", forms: ["sunflower", "sunglasses", "sunburn"] } as const;

  it("accepts the answer however it's typed", () => {
    expect(isAnswer(link, "sun")).toBe(true);
    expect(isAnswer(link, " Sun ")).toBe(true);
    expect(isAnswer(link, "SUN!")).toBe(true);
    expect(isAnswer(link, "moon")).toBe(false);
    expect(isAnswer(link, "")).toBe(false);
  });

  it("accepts other words that fit all three", () => {
    expect(isAnswer({ ...link, also: ["sol"] }, "sol")).toBe(true);
  });
});

describe("splitForm", () => {
  it("picks the shared word out of a compound", () => {
    expect(splitForm("World Cup", "cup")).toEqual(["World ", "Cup", ""]);
    expect(splitForm("sunflower", "sun")).toEqual(["", "sun", "flower"]);
    expect(splitForm("bullseye", "cat")).toEqual(["bullseye", "", ""]);
  });
});

describe("createDeck", () => {
  it("deals every puzzle once before any comes back, with no repeats in a hand", () => {
    const deck = createDeck(LINKS, seededRng(1));
    const seen = new Set<string>();
    const hands = Math.floor(LINKS.length / 10);
    for (let h = 0; h < hands; h++) {
      const hand = deck.deal(10);
      expect(new Set(hand).size).toBe(10);
      for (const link of hand) {
        expect(seen.has(link.answer + link.cues.join())).toBe(false);
        seen.add(link.answer + link.cues.join());
      }
    }
    // The deck runs out part-way through a hand and reshuffles without repeats.
    const hand = deck.deal(15);
    expect(new Set(hand).size).toBe(15);
  });
});
