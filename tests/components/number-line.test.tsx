import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FEEDBACK_MS, NumberLineGame } from "../../app/number-line/NumberLineGame";
import { bestKey, type Settings } from "../../app/number-line/settings";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  // The line is 1000 px wide from the left edge, so it runs from x = 50 to x = 950.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    width: 1000,
    height: 100,
    right: 1000,
    bottom: 100,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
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

function start(settings: Settings = { scale: "100", items: 10 }) {
  localStorage.setItem("brain-dumbell:number-line-settings", JSON.stringify(settings));
  render(<NumberLineGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return settings;
}

const line = () => screen.getByRole("slider", { name: "Number line from 0 to 100" });
const target = () => Number(screen.getByTestId("target").textContent);

/** Taps the line `off` (in numbers) to the right of where the target belongs. */
function tapAt(value: number) {
  fireEvent.pointerDown(line(), { button: 0, clientX: 50 + value * 9 });
}

describe("NumberLineGame", () => {
  it("shows how far off each mark was, then moves on", () => {
    start();
    expect(screen.getByText("Tap the line where the number belongs")).toBeInTheDocument();
    const value = target();
    tapAt(value);
    expect(screen.getByText(/^Spot on by 0\.0% of the line/)).toBeInTheDocument();
    tapAt(0); // ignored while the answer is up
    advance(FEEDBACK_MS);
    expect(document.body).toHaveTextContent(/2\s*of 10/);
    expect(target()).not.toBe(value);
  });

  it("can be played with the arrow keys", () => {
    start();
    const value = target();
    // The cursor starts halfway; each press moves it 1% of the line.
    for (let i = 0; i < 10; i++) fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(line()).toHaveAttribute("aria-valuenow", "60");
    fireEvent.keyDown(window, { key: "Enter" });
    const off = Math.abs(60 - value);
    expect(screen.getByText(new RegExp(`by ${off.toFixed(1)}% of the line`))).toBeInTheDocument();
  });

  it("doesn't finish the run after leaving it on the last number", () => {
    const round = start();
    for (let i = 0; i < 10; i++) {
      tapAt(target());
      if (i < 9) advance(FEEDBACK_MS);
    }
    fireEvent.keyDown(window, { key: "Escape" });
    advance(FEEDBACK_MS * 2);
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(round))).toBeNull();
  });

  it("averages the errors as a share of the line and keeps the lowest", () => {
    const round = start();
    for (let i = 0; i < 10; i++) {
      // One number marked 10 out, the rest spot on: 1% on average.
      const value = target();
      tapAt(i === 4 ? (value > 50 ? value - 10 : value + 10) : value);
      advance(FEEDBACK_MS);
    }
    expect(screen.getByText("Average error")).toBeInTheDocument();
    expect(screen.getByText("1.0%")).toBeInTheDocument();
    expect(screen.getByText("Within 2%").nextSibling).toHaveTextContent("9/10");
    expect(localStorage.getItem(bestKey(round))).toBe("1");
  });
});
