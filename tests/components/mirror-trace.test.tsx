import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STAR } from "../../app/mirror-trace/mirror-trace";
import { DONE_MS, MirrorTraceGame } from "../../app/mirror-trace/MirrorTraceGame";
import { bestKey, type Settings } from "../../app/mirror-trace/settings";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] });
  // The board is 100 px wide, so a pixel of hand movement is a board unit.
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

function start(settings: Settings = { mirror: "updown", width: "normal", traces: 2 }) {
  localStorage.setItem("brain-dumbell:mirror-trace-settings", JSON.stringify(settings));
  render(<MirrorTraceGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return settings;
}

const board = () => screen.getByRole("application");
const dot = () => {
  const d = screen.getByTestId("dot");
  return { x: Number(d.getAttribute("cx")), y: Number(d.getAttribute("cy")) };
};

/** A drag with the hand, which the up–down mirror flips vertically. */
function drag(moves: [number, number][], gap = 0) {
  let x = 500;
  let y = 500;
  fireEvent.pointerDown(board(), { button: 0, pointerId: 1, clientX: x, clientY: y });
  for (const [dx, dy] of moves) {
    if (gap) advance(gap);
    x += dx;
    y += dy;
    fireEvent.pointerMove(board(), { pointerId: 1, clientX: x, clientY: y });
  }
  fireEvent.pointerUp(board(), { pointerId: 1, clientX: x, clientY: y });
}

/** Hand movements that take the dot corner to corner round the star. */
const ROUND: [number, number][] = STAR.map((p, i) => {
  const q = STAR[(i + 1) % STAR.length];
  return [q.x - p.x, -(q.y - p.y)];
});

describe("MirrorTraceGame", () => {
  it("moves the dot the mirrored way", () => {
    start();
    const before = dot();
    drag([[0, 3]]); // hand down, dot up
    expect(dot().y).toBeCloseTo(before.y - 3);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(dot().x).toBeCloseTo(before.x + 1);
  });

  it("counts a slip off the path", () => {
    start();
    drag([[0, -20]]); // the dot heads down into the middle of the star
    expect(screen.getByText("Off the path: steer back on to carry on")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/1\s*slip/);
  });

  it("times each trace round the star and keeps the best average", () => {
    const round = start();
    drag(ROUND, 500);
    expect(screen.getByText("Round in 4.5 s!")).toBeInTheDocument();
    advance(DONE_MS);
    expect(document.body).toHaveTextContent(/Trace 2\s*of 2/);
    drag(ROUND, 300);
    advance(DONE_MS);
    expect(screen.getByText("Average time")).toBeInTheDocument();
    expect(screen.getByText("3.6 s")).toBeInTheDocument();
    expect(screen.getByText("Faster by").nextSibling).toHaveTextContent("40%");
    expect(localStorage.getItem(bestKey(round))).toBe("3600");
  });
});
