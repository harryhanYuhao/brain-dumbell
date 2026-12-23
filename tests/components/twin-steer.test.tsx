import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { seededRng } from "../../app/lib/random";
import { TwinSteerGame } from "../../app/twin-steer/TwinSteerGame";

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockImplementation(seededRng(7));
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

function start() {
  render(<TwinSteerGame />);
  fireEvent.click(screen.getByRole("button", { name: /^Start/ }));
}

const down = (code: string, init = {}) => fireEvent.keyDown(window, { code, key: code, ...init });
const up = (code: string) => fireEvent.keyUp(window, { code, key: code });

/** How far right a dot is. The two rings are drawn first, then the two dots. */
function dotX(hand: "left" | "right") {
  const circle = document.querySelectorAll("svg circle")[hand === "left" ? 2 : 3];
  return Number(circle.getAttribute("cx"));
}

describe("TwinSteerGame", () => {
  it("drives each dot with its own hand for as long as the key is held", () => {
    start();
    const [red, blue] = [dotX("left"), dotX("right")];
    down("KeyD");
    advance(200);
    expect(dotX("left")).toBeGreaterThan(red);
    expect(dotX("right")).toBe(blue);

    up("KeyD");
    advance(50);
    const stopped = dotX("left");
    advance(500);
    expect(dotX("left")).toBe(stopped);
  });

  it("leaves browser shortcuts to the browser", () => {
    start();
    const red = dotX("left");
    // fireEvent returns false when a handler keeps the key for itself.
    expect(down("KeyD", { ctrlKey: true })).toBe(true);
    expect(down("ArrowLeft", { altKey: true })).toBe(true);
    advance(200);
    expect(dotX("left")).toBe(red);
    expect(down("KeyD")).toBe(false);
  });

  it("stops a dot whose key was let go while Cmd was down", () => {
    start();
    down("KeyD");
    down("Meta", { metaKey: true });
    // macOS sends no keyup for D here.
    up("Meta");
    advance(50);
    const stopped = dotX("left");
    advance(500);
    expect(dotX("left")).toBe(stopped);
  });

  it("drives from the on-screen pads, but not with a right-click", () => {
    start();
    const red = dotX("left");
    const pad = screen.getByRole("button", { name: "D" });
    fireEvent.pointerDown(pad, { button: 2 });
    advance(200);
    expect(dotX("left")).toBe(red);

    fireEvent.pointerDown(pad, { button: 0 });
    advance(200);
    expect(dotX("left")).toBeGreaterThan(red);
  });
});
