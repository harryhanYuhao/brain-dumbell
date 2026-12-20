import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpotTheChangeGame } from "../../app/spot-the-change/SpotTheChangeGame";
import { bestKey } from "../../app/spot-the-change/settings";
import { BLANK_MS, changeSchedule, IMAGE_MS, makeScene, MAX_MS, type Scene } from "../../app/spot-the-change/spot-the-change";
import { seededRng } from "../../app/lib/random";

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

type Setup = { mode: "flicker" | "mudsplash"; objects: number; scenes: number };

/** Starts with Math.random seeded, returning the scenes the game will show. */
function start(setup: Setup = { mode: "flicker", objects: 12, scenes: 8 }, seed = 4): Scene[] {
  localStorage.setItem("brain-dumbell:spot-the-change-settings", JSON.stringify(setup));
  vi.spyOn(Math, "random").mockImplementation(seededRng(seed));
  render(<SpotTheChangeGame />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  const rng = seededRng(seed);
  return changeSchedule(setup.scenes, rng).map((change) => makeScene(setup.objects, change, rng));
}

const field = () => screen.getByRole("img", { name: "Flickering scene" });
/** How many things are on screen right now (none during a blank). */
const thingsShown = () => field().querySelector('g[stroke="var(--foreground)"]')?.children.length ?? 0;
const splashesShown = () => field().querySelectorAll("ellipse").length;
const tapChange = () => fireEvent.pointerDown(field().querySelector("[data-change]")!, { button: 0 });

/** Steps to the start of the first image: three frames to sync, then the first frame. */
function toFirstImage() {
  for (let i = 0; i < 20 && thingsShown() === 0; i++) advance(16);
}

describe("SpotTheChangeGame", () => {
  it("flickers between the two scenes with a blank in between", () => {
    const scenes = start({ mode: "flicker", objects: 12, scenes: 8 });
    toFirstImage();
    expect(thingsShown()).toBe(scenes[0].before.length);
    advance(IMAGE_MS);
    expect(thingsShown()).toBe(0);
    advance(BLANK_MS);
    expect(thingsShown()).toBe(scenes[0].after.length);
    advance(IMAGE_MS);
    expect(thingsShown()).toBe(0);
    advance(BLANK_MS);
    expect(thingsShown()).toBe(scenes[0].before.length);
  });

  it("swaps under mudsplashes instead of a blank in mudsplash mode", () => {
    const scenes = start({ mode: "mudsplash", objects: 12, scenes: 8 });
    toFirstImage();
    expect(splashesShown()).toBe(0);
    advance(IMAGE_MS);
    expect(thingsShown()).toBe(scenes[0].after.length);
    expect(splashesShown()).toBe(scenes[0].splashes[0].length);
    advance(BLANK_MS);
    expect(splashesShown()).toBe(0);
    advance(IMAGE_MS);
    expect(splashesShown()).toBe(scenes[0].splashes[1].length);
  });

  it("times how long the change took to find", () => {
    start();
    toFirstImage();
    advance(2000);
    tapChange();
    expect(screen.getByText(/^✓ Found in 2\.0s/)).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/1\s*found/);
    expect(screen.getByText("Before")).toBeInTheDocument();
  });

  it("counts taps that miss, and shows the change when time runs out", () => {
    start();
    toFirstImage();
    fireEvent.pointerDown(field(), { button: 0 });
    fireEvent.pointerDown(field(), { button: 0 });
    advance(MAX_MS + 1000);
    expect(screen.getByText("Here it is")).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/0\s*found/);
  });

  it("scores the middle time over a round, counting misses as the full time", () => {
    const scenes = start({ mode: "flicker", objects: 18, scenes: 8 });
    scenes.forEach((_, i) => {
      toFirstImage();
      if (i < 3) fireEvent.click(screen.getByRole("button", { name: "Show me" }));
      else {
        advance(1000 + i * 500);
        tapChange();
      }
      fireEvent.keyDown(window, { key: "Enter" });
    });
    // Found in 2.5, 3.0, 3.5, 4.0, 4.5 s; the three shown count as 30 s. Middle of eight: (4.0 + 4.5) / 2.
    expect(screen.getByText("Time to spot")).toBeInTheDocument();
    expect(screen.getByText("4.3s")).toBeInTheDocument();
    expect(screen.getByText("5/8")).toBeInTheDocument();
    expect(screen.getByText("By kind of change")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(bestKey({ mode: "flicker", objects: 18, scenes: 8 }))!)).toBe(4300);
  });
});
