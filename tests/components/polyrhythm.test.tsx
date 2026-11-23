import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PolyrhythmGame } from "../../app/polyrhythm/PolyrhythmGame";

class FakeNode {
  gain = {
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
  frequency = { value: 0 };
  connect = (destination: unknown) => destination;
  disconnect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

class FakeAudioContext {
  static created = 0;
  static closed = 0;
  static live = 0;
  static cap = 6;

  currentTime = 0;
  baseLatency = 0.01;
  outputLatency = 0.02;
  destination = new FakeNode();

  constructor() {
    FakeAudioContext.created++;
    FakeAudioContext.live++;
    if (FakeAudioContext.live > FakeAudioContext.cap) {
      throw new Error("too many AudioContexts");
    }
  }

  createGain() {
    return new FakeNode();
  }

  createOscillator() {
    return new FakeNode();
  }

  close() {
    FakeAudioContext.live--;
    FakeAudioContext.closed++;
    return Promise.resolve();
  }
}

beforeEach(() => {
  FakeAudioContext.created = 0;
  FakeAudioContext.closed = 0;
  FakeAudioContext.live = 0;
  vi.useFakeTimers();
  vi.stubGlobal("AudioContext", FakeAudioContext);
});

describe("PolyrhythmGame", () => {
  it("starts a round and shows the count-in", () => {
    render(<PolyrhythmGame />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(document.body).toHaveTextContent(/count-in/i);
  });

  it("closes each audio context, so repeated rounds keep working", () => {
    render(<PolyrhythmGame />);
    for (let round = 0; round < 8; round++) {
      fireEvent.click(screen.getByRole("button", { name: "Start" }));
      expect(FakeAudioContext.live).toBe(1);
      fireEvent.click(screen.getByRole("button", { name: "Exit" }));
      expect(FakeAudioContext.live).toBe(0);
    }
    // Regression: the context used to be dropped without close(), so the
    // browser's per-page cap (~6) eventually made Start throw and do nothing.
    expect(FakeAudioContext.created).toBe(8);
    expect(FakeAudioContext.closed).toBe(8);
  });

  it("closes the audio context when unmounted mid-round", () => {
    const { unmount } = render(<PolyrhythmGame />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(FakeAudioContext.live).toBe(1);

    unmount();

    expect(FakeAudioContext.closed).toBe(1);
    expect(FakeAudioContext.live).toBe(0);
  });
});
