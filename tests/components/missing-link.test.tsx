import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LINKS } from "../../app/missing-link/links";
import { MissingLinkGame } from "../../app/missing-link/MissingLinkGame";
import { bestKey, type Settings } from "../../app/missing-link/settings";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance", "Date"] });
});

afterEach(() => {
  vi.useRealTimers();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function start(settings: Settings = { seconds: 30, count: 8 }) {
  localStorage.setItem("brain-dumbell:missing-link-settings", JSON.stringify(settings));
  render(<MissingLinkGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return settings;
}

/** The answer to the puzzle on screen, looked up by its clue words. */
function answer() {
  const cues = within(screen.getByRole("list", { name: "Clue words" }))
    .getAllByRole("listitem")
    .map((li) => li.textContent);
  return LINKS.find((l) => l.cues.join() === cues.join())!.answer;
}

const box = () => screen.getByRole("textbox", { name: "The word that goes with all three" });

describe("MissingLinkGame", () => {
  it("accepts the link the moment it's typed, and shows how it joins each word", () => {
    start();
    expect(box()).toHaveFocus();
    const word = answer();
    fireEvent.change(box(), { target: { value: "zzzz" } });
    fireEvent.submit(box().closest("form")!);
    expect(screen.getByText("Not that one — keep thinking")).toBeInTheDocument();
    advance(4_000);
    fireEvent.change(box(), { target: { value: ` ${word.toUpperCase()}` } });
    expect(screen.getByText("Got it in 4.0 s")).toBeInTheDocument();
    expect(screen.getAllByText(word).length).toBeGreaterThan(0);
    expect(document.body).toHaveTextContent(/1\s*found/);
  });

  it("doesn't let the Enter that follows typing the answer skip the reveal", () => {
    start();
    fireEvent.change(box(), { target: { value: answer() } });
    advance(150);
    fireEvent.keyDown(window, { key: "Enter" });
    expect(screen.getByText(/^Got it in/)).toBeInTheDocument();
    advance(600);
    fireEvent.keyDown(window, { key: "Enter", repeat: true }); // still held down
    expect(screen.getByText(/^Got it in/)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Enter" });
    expect(document.body).toHaveTextContent(/Puzzle 2\s*of 8/);
  });

  it("reveals the answer when time runs out or you pass", () => {
    start();
    const first = answer();
    advance(30_100);
    expect(screen.getByText("Time's up")).toBeInTheDocument();
    expect(screen.getAllByText(first).length).toBeGreaterThan(0);
    fireEvent.keyDown(window, { key: "Enter" });
    expect(document.body).toHaveTextContent(/Puzzle 2\s*of 8/);
    fireEvent.click(screen.getByRole("button", { name: "Pass" }));
    expect(screen.getByText("Passed")).toBeInTheDocument();
  });

  it("counts the links found at the end and keeps the best", () => {
    const round = start();
    for (let i = 0; i < 8; i++) {
      if (i < 3) fireEvent.change(box(), { target: { value: answer() } });
      else fireEvent.click(screen.getByRole("button", { name: "Pass" }));
      fireEvent.click(screen.getByRole("button", { name: i < 7 ? "Next puzzle" : "See results" }));
    }
    expect(screen.getByText("Links found")).toBeInTheDocument();
    expect(screen.getByText("3/8")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(round))).toBe("3");
  });

  it("deals new puzzles on the next run", () => {
    start();
    const seen = new Set<string>();
    for (let i = 0; i < 8; i++) {
      seen.add(answer());
      fireEvent.click(screen.getByRole("button", { name: "Pass" }));
      fireEvent.keyDown(window, { key: "Enter" });
    }
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(seen.has(answer())).toBe(false);
  });
});
