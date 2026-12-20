import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FEEDBACK_MS, SnapshotGame } from "../../app/snapshot/SnapshotGame";
import { bestKey } from "../../app/snapshot/settings";

// The flash is timed by animation frames on performance.now(), so fake those too.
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

/** The squares on screen, keyed by position, with their colour. */
function squares() {
  const found = new Map<string, string>();
  document.querySelectorAll<HTMLElement>("span[data-color]").forEach((s) => {
    found.set(`${s.style.left},${s.style.top}`, s.dataset.color!);
  });
  return found;
}

/** Waits for the flash, remembers it, then waits for the square that comes back. */
function watchTrial() {
  for (let i = 0; i < 200 && squares().size === 0; i++) advance(16);
  const memory = squares();
  expect(memory.size).toBeGreaterThan(1);
  for (let i = 0; i < 200 && !screen.queryByText("Same colour, or changed?"); i++) advance(16);
  const probe = [...squares()];
  expect(probe).toHaveLength(1);
  const [where, colour] = probe[0];
  return { memory, changed: memory.get(where) !== colour };
}

function start(trials = 40) {
  localStorage.setItem("brain-dumbell:snapshot-settings", JSON.stringify({ setSize: 6, showMs: 250, trials }));
  render(<SnapshotGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

describe("SnapshotGame", () => {
  it("flashes the squares, then brings one back to judge", () => {
    start();
    const { memory, changed } = watchTrial();
    expect(memory.size).toBe(6);
    fireEvent.keyDown(window, { key: changed ? "j" : "f" });
    expect(screen.getByText("Right")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/1\s*correct/);
    advance(FEEDBACK_MS);
    expect(document.body).toHaveTextContent(/2\s*of 40/);
  });

  it("ignores answers before the square comes back", () => {
    start();
    fireEvent.keyDown(window, { key: "f" });
    fireEvent.keyDown(window, { key: "j" });
    expect(screen.queryByText("Right")).not.toBeInTheDocument();
    expect(document.body).toHaveTextContent(/0\s*correct/);
  });

  it("tells you what the square was when you miss a change", () => {
    start();
    // Answer "Same" until a change slips through.
    for (let i = 0; i < 40; i++) {
      const { changed } = watchTrial();
      fireEvent.pointerDown(screen.getByRole("button", { name: /^Same/ }), { button: 0 });
      if (changed) {
        expect(screen.getByText(/^Missed it: that square was \w+$/)).toBeInTheDocument();
        return;
      }
      advance(FEEDBACK_MS);
    }
    throw new Error("no change in 40 rounds");
  });

  it("scores capacity as Cowan's K and keeps the best", () => {
    start(24);
    for (let i = 0; i < 24; i++) {
      const { changed } = watchTrial();
      fireEvent.keyDown(window, { key: changed ? "ArrowRight" : "ArrowLeft" });
      advance(FEEDBACK_MS);
    }
    expect(screen.getByText("Squares held")).toBeInTheDocument();
    // Every answer right: all six squares held.
    expect(screen.getByText("6.0")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey({ setSize: 6, showMs: 250, trials: 24 }))).toBe("6");
  });
});
