import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LETTER_MS } from "../../app/juggle/juggle";
import { JuggleGame } from "../../app/juggle/JuggleGame";
import { bestKey, type Settings } from "../../app/juggle/settings";

// Math.random is pinned to 0: every sum is "(1 × 2) + 1 = 3", which is right,
// and the short sets come in the order 3, 4, 5, 2.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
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

function start(settings: Settings = { span: "short", rounds: 1, sumMs: 6000 }) {
  localStorage.setItem("brain-dumbell:juggle-settings", JSON.stringify(settings));
  render(<JuggleGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return settings;
}

/** Answers each sum (true unless told otherwise) and notes each letter, up to the recall screen. */
function playSet(answer: (k: number) => "true" | "false" | "wait" = () => "true") {
  const letters: string[] = [];
  for (let k = 0; !screen.queryByText("Recall the letters in the order you saw them"); k++) {
    expect(screen.getByText("(1 × 2) + 1 = 3")).toBeInTheDocument();
    const a = answer(k);
    if (a === "wait") advance(6000);
    else fireEvent.keyDown(window, { key: a === "true" ? "ArrowLeft" : "ArrowRight" });
    letters.push(screen.getByRole("status").textContent!.replace("Remember", ""));
    advance(LETTER_MS);
  }
  return letters;
}

function recall(letters: string[]) {
  for (const l of letters) fireEvent.keyDown(window, { key: l.toLowerCase() });
  fireEvent.keyDown(window, { key: "Enter" });
}

describe("JuggleGame", () => {
  it("alternates sums and letters, then asks for the letters in order", () => {
    start();
    const letters = playSet();
    expect(letters).toHaveLength(3);
    expect(new Set(letters).size).toBe(3);
    fireEvent.click(screen.getByRole("button", { name: letters[0] }));
    fireEvent.keyDown(window, { key: " " }); // a blank
    fireEvent.keyDown(window, { key: "Backspace" });
    fireEvent.keyDown(window, { key: letters[1].toLowerCase() });
    fireEvent.click(screen.getByRole("button", { name: "Blank" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByText("2 of 3 letters in the right place")).toBeInTheDocument();
    expect(screen.getByText("Sums this set: 3 of 3 right")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Enter" });
    expect(document.body).toHaveTextContent(/Set 2\s*of 4/);
  });

  it("counts a sum left too long as wrong", () => {
    start();
    playSet((k) => (k === 0 ? "wait" : k === 1 ? "false" : "true"));
    recall([]);
    expect(screen.getByText("Sums this set: 1 of 3 right")).toBeInTheDocument();
  });

  it("scores letters in place across the sets and keeps the best", () => {
    const round = start();
    for (let set = 0; set < 4; set++) {
      const letters = playSet();
      recall(set === 0 ? [letters[1], letters[0], letters[2]] : letters);
      fireEvent.keyDown(window, { key: "Enter" });
    }
    expect(screen.getByText("Letters recalled")).toBeInTheDocument();
    expect(screen.getByText("12/14")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(round))).toBe("12");
  });

  it("keeps no best when too many sums were wrong", () => {
    const round = start();
    for (let set = 0; set < 4; set++) {
      recall(playSet(() => "false"));
      fireEvent.keyDown(window, { key: "Enter" });
    }
    expect(screen.getByText(/isn't kept as a best/)).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(round))).toBeNull();
  });
});
