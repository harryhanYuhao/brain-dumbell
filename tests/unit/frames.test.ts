import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playFrames } from "../../app/lib/frames";

// Fake animation frames fire every 16 ms, stamped with performance.now().
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("playFrames", () => {
  it("shows each step for its duration, rounded to whole frames", () => {
    const log: string[] = [];
    const onDone = vi.fn();
    playFrames(
      [
        { ms: 50, show: () => log.push("a") },
        { ms: 100, show: () => log.push("b") },
      ],
      onDone,
    );

    // Three frames measure the refresh rate first.
    vi.advanceTimersByTime(48);
    expect(log).toEqual([]);
    vi.advanceTimersByTime(16);
    expect(log).toEqual(["a"]);
    vi.advanceTimersByTime(500);
    expect(log).toEqual(["a", "b"]);

    expect(onDone).toHaveBeenCalledTimes(1);
    const [a, b, end] = onDone.mock.calls[0][0] as number[];
    expect(b - a).toBe(48); // 50 ms is nearest three 16 ms frames
    expect(end - b).toBe(96); // 100 ms is nearest six
  });

  it("passes each step the time of the frame it went up on", () => {
    const times: number[] = [];
    const onDone = vi.fn();
    playFrames([{ ms: 32, show: (now) => times.push(now) }, { ms: 32, show: (now) => times.push(now) }], onDone);
    vi.advanceTimersByTime(400);
    expect(onDone.mock.calls[0][0].slice(0, 2)).toEqual(times);
  });

  it("can be stopped before it finishes", () => {
    const show = vi.fn();
    const onDone = vi.fn();
    const stop = playFrames([{ ms: 100, show }, { ms: 100, show }], onDone);
    vi.advanceTimersByTime(80);
    expect(show).toHaveBeenCalledTimes(1);
    stop();
    vi.advanceTimersByTime(1000);
    expect(show).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
  });
});
