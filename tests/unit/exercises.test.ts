import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { categories, exercises, type CategoryId } from "../../app/exercises";

const appDir = resolve(process.cwd(), "app");

describe("exercise catalogue", () => {
  it("has unique hrefs, names and icons", () => {
    expect(new Set(exercises.map((e) => e.href)).size).toBe(exercises.length);
    expect(new Set(exercises.map((e) => e.name)).size).toBe(exercises.length);
    expect(exercises.every((e) => e.href.startsWith("/") && e.href.length > 1)).toBe(true);
    expect(exercises.every((e) => e.icon.trim().length > 0)).toBe(true);
    expect(exercises.every((e) => e.description.length > 20)).toBe(true);
    expect(exercises.every((e) => e.tagline.length > 0)).toBe(true);
  });

  it("uses a known category and every category has exercises", () => {
    const known = new Set<string>(categories.map((c) => c.id));
    for (const exercise of exercises) {
      expect(known.has(exercise.category)).toBe(true);
    }
    for (const category of categories) {
      expect(exercises.some((e) => e.category === category.id)).toBe(true);
    }
  });

  it("has a page for every exercise with matching metadata", () => {
    for (const exercise of exercises) {
      const page = resolve(appDir, exercise.href.slice(1), "page.tsx");
      expect(existsSync(page), `missing page for ${exercise.href}`).toBe(true);
      const source = readFileSync(page, "utf8");
      expect(source).toContain(`title: "${exercise.name}"`);
      expect(source).toMatch(/<[A-Z]\w+Game\s*\/>/);
    }
  });

  it("lists every exercise page that exists", () => {
    const nonExercisePages = new Set(["/about", "/account", "/privacy", "/terms"]);
    const pages = readdirSync(appDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(resolve(appDir, entry.name, "page.tsx")))
      .map((entry) => `/${entry.name}`)
      .filter((href) => !nonExercisePages.has(href));
    const listed = new Set(exercises.map((e) => e.href));
    expect([...listed].sort()).toEqual(pages.sort());
  });

  it("groups every exercise under a sensible category", () => {
    const byCategory = new Map<CategoryId, number>();
    for (const exercise of exercises) {
      byCategory.set(exercise.category, (byCategory.get(exercise.category) ?? 0) + 1);
    }
    expect(byCategory.size).toBe(categories.length);
    for (const count of byCategory.values()) expect(count).toBeGreaterThan(0);
  });
});
