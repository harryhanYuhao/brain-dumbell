import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FEEDBACK_MS, NumberSenseGame } from "../../app/number-sense/NumberSenseGame";
import { bestKey } from "../../app/number-sense/settings";

// The dots are timed by animation frames on performance.now(), so fake those too.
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

const dotsOn = (side: "Left" | "Right") =>
  screen.getByRole("button", { name: `${side} side` }).querySelectorAll("circle").length;

/** Steps frame by frame until the dots are up. */
function untilDots() {
  for (let i = 0; i < 200 && dotsOn("Left") + dotsOn("Right") === 0; i++) advance(16);
  expect(dotsOn("Left") + dotsOn("Right")).toBeGreaterThan(0);
}

function answerRight() {
  const key = dotsOn("Left") > dotsOn("Right") ? "ArrowLeft" : "ArrowRight";
  fireEvent.keyDown(window, { key });
}

function start(trials = 40) {
  localStorage.setItem("brain-dumbell:number-sense-settings", JSON.stringify({ showMs: 750, trials }));
  render(<NumberSenseGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

describe("NumberSenseGame", () => {
  it("ignores answers until the dots have appeared", () => {
    start();
    fireEvent.keyDown(window, { key: "f" });
    expect(screen.getByText("Look at the cross…")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/1\s*of 40/);
  });

  it("flashes the dots for the show time, then takes the answer", () => {
    start();
    untilDots();
    const left = dotsOn("Left");
    const right = dotsOn("Right");
    advance(800);
    expect(dotsOn("Left") + dotsOn("Right")).toBe(0);
    expect(screen.getByText("Which side has more dots?")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: left > right ? "j" : "f" }); // the wrong side
    expect(screen.getByText(`Wrong: ${left} against ${right}`)).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/0\s*correct/);
    advance(FEEDBACK_MS);
    expect(document.body).toHaveTextContent(/2\s*of 40/);
  });

  it("scores the side with more dots as right, by key or by tapping", () => {
    start();
    untilDots();
    answerRight();
    expect(screen.getByText(/^Right:/)).toBeInTheDocument();
    advance(FEEDBACK_MS);
    untilDots();
    const side = dotsOn("Left") > dotsOn("Right") ? "Left" : "Right";
    fireEvent.pointerDown(screen.getByRole("button", { name: `${side} side` }), { button: 0 });
    expect(document.body).toHaveTextContent(/2\s*correct/);
  });

  it("fits a Weber fraction at the end and keeps the lowest", () => {
    start(24);
    for (let i = 0; i < 24; i++) {
      untilDots();
      answerRight();
      advance(FEEDBACK_MS);
    }
    expect(screen.getByText("Weber fraction")).toBeInTheDocument();
    // Every answer right: as sharp as the fit goes.
    expect(screen.getByText("0.05")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey({ showMs: 750, trials: 24 }))).toBe("0.05");
    expect(screen.getByText(/three times out of four/)).toBeInTheDocument();
  });
});
