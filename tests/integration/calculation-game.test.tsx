import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CalculationGame } from "../../app/calculation/CalculationGame";
import {
  DEFAULT_SETTINGS,
  formatValue,
  generateProblem,
  seededRng,
  settingsKey,
  type Settings,
} from "../../app/calculation/problems";

const SEED = 2024;
const bestKey = (settings: Settings) =>
  `brain-dumbell:calculation-best:${settingsKey(settings)}`;

let now = 0;

beforeEach(() => {
  now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
  // The game draws from Math.random; replay the same stream in the test so the
  // problem on screen can be reconstructed exactly.
  const rng = seededRng(SEED);
  vi.spyOn(Math, "random").mockImplementation(rng);
});

afterEach(() => {
  vi.useRealTimers();
});

function startRound() {
  fireEvent.click(screen.getByRole("button", { name: /^start/i }));
}

function answer(value: string) {
  const input = screen.getByLabelText("Your answer");
  fireEvent.change(input, { target: { value } });
  fireEvent.submit(input.closest("form")!);
}

function finishRound(seconds = DEFAULT_SETTINGS.durationSec) {
  now += seconds * 1000;
  act(() => {
    vi.advanceTimersByTime(seconds * 1000 + 100);
  });
}

describe("CalculationGame", () => {
  it("shows a generated problem and counts correct answers", () => {
    render(<CalculationGame />);
    const expected = generateProblem(DEFAULT_SETTINGS, seededRng(SEED));

    startRound();

    expect(document.body).toHaveTextContent(/0\s*correct/);
    expect(screen.getByLabelText("Your answer")).toBeInTheDocument();

    answer(formatValue(expected.answer, "integer"));

    expect(document.body).toHaveTextContent(/1\s*correct/);
  });

  it("records a personal best when the round ends", () => {
    render(<CalculationGame />);
    const expected = generateProblem(DEFAULT_SETTINGS, seededRng(SEED));

    startRound();
    answer(formatValue(expected.answer, "integer"));
    finishRound();

    expect(screen.getByText(/correct answers/i)).toBeInTheDocument();
    expect(screen.getByText(/new personal best/i)).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(DEFAULT_SETTINGS))).toBe("1");
  });

  it("keeps an older, better score and lists mistakes", () => {
    localStorage.setItem(bestKey(DEFAULT_SETTINGS), "5");
    render(<CalculationGame />);

    startRound();
    answer("999999");
    finishRound();

    expect(screen.getByText(/personal best: 5/i)).toBeInTheDocument();
    expect(screen.getByText("999999")).toBeInTheDocument();
    expect(screen.getByText("Attempted")).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(DEFAULT_SETTINGS))).toBe("5");
  });

  it("rejects unreadable answers without counting an attempt", () => {
    render(<CalculationGame />);
    startRound();

    answer("1/0");

    expect(screen.getByText(/couldn't read that answer/i)).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/0\s*correct/);
  });

  it("ends the round when the clock runs out", () => {
    render(<CalculationGame />);
    startRound();
    finishRound();

    expect(screen.getByText(/correct answers/i)).toBeInTheDocument();
    expect(screen.getByText("Attempted")).toBeInTheDocument();
    expect(screen.getByText("Accuracy")).toBeInTheDocument();
  });

  it("can quit a round and change settings", () => {
    render(<CalculationGame />);
    startRound();

    fireEvent.click(screen.getByRole("button", { name: /quit round/i }));

    expect(screen.getByRole("button", { name: /^start/i })).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(DEFAULT_SETTINGS))).toBeNull();
  });

  it("accepts a fraction answer in fraction mode", () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, numberType: "fraction", allowNegative: true };
    localStorage.setItem("brain-dumbell:calculation-settings", JSON.stringify(settings));
    const expected = generateProblem(settings, seededRng(SEED));
    render(<CalculationGame />);

    startRound();
    expect(screen.getByText(/type a fraction like/i)).toBeInTheDocument();
    answer(formatValue(expected.answer, "fraction"));

    expect(document.body).toHaveTextContent(/1\s*correct/);
  });

  it("filters characters that are not part of a number", () => {
    render(<CalculationGame />);
    startRound();

    const input = screen.getByLabelText("Your answer") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "1a2b/3" } });
    expect(input.value).toBe("12/3");
  });
});
