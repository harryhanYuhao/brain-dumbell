import { describe, expect, it } from "vitest";
import { policyFor, shouldReplace } from "../../app/lib/sync-policy";

describe("policyFor", () => {
  it("treats settings and baselines as latest-wins", () => {
    expect(policyFor("brain-dumbell:corsi-settings")).toBe("latest");
    expect(policyFor("brain-dumbell:stroop-baseline:4")).toBe("latest");
    expect(policyFor("brain-dumbell:countdown")).toBe("latest");
    expect(policyFor("brain-dumbell:favourites")).toBe("latest");
  });

  it("knows which bests are lower-is-better", () => {
    expect(policyFor("brain-dumbell:corsi-best:x")).toBe("max");
    expect(policyFor("brain-dumbell:nback-best:2|single|2500")).toBe("max");
    expect(policyFor("brain-dumbell:two-snakes-best:normal:9:on")).toBe("max");
    expect(policyFor("brain-dumbell:go-no-go-best:20|500")).toBe("min");
    expect(policyFor("brain-dumbell:schulte-best:5|mark|fixed")).toBe("min");
    expect(policyFor("brain-dumbell:pairs-best:8")).toBe("min");
    expect(policyFor("brain-dumbell:time-sense-best:5|5")).toBe("min");
    expect(policyFor("brain-dumbell:trails-best:a|25")).toBe("min");
    expect(policyFor("brain-dumbell:flash-field-best:clear|30")).toBe("min");
    expect(policyFor("brain-dumbell:number-sense-best:750|40")).toBe("min");
    expect(policyFor("brain-dumbell:snapshot-best:6|250")).toBe("max");
    expect(policyFor("brain-dumbell:tower-best:move|medium|10")).toBe("max");
    expect(policyFor("brain-dumbell:tracking-best:3|8")).toBe("max");
    expect(policyFor("brain-dumbell:rapid-stream-best:100|30")).toBe("max");
    expect(policyFor("brain-dumbell:spot-the-change-best:flicker|18")).toBe("min");
    expect(policyFor("brain-dumbell:matrix-best:pick|12")).toBe("max");
    expect(policyFor("brain-dumbell:paper-folding-best:hard|10")).toBe("max");
    expect(policyFor("brain-dumbell:hidden-pattern-best:9")).toBe("max");
    expect(policyFor("brain-dumbell:code-breaker-best:4|6|9|3|unique")).toBe("max");
    expect(policyFor("brain-dumbell:shopping-list-best:12|900")).toBe("max");
    expect(policyFor("brain-dumbell:vigilance-best:700|72")).toBe("max");
    for (const id of ["gem-hunt", "homeward", "arrival-time", "number-line", "block-design", "mirror-trace"]) {
      expect(policyFor(`brain-dumbell:${id}-best:x`), id).toBe("min");
    }
    for (const id of ["juggle", "card-sort", "look-away", "target-tap", "missing-link", "letter-logic"]) {
      expect(policyFor(`brain-dumbell:${id}-best:x`), id).toBe("max");
    }
  });
});

describe("shouldReplace", () => {
  const at = (key: string, value: unknown, updatedAt: number) => ({ key, value, updatedAt });

  it("keeps the better score regardless of time", () => {
    const k = "brain-dumbell:corsi-best:x";
    expect(shouldReplace(at(k, 7, 200), at(k, 5, 300))).toBe(false);
    expect(shouldReplace(at(k, 5, 300), at(k, 7, 100))).toBe(true);
    const t = "brain-dumbell:trails-best:a|25";
    expect(shouldReplace(at(t, 30000, 100), at(t, 28000, 50))).toBe(true);
    expect(shouldReplace(at(t, 28000, 50), at(t, 30000, 100))).toBe(false);
  });

  it("breaks equal scores by time", () => {
    const k = "brain-dumbell:corsi-best:x";
    expect(shouldReplace(at(k, 7, 100), at(k, 7, 200))).toBe(true);
    expect(shouldReplace(at(k, 7, 200), at(k, 7, 100))).toBe(false);
  });

  it("takes the newer setting", () => {
    const k = "brain-dumbell:corsi-settings";
    expect(shouldReplace(at(k, { a: 1 }, 100), at(k, { a: 2 }, 200))).toBe(true);
    expect(shouldReplace(at(k, { a: 1 }, 200), at(k, { a: 2 }, 100))).toBe(false);
  });

  it("falls back to time when a best isn't a number", () => {
    const k = "brain-dumbell:corsi-best:x";
    expect(shouldReplace(at(k, "junk", 100), at(k, 5, 200))).toBe(true);
  });

  it("accepts anything when there is no local value", () => {
    expect(shouldReplace(undefined, at("brain-dumbell:x", 1, 0))).toBe(true);
  });
});
