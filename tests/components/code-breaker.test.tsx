import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CodeBreakerGame } from "../../app/code-breaker/CodeBreakerGame";
import { makeSecret } from "../../app/code-breaker/code-breaker";
import { bestKey, type Settings } from "../../app/code-breaker/settings";

// Math.random is pinned to 0, so the hidden code is always the same four colours.
const SECRET = makeSecret(4, 6, false, () => 0);

const settings: Settings = { pegs: 4, colours: 6, guesses: 8, puzzles: 1, repeats: false };

beforeEach(() => {
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function start(overrides: Partial<Settings> = {}) {
  const round = { ...settings, ...overrides };
  localStorage.setItem("brain-dumbell:code-breaker-settings", JSON.stringify(round));
  render(<CodeBreakerGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return round;
}

/** Taps in a code on the number keys and submits it. */
function guessCode(code: readonly number[]) {
  for (const colour of code) fireEvent.keyDown(window, { key: String(colour + 1) });
  fireEvent.keyDown(window, { key: "Enter" });
}

const clue = (exact: number, partial: number) => `${exact} in place · ${partial} right colour, wrong place`;

describe("CodeBreakerGame", () => {
  it("scores a guess and reveals the code when it is cracked", () => {
    const round = start();
    guessCode(SECRET);
    expect(screen.getByText(clue(4, 0))).toBeInTheDocument();
    expect(screen.getByText("Cracked in 1")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "See results" }));
    expect(screen.getByText("Codes cracked")).toBeInTheDocument();
    expect(screen.getByText("1/1")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(round))).toBe("1");
  });

  it("says how many pegs are the right colour in the wrong place", () => {
    start();
    // A colour in the guess that the code holds elsewhere scores as misplaced.
    guessCode([SECRET[1], SECRET[0], SECRET[2], SECRET[3]]);
    expect(screen.getByText(clue(2, 2))).toBeInTheDocument();
    guessCode([0, SECRET[1], SECRET[2], SECRET[3]]);
    expect(screen.getByText(clue(3, 0))).toBeInTheDocument();
  });

  it("counts the codes that still fit every clue", () => {
    start();
    expect(screen.queryByText(/codes still fit every clue/)).not.toBeInTheDocument();
    // Four reds prove there is no red anywhere, leaving only the other five colours.
    guessCode([0, 0, 0, 0]);
    expect(screen.getByText("120 codes still fit every clue")).toBeInTheDocument();
  });

  it("reveals the code and keeps no best when the guesses run out", () => {
    const round = start({ guesses: 6 });
    for (let i = 0; i < 6; i++) guessCode([0, 0, 0, 0]);
    expect(screen.getByText("Out of guesses")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "See results" }));
    expect(screen.getByText("0/1")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(round))).toBeNull();
  });

  it("will not score an unfinished guess, and Undo takes a peg back", () => {
    start();
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole("button", { name: "Add red" }));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit guess" }));
    expect(screen.queryByText(clue(0, 0))).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add red" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit guess" }));
    expect(screen.getByText(clue(0, 0))).toBeInTheDocument();
  });

  it("still takes number keys after a button has been clicked", () => {
    start();
    const submit = screen.getByRole("button", { name: "Submit guess" });
    submit.focus();
    for (const colour of SECRET) fireEvent.keyDown(submit, { key: String(colour + 1) });
    fireEvent.click(submit);
    expect(screen.getByText("Cracked in 1")).toBeInTheDocument();
  });

  it("leaves Enter to the button that has the focus", () => {
    start();
    for (const colour of SECRET) fireEvent.keyDown(window, { key: String(colour + 1) });
    const undo = screen.getByRole("button", { name: "Undo" });
    undo.focus();
    fireEvent.keyDown(undo, { key: "Enter" });
    expect(screen.queryByText("Cracked in 1")).not.toBeInTheDocument();
  });

  it("moves on to the next code and counts them all at the end", () => {
    const round = start({ puzzles: 2 });
    guessCode(SECRET);
    fireEvent.click(screen.getByRole("button", { name: "Next code" }));
    expect(document.body).toHaveTextContent(/Code 2 of 2/);

    guessCode(SECRET);
    fireEvent.click(screen.getByRole("button", { name: "See results" }));
    expect(screen.getByText("2/2")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(round))).toBe("2");
  });

  it("returns to the setup card by Exit or Esc", () => {
    start();
    fireEvent.click(screen.getByRole("button", { name: "Exit" }));
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
  });
});
