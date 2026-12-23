import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CalculationGame } from "../../app/calculation/CalculationGame";
import { DEFAULT_SETTINGS, type Settings } from "../../app/calculation/problems";

function start(settings: Partial<Settings> = {}) {
  localStorage.setItem(
    "brain-dumbell:calculation-settings",
    JSON.stringify({ ...DEFAULT_SETTINGS, ops: ["+"], ...settings }),
  );
  render(<CalculationGame />);
  fireEvent.click(screen.getByRole("button", { name: /^Start/ }));
}

const input = () => screen.getByLabelText<HTMLInputElement>("Your answer");

function type(value: string) {
  fireEvent.change(input(), { target: { value } });
}

function submit() {
  fireEvent.submit(input().closest("form")!);
}

/** The sum on screen, worked out. */
function sum() {
  const numbers = input().closest("form")!.querySelector("p")!.textContent!.match(/[\d.]+/g)!;
  return numbers.reduce((total, n) => total + Number(n), 0);
}

describe("CalculationGame", () => {
  it("counts right answers", () => {
    start();
    type(String(sum()));
    submit();
    expect(document.body).toHaveTextContent("1 correct");
    type(String(sum() + 1));
    submit();
    expect(document.body).toHaveTextContent("1 correct");
  });

  it("accepts a decimal comma", () => {
    start({ numberType: "decimal" });
    type(sum().toFixed(1).replace(".", ","));
    expect(input().value).toMatch(/^\d+\.\d$/);
    submit();
    expect(document.body).toHaveTextContent("1 correct");
  });

  it("ignores commas in whole numbers, where they can only group thousands", () => {
    start();
    type("1,024");
    expect(input()).toHaveValue("1024");
  });

  it("quits with Esc, even while typing", () => {
    start();
    fireEvent.keyDown(input(), { key: "Escape" });
    expect(screen.getByRole("button", { name: /^Start/ })).toBeInTheDocument();
  });
});
