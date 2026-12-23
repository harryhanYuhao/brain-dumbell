import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TICK_MS, TwoSnakesGame } from "../../app/two-snakes/TwoSnakesGame";
import { bestKey } from "../../app/two-snakes/settings";

const TICK = TICK_MS.steady;

beforeEach(() => {
  // The game runs on animation frames timed by performance.now(), so fake those too.
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "performance",
    ],
  });
  // Food always lands on the first free square, i.e. the top-left corner.
  vi.spyOn(Math, "random").mockReturnValue(0);
  localStorage.setItem(
    "brain-dumbell:two-snakes-settings",
    JSON.stringify({ speed: "steady", size: 8, walls: "solid" }),
  );
  // These tests play through the board's own 3, 2, 1.
  localStorage.setItem("brain-dumbell:countdown", '"normal"');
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

// The first move lands on the first frame of play and each later one a tick
// after the last, on the first animation frame after it's due. Count moves
// from when play (re)started and stop just past the nth one.
let playFrom = 0;
let moves = 0;
function playing() {
  playFrom = performance.now();
  moves = 0;
}
function ticks(n: number) {
  moves += n;
  advance(playFrom + (moves - 1) * TICK + 20 - performance.now());
}
const press = (code: string) => fireEvent.keyDown(window, { code, key: code });

function start() {
  render(<TwoSnakesGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  for (let i = 0; i < 3; i++) advance(1000); // 3, 2, 1
  playing();
}

describe("TwoSnakesGame", () => {
  it("shows the saved settings", () => {
    render(<TwoSnakesGame />);
    expect(screen.getByText("8 × 8 · steady · solid walls")).toBeInTheDocument();
  });

  it("defaults to a relaxed pace on a roomy board", () => {
    localStorage.clear();
    render(<TwoSnakesGame />);
    expect(screen.getByText("18 × 18 · relaxed · solid walls")).toBeInTheDocument();
  });

  it("clamps junk settings", () => {
    localStorage.setItem(
      "brain-dumbell:two-snakes-settings",
      JSON.stringify({ speed: "warp", size: 99, walls: 3 }),
    );
    render(<TwoSnakesGame />);
    expect(screen.getByText("30 × 30 · relaxed · solid walls")).toBeInTheDocument();
  });

  it("counts down 3, 2, 1 before the snakes move", () => {
    render(<TwoSnakesGame />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByRole("status")).toHaveTextContent("3");
    advance(1000);
    expect(screen.getByRole("status")).toHaveTextContent("2");
    advance(1000);
    expect(screen.getByRole("status")).toHaveTextContent("1");
    advance(1000);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Red snake board" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Blue snake board" })).toBeInTheDocument();
  });

  it("starts moving at once with the countdown off", () => {
    localStorage.setItem("brain-dumbell:countdown", '"off"');
    render(<TwoSnakesGame />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    playing();
    ticks(1);
    // The first move lands straight away: each snake is a square further up.
    const head = screen.getByRole("img", { name: "Red snake board" }).querySelector("g[clip-path] circle")!;
    expect(Number(head.getAttribute("cy"))).toBeLessThan(8 * 20 - 3 * 20 + 10);
  });

  it("glides a little every frame instead of jumping a square per move", () => {
    start();
    const head = () =>
      Number(
        screen
          .getByRole("img", { name: "Red snake board" })
          .querySelector("g[clip-path] circle")!
          .getAttribute("cy"),
      );
    const ys = [head()];
    // Three moves, one 16 ms frame at a time.
    for (let i = 0; i < Math.ceil((3 * TICK) / 16); i++) {
      advance(16);
      ys.push(head());
    }
    const steps = ys.slice(1).map((y, i) => ys[i] - y);
    // Heading up the whole time: never backwards, never more than a frame's worth.
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...steps)).toBeLessThan(20 * (16 / TICK) * 1.5);
    expect(ys[0] - ys.at(-1)!).toBeGreaterThan(20 * 1.5);
  });

  it("ends the round when a snake hits a solid wall, ignoring U-turns", () => {
    start();
    // Both start heading up from the bottom; reversing isn't allowed.
    press("KeyS");
    press("ArrowDown");
    ticks(5);
    expect(screen.queryByText("Food eaten")).not.toBeInTheDocument();
    ticks(1);
    expect(screen.getByText("Food eaten")).toBeInTheDocument();
    expect(screen.getByText("Red hit the wall · Blue hit the wall")).toBeInTheDocument();
  });

  it("grows each snake when it eats and records a personal best", () => {
    start();
    press("KeyA");
    press("ArrowLeft");
    ticks(4); // both heads now on the left edge
    press("KeyW");
    press("ArrowUp");
    ticks(5); // up to the food in the corner
    expect(screen.getByText("Red · length 4")).toBeInTheDocument();
    expect(screen.getByText("Blue · length 4")).toBeInTheDocument();
    expect(screen.getByText("eaten").parentElement).toHaveTextContent("2 eaten");

    ticks(1);
    expect(screen.getByText("New personal best")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey({ speed: "steady", size: 8, walls: "solid" }))).toBe("2");
  });

  it("only ends the round for the snake that crashed", () => {
    start();
    press("KeyA");
    ticks(5);
    expect(screen.getByText("Red hit the wall")).toBeInTheDocument();
  });

  it("wraps around the edges when walls are off", () => {
    localStorage.setItem(
      "brain-dumbell:two-snakes-settings",
      JSON.stringify({ speed: "steady", size: 8, walls: "wrap" }),
    );
    start();
    ticks(20);
    expect(screen.queryByText("Food eaten")).not.toBeInTheDocument();
  });

  it("detects a snake running into itself", () => {
    localStorage.setItem(
      "brain-dumbell:two-snakes-settings",
      JSON.stringify({ speed: "steady", size: 8, walls: "wrap" }),
    );
    start();
    // Eat the corner food and the next one beside it (length 5), then curl back into the body.
    press("KeyA");
    ticks(4);
    press("KeyW");
    ticks(5);
    press("KeyD");
    ticks(1);
    press("KeyS");
    ticks(1);
    press("KeyA");
    ticks(1);
    expect(screen.getByText("Red ran into itself")).toBeInTheDocument();
  });

  it("pauses with Escape and resumes", () => {
    start();
    press("Escape");
    expect(screen.getByText("Paused")).toBeInTheDocument();
    ticks(50);
    expect(screen.queryByText("Food eaten")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    playing();
    ticks(6);
    expect(screen.getByText("Food eaten")).toBeInTheDocument();
  });

  it("pauses once when Escape is held down", () => {
    start();
    press("Escape");
    for (let i = 0; i < 3; i++) {
      fireEvent.keyDown(window, { code: "Escape", key: "Escape", repeat: true });
    }
    expect(screen.getByText("Paused")).toBeInTheDocument();
  });

  it("leaves browser shortcuts to the browser", () => {
    start();
    // fireEvent returns false when a handler keeps the key for itself.
    expect(press("KeyS")).toBe(false);
    expect(fireEvent.keyDown(window, { code: "KeyS", key: "s", ctrlKey: true })).toBe(true);
    expect(fireEvent.keyDown(window, { code: "ArrowLeft", key: "ArrowLeft", altKey: true })).toBe(true);
  });

  it("quits back to the setup card from pause or with Exit", () => {
    start();
    press("Escape");
    fireEvent.click(screen.getByRole("button", { name: "Quit" }));
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    for (let i = 0; i < 3; i++) advance(1000);
    fireEvent.click(screen.getByRole("button", { name: "Exit" }));
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
  });

  it("turns a snake with a swipe on its board", () => {
    start();
    const board = screen.getByRole("img", { name: "Red snake board" });
    fireEvent.pointerDown(board, { clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(board, { clientX: 40, clientY: 105, pointerId: 1 });
    fireEvent.pointerUp(board, { pointerId: 1 });
    ticks(5);
    expect(screen.getByText("Red hit the wall")).toBeInTheDocument();
  });
});
