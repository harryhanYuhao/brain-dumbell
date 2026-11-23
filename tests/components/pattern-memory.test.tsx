import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PatternMemoryGame } from "../../app/pattern-memory/PatternMemoryGame";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PatternMemoryGame", () => {
  it("accepts keyboard activation of tiles", () => {
    render(<PatternMemoryGame />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByText(/memorise the pattern/i)).toBeInTheDocument();

    const pattern = screen
      .getAllByRole("button")
      .filter((tile) => /Tile/.test(tile.getAttribute("aria-label") ?? ""))
      .filter((tile) => tile.className.includes("bg-accent"));
    expect(pattern.length).toBeGreaterThan(0);

    act(() => {
      vi.advanceTimersByTime(500 + 1000);
    });
    expect(screen.getByText(/find the \d+ tiles/i)).toBeInTheDocument();

    for (const tile of pattern) {
      const label = tile.getAttribute("aria-label")!;
      fireEvent.keyDown(screen.getByRole("button", { name: label }), { key: "Enter" });
    }

    // Regression: tiles only reacted to pointerdown, so keyboard users could
    // never clear a level.
    expect(screen.getByText(/level cleared/i)).toBeInTheDocument();
  });
});
