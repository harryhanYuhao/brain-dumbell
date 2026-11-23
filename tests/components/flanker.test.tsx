import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FlankerGame } from "../../app/flanker/FlankerGame";

beforeEach(() => {
  // Every trial has the same shape: target left, arrows agreeing.
  vi.spyOn(Math, "random").mockReturnValue(0.1);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function startRound() {
  render(<FlankerGame />);
  fireEvent.click(screen.getByRole("button", { name: /^start/i }));
}

describe("FlankerGame", () => {
  it("accepts an uppercase F or J", () => {
    startRound();

    fireEvent.keyDown(document.body, { key: "F" });

    // Regression: Shift+F / Caps Lock produced "F" and was ignored.
    expect(document.body).toHaveTextContent(/1\s*correct/);
  });

  it("ignores letter shortcuts with a modifier held", () => {
    startRound();

    fireEvent.keyDown(document.body, { key: "f", ctrlKey: true });
    fireEvent.keyDown(document.body, { key: "j", metaKey: true });

    expect(document.body).toHaveTextContent(/0\s*correct/);
  });

  it("answers lowercase keys and arrow keys", () => {
    startRound();

    fireEvent.keyDown(document.body, { key: "f" });
    expect(document.body).toHaveTextContent(/1\s*correct/);

    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    expect(document.body).toHaveTextContent(/2\s*correct/);
  });
});
