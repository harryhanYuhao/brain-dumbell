import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FEEDBACK_MS, FlashFieldGame } from "../../app/flash-field/FlashFieldGame";
import { bestKey } from "../../app/flash-field/settings";

beforeEach(() => {
  // The flash is timed by animation frames on performance.now(), so fake those too.
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
  // Every flash the same: the star at the top, the gap at the top.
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

// The top bar reads e.g. "500 ms flash".
const expectFlash = (ms: number) => expect(document.body).toHaveTextContent(new RegExp(`${ms} ms\\s*flash`));

function untilAnswering() {
  for (let i = 0; i < 300 && !screen.queryByText("Where was the star, and where was the gap?"); i++) advance(16);
  expect(screen.getByText("Where was the star, and where was the gap?")).toBeInTheDocument();
}

function start(trials = 30) {
  localStorage.setItem("brain-dumbell:flash-field-settings", JSON.stringify({ clutter: false, trials }));
  render(<FlashFieldGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

describe("FlashFieldGame", () => {
  it("shortens the flash after both answers are right", () => {
    start();
    expectFlash(500);
    untilAnswering();
    fireEvent.keyDown(window, { key: "ArrowUp" });
    expect(screen.getByText("And the star?")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "8" }); // the top spoke, as on a number pad
    expect(screen.getByText("Both right")).toBeInTheDocument();
    advance(FEEDBACK_MS);
    expectFlash(400);
  });

  it("lengthens it again after a miss, and says what was missed", () => {
    start();
    untilAnswering();
    fireEvent.keyDown(window, { key: "w" });
    fireEvent.keyDown(window, { key: "ArrowUp" });
    advance(FEEDBACK_MS);
    untilAnswering();
    fireEvent.click(screen.getByRole("button", { name: /Gap at bottom/ }));
    fireEvent.click(screen.getByRole("button", { name: "Star at the top" }));
    expect(screen.getByText("The gap was at the top")).toBeInTheDocument();
    advance(FEEDBACK_MS);
    expectFlash(500);
  });

  it("only takes answers once the mask has gone", () => {
    start();
    fireEvent.keyDown(window, { key: "ArrowUp" });
    fireEvent.keyDown(window, { key: "8" });
    expect(screen.queryByText("Both right")).not.toBeInTheDocument();
    untilAnswering();
    expect(screen.getByRole("button", { name: /Gap at top/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("scores the shortest flash handled, lower being better", () => {
    start(20);
    for (let i = 0; i < 20; i++) {
      untilAnswering();
      fireEvent.keyDown(window, { key: "ArrowUp" });
      fireEvent.keyDown(window, { key: "8" });
      advance(FEEDBACK_MS);
    }
    expect(screen.getByText("Flash time")).toBeInTheDocument();
    // Never wrong, so it bottoms out at a single frame.
    // The headline, and the fastest pass beside it.
    expect(screen.getAllByText("17 ms")).toHaveLength(2);
    expect(localStorage.getItem(bestKey({ clutter: false, trials: 20 }))).toBe("17");
  });
});
