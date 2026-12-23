import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exercises } from "../../app/exercises";

/** Just enough of the Web Audio API for Polyrhythm to start. */
class SilentAudioContext {
  currentTime = 0;
  destination = {};
  getOutputTimestamp = () => ({ contextTime: 0, performanceTime: 0 });
  close = async () => {};
  private node = () => ({
    gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
    frequency: { value: 0 },
    connect: (next: unknown) => next,
    disconnect() {},
    start() {},
    stop() {},
  });
  createGain = this.node;
  createOscillator = this.node;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("AudioContext", SilentAudioContext);
});

afterEach(() => {
  vi.useRealTimers();
});

const startButton = () => screen.queryByRole("button", { name: /^Start/ });

describe.each(exercises)("$name", ({ href, name }) => {
  it("opens on its setup card, starts, and can be left with Esc", async () => {
    const { default: Page } = await import(`../../app/${href.slice(1)}/page.tsx`);
    render(<Page />);
    expect(screen.getByRole("heading", { level: 1, name })).toBeInTheDocument();

    fireEvent.click(startButton()!);
    expect(startButton()).toBeNull();

    fireEvent.keyDown(window, { key: "Escape" });
    // Esc pauses this one, since it can be picked up again.
    if (href === "/two-snakes") fireEvent.click(screen.getByRole("button", { name: "Quit" }));
    expect(startButton()).toBeInTheDocument();
  });
});
