import { describe, expect, it } from "vitest";
import { FORMS, makeItem, netScore, nextItem, phrase, type Answer, type Item } from "../../app/letter-logic/letter-logic";
import { seededRng } from "../../app/lib/random";

/** Reads the sentence independently and says whether the pair fits it. */
function fits(sentence: string, pair: string) {
  let s = sentence.replace(/\.$/, "");
  let flip = false;
  if (s.startsWith("It is not true that ")) {
    s = s.slice("It is not true that ".length);
    flip = true;
  }
  let m: RegExpExecArray | null;
  let before: [string, string];
  if ((m = /^(\w) (precedes|follows) (\w)$/.exec(s))) {
    before = m[2] === "precedes" ? [m[1], m[3]] : [m[3], m[1]];
  } else if ((m = /^(\w) does not (precede|follow) (\w)$/.exec(s))) {
    before = m[2] === "precede" ? [m[1], m[3]] : [m[3], m[1]];
    flip = !flip;
  } else if ((m = /^(\w) is (not )?(preceded|followed) by (\w)$/.exec(s))) {
    before = m[3] === "followed" ? [m[1], m[4]] : [m[4], m[1]];
    if (m[2]) flip = !flip;
  } else {
    throw new Error(`can't read: ${sentence}`);
  }
  const holds = pair === before.join("");
  return flip ? !holds : holds;
}

describe("phrase", () => {
  it("words all four kinds of sentence", () => {
    expect(phrase("A", "B", "active", "affirmative", "precedes")).toBe("A precedes B");
    expect(phrase("A", "B", "active", "negative", "follows")).toBe("A does not follow B");
    expect(phrase("B", "A", "passive", "affirmative", "follows")).toBe("B is followed by A");
    expect(phrase("B", "A", "passive", "negative", "precedes")).toBe("B is not preceded by A");
  });
});

describe("makeItem", () => {
  it("marks each item true exactly when its pair fits the sentence", () => {
    const rng = seededRng(1);
    for (const forms of FORMS) {
      for (let i = 0; i < 300; i++) {
        const item = makeItem(forms, rng);
        expect(fits(item.sentence, item.pair)).toBe(item.truth);
        expect(item.pair).toHaveLength(2);
      }
    }
  });

  it("keeps the easy form to plain sentences about A and B", () => {
    const rng = seededRng(2);
    for (let i = 0; i < 100; i++) {
      const item = makeItem("plain", rng);
      expect(item.polarity).toBe("affirmative");
      expect(item.wrapped).toBe(false);
      expect([...item.pair].sort().join("")).toBe("AB");
    }
  });

  it("uses other letters, and wraps some in a denial, in the twisted form", () => {
    const rng = seededRng(3);
    const items = Array.from({ length: 200 }, () => makeItem("twisted", rng));
    expect(items.some((i) => i.wrapped)).toBe(true);
    expect(items.some((i) => !/[AB]/.test(i.pair))).toBe(true);
  });
});

describe("nextItem", () => {
  it("never shows the same item twice in a row", () => {
    const rng = seededRng(4);
    let item: Item | null = null;
    for (let i = 0; i < 200; i++) {
      const next = nextItem("plain", item, rng);
      if (item) expect(next.sentence !== item.sentence || next.pair !== item.pair).toBe(true);
      item = next;
    }
  });
});

describe("netScore", () => {
  const item = makeItem("baddeley", seededRng(5));
  const answer = (right: boolean): Answer => ({ item, said: right ? item.truth : !item.truth, rt: 500 });

  it("is right minus wrong, never below zero", () => {
    expect(netScore([answer(true), answer(true), answer(false)])).toBe(1);
    expect(netScore([answer(false), answer(false), answer(true)])).toBe(0);
    expect(netScore([])).toBe(0);
  });
});
