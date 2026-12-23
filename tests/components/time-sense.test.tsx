import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TimeSenseGame } from "../../app/time-sense/TimeSenseGame";

let now = 0;

beforeEach(() => {
  now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function advance(ms: number) {
  for (let t = 0; t < ms; t += 50) {
    now += 50;
    act(() => {
      vi.advanceTimersByTime(50);
    });
  }
}

const press = () => fireEvent.keyDown(window, { key: " " });

describe("TimeSenseGame", () => {
  it("plays an example of the target before the first round", () => {
    render(<TimeSenseGame />);
    fireEvent.click(screen.getByRole("button", { name: /^Start/ }));

    expect(screen.getByText(/this is what 5s feels like/i)).toBeInTheDocument();
    advance(2500);
    expect(screen.getByText("2.5s")).toBeInTheDocument();
    advance(2500);
    expect(screen.getByText("5.0s")).toBeInTheDocument();
    advance(1000);
    expect(screen.getByText(/start the clock/i)).toBeInTheDocument();
  });

  it("can skip the example and replay it", () => {
    render(<TimeSenseGame />);
    fireEvent.click(screen.getByRole("button", { name: /^Start/ }));
    press();
    expect(screen.getByText(/start the clock/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /show me 5s again/i }));
    expect(screen.getByText(/this is what 5s feels like/i)).toBeInTheDocument();
  });

  it("leaves Space to the button that has the focus, apart from the pad", () => {
    render(<TimeSenseGame />);
    fireEvent.click(screen.getByRole("button", { name: /^Start/ }));
    press(); // skip the example
    const again = screen.getByRole("button", { name: /show me 5s again/i });
    again.focus();
    // Not kept by the game (that would return false), so the browser clicks it.
    expect(fireEvent.keyDown(again, { key: " " })).toBe(true);
    expect(screen.getByText(/start the clock/i)).toBeInTheDocument();

    const pad = screen.getByRole("button", { name: /start the clock/i });
    pad.focus();
    fireEvent.keyDown(pad, { key: " " });
    expect(screen.getByText(/timing…/i)).toBeInTheDocument();
  });

  it("skips the example when the next round has the same target", () => {
    render(<TimeSenseGame />);
    fireEvent.click(screen.getByRole("button", { name: /^Start/ }));
    press(); // skip example
    press(); // start clock
    press(); // stop clock
    press(); // next round
    expect(screen.getByText(/start the clock/i)).toBeInTheDocument();
  });
});
