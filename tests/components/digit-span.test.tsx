import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DigitSpanGame } from "../../app/digit-span/DigitSpanGame";

const SETTINGS_KEY = "brain-dumbell:digit-span-settings";

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({ direction: "forward", stepMs: 750, startSpan: 2 }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function startRound() {
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  advance(600 + 2 * 750); // lead-in plus the digits
}

function answer(keys: string[]) {
  for (const key of keys) fireEvent.click(screen.getByRole("button", { name: key }));
  fireEvent.click(screen.getByRole("button", { name: "✓" }));
}

describe("DigitSpanGame", () => {
  it("ignores digit and Enter shortcuts with a modifier held", () => {
    render(<DigitSpanGame />);
    startRound();

    fireEvent.keyDown(document.body, { key: "2", ctrlKey: true });
    fireEvent.keyDown(document.body, { key: "3", ctrlKey: true });
    fireEvent.keyDown(document.body, { key: "Enter", ctrlKey: true });

    // Regression: Cmd/Ctrl+2 used to type a digit and Cmd+Enter could submit.
    expect(screen.getByText(/type the digits in order/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "✓" })).toBeDisabled();
  });

  it("accepts digits from the keyboard", () => {
    render(<DigitSpanGame />);
    startRound();

    fireEvent.keyDown(document.body, { key: "4" });
    fireEvent.keyDown(document.body, { key: "5" });

    expect(screen.getByRole("button", { name: "✓" })).toBeEnabled();
    fireEvent.keyDown(document.body, { key: "Backspace" });
    expect(screen.getByRole("button", { name: "✓" })).toBeDisabled();
  });

  it("does not claim a personal best of zero", () => {
    render(<DigitSpanGame />);
    startRound();

    answer(["0", "0"]);
    advance(1800); // retry the same span
    advance(600 + 2 * 750);
    answer(["0", "0"]);
    advance(1800); // no more retries

    expect(screen.getByText(/your digit span/i)).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/0\s*digits/);
    expect(screen.queryByText(/personal best/i)).not.toBeInTheDocument();
  });
});
