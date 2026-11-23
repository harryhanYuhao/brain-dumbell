import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PairsGame } from "../../app/pairs/PairsGame";

describe("PairsGame", () => {
  it("flips cards with the keyboard", () => {
    render(<PairsGame />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    fireEvent.keyDown(screen.getByRole("button", { name: "Card 1" }), { key: "Enter" });

    // Regression: cards only reacted to pointerdown, so keyboard users could
    // not play at all.
    expect(screen.queryByRole("button", { name: "Card 1" })).not.toBeInTheDocument();
  });

  it("flips cards with a pointer", () => {
    render(<PairsGame />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    fireEvent.pointerDown(screen.getByRole("button", { name: "Card 2" }), { button: 0 });

    expect(screen.queryByRole("button", { name: "Card 2" })).not.toBeInTheDocument();
  });
});
