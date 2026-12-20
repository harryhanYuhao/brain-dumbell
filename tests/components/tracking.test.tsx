import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CUE_MS, FEEDBACK_MS, TrackingGame } from "../../app/tracking/TrackingGame";
import { bestKey } from "../../app/tracking/settings";

const TRACK_SEC = 5;

beforeEach(() => {
  // The dots move on animation frames, so fake those too.
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
  localStorage.setItem("brain-dumbell:tracking-settings", JSON.stringify({ targets: 3, trackSec: TRACK_SEC }));
});

afterEach(() => {
  vi.useRealTimers();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

const dots = () => screen.getAllByRole("button", { name: /^Dot \d+$/ });

/** The dots marked blue while the targets are shown. */
function markedTargets() {
  return dots()
    .filter((d) => d.className.includes("bg-accent"))
    .map((d) => d.getAttribute("aria-label")!);
}

/** Notes the targets, then lets the round run until it's time to pick. */
function watchRound() {
  expect(screen.getByText("Remember the 3 blue dots")).toBeInTheDocument();
  const targets = markedTargets();
  expect(targets).toHaveLength(3);
  advance(CUE_MS);
  expect(screen.getByText("Keep your eyes on them…")).toBeInTheDocument();
  advance(TRACK_SEC * 1000 + 100);
  expect(screen.getByText(/^Tap the 3 you followed/)).toBeInTheDocument();
  return targets;
}

const tap = (label: string) => fireEvent.pointerDown(screen.getByRole("button", { name: label }), { button: 0 });

function start() {
  render(<TrackingGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

describe("TrackingGame", () => {
  it("marks the targets, moves everything, then clears the level when all are found", () => {
    start();
    expect(dots()).toHaveLength(10);
    const before = dots().map((d) => d.style.left);
    const targets = watchRound();
    expect(dots().map((d) => d.style.left)).not.toEqual(before);
    // A pick can be undone before the last one is made.
    tap(targets[0]);
    tap(targets[0]);
    expect(screen.getByText(/3 to go/)).toBeInTheDocument();
    targets.forEach(tap);
    expect(screen.getByText("All found! Faster next time")).toBeInTheDocument();
    advance(FEEDBACK_MS);
    expect(screen.getByText(/^Level 2/)).toBeInTheDocument();
    expect(screen.getByLabelText("3 lives")).toBeInTheDocument();
  });

  it("costs a life for a wrong pick and replays the level", () => {
    start();
    const targets = watchRound();
    const decoys = dots()
      .map((d) => d.getAttribute("aria-label")!)
      .filter((label) => !targets.includes(label));
    [targets[0], decoys[0], decoys[1]].forEach(tap);
    expect(screen.getByText("1 of 3 found. One life gone")).toBeInTheDocument();
    advance(FEEDBACK_MS);
    expect(screen.getByText(/^Level 1/)).toBeInTheDocument();
    expect(screen.getByLabelText("2 lives")).toBeInTheDocument();
  });

  it("ends after three misses and keeps the best level cleared", () => {
    start();
    for (const pass of [true, true, false, false, false]) {
      const targets = watchRound();
      const picks = pass
        ? targets
        : dots()
            .map((d) => d.getAttribute("aria-label")!)
            .filter((label) => !targets.includes(label))
            .slice(0, 3);
      picks.forEach(tap);
      advance(FEEDBACK_MS);
    }
    expect(screen.getByText("Levels cleared")).toBeInTheDocument();
    expect(screen.getByText(/new personal best/i)).toBeInTheDocument();
    expect(localStorage.getItem(bestKey({ targets: 3, trackSec: TRACK_SEC }))).toBe("2");
  });
});
