import { describe, expect, it } from "vitest";
import { FACE_NAMES, FACES, makeDesign, sameDesign, TRIANGLES } from "../../app/block-design/block-design";
import { seededRng } from "../../app/lib/random";

describe("faces", () => {
  it("are white, red and four splits, each split a red half-square", () => {
    expect(FACES).toHaveLength(6);
    expect(Object.keys(FACE_NAMES)).toHaveLength(6);
    expect(Object.keys(TRIANGLES)).toEqual(["2", "3", "4", "5"]);
    for (const points of Object.values(TRIANGLES)) {
      const [a, b, c] = points!.split(" ").map((p) => p.split(",").map(Number));
      const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
      expect(area).toBe(0.5);
    }
  });
});

describe("makeDesign", () => {
  it("fills the grid with faces and has enough split ones to be worth copying", () => {
    const rng = seededRng(1);
    for (const size of [2, 3, 4]) {
      for (let i = 0; i < 50; i++) {
        const design = makeDesign(size, rng);
        expect(design).toHaveLength(size * size);
        for (const f of design) expect(FACES).toContain(f);
        expect(design.filter((f) => f >= 2).length).toBeGreaterThanOrEqual(size);
        expect(new Set(design).size).toBeGreaterThanOrEqual(Math.min(3, size));
      }
    }
  });

  it("never repeats the design before", () => {
    const rng = seededRng(2);
    let previous = makeDesign(3, rng);
    for (let i = 0; i < 50; i++) {
      const next = makeDesign(3, rng, previous);
      expect(sameDesign(next, previous)).toBe(false);
      previous = next;
    }
  });

  it("is often symmetric, with plain faces wherever a block maps onto itself", () => {
    const rng = seededRng(3);
    let mirrored = 0;
    for (let i = 0; i < 100; i++) {
      const d = makeDesign(3, rng);
      const flip = [0, 1, 3, 2, 5, 4];
      const isMirror = [0, 1, 2].every((r) => [0, 1, 2].every((c) => d[r * 3 + 2 - c] === flip[d[r * 3 + c]]));
      if (isMirror) {
        mirrored++;
        for (const r of [0, 1, 2]) expect(d[r * 3 + 1]).toBeLessThan(2);
      }
    }
    expect(mirrored).toBeGreaterThan(5);
  });

  it("doesn't hang when every draw is the same", () => {
    expect(makeDesign(3, () => 0)).toHaveLength(9);
  });
});
