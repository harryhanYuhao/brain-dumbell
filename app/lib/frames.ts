/**
 * Frame-accurate presentation for brief flashes.
 *
 * A React state change reaches the screen some time after it is asked for,
 * which smears a 50 ms flash into anything from 33 to 83 ms. Here each step's
 * `show` runs inside the animation frame where the step is due, so whatever it
 * changes (wrap state updates in flushSync) goes up on the next paint and
 * stays for the step's duration rounded to whole frames.
 */
export type FrameStep = {
  /** How long this step stays on screen. */
  ms: number;
  /**
   * Puts the step on screen. Runs inside an animation frame, and gets that
   * frame's time (performance.now() clock).
   */
  show: (now: number) => void;
};

// Frames spent measuring the refresh rate before the first step goes up.
const WARMUP_FRAMES = 3;
const DEFAULT_FRAME_MS = 1000 / 60;

/**
 * Runs `steps` back to back, each on the frame nearest its planned start.
 * `onDone` runs on the frame where the last step's time is up, with the time
 * each step went up followed by that end time (performance.now() clock), so
 * `shownAt[i + 1] - shownAt[i]` is how long step i was really visible.
 * Returns a function that stops the sequence early.
 */
export function playFrames(steps: readonly FrameStep[], onDone?: (shownAt: number[]) => void) {
  const starts: number[] = [];
  let total = 0;
  for (const step of steps) {
    starts.push(total);
    total += step.ms;
  }

  const shownAt: number[] = [];
  let raf = 0;
  let warmup = 0;
  let previous: number | null = null;
  let frameMs = Infinity;
  let origin: number | null = null;
  let next = 0;

  const frame = (now: number) => {
    if (warmup < WARMUP_FRAMES) {
      if (previous !== null && now > previous) frameMs = Math.min(frameMs, now - previous);
      previous = now;
      warmup++;
      raf = requestAnimationFrame(frame);
      return;
    }
    origin ??= now;
    // Anything due within half a frame goes up now, since this is the frame
    // nearest to it.
    const half = (Number.isFinite(frameMs) ? Math.min(Math.max(frameMs, 4), 50) : DEFAULT_FRAME_MS) / 2;
    const t = now - origin + half;
    while (next < steps.length && starts[next] <= t) {
      shownAt.push(now);
      steps[next++].show(now);
    }
    if (next === steps.length && total <= t) {
      shownAt.push(now);
      onDone?.(shownAt);
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
