import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COLOURS, SHAPES, type Dimension } from "../../app/card-sort/card-sort";
import { CardSortGame, FEEDBACK_MS } from "../../app/card-sort/CardSortGame";
import { bestKey, type Settings } from "../../app/card-sort/settings";

// Math.random is pinned to 0, so after colour the rules go shape, colour, shape…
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

const settings: Settings = { cards: 36, streak: 5, deck: "clear", announce: true };

function start(overrides: Partial<Settings> = {}) {
  const round = { ...settings, ...overrides };
  localStorage.setItem("brain-dumbell:card-sort-settings", JSON.stringify(round));
  render(<CardSortGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  return round;
}

/** The key card (0–3) the card on screen goes with under `rule`. */
function keyFor(rule: Dimension) {
  const label = screen.getByRole("img", { name: /^This card: / }).getAttribute("aria-label")!;
  const [, n, colour, shape] = /^This card: (\d) (\w+) (\w+)$/.exec(label)!;
  if (rule === "number") return Number(n) - 1;
  if (rule === "colour") return COLOURS.indexOf(colour as (typeof COLOURS)[number]);
  return SHAPES.findIndex((s) => shape.startsWith(s));
}

function sort(key: number) {
  fireEvent.keyDown(window, { key: String(key + 1) });
}

describe("CardSortGame", () => {
  it("only says right or wrong, and tells you when the rule changes on Easy", () => {
    start();
    sort((keyFor("colour") + 1) % 4);
    expect(screen.getByText("Wrong")).toBeInTheDocument();
    advance(FEEDBACK_MS);
    for (let i = 0; i < 5; i++) {
      fireEvent.pointerDown(screen.getAllByRole("button", { name: /^Put it with/ })[keyFor("colour")], { button: 0 });
      expect(screen.getByText("Right")).toBeInTheDocument();
      advance(FEEDBACK_MS);
    }
    expect(screen.getByText("The rule has changed")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/1\s*rule found/);
    // Sorting by colour now is wrong: the rule is shape.
    sort(keyFor("colour"));
    expect(screen.getByText("Wrong")).toBeInTheDocument();
    advance(FEEDBACK_MS);
    sort(keyFor("shape"));
    expect(screen.getByText("Right")).toBeInTheDocument();
  });

  it("counts the rules found and the errors stuck on the old rule", () => {
    const round = start({ announce: false });
    let rule: Dimension = "colour";
    let streak = 0;
    let stuck = 0;
    for (let i = 0; i < round.cards; i++) {
      // Right after the first change, keep sorting by the old rule once.
      if (rule === "shape" && streak === 0 && stuck === 0) {
        sort(keyFor("colour"));
        stuck++;
      } else {
        sort(keyFor(rule));
        if (++streak === round.streak) {
          rule = rule === "colour" ? "shape" : "colour";
          streak = 0;
        }
      }
      expect(screen.queryByText("The rule has changed")).not.toBeInTheDocument();
      advance(FEEDBACK_MS);
    }
    expect(screen.getByText("Rules found")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(round))).toBe("7");
    expect(screen.getByText("Stuck on old rule").nextSibling).toHaveTextContent("1");
  });
});
