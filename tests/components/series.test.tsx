import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { seededRng } from "../../app/lib/random";
import { makePuzzle, SeriesGame } from "../../app/series/SeriesGame";
import { SEQUENCE_KINDS } from "../../app/series/settings";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("makePuzzle", () => {
  it.each(SEQUENCE_KINDS)("always moves in a %s series", (kind) => {
    vi.spyOn(Math, "random").mockImplementation(seededRng(1));
    for (let i = 0; i < 2000; i++) {
      const { terms, rule } = makePuzzle(kind, null);
      // Regression: "Double, then −1" could start from 1 and stay there.
      expect(new Set(terms).size, `${terms.join(", ")} (${rule})`).toBeGreaterThan(1);
    }
  });
});

describe("SeriesGame", () => {
  it("keeps the feedback up until Enter is pressed again, not just held", () => {
    render(<SeriesGame />);
    fireEvent.click(screen.getByRole("button", { name: /^Start/ }));

    const input = screen.getByLabelText("Next number");
    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.submit(input.closest("form")!);
    expect(screen.getByText(/^The answer was/)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Enter", repeat: true });
    expect(screen.getByText(/^The answer was/)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Enter" });
    expect(document.body).toHaveTextContent("Question 2 / 10");
  });
});
