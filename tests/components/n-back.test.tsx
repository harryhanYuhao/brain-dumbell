import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NBackGame } from "../../app/n-back/NBackGame";

const SETTINGS_KEY = "brain-dumbell:nback-settings";

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({ n: 1, intervalMs: 2000, mode: "single" }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function startRound() {
  render(<NBackGame />);
  fireEvent.click(screen.getByRole("button", { name: /^start/i }));
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("NBackGame", () => {
  it("ignores response keys with a modifier held", () => {
    startRound();
    advance(1200); // first item is on screen

    const response = screen.getByRole("button", { name: /position match/i });
    fireEvent.keyDown(document.body, { key: "a", ctrlKey: true });
    expect(response.className).not.toMatch(/border-(red|green)-500/);

    // A reply on item 1 is a false alarm (nothing is one step back yet).
    fireEvent.keyDown(document.body, { key: "A" });
    expect(response.className).toMatch(/border-red-500/);
  });

  it("stops any spoken letters when the game unmounts", () => {
    const cancel = vi.fn();
    vi.stubGlobal("speechSynthesis", { cancel, speak: vi.fn() });
    const { unmount } = render(<NBackGame />);
    fireEvent.click(screen.getByRole("button", { name: /^start/i }));

    unmount();

    expect(cancel).toHaveBeenCalled();
  });

  it("scores targets and correct rejections", () => {
    startRound();

    // Let all 21 items pass unanswered: 14 correct rejections out of 20.
    for (let i = 0; i < 24; i++) advance(2000);

    expect(screen.getByText(/accuracy at 1-back/i)).toBeInTheDocument();
    expect(screen.getByText("70%")).toBeInTheDocument();
    expect(screen.getByText("Hits").nextElementSibling).toHaveTextContent("0");
    expect(screen.getByText("Missed").nextElementSibling).toHaveTextContent("6");
    expect(screen.getByText("False alarms").nextElementSibling).toHaveTextContent("0");
  });
});
