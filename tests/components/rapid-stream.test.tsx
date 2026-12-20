import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FEEDBACK_MS, RapidStreamGame } from "../../app/rapid-stream/RapidStreamGame";
import { bestKey } from "../../app/rapid-stream/settings";

beforeEach(() => {
  // The stream is timed by animation frames on performance.now(), so fake those too.
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
  // Every stream hides the same two digits: 2, then 3.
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

/** Watches the stream go by and returns every item shown. */
function watchStream() {
  const seen: string[] = [];
  for (let i = 0; i < 400 && !screen.queryByText("Which two digits did you see?"); i++) {
    advance(16);
    const shown = document.querySelector(".font-mono.text-7xl")?.textContent ?? "";
    if (shown && shown !== "+" && shown !== seen.at(-1)) seen.push(shown);
  }
  expect(screen.getByText("Which two digits did you see?")).toBeInTheDocument();
  return seen;
}

const press = (key: string) => fireEvent.keyDown(window, { key });

function start(trials = 30) {
  localStorage.setItem("brain-dumbell:rapid-stream-settings", JSON.stringify({ soa: 100, trials }));
  render(<RapidStreamGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

describe("RapidStreamGame", () => {
  it("streams letters with two digits among them, then asks for both", () => {
    start();
    const seen = watchStream();
    expect(seen).toHaveLength(20);
    expect(seen.filter((s) => /\d/.test(s))).toEqual(["2", "3"]);
    press("3");
    expect(screen.getByText("And the other one? Guess if you have to")).toBeInTheDocument();
    press("2");
    expect(screen.getByText("Both: 2 then 3")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/1\s*both right/);
  });

  it("lets a pick be taken back, and ignores digits typed during the stream", () => {
    start();
    advance(1500);
    press("7");
    watchStream();
    expect(screen.getByRole("button", { name: "7" })).toHaveAttribute("aria-pressed", "false");
    press("5");
    press("5");
    expect(screen.getByRole("button", { name: "5" })).toHaveAttribute("aria-pressed", "false");
    press("2");
    press("9");
    expect(screen.getByText("It was 2 then 3")).toBeInTheDocument();
    advance(FEEDBACK_MS);
    expect(document.body).toHaveTextContent(/2\s*of 30/);
  });

  it("draws the blink curve and keeps the best share caught", () => {
    start(20);
    for (let i = 0; i < 20; i++) {
      watchStream();
      press("2");
      press("3");
      advance(FEEDBACK_MS);
    }
    expect(screen.getByText("Both digits caught")).toBeInTheDocument();
    expect(screen.getAllByText("100%").length).toBeGreaterThan(0);
    expect(screen.getByRole("figure")).toHaveTextContent(/Second digit caught/);
    // Every lag has its bar and its row in the table view.
    expect(screen.getAllByRole("button", { name: /ms after the first: 100% caught/ })).toHaveLength(5);
    // The table sits in a closed <details>, so include hidden rows.
    expect(screen.getAllByRole("row", { hidden: true })).toHaveLength(6);
    expect(localStorage.getItem(bestKey({ soa: 100, trials: 20 }))).toBe("100");
  });
});
