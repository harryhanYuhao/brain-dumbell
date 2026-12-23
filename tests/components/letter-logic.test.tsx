import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LetterLogicGame } from "../../app/letter-logic/LetterLogicGame";
import { bestKey, type Settings } from "../../app/letter-logic/settings";

// Math.random is pinned to 0, so every item is "A precedes B." with the pair AB: true.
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

function start(settings: Settings = { forms: "baddeley", seconds: 60 }) {
  localStorage.setItem("brain-dumbell:letter-logic-settings", JSON.stringify(settings));
  render(<LetterLogicGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return settings;
}

describe("LetterLogicGame", () => {
  it("shows a sentence and a pair, and takes true or false by key or button", () => {
    start();
    expect(screen.getByText("A precedes B.")).toBeInTheDocument();
    expect(screen.getByLabelText("Pair A B")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    fireEvent.keyDown(window, { key: "t" });
    fireEvent.pointerDown(screen.getByRole("button", { name: /^True/ }), { button: 0 });
    expect(document.body).toHaveTextContent(/3\s*right/);
    fireEvent.keyDown(window, { key: "f" });
    fireEvent.pointerDown(screen.getByRole("button", { name: /^False/ }), { button: 0 });
    expect(document.body).toHaveTextContent(/3\s*right/);
  });

  it("scores right minus wrong when time runs out, and keeps the best", () => {
    const round = start();
    for (let i = 0; i < 5; i++) fireEvent.keyDown(window, { key: "ArrowLeft" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    advance(59_000);
    expect(screen.queryByText("Net score")).not.toBeInTheDocument();
    advance(1_200);
    expect(screen.getByText("Net score")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(round))).toBe("4");
  });

  it("goes back to the start with Escape", () => {
    start();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
  });
});
