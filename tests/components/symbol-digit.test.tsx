import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SymbolDigitGame } from "../../app/symbol-digit/SymbolDigitGame";
import type { Settings } from "../../app/symbol-digit/settings";

function start(settings: Settings = { durationSec: 60, key: "shuffled" }) {
  localStorage.setItem("brain-dumbell:symbol-digit-settings", JSON.stringify(settings));
  render(<SymbolDigitGame />);
  fireEvent.click(screen.getByRole("button", { name: /^Start/ }));
}

const drawing = (within: Element) => within.querySelector("path")!.getAttribute("d");

/** The digit the key gives for the big symbol. */
function answer() {
  const [current] = [...document.querySelectorAll("svg")].filter((svg) => !svg.closest("button"));
  return screen
    .getAllByRole("button", { name: /^[1-9]$/ })
    .find((pair) => drawing(pair) === drawing(current))!.textContent!;
}

describe("SymbolDigitGame", () => {
  it("counts the symbols matched with the number keys", () => {
    start();
    for (let i = 0; i < 3; i++) fireEvent.keyDown(window, { key: answer() });
    expect(document.body).toHaveTextContent("3 correct");
  });

  it("doesn't take switching browser tabs for an answer", () => {
    start();
    fireEvent.keyDown(window, { key: answer(), ctrlKey: true });
    fireEvent.keyDown(window, { key: answer(), metaKey: true });
    expect(document.body).toHaveTextContent("0 correct");
    fireEvent.keyDown(window, { key: answer() });
    expect(document.body).toHaveTextContent("1 correct");
  });
});
