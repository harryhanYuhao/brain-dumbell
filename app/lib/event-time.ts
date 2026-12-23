/**
 * When an input event happened, on the performance.now() clock. Browsers stamp
 * events on that clock, so this is the exact moment of the press rather than
 * whenever the handler got to run. Anything else (jsdom stamps events with
 * Date.now()) falls back to now.
 */
export function eventTime(e: { timeStamp: number }) {
  const now = performance.now();
  return e.timeStamp > 0 && e.timeStamp <= now && now - e.timeStamp < 1000 ? e.timeStamp : now;
}
