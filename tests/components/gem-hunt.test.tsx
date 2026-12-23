import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLEARED_MS, GemHuntGame, REVEAL_MS } from "../../app/gem-hunt/GemHuntGame";
import { bestKey, type Settings } from "../../app/gem-hunt/settings";

// Math.random is pinned to 0, so each gem goes in the first chest that never held one.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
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

function start(settings: Settings = { chests: 4, boards: 2 }) {
  localStorage.setItem("brain-dumbell:gem-hunt-settings", JSON.stringify(settings));
  render(<GemHuntGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return settings;
}

const open = (n: number) => fireEvent.click(screen.getByRole("button", { name: `Chest ${n}` }));

describe("GemHuntGame", () => {
  it("shows what's in each chest, and counts both kinds of error", () => {
    start();
    expect(screen.getAllByRole("button", { name: /^Chest \d$/ })).toHaveLength(4);
    open(2);
    expect(screen.getByText("Empty")).toBeInTheDocument();
    open(1); // ignored while chest 2 is open
    advance(REVEAL_MS.empty);
    open(2);
    expect(screen.getByText("You already looked in there this time")).toBeInTheDocument();
    advance(REVEAL_MS.within);
    open(1);
    expect(screen.getByText("A gem!")).toBeInTheDocument();
    expect(screen.getByLabelText("1 of 4 gems found")).toBeInTheDocument();
    advance(REVEAL_MS.gem);
    open(1);
    expect(screen.getByText("That chest already gave up its gem")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/2\s*errors/);
  });

  it("moves to a new board when every gem is found, then counts the errors", () => {
    const round = start();
    open(1);
    advance(REVEAL_MS.gem);
    open(1); // between-search error
    advance(REVEAL_MS.between);
    for (const n of [2, 3, 4]) {
      open(n);
      advance(REVEAL_MS.gem);
    }
    expect(screen.getByText("Board cleared! New chests coming…")).toBeInTheDocument();
    advance(CLEARED_MS);
    expect(document.body).toHaveTextContent(/Board 2\s*of 2/);
    for (const n of [1, 2, 3, 4]) {
      open(n);
      advance(REVEAL_MS.gem);
    }
    expect(screen.getByText("All gems found!")).toBeInTheDocument();
    advance(CLEARED_MS);
    expect(screen.getByText("Errors")).toBeInTheDocument();
    expect(screen.getByText("Emptied chest").nextSibling).toHaveTextContent("1");
    expect(localStorage.getItem(bestKey(round))).toBe("1");
  });
});
