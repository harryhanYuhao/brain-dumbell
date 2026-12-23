import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countdownStore } from "../../app/components/Countdown";
import { ShoppingListGame } from "../../app/shopping-list/ShoppingListGame";
import { bestKey, type Settings } from "../../app/shopping-list/settings";

const SHORT: Settings = { items: 4, wordMs: 700 };

beforeEach(() => {
  vi.useFakeTimers();
  // The bank is drawn from Math.random: pinning it makes a failure reproducible.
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

function start(settings: Settings = SHORT) {
  localStorage.setItem("brain-dumbell:shopping-list-settings", JSON.stringify(settings));
  render(<ShoppingListGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

/** Reads the word on screen, then lets the next one come up, for the whole list. */
function study(settings: Settings = SHORT) {
  const shown: string[] = [];
  for (let i = 0; i < settings.items; i++) {
    shown.push(screen.getByRole("status").textContent ?? "");
    advance(settings.wordMs);
  }
  return shown;
}

/** Every word on offer in the recall grid. */
function options() {
  return screen
    .getAllByRole("button")
    .filter((button) => button.hasAttribute("aria-pressed"))
    .map((button) => button.textContent ?? "");
}

describe("ShoppingListGame", () => {
  it("scores a full recall and stores the best for the setup", () => {
    start();
    const words = study();
    expect(words).toHaveLength(SHORT.items);
    expect(words.every((word) => word.length > 0)).toBe(true);

    // The study words have gone and the grid has arrived, targets and lures together.
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(options()).toHaveLength(SHORT.items * 2);

    for (const word of words.slice(0, -1)) {
      fireEvent.click(screen.getByRole("button", { name: word }));
    }
    expect(screen.getByText("3 of 4 chosen")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Done" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: words[3] }));
    expect(screen.getByText("4 of 4 chosen")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Done" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByText("Items recalled")).toBeInTheDocument();
    expect(screen.getByText("4/4")).toBeInTheDocument();
    expect(screen.getByText("New personal best")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(SHORT))).toBe("4");
  });

  it("keeps the results up when Esc cancels the countdown to another try", () => {
    start();
    for (const word of study()) fireEvent.click(screen.getByRole("button", { name: word }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    act(() => countdownStore.save("normal"));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByText("Get ready")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByText("Items recalled")).toBeInTheDocument();
  });

  it("counts a lure as a false pick and costs a recalled word", () => {
    start();
    const words = study();
    const lures = options().filter((option) => !words.includes(option));
    expect(lures).toHaveLength(SHORT.items);

    for (const word of words.slice(0, 3)) {
      fireEvent.click(screen.getByRole("button", { name: word }));
    }
    fireEvent.click(screen.getByRole("button", { name: lures[0] }));
    expect(screen.getByText("4 of 4 chosen")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByText("Items recalled")).toBeInTheDocument();
    expect(screen.getByText("3/4")).toBeInTheDocument();
    // One word missed and one lure taken, both showing as 1 in the stats.
    expect(screen.getByText("Missed")).toBeInTheDocument();
    expect(screen.getByText("False picks")).toBeInTheDocument();
    expect(screen.getAllByText("1")).toHaveLength(2);
    expect(localStorage.getItem(bestKey(SHORT))).toBe("3");
  });
});
