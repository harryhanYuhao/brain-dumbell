import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TowerGame } from "../../app/tower/TowerGame";
import { bestKey, PROBLEMS } from "../../app/tower/settings";
import { minMoves, solution, type Tower } from "../../app/tower/tower";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  vi.useRealTimers();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

const BALL: Record<string, number> = { red: 0, blue: 1, yellow: 2 };

/** A board as the game describes it to screen readers: "Peg 1 (holds 3): red, blue". */
function readBoard(name: string): Tower {
  return within(screen.getByRole("group", { name }))
    .getAllByRole("button")
    .map((peg) => {
      const balls = peg.getAttribute("aria-label")!.split(": ")[1];
      return balls === "empty" ? [] : balls.split(", ").map((b) => BALL[b]);
    });
}

function peg(index: number) {
  return within(screen.getByRole("group", { name: "Your board" })).getByRole("button", {
    name: new RegExp(`^Peg ${index + 1} `),
  });
}

/** Moves one ball by tapping its peg and then where it goes. */
function moveBall(from: number, to: number) {
  fireEvent.click(peg(from));
  fireEvent.click(peg(to));
}

/** Plays the shortest route from the board to the goal. */
function solvePerfectly() {
  const route = solution(readBoard("Your board"), readBoard("Goal"));
  for (let i = 1; i < route.length; i++) {
    const from = route[i - 1].findIndex((p, k) => p.length > route[i][k].length);
    const to = route[i - 1].findIndex((p, k) => p.length < route[i][k].length);
    moveBall(from, to);
  }
  return route.length - 1;
}

function start(mode?: "move" | "plan") {
  if (mode) localStorage.setItem("brain-dumbell:tower-settings", JSON.stringify({ mode, level: "medium" }));
  render(<TowerGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

describe("TowerGame", () => {
  it("counts a solve in the fewest moves as perfect, then moves on", () => {
    start();
    expect(screen.getByText(/Problem 1/)).toHaveTextContent("Problem 1 of 10");
    const moves = solvePerfectly();

    expect(screen.getByText(`Perfect: ${moves} moves`)).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/1\s*perfect/);
    advance(1200);
    expect(screen.getByText(/Problem 2/)).toBeInTheDocument();
  });

  it("solves with extra moves still count as solved, but not perfect", () => {
    start();
    const board = readBoard("Your board");
    // Shuffle a ball out and straight back: two wasted moves.
    const from = board.findIndex((p) => p.length > 0);
    const to = [0, 1, 2].find((k) => k !== from && board[k].length < [3, 2, 1][k])!;
    moveBall(from, to);
    moveBall(to, from);
    const min = minMoves(board, readBoard("Goal"));
    solvePerfectly();

    expect(screen.getByText(`Solved in ${min + 2} moves. ${min} was possible`)).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/0\s*perfect/);
  });

  it("lifts a ball, can put it back, and won't drop it on a full peg", () => {
    start();
    if (readBoard("Your board")[2].length === 0) {
      moveBall(readBoard("Your board").findIndex((p) => p.length > 0), 2);
    }
    const from = readBoard("Your board").findIndex((p, k) => k !== 2 && p.length > 0);
    fireEvent.click(peg(from));
    expect(peg(from)).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(peg(2));
    expect(screen.getByText("That peg only holds one ball")).toBeInTheDocument();
    fireEvent.click(peg(from));
    expect(peg(from)).toHaveAttribute("aria-pressed", "false");
  });

  it("plays a whole session and keeps the best", () => {
    start();
    for (let i = 0; i < PROBLEMS; i++) {
      solvePerfectly();
      advance(1200);
    }
    expect(screen.getByText("Perfect solves")).toBeInTheDocument();
    // The headline, and the "Solved" count beside it.
    expect(screen.getAllByText(`${PROBLEMS}/${PROBLEMS}`)).toHaveLength(2);
    expect(screen.getByText(/new personal best/i)).toBeInTheDocument();
    expect(localStorage.getItem(bestKey({ mode: "move", level: "medium" }))).toBe(String(PROBLEMS));
  });

  it("can skip a problem, which scores nothing", () => {
    start();
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.getByText("Skipped")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText(/Problem 2/)).toBeInTheDocument();
  });

  it("in plan mode, asks for the fewest moves and replays the answer", () => {
    start("plan");
    const min = minMoves(readBoard("Start"), readBoard("Goal"));
    fireEvent.keyDown(window, { key: String(min) });
    expect(screen.getByText(`Right: ${min} moves`)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`Shortest route · move 0 of ${min}`))).toBeInTheDocument();
    advance(300);
    expect(screen.getByText(new RegExp(`Shortest route · move 1 of ${min}`))).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    const next = minMoves(readBoard("Start"), readBoard("Goal"));
    const wrong = next === 1 ? 2 : next - 1;
    fireEvent.click(screen.getByRole("button", { name: String(wrong) }));
    expect(screen.getByText(`Not quite: it takes ${next} moves, not ${wrong}`)).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/1\s*right/);
  });
});
