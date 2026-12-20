import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FoldingGame } from "../../app/paper-folding/FoldingGame";
import { bestKey } from "../../app/paper-folding/settings";
import { answerOf, GRID, makeSheet, planFor, SHEETS, type Level, type Sheet } from "../../app/paper-folding/folding";
import { seededRng } from "../../app/lib/random";

/** Starts a round with Math.random seeded, returning the sheets the game will deal. */
function start(level: Level = "medium", seed = 1): Sheet[] {
  localStorage.setItem("brain-dumbell:paper-folding-settings", JSON.stringify({ level }));
  vi.spyOn(Math, "random").mockImplementation(seededRng(seed));
  render(<FoldingGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  const rng = seededRng(seed);
  return Array.from({ length: SHEETS }, (_, i) => makeSheet(planFor(level, i), rng));
}

const cell = (key: string) => {
  const [col, row] = key.split(",").map(Number);
  return screen.getByRole("button", { name: new RegExp(`^Hole at row ${row + 1}, column ${col + 1}(:|$)`) });
};
const allCells = () => within(screen.getByRole("group", { name: "Opened sheet" })).getAllByRole("button");
const press = (key: string) => fireEvent.keyDown(window, { key });
const steps = () => screen.getAllByRole("img", { name: /^Step \d/ });

function markAll(sheet: Sheet) {
  for (const key of answerOf(sheet)) fireEvent.click(cell(key));
}

describe("FoldingGame", () => {
  it("shows each fold and the punch, then takes every hole marked", () => {
    const sheets = start();
    expect(screen.getByText(/^Sheet 1/)).toHaveTextContent("Sheet 1 of 10");
    expect(steps()).toHaveLength(sheets[0].folds.length + 1);
    expect(steps().at(-1)).toHaveAccessibleName(/punched through every layer$/);
    expect(allCells()).toHaveLength(GRID * GRID);
    expect(screen.getByRole("button", { name: "Check" })).toBeDisabled();

    markAll(sheets[0]);
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(screen.getByText(`✓ All ${answerOf(sheets[0]).size} holes`)).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/1\s*solved/);
    expect(screen.getAllByRole("button", { name: /: found$/ })).toHaveLength(answerOf(sheets[0]).size);

    press("Enter");
    expect(screen.getByText(/^Sheet 2/)).toHaveTextContent("Sheet 2 of 10");
    expect(allCells().every((b) => b.getAttribute("aria-pressed") === "false")).toBe(true);
  });

  it("toggles a mark off again", () => {
    start();
    fireEvent.click(cell("0,0"));
    expect(cell("0,0")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(cell("0,0"));
    expect(cell("0,0")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Check" })).toBeDisabled();
  });

  it("checks on Enter even while a square has focus", () => {
    const sheets = start();
    markAll(sheets[0]);
    const square = cell([...answerOf(sheets[0])][0]);
    fireEvent.keyDown(square, { key: "Enter" });
    expect(screen.getByText(`✓ All ${answerOf(sheets[0]).size} holes`)).toBeInTheDocument();
    // Other buttons keep their own Enter.
    fireEvent.keyDown(screen.getByRole("button", { name: "Exit" }), { key: "Enter" });
    expect(screen.getByText(/^Sheet 1/)).toBeInTheDocument();
  });

  it("points out wrong marks and missed holes", () => {
    const sheets = start();
    const answer = answerOf(sheets[0]);
    const [first, ...rest] = [...answer];
    const empty = allCells()
      .map((_, i) => `${i % GRID},${Math.floor(i / GRID)}`)
      .find((k) => !answer.has(k))!;
    fireEvent.click(cell(first));
    fireEvent.click(cell(empty));
    press("Enter");

    expect(screen.getByText(`Found 1 of ${answer.size} · 1 wrong`)).toBeInTheDocument();
    expect(cell(first)).toHaveAccessibleName(/: found$/);
    expect(cell(empty)).toHaveAccessibleName(/: no hole here$/);
    for (const key of rest) expect(cell(key)).toHaveAccessibleName(/: missed$/);
    expect(document.body).toHaveTextContent(/0\s*solved/);
  });

  it("follows the level's schedule of folds and punches", () => {
    const sheets = start("hard", 3);
    const folds: number[] = [];
    for (let i = 0; i < SHEETS; i++) {
      folds.push(steps().length - 1);
      const punch = steps().at(-1)!.getAttribute("aria-label")!;
      expect(punch).toMatch(i >= 6 ? /two holes are punched/ : /a hole is punched/);
      markAll(sheets[i]);
      press("Enter");
      press("Enter");
    }
    expect(folds).toEqual([2, 2, 2, 3, 3, 3, 3, 3, 3, 3]);
  });

  it("scores a full round and keeps the best", () => {
    const sheets = start("easy", 5);
    for (let i = 0; i < SHEETS; i++) {
      // Miss one hole on the last sheet.
      if (i === SHEETS - 1) fireEvent.click(cell([...answerOf(sheets[i])][0]));
      else markAll(sheets[i]);
      fireEvent.click(screen.getByRole("button", { name: "Check" }));
      fireEvent.click(screen.getByRole("button", { name: i === SHEETS - 1 ? "See results" : "Next sheet" }));
    }
    expect(screen.getByText("Sheets solved")).toBeInTheDocument();
    expect(screen.getByText("9/10")).toBeInTheDocument();
    expect(screen.getByText("New personal best")).toBeInTheDocument();
    const holes = sheets.reduce((n, s) => n + answerOf(s).size, 0);
    const found = holes - (answerOf(sheets[9]).size - 1);
    expect(screen.getByText(`${Math.round((found / holes) * 100)}%`)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(bestKey({ level: "easy" }))!)).toBe(9);
  });
});
