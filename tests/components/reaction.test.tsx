import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BEST_KEY, ReactionGame } from "../../app/reaction/ReactionGame";

let now = 0;

beforeEach(() => {
  now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  vi.spyOn(Math, "random").mockReturnValue(0); // delay is always MIN_DELAY_MS
});

afterEach(() => {
  vi.useRealTimers();
});

const press = (init: Partial<KeyboardEventInit> = {}) =>
  fireEvent.keyDown(document.body, { key: " ", ...init });

function advance(ms: number) {
  now += ms;
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("ReactionGame", () => {
  it("starts when Space is pressed with nothing focused", () => {
    render(<ReactionGame />);
    expect(screen.getByRole("button", { name: "Start · 5 rounds" })).toBeInTheDocument();

    press();

    expect(screen.getByText("Wait for red…")).toBeInTheDocument();
  });

  it("ignores Space combined with a modifier", () => {
    render(<ReactionGame />);
    press({ ctrlKey: true });
    expect(screen.getByRole("button", { name: "Start · 5 rounds" })).toBeInTheDocument();
  });

  it("shows the go signal after the delay and times the press", () => {
    render(<ReactionGame />);
    press();
    advance(1500);

    expect(screen.getByText("CLICK!")).toBeInTheDocument();

    now += 240;
    press();

    expect(document.body).toHaveTextContent("240 ms");
    expect(document.body).toHaveTextContent(/round 2/i);
  });

  it("plays five rounds and reports the average", () => {
    render(<ReactionGame />);
    press(); // round 1
    advance(1500);

    for (let round = 0; round < 5; round++) {
      expect(screen.getByText("CLICK!")).toBeInTheDocument();
      now += 200 + round;
      press();
      if (round < 4) {
        press(); // start the next round from the result panel
        advance(1500);
      }
    }

    expect(screen.getByText(/average reaction time/i)).toBeInTheDocument();
    expect(screen.getByText("202")).toBeInTheDocument();
    expect(screen.getByText("Fastest").nextElementSibling).toHaveTextContent("200 ms");
    expect(screen.getByText("Slowest").nextElementSibling).toHaveTextContent("204 ms");
    expect(screen.getByText("New personal best")).toBeInTheDocument();
    expect(localStorage.getItem(BEST_KEY)).toBe("202");
  });

  it("keeps a faster personal best", () => {
    localStorage.setItem(BEST_KEY, "190");
    render(<ReactionGame />);
    for (let round = 0; round < 5; round++) {
      press(); // start, or carry on from the last result
      advance(1500);
      now += 250;
      press();
    }
    expect(screen.getByText("Personal best: 190 ms")).toBeInTheDocument();
    expect(localStorage.getItem(BEST_KEY)).toBe("190");
  });

  it("counts a press too fast to be a reaction as too soon", () => {
    render(<ReactionGame />);
    press();
    advance(1500);
    now += 60;
    press();
    expect(screen.getByText("Too soon!")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/round 1/i);
  });

  it("can be left with Exit, and nothing goes off afterwards", () => {
    render(<ReactionGame />);
    press();
    fireEvent.click(screen.getByRole("button", { name: "Exit" }));
    advance(10_000);
    expect(screen.getByRole("button", { name: "Start · 5 rounds" })).toBeInTheDocument();
  });
});
