import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { endPose, homeDirection, makeWalk } from "../../app/homeward/homeward";
import { HomewardGame } from "../../app/homeward/HomewardGame";
import { bestKey, type Settings } from "../../app/homeward/settings";

// Math.random is pinned to 0, so every walk heads north, then turns 40° left.
const HOME = Math.round(homeDirection(endPose(makeWalk(2, () => 0))));

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
  // The view is 100 px square at the corner; you stand at (50, 65).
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

function start(settings: Settings = { legs: 2, trials: 4 }) {
  localStorage.setItem("brain-dumbell:homeward-settings", JSON.stringify(settings));
  render(<HomewardGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return settings;
}

function watchWalk() {
  for (let i = 0; i < 1000 && !screen.queryByText(/^Which way is home\?/); i++) advance(16);
  expect(screen.getByText(/^Which way is home\?/)).toBeInTheDocument();
}

/** Taps the view in the direction `angle` (degrees, relative to the way you face). */
function pointAt(angle: number) {
  const a = (angle * Math.PI) / 180;
  fireEvent.pointerDown(screen.getByRole("img"), { button: 0, clientX: 50 + 30 * Math.sin(a), clientY: 65 - 30 * Math.cos(a) });
}

describe("HomewardGame", () => {
  it("shows home, walks the route, then asks which way home is", () => {
    start();
    expect(screen.getByText("This is home. Keep track of it…")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "That way" })).not.toBeInTheDocument();
    watchWalk();
    expect(screen.getByRole("img", { name: "Pointing straight ahead" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    fireEvent.keyDown(window, { key: "ArrowLeft", shiftKey: true });
    expect(screen.getByRole("img", { name: "Pointing 6° to the left" })).toBeInTheDocument();
    pointAt(120);
    expect(screen.getByRole("img", { name: "Pointing 120° to the right" })).toBeInTheDocument();
  });

  it("reveals the map with how far off the pointing was", () => {
    start();
    watchWalk();
    pointAt(HOME + 30);
    fireEvent.click(screen.getByRole("button", { name: "That way" }));
    expect(screen.getByText(/^Off by 30°/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Map of the walk: you pointed 30° away from home" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Enter" });
    expect(document.body).toHaveTextContent(/Walk 2\s*of 4/);
    expect(screen.getByText("This is home. Keep track of it…")).toBeInTheDocument();
  });

  it("averages the errors over the walks and keeps the lowest", () => {
    const round = start();
    for (let i = 0; i < round.trials; i++) {
      watchWalk();
      pointAt(HOME + (i === 0 ? 40 : 0));
      fireEvent.keyDown(window, { key: "Enter" });
      fireEvent.click(screen.getByRole("button", { name: i + 1 < round.trials ? "Next walk" : "See results" }));
    }
    expect(screen.getByText("Average error")).toBeInTheDocument();
    expect(screen.getByText("10°")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(round))).toBe("10");
  });
});
