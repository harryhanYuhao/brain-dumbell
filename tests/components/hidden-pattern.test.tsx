import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BLOCK_START_MS, bestKey, GAP_MS, HiddenPatternGame } from "../../app/hidden-pattern/HiddenPatternGame";
import { BLOCK_TRIALS, KEYS } from "../../app/hidden-pattern/hidden-pattern";

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
  });
});

afterEach(() => {
  vi.useRealTimers();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** Presses a key now on the (fake) clock the game measures with. */
function press(key: string) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true });
  Object.defineProperty(event, "timeStamp", { value: performance.now() });
  act(() => {
    window.dispatchEvent(event);
  });
}

/** The key of the lit lamp, if any. */
const litKey = () => {
  const lamp = screen.queryByRole("button", { name: /, lit$/ });
  return lamp ? lamp.getAttribute("aria-label")!.match(/^Lamp (\w)/)![1].toLowerCase() : null;
};

function start(blocks = 6) {
  localStorage.setItem("brain-dumbell:hidden-pattern-settings", JSON.stringify({ blocks }));
  render(<HiddenPatternGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

/** Waits for the lamp, then answers it exactly `rt` ms after it lit. Returns the lamp's key. */
function respond(rt: number, wait = GAP_MS) {
  advance(wait);
  for (let i = 0; i < 200 && !litKey(); i++) advance(1);
  const key = litKey();
  expect(key).not.toBeNull();
  advance(rt);
  press(key!);
  return key!;
}

describe("HiddenPatternGame", () => {
  it("lights one lamp at a time and moves on when its key is pressed", () => {
    start();
    expect(screen.getByText(/^Block 1/)).toHaveTextContent("Block 1 of 6");
    expect(litKey()).toBeNull();
    advance(BLOCK_START_MS + 100);
    const first = litKey();
    expect(KEYS).toContain(first);

    // A wrong key leaves the lamp lit.
    press(KEYS.find((k) => k !== first)!);
    expect(litKey()).toBe(first);
    press(first!);
    expect(litKey()).toBeNull();
    expect(document.body).toHaveTextContent(/1\s*of 48/);
    advance(GAP_MS + 100);
    expect(litKey()).not.toBeNull();
  });

  it("ignores keys while no lamp is lit", () => {
    start();
    advance(BLOCK_START_MS + 100);
    press(litKey()!);
    press("d");
    press("k");
    expect(document.body).toHaveTextContent(/1\s*of 48/);
  });

  it("measures the slow-down when the loop switches, then asks you to recall it", () => {
    start(6);
    const keys: string[] = [];
    for (let block = 0; block < 6; block++) {
      for (let i = 0; i < BLOCK_TRIALS; i++) {
        // Quick on the practised loop, slower on the new one (block 5).
        const key = respond(block === 4 ? 420 : 320, i === 0 ? BLOCK_START_MS : GAP_MS);
        if (block === 0) keys.push(key);
      }
      if (block < 5) {
        expect(screen.getByText(`Block ${block + 1} of 6 done`)).toBeInTheDocument();
        expect(screen.getByText(`${block === 4 ? 420 : 320} ms`)).toBeInTheDocument();
        press(" ");
      }
    }

    expect(screen.getByText("One last thing")).toBeInTheDocument();
    for (const key of keys.slice(0, 12)) press(key);

    expect(screen.getByText("Learning effect")).toBeInTheDocument();
    expect(screen.getByText("+100 ms")).toBeInTheDocument();
    expect(screen.getByText("New personal best")).toBeInTheDocument();
    expect(screen.getByText("10/10")).toBeInTheDocument();
    expect(screen.getByLabelText(/^The loop: /)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Block 5 (new loop): 420 ms" })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(bestKey({ blocks: 6 }))!)).toBe(100);
    // Six blocks of 48 trials is close to the default 5 s of CPU, and this is a
    // clock the game measures rather than a test that can be hurried, so give
    // it room on a busy machine rather than letting the suite flake.
  }, 20000);

  it("counts slips on the break screen", () => {
    start();
    for (let i = 0; i < BLOCK_TRIALS; i++) {
      advance((i === 0 ? BLOCK_START_MS : GAP_MS) + 100);
      const key = litKey()!;
      if (i === 10) press(KEYS.find((k) => k !== key)!);
      advance(300);
      press(key);
    }
    expect(screen.getByText(/1 slip$/)).toBeInTheDocument();
  });
});
