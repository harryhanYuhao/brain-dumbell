import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CUE_MS, VigilanceGame } from "../../app/vigilance/VigilanceGame";
import { makeRun, signalsFor } from "../../app/vigilance/vigilance";
import { bestKey } from "../../app/vigilance/settings";

const TICKS = 48;
const TICK_MS = 500;
const SETTINGS = { tickMs: TICK_MS, ticks: TICKS };

beforeEach(() => {
  // The run and the reaction clock are timed with timers and performance.now().
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  // A constant rng, so the test can work out the run the component will make.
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

/** Space anywhere on the page while playing, as the hint tells the player. */
const press = () => fireEvent.keyDown(window, { key: " " });

function start() {
  localStorage.setItem("brain-dumbell:vigilance-settings", JSON.stringify(SETTINGS));
  render(<VigilanceGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

describe("VigilanceGame", () => {
  it("calls out a press on a normal step at once", () => {
    start();
    // run[0] is never a skip, so pressing straight away is a false alarm.
    press();
    expect(screen.getByText("Wrong — that step was a normal one")).toBeInTheDocument();

    advance(CUE_MS);
    expect(screen.queryByText("Wrong — that step was a normal one")).not.toBeInTheDocument();
  });

  it("calls out a caught skip at once", () => {
    const first = makeRun(TICKS, signalsFor(TICKS), () => 0).indexOf(2);
    start();
    // Stop with the first skip's window open, then answer it.
    advance(first * TICK_MS);
    press();
    expect(screen.getByText("Caught it")).toBeInTheDocument();
  });

  it("calls out a skip that slips past as the next step begins", () => {
    const first = makeRun(TICKS, signalsFor(TICKS), () => 0).indexOf(2);
    start();
    expect(screen.queryByText("Missed a skip — it jumped two steps")).not.toBeInTheDocument();

    advance((first + 1) * TICK_MS);
    expect(screen.getByText("Missed a skip — it jumped two steps")).toBeInTheDocument();

    advance(CUE_MS);
    expect(screen.queryByText("Missed a skip — it jumped two steps")).not.toBeInTheDocument();
  });

  it("runs the clock, scores the presses and keeps the best net score", () => {
    const run = makeRun(TICKS, signalsFor(TICKS), () => 0);
    const signals = run.flatMap((t, i) => (t === 2 ? [i] : []));
    expect(signals).toHaveLength(4);
    const [firstHit, secondHit] = signals;
    const normal = run.findIndex((t) => t === 1);

    start();

    // The marker has already made one step: tick 1 corresponds to run[0].
    expect(document.body).toHaveTextContent("Tick 1 of 48");

    for (let i = 0; i < TICKS; i++) {
      if (i === firstHit || i === secondHit || i === normal) {
        advance(120); // see it, then press
        press();
        advance(50);
        press(); // mashing adds nothing to the same tick
        advance(TICK_MS - 170);
      } else {
        advance(TICK_MS);
      }
    }

    expect(screen.getByText("Net catches")).toBeInTheDocument();
    expect(screen.getByText("Net catches").nextElementSibling).toHaveTextContent(/^1$/);
    expect(screen.getByText("Skips caught").nextElementSibling).toHaveTextContent("2/4");
    expect(screen.getByText("Missed").nextElementSibling).toHaveTextContent("2");
    expect(screen.getByText("False alarms").nextElementSibling).toHaveTextContent("1");
    // The first press in the tick is the one timed, so mashing doesn't skew it.
    expect(screen.getByText("Average reaction").nextElementSibling).toHaveTextContent("120 ms");
    expect(localStorage.getItem(bestKey(SETTINGS))).toBe("1");
  });

  it("scores nothing when every tick is pressed, so no best is kept", () => {
    const run = makeRun(TICKS, signalsFor(TICKS), () => 0);
    expect(run.filter((t) => t === 2)).toHaveLength(4);

    start();
    for (let i = 0; i < TICKS; i++) {
      advance(100);
      press();
      advance(TICK_MS - 100);
    }

    expect(screen.getByText("Skips caught").nextElementSibling).toHaveTextContent("4/4");
    expect(screen.getByText("False alarms").nextElementSibling).toHaveTextContent("44");
    expect(screen.getByText("Net catches").nextElementSibling).toHaveTextContent(/^0$/);
    expect(localStorage.getItem(bestKey(SETTINGS))).toBeNull();
  });

  it("ignores modified and repeated presses, so the run scores nothing", () => {
    start();
    fireEvent.keyDown(window, { key: " ", ctrlKey: true });
    fireEvent.keyDown(window, { key: "Enter", metaKey: true });
    fireEvent.keyDown(window, { key: " ", repeat: true });
    advance(TICKS * TICK_MS);

    expect(screen.getByText("Skips caught").nextElementSibling).toHaveTextContent("0/4");
    expect(screen.getByText("False alarms").nextElementSibling).toHaveTextContent("0");
    expect(screen.getByText("Average reaction").nextElementSibling).toHaveTextContent("—");
    expect(localStorage.getItem(bestKey(SETTINGS))).toBeNull();
  });

  it("goes back to the setup card on Esc or Exit", () => {
    start();
    expect(screen.getByRole("button", { name: "Exit" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    advance(TICK_MS);
    expect(screen.getByRole("button", { name: "Exit" })).toBeInTheDocument();

    // Esc works even when the focus is on a button.
    fireEvent.keyDown(screen.getByRole("button", { name: "Exit" }), { key: "Escape" });
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: "Exit" }));
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
  });
});
