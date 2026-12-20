import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STEP_MS } from "../../app/components/Countdown";
import { SchulteGame } from "../../app/schulte/SchulteGame";
import { bestKey, DEFAULT_SCHULTE, schulteSettings } from "../../app/schulte/settings";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

// The shared countdown is off in tests (vitest.setup.ts), so play starts at once.
function start() {
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
}

function tap(value: number) {
  fireEvent.pointerDown(screen.getByRole("button", { name: String(value) }), { button: 0 });
}

function playAll(size = DEFAULT_SCHULTE.size) {
  for (let value = 1; value <= size * size; value++) tap(value);
}

describe("SchulteGame", () => {
  it("starts at the saved size and shows the whole grid", () => {
    localStorage.setItem(
      "brain-dumbell:schulte-settings",
      JSON.stringify({ size: 4, markFound: true, reshuffle: false }),
    );
    render(<SchulteGame />);
    expect(screen.getByText(/^4 × 4 ·/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByText(/4 × 4 — numbers 1 to 16/)).toBeInTheDocument();

    start();
    for (let value = 1; value <= 16; value++) {
      expect(screen.getByRole("button", { name: String(value) })).toBeInTheDocument();
    }
  });

  it("clamps junk settings to a playable board", () => {
    localStorage.setItem(
      "brain-dumbell:schulte-settings",
      JSON.stringify({ size: 99, markFound: "yes", reshuffle: null }),
    );
    render(<SchulteGame />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByText(/9 × 9 — numbers 1 to 81/)).toBeInTheDocument();
  });

  it("counts down 3, 2, 1 before showing the board when the countdown is on", () => {
    localStorage.setItem("brain-dumbell:countdown", '"normal"');
    render(<SchulteGame />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    expect(screen.getByRole("status")).toHaveTextContent("3");
    expect(screen.queryByRole("button", { name: "1" })).not.toBeInTheDocument();
    advance(1000);
    expect(screen.getByRole("status")).toHaveTextContent("2");
    advance(1000);
    expect(screen.getByRole("status")).toHaveTextContent("1");
    advance(1000);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "1" })).toBeInTheDocument();
  });

  it("sets the countdown length in Settings, shared by every timed exercise", () => {
    render(<SchulteGame />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("button", { name: "Off" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Quicker" }));
    expect(localStorage.getItem("brain-dumbell:countdown")).toBe('"quicker"');

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(screen.getByRole("status")).toHaveTextContent("3");
    advance(STEP_MS.quicker);
    expect(screen.getByRole("status")).toHaveTextContent("2");
    advance(STEP_MS.quicker);
    expect(screen.getByRole("status")).toHaveTextContent("1");
    advance(STEP_MS.quicker);
    expect(screen.getByRole("button", { name: "1" })).toBeInTheDocument();
  });

  it("cancels the countdown with Escape or Cancel and goes back", () => {
    localStorage.setItem("brain-dumbell:countdown", '"normal"');
    render(<SchulteGame />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    advance(1000);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
    // Nothing starts later on its own.
    advance(5000);
    expect(screen.queryByRole("button", { name: "1" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
  });

  it("requires the numbers in order and counts mistakes", () => {
    render(<SchulteGame />);
    start();

    tap(3);
    expect(document.body).toHaveTextContent(/1\s*mistake/);

    // Tapping an already-found number is harmless.
    tap(1);
    tap(1);
    expect(document.body).toHaveTextContent(/1\s*mistake/);

    tap(2);
    tap(3);
    expect(document.body).toHaveTextContent(/find 4/i);
  });

  it("finishes after the last number and records a best time", () => {
    render(<SchulteGame />);
    start();
    playAll();

    expect(screen.getByText(/your time/i)).toBeInTheDocument();
    expect(screen.getByText(/new personal best/i)).toBeInTheDocument();
    const stored = Number(localStorage.getItem(bestKey(DEFAULT_SCHULTE)));
    expect(Number.isFinite(stored)).toBe(true);
    expect(stored).toBeGreaterThanOrEqual(0);
  });

  it("plays the difficulty picked on the setup card and shows it with the time", () => {
    render(<SchulteGame />);
    expect(screen.getByRole("button", { name: "Standard" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/^5 × 5 ·/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Easy" }));
    expect(screen.getByText(/^3 × 3 ·/)).toBeInTheDocument();
    start();
    playAll(3);

    expect(screen.getByText(/your time/i)).toBeInTheDocument();
    expect(screen.getByText("Easy")).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(schulteSettings.presets.easy!))).not.toBeNull();
  });

  it("keeps an existing faster best", () => {
    localStorage.setItem(bestKey(DEFAULT_SCHULTE), "1");
    render(<SchulteGame />);
    start();
    playAll();

    expect(screen.getByText(/personal best: 0\.00s/i)).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(DEFAULT_SCHULTE))).toBe("1");
  });

  it("clears the mark from found numbers when marking is off", () => {
    localStorage.setItem(
      "brain-dumbell:schulte-settings",
      JSON.stringify({ size: 3, markFound: false, reshuffle: false }),
    );
    render(<SchulteGame />);
    start();
    tap(1);

    expect(document.body).toHaveTextContent(/find\s*2/i);
    expect(screen.getByRole("button", { name: "1" })).not.toHaveClass("text-accent/40");
  });

  it("can quit a round without recording a time", () => {
    render(<SchulteGame />);
    start();
    tap(1);
    fireEvent.click(screen.getByRole("button", { name: /quit round/i }));

    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
    expect(localStorage.getItem(bestKey(DEFAULT_SCHULTE))).toBeNull();
  });

  it("reshuffles after every tap when enabled", () => {
    localStorage.setItem(
      "brain-dumbell:schulte-settings",
      JSON.stringify({ size: 3, markFound: true, reshuffle: true }),
    );
    render(<SchulteGame />);
    start();
    const before = screen.getAllByRole("button", { name: /^\d$/ }).map((b) => b.textContent);
    tap(1);
    const after = screen.getAllByRole("button", { name: /^\d$/ }).map((b) => b.textContent);
    expect(before.join("")).not.toBe(after.join(""));
  });
});
