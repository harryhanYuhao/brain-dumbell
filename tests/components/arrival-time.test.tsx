import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeRun, MAX_ERROR_MS } from "../../app/arrival-time/arrival-time";
import { ArrivalTimeGame, FEEDBACK_MS, READY_MS } from "../../app/arrival-time/ArrivalTimeGame";
import { bestKey, HIDDEN_RANGES, type Settings } from "../../app/arrival-time/settings";

// Math.random is pinned to 0, so every run is the same: slow, hidden for 0.6 s.
const RUN = makeRun(HIDDEN_RANGES.medium, () => 0);

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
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

function start(settings: Settings = { hidden: "medium", trials: 10 }) {
  localStorage.setItem("brain-dumbell:arrival-time-settings", JSON.stringify(settings));
  render(<ArrivalTimeGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return settings;
}

/** Lets the ball set off (it starts on the first frame after the pause). */
function setOff() {
  expect(screen.getByText("Get ready…")).toBeInTheDocument();
  advance(READY_MS);
  advance(16);
  expect(screen.getByText("Press when the ball crosses the red line")).toBeInTheDocument();
}

const ballX = () => Number(screen.getByRole("img").querySelector("circle")!.getAttribute("cx"));

describe("ArrivalTimeGame", () => {
  it("rolls the ball along and says how early a press was", () => {
    start();
    fireEvent.keyDown(window, { key: " " }); // too soon: ignored
    setOff();
    const before = ballX();
    advance(1000);
    expect(ballX()).toBeGreaterThan(before);
    advance(Math.round(RUN.arriveMs) - 1000 - 300);
    fireEvent.keyDown(window, { key: " " });
    expect(screen.getByText(/^\d+ ms early · the circle shows where the ball really was$/)).toBeInTheDocument();
    // The ball stops where it was, and the run isn't over until the result goes.
    expect(Math.abs(ballX() - Number(screen.getByTestId("ghost").getAttribute("cx")))).toBeLessThan(2);
    expect(document.body).toHaveTextContent(/Run 1\s*of 10/);
    advance(FEEDBACK_MS);
    expect(document.body).toHaveTextContent(/Run 2\s*of 10/);
  });

  it("says so when a press is way off", () => {
    start();
    setOff();
    fireEvent.keyDown(window, { key: "Enter" });
    expect(screen.getByText(/^Over a second early/)).toBeInTheDocument();
    // The circle shows where the ball really was: barely off its mark.
    expect(Number(screen.getByTestId("ghost").getAttribute("cx"))).toBeLessThan(RUN.from + 2);
  });

  it("takes a tap on the track, and gives up once the ball is long gone", () => {
    start();
    setOff();
    advance(Math.round(RUN.arriveMs) + 200);
    fireEvent.pointerDown(screen.getByRole("img"), { button: 0 });
    expect(screen.getByText(/ms late/)).toBeInTheDocument();
    advance(FEEDBACK_MS);
    setOff();
    advance(Math.round(RUN.arriveMs) + MAX_ERROR_MS + 100);
    expect(screen.getByText("Missed it: the ball went by")).toBeInTheDocument();
  });

  it("averages the timing errors and keeps the lowest", () => {
    const round = start();
    for (let i = 0; i < round.trials; i++) {
      setOff();
      advance(Math.round(RUN.arriveMs) + (i % 2 ? 100 : -100));
      fireEvent.keyDown(window, { key: "Enter" });
      advance(FEEDBACK_MS);
    }
    expect(screen.getByText("Timing error")).toBeInTheDocument();
    const best = Number(localStorage.getItem(bestKey(round)));
    expect(best).toBeGreaterThan(80);
    expect(best).toBeLessThan(120);
    expect(screen.getByText(`${best} ms`)).toBeInTheDocument();
  });
});
