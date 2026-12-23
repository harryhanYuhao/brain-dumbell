import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bestKey, type Settings } from "../../app/target-tap/settings";
import { RING_SIZE } from "../../app/target-tap/target-tap";
import { TargetTapGame } from "../../app/target-tap/TargetTapGame";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  // The board is 100 px square at the corner, so pixels are board units.
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    width: 100,
    height: 100,
    right: 100,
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

function start(settings: Settings = { size: "medium", rounds: 1 }) {
  localStorage.setItem("brain-dumbell:target-tap-settings", JSON.stringify(settings));
  render(<TargetTapGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return settings;
}

const board = () => screen.getByRole("application");

function active() {
  const c = board().querySelector("circle[data-active]")!;
  return { x: Number(c.getAttribute("cx")), y: Number(c.getAttribute("cy")) };
}

function tap(x: number, y: number) {
  fireEvent.pointerDown(board(), { button: 0, clientX: x, clientY: y });
}

/** Hits the start target, then every target in the ring, `ms` apart. */
function playRing(ms = 400) {
  const s = active();
  tap(s.x, s.y);
  for (let k = 0; k < RING_SIZE; k++) {
    advance(ms);
    const t = active();
    tap(t.x, t.y);
  }
}

describe("TargetTapGame", () => {
  it("starts each ring with a tap on its first target, then lights them up across the ring", () => {
    start();
    expect(screen.getByText("Tap the blue circle to start ring 1")).toBeInTheDocument();
    tap(1, 1); // a miss before starting doesn't count
    expect(document.body).toHaveTextContent(/0\/9\s*taps/);
    const first = active();
    tap(first.x, first.y);
    const second = active();
    expect(Math.hypot(second.x - first.x, second.y - first.y)).toBeGreaterThan(40);
    advance(500);
    tap(second.x + 30, second.y); // a miss still moves on
    expect(document.body).toHaveTextContent(/1\/9\s*taps/);
    expect(active()).not.toEqual(second);
  });

  it("goes through four rings and scores throughput, keeping the best", () => {
    const round = start();
    for (let ring = 1; ring <= 4; ring++) {
      expect(document.body).toHaveTextContent(new RegExp(`Ring ${ring}\\s*of 4`));
      playRing();
    }
    expect(screen.getByText("Throughput")).toBeInTheDocument();
    const best = Number(localStorage.getItem(bestKey(round)));
    expect(best).toBeGreaterThan(0);
    expect(screen.getByText(best.toFixed(2))).toBeInTheDocument();
    expect(screen.getByText("Per tap").nextSibling).toHaveTextContent("400 ms");
    expect(screen.getByText("Missed").nextSibling).toHaveTextContent("0%");
  });
});
