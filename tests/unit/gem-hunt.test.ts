import { describe, expect, it } from "vitest";
import { CHEST, gridFor, layout, openChest, startHunt, steadyStarts, type Hunt } from "../../app/gem-hunt/gem-hunt";
import { seededRng } from "../../app/lib/random";

describe("layout", () => {
  it("scatters the chests on the board without any two overlapping", () => {
    const rng = seededRng(1);
    for (const n of [4, 5, 6, 8, 10, 12]) {
      for (let k = 0; k < 20; k++) {
        const points = layout(n, rng);
        expect(points).toHaveLength(n);
        for (const p of points) {
          expect(p.x - CHEST / 2).toBeGreaterThanOrEqual(0);
          expect(p.x + CHEST / 2).toBeLessThanOrEqual(100);
          expect(p.y - CHEST / 2).toBeGreaterThanOrEqual(0);
          expect(p.y + CHEST / 2).toBeLessThanOrEqual(100);
        }
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            const apart = Math.max(Math.abs(points[i].x - points[j].x), Math.abs(points[i].y - points[j].y));
            expect(apart).toBeGreaterThanOrEqual(CHEST);
          }
        }
      }
    }
  });

  it("always leaves spare cells in the grid", () => {
    for (let n = 1; n <= 12; n++) {
      const { cols, rows } = gridFor(n);
      expect(cols * rows).toBeGreaterThan(n);
    }
  });
});

/** Opens chests in order until the gem turns up; returns the hunt after. */
function findGem(hunt: Hunt) {
  let h = hunt;
  for (let i = 0; i < h.emptied.length; i++) {
    if (h.emptied[i] || h.opened[i]) continue;
    const r = openChest(h, i, () => 0);
    h = r.hunt;
    if (r.outcome === "gem") return h;
  }
  throw new Error("no gem");
}

describe("openChest", () => {
  it("hides every new gem in a chest that has never held one", () => {
    const rng = seededRng(2);
    let hunt = startHunt(6, rng);
    const homes = new Set<number>();
    for (let k = 0; k < 6; k++) {
      expect(hunt.emptied[hunt.gem]).toBe(false);
      homes.add(hunt.gem);
      hunt = findGem(hunt);
    }
    expect(homes.size).toBe(6);
    expect(hunt.found).toBe(6);
    expect(hunt.gem).toBe(-1);
    expect(hunt.between + hunt.within).toBe(0);
  });

  it("counts going back to an emptied chest as a between-search error", () => {
    let hunt = startHunt(4, () => 0); // the gem is in chest 0
    hunt = openChest(hunt, 0, () => 0).hunt; // found; the next goes in chest 1
    const r = openChest(hunt, 0);
    expect(r.outcome).toBe("between");
    expect(r.hunt.between).toBe(1);
    expect(r.hunt.found).toBe(1);
  });

  it("counts a second look in the same search as a within-search error", () => {
    let hunt = startHunt(4, () => 0.99); // the gem is in the last chest
    hunt = openChest(hunt, 0).hunt;
    const again = openChest(hunt, 0);
    expect(again.outcome).toBe("within");
    expect(again.hunt.within).toBe(1);
    // Finding the gem starts a new search, so chest 0 is fair game again.
    const found = openChest(again.hunt, 3, () => 0).hunt;
    expect(found.opened.every((o) => !o)).toBe(true);
    expect(openChest(found, 0).outcome).not.toBe("within");
  });

  it("notes the first chest of every search", () => {
    let hunt = startHunt(4, () => 0.99);
    hunt = openChest(hunt, 1).hunt;
    hunt = openChest(hunt, 2).hunt;
    hunt = openChest(hunt, 3, () => 0).hunt; // gem; next search begins
    hunt = openChest(hunt, 1).hunt;
    expect(hunt.starts).toEqual([1, 1]);
  });
});

describe("steadyStarts", () => {
  it("is the share of searches begun at the favourite chest", () => {
    expect(steadyStarts([2])).toBeNull();
    expect(steadyStarts([2, 2, 2, 5])).toBe(0.75);
    expect(steadyStarts([1, 2, 3, 4])).toBe(0.25);
  });
});
