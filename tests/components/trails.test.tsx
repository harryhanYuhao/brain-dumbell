import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TrailsGame } from "../../app/trails/TrailsGame";

function startRound() {
  render(<TrailsGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

const tap = (name: string) =>
  fireEvent.pointerDown(screen.getByRole("button", { name }), { button: 0 });

describe("TrailsGame", () => {
  it("counts one mistake per wrong circle, not per tap", () => {
    startRound();
    tap("5"); // out of order: a mistake
    tap("5"); // the same circle again during the same flash
    for (let n = 1; n <= 16; n++) tap(String(n));

    expect(screen.getByText("Wrong taps").nextElementSibling).toHaveTextContent("1");
  });

  it("finishes Part A when the numbers are tapped in order", () => {
    startRound();
    for (let n = 1; n <= 16; n++) tap(String(n));

    expect(screen.getByText(/your time/i)).toBeInTheDocument();
    expect(screen.getByText("Wrong taps").nextElementSibling).toHaveTextContent("0");
  });
});
