import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// React Testing Library only auto-cleans when Vitest globals are enabled.
afterEach(() => {
  cleanup();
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

// jsdom ships no matchMedia; the theme toggle asks for it when no theme is saved.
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
