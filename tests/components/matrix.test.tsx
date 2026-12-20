import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MatrixGame } from "../../app/matrix/MatrixGame";
import { bestKey } from "../../app/matrix/settings";
import {
  ATTRIBUTES,
  describeCell,
  predictions,
  SHADES,
  SHAPES,
  SIZES,
  valueName,
  type Attribute,
  type Cell,
} from "../../app/matrix/matrix";

const RANGE: Record<Attribute, number> = { shape: SHAPES.length, count: 10, size: SIZES.length, shade: SHADES.length };
const valueOf = (attr: Attribute, name: string) =>
  Array.from({ length: RANGE[attr] }, (_, v) => v).find((v) => valueName(attr, v) === name)!;

/** A cell back from its label, e.g. "3 large dark grey triangles". */
function parseCell(label: string): Cell {
  const m = label.match(/^(\d) (small|medium|large) (white|light grey|dark grey|black) (\w+?)s?$/);
  if (!m) throw new Error(`Can't read "${label}"`);
  return {
    count: Number(m[1]),
    size: valueOf("size", m[2]),
    shade: valueOf("shade", m[3]),
    shape: valueOf("shape", m[4]),
  };
}

/** Works out the missing piece from the eight cells on screen, as a player would. */
function solve(): Cell {
  const shown = within(screen.getByRole("group", { name: "Puzzle" }))
    .getAllByRole("img")
    .slice(0, 8)
    .map((img) => parseCell(img.getAttribute("aria-label")!));
  const answer = {} as Cell;
  for (const attr of ATTRIBUTES) {
    const grid = [0, 1, 2].map((r) => [0, 1, 2].map((c) => shown[r * 3 + c]?.[attr] ?? 0));
    const values = [...predictions(attr, grid)];
    expect(values).toHaveLength(1);
    answer[attr] = values[0];
  }
  return answer;
}

const option = (cell: Cell) => screen.getByRole("button", { name: new RegExp(`^Option \\d: ${describeCell(cell)}$`) });
const wrongOption = (cell: Cell) =>
  screen.getAllByRole("button", { name: /^Option \d/ }).find((b) => !b.getAttribute("aria-label")!.endsWith(describeCell(cell)))!;

function start(settings: { mode: "pick" | "build"; puzzles: number } = { mode: "pick", puzzles: 12 }) {
  localStorage.setItem("brain-dumbell:matrix-settings", JSON.stringify(settings));
  render(<MatrixGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

const press = (key: string) => fireEvent.keyDown(window, { key });

/** Sets every attribute of the piece in "Build it". */
function buildPiece(cell: Cell) {
  for (const attr of ["shape", "size", "shade"] as const) {
    const label = { shape: "Shape", size: "Size", shade: "Shade" }[attr];
    fireEvent.click(screen.getByRole("button", { name: `${label}: ${valueName(attr, cell[attr])}` }));
  }
  press(String(cell.count));
}

describe("MatrixGame", () => {
  it("accepts the piece that fits every row and explains the rules", () => {
    start();
    expect(screen.getByText(/^Puzzle 1/)).toHaveTextContent("Puzzle 1 of 12");
    expect(screen.getByText("Level 1 of 6")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Option \d/ })).toHaveLength(8);

    fireEvent.click(option(solve()));
    expect(screen.getByText("✓ Right")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/1\s*solved/);
    expect(screen.getByText("The rules, along every row")).toBeInTheDocument();
    // Level 1 steps one attribute and holds the other three.
    expect(screen.getByText(/each step$/)).toBeInTheDocument();
    expect(screen.getByText(/stay the same along each row$/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /^The answer: / })).toBeInTheDocument();

    press("Enter");
    expect(screen.getByText(/^Puzzle 2/)).toHaveTextContent("Puzzle 2 of 12");
    expect(document.body).toHaveTextContent(/1\s*solved/);
  });

  it("says what was wrong with a wrong piece", () => {
    start();
    const answer = solve();
    const wrong = wrongOption(answer);
    const given = parseCell(wrong.getAttribute("aria-label")!.replace(/^Option \d: /, ""));
    fireEvent.click(wrong);

    const off = ATTRIBUTES.filter((a) => given[a] !== answer[a]).length;
    expect(screen.getByText(/^✗ Not quite: the /)).toHaveTextContent(off === 1 ? / was off$/ : / were off$/);
    expect(screen.getByRole("img", { name: `Your answer: ${describeCell(given)}` })).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/0\s*solved/);
  });

  it("picks options with the number keys", () => {
    start();
    const answer = solve();
    const n = option(answer).getAttribute("aria-label")!.match(/^Option (\d)/)![1];
    press(n);
    expect(screen.getByText("✓ Right")).toBeInTheDocument();
  });

  it("shows the answer when asked, without counting it", () => {
    start();
    fireEvent.click(screen.getByRole("button", { name: "Show me" }));
    expect(screen.getByText("Here's the answer")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next puzzle" }));
    expect(document.body).toHaveTextContent(/0\s*solved/);
  });

  it("lets you build the piece yourself", () => {
    start({ mode: "build", puzzles: 8 });
    expect(screen.queryByRole("button", { name: /^Option/ })).not.toBeInTheDocument();
    const check = screen.getByRole("button", { name: "Check" });
    expect(check).toBeDisabled();

    const answer = solve();
    buildPiece(answer);
    expect(screen.getByRole("button", { name: `Number: ${answer.count}` })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("img", { name: `Your piece: ${describeCell(answer)}` })).toBeInTheDocument();
    expect(check).toBeEnabled();

    press("Enter");
    expect(screen.getByText("✓ Right")).toBeInTheDocument();
  });

  it("checks on Enter even while a picker has focus", () => {
    start({ mode: "build", puzzles: 8 });
    const answer = solve();
    buildPiece(answer);
    fireEvent.keyDown(screen.getByRole("button", { name: `Shade: ${valueName("shade", answer.shade)}` }), { key: "Enter" });
    expect(screen.getByText("✓ Right")).toBeInTheDocument();
  });

  it("marks a built piece wrong if any one attribute is off", () => {
    start({ mode: "build", puzzles: 8 });
    const answer = solve();
    buildPiece({ ...answer, shade: (answer.shade + 1) % SHADES.length });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(screen.getByText("✗ Not quite: the shade was off")).toBeInTheDocument();
  });

  it("climbs to level 6 over a round and keeps the best score", () => {
    start({ mode: "pick", puzzles: 8 });
    const levels: number[] = [];
    for (let i = 0; i < 8; i++) {
      levels.push(Number(screen.getByText(/^Level \d of 6$/).textContent!.match(/\d/)![0]));
      fireEvent.click(option(solve()));
      fireEvent.click(screen.getByRole("button", { name: i === 7 ? "See results" : "Next puzzle" }));
    }
    expect(levels).toEqual([1, 1, 2, 3, 4, 4, 5, 6]);
    expect(screen.getByText("Puzzles solved")).toBeInTheDocument();
    expect(screen.getByText("8/8")).toBeInTheDocument();
    expect(screen.getByText("New personal best")).toBeInTheDocument();
    expect(screen.getByText("Level 6 of 6")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem", { name: /: solved$/ })).toHaveLength(8);
    expect(JSON.parse(localStorage.getItem(bestKey({ mode: "pick", puzzles: 8 }))!)).toBe(8);
  });

  it("solves every level from the cells alone, in build mode too", () => {
    start({ mode: "build", puzzles: 16 });
    for (let i = 0; i < 16; i++) {
      buildPiece(solve());
      press("Enter");
      expect(screen.getByText("✓ Right")).toBeInTheDocument();
      press("Enter");
    }
    expect(screen.getByText("16/16")).toBeInTheDocument();
  });
});
