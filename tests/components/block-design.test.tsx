import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BlockDesignGame, SOLVED_MS } from "../../app/block-design/BlockDesignGame";
import { bestKey, type Settings } from "../../app/block-design/settings";

// Math.random is pinned to 0, so every design is all "red top left" blocks.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] });
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function start(settings: Settings = { size: 2, guides: true, designs: 3 }) {
  localStorage.setItem("brain-dumbell:block-design-settings", JSON.stringify(settings));
  render(<BlockDesignGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return settings;
}

const blocks = () => screen.getAllByRole("button", { name: /^Block \d, \d:/ });

function fillAll() {
  for (const b of blocks()) fireEvent.click(b);
}

describe("BlockDesignGame", () => {
  it("lays the chosen face on each tapped square", () => {
    start();
    expect(blocks()).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Red" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(blocks()[0]);
    expect(blocks()[0]).toHaveAccessibleName("Block 1, 1: Red");
    fireEvent.keyDown(window, { key: "4" });
    expect(screen.getByRole("button", { name: "Red top right" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "White" }));
    fireEvent.click(blocks()[3]);
    expect(blocks()[3]).toHaveAccessibleName("Block 2, 2: White");
  });

  it("moves on once the copy matches, timing each design", () => {
    start();
    fireEvent.click(screen.getByRole("button", { name: "Red top left" }));
    advance(2000);
    fillAll();
    expect(screen.getByText("Done in 2.0 s")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/Design 1\s*of 3/);
    fireEvent.click(screen.getByRole("button", { name: "Red" }));
    fireEvent.click(blocks()[0]); // ignored once it's done
    advance(SOLVED_MS);
    expect(document.body).toHaveTextContent(/Design 2\s*of 3/);
    expect(blocks()[0]).toHaveAccessibleName("Block 1, 1: empty");
  });

  it("doesn't finish the run after leaving it on the last design", () => {
    const round = start();
    fireEvent.click(screen.getByRole("button", { name: "Red top left" }));
    for (let i = 0; i < 3; i++) {
      fillAll();
      if (i < 2) advance(SOLVED_MS);
    }
    fireEvent.keyDown(window, { key: "Escape" });
    advance(SOLVED_MS * 2);
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(round))).toBeNull();
  });

  it("adds up the time over the designs, keeps the fastest and counts extra moves", () => {
    const round = start();
    // A wrong block first, fixed afterwards: one move more than needed.
    fireEvent.click(blocks()[0]);
    fireEvent.keyDown(window, { key: "3" });
    advance(2000);
    fillAll();
    advance(SOLVED_MS);
    advance(3000);
    fillAll();
    advance(SOLVED_MS);
    advance(1000);
    fillAll();
    advance(SOLVED_MS);
    expect(screen.getByText("6.0 s")).toBeInTheDocument();
    expect(screen.getByText("Extra moves").nextSibling).toHaveTextContent("1");
    expect(screen.getByText("Fastest").nextSibling).toHaveTextContent("1.0 s");
    expect(localStorage.getItem(bestKey(round))).toBe("6000");
  });
});
