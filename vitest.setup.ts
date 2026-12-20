import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";
import { clearAllEntries } from "./app/lib/stored-value";

// Games start the moment Start is pressed unless a test opts in to the
// shared "get ready" countdown (brain-dumbell:countdown, see Countdown.tsx).
beforeEach(() => {
  localStorage.setItem("brain-dumbell:countdown", '"off"');
});

// React Testing Library only auto-cleans when Vitest globals are enabled.
afterEach(() => {
  cleanup();
  // Stores keep an in-memory copy of what they last saved, which outlives
  // localStorage.clear(); this resets those too, so tests never share settings.
  clearAllEntries();
  localStorage.clear();
});

// jsdom has no router, so a Next.js <Link> click would log "Not implemented:
// navigation to another Document". The component handlers still run.
window.addEventListener(
  "click",
  (event) => {
    const target = event.target as Element | null;
    if (target?.closest?.("a[href]")) event.preventDefault();
  },
  true,
);

// jsdom ships no matchMedia, so stub it for any component that queries it.
if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}
