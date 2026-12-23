import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RotationGame } from "../../app/rotation/RotationGame";

function start() {
  render(<RotationGame />);
  fireEvent.click(screen.getByRole("button", { name: /^Start/ }));
}

/** "same" or "mirror": both shapes list their squares as they were before the turn. */
function answer() {
  const [left, right] = [...document.querySelectorAll("svg")].map((svg) =>
    [...svg.querySelectorAll("rect")]
      .map((square) => `${square.getAttribute("x")},${square.getAttribute("y")}`)
      .join(";"),
  );
  return left === right ? "same" : "mirror";
}

describe("RotationGame", () => {
  it.each([
    ["the arrow keys", { same: "ArrowLeft", mirror: "ArrowRight" }],
    ["F and J", { same: "f", mirror: "j" }],
    ["F and J with Caps Lock on", { same: "F", mirror: "J" }],
  ])("takes answers from %s", (_, keys) => {
    start();
    for (let i = 0; i < 6; i++) fireEvent.keyDown(window, { key: keys[answer()] });
    expect(document.body).toHaveTextContent("6 correct");
  });

  it("counts nothing for a wrong answer", () => {
    start();
    fireEvent.keyDown(window, { key: answer() === "same" ? "j" : "f" });
    expect(document.body).toHaveTextContent("0 correct");
  });
});
