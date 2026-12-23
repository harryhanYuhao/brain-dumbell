import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StroopGame } from "../../app/stroop/StroopGame";
import { COLORS } from "../../app/stroop/settings";

const SETTINGS_KEY = "brain-dumbell:stroop-settings";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("StroopGame", () => {
  it("explains the classic rule", () => {
    render(<StroopGame />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(document.body).toHaveTextContent(/the ink, not the word/i);
    expect(screen.queryByText(/cue: ink/i)).not.toBeInTheDocument();
  });

  it("explains the cue in switch mode", () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ mode: "switch" }));
    render(<StroopGame />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));

    // Regression: the example always claimed the answer was the ink, which is
    // wrong when a cue can ask for the word.
    expect(screen.getByText(/cue: ink/i)).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/the cue decides/i);
    expect(document.body).toHaveTextContent(/ink.*blue.*word.*red/i);
  });

  it("works out the switch cost from a single repeat and a single switch", () => {
    vi.useFakeTimers();
    localStorage.setItem("brain-dumbell:countdown", '"off"');
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ mode: "switch" }));
    render(<StroopGame />);
    fireEvent.click(screen.getByRole("button", { name: /^Start/ }));

    /** Answers the word on screen, rightly or wrongly. */
    function answer(right: boolean) {
      const word = screen.getByText(/^(RED|BLUE|GREEN|YELLOW)$/);
      const wanted = rule() === "WORD" ? word.textContent!.toLowerCase() : /--stroop-(\w+)/.exec(word.style.color)![1];
      const index = COLORS.findIndex((color) => color.id === wanted);
      fireEvent.keyDown(window, { key: String(((index + (right ? 0 : 1)) % 4) + 1) });
    }
    const rule = () => screen.getByText(/^(INK|WORD)$/).textContent;

    // Wrong until the rule repeats, then wrong again until it changes.
    // Regression: the first right answer was always left out, even when it
    // wasn't the first word.
    for (const wanted of ["repeat", "switch"]) {
      for (let last: string | null = null, done = false; !done; ) {
        const now = rule();
        done = last !== null && (now === last) === (wanted === "repeat");
        last = now;
        answer(done);
      }
    }
    expect(document.body).toHaveTextContent("2 correct");
    act(() => {
      vi.advanceTimersByTime(31_000);
    });
    expect(screen.getByText(/^Switch cost: [+-]\d+ ms$/)).toBeInTheDocument();
  });
});
