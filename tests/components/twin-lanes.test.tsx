import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TwinLanesGame } from "../../app/twin-lanes/TwinLanesGame";

function start() {
  render(<TwinLanesGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

const press = (code: string, init = {}) => fireEvent.keyDown(window, { code, key: code, ...init });

describe("TwinLanesGame", () => {
  it("steers with A, D and the arrow keys, but leaves browser shortcuts alone", () => {
    start();
    // fireEvent returns false when a handler keeps the key for itself.
    for (const code of ["KeyA", "KeyD", "ArrowLeft", "ArrowRight"]) {
      expect(press(code)).toBe(false);
      expect(press(code, { ctrlKey: true })).toBe(true);
      expect(press(code, { metaKey: true })).toBe(true);
      expect(press(code, { altKey: true })).toBe(true);
    }
  });
});
