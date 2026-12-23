import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CUE_MS } from "../../app/look-away/look-away";
import { ANSWER_MS, FEEDBACK_MS, LookAwayGame } from "../../app/look-away/LookAwayGame";
import { bestKey, type Settings } from "../../app/look-away/settings";

// The flash and the arrow are timed by animation frames, so fake those too.
beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
});

afterEach(() => {
  vi.useRealTimers();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function start(settings: Settings = { targetMs: 150, trials: 24 }) {
  localStorage.setItem("brain-dumbell:look-away-settings", JSON.stringify(settings));
  render(<LookAwayGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return settings;
}

/** Steps frame by frame until the flash goes up. */
function untilFlash() {
  for (let i = 0; i < 300 && !screen.queryByTestId("flash"); i++) advance(16);
  return screen.getByTestId("flash");
}

const KEYS: Record<string, string> = { "←": "ArrowLeft", "↑": "ArrowUp", "→": "ArrowRight" };
const WRONG: Record<string, string> = { "←": "ArrowUp", "↑": "ArrowRight", "→": "ArrowLeft" };

/** Waits for the flash, then for the arrow (the frame nearest 225 ms later), and reads it. */
function arrow() {
  untilFlash();
  advance(CUE_MS - 16);
  for (let i = 0; i < 10 && !screen.queryByTestId("arrow"); i++) advance(4);
  return screen.getByTestId("arrow").textContent!;
}

describe("LookAwayGame", () => {
  it("flashes one side, shows the arrow briefly on the other, then covers it", () => {
    start();
    const flash = untilFlash();
    const side = flash.className.includes("left-") ? "left" : "right";
    expect(screen.queryByTestId("arrow")).not.toBeInTheDocument();
    advance(CUE_MS + 16);
    expect(screen.queryByTestId("flash")).not.toBeInTheDocument();
    const box = screen.getByTestId("arrow").parentElement!;
    expect(box.className).toContain(side === "left" ? "right-" : "left-");
    advance(200);
    expect(screen.queryByTestId("arrow")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Covered" })).toBeInTheDocument();
  });

  it("ignores answers before the arrow, then marks them right or wrong", () => {
    start();
    fireEvent.keyDown(window, { key: "ArrowUp" });
    const a = arrow();
    expect(document.body).toHaveTextContent(/1\s*of 24/);
    fireEvent.keyDown(window, { key: KEYS[a] });
    expect(screen.getByText("✓")).toBeInTheDocument();
    advance(FEEDBACK_MS);
    const b = arrow();
    advance(200); // answering after it's covered is fine
    const names: Record<string, string> = { ArrowLeft: "Left", ArrowUp: "Up", ArrowRight: "Right" };
    fireEvent.pointerDown(screen.getByRole("button", { name: names[WRONG[b]] }), { button: 0 });
    expect(screen.getByText("✗")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/1\s*right/);
  });

  it("counts no answer as wrong", () => {
    start();
    arrow();
    advance(200 + ANSWER_MS);
    expect(screen.getByText("Too slow")).toBeInTheDocument();
  });

  it("scores the share of arrows read right and keeps the best", () => {
    const round = start();
    for (let i = 0; i < round.trials; i++) {
      const a = arrow();
      fireEvent.keyDown(window, { key: i < 18 ? KEYS[a] : WRONG[a] });
      advance(FEEDBACK_MS);
    }
    expect(screen.getByText("Accuracy")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(round))).toBe("75");
  });
});
