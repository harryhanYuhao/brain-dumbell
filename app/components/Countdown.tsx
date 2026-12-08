"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Card, Field, Segmented } from "./ui";
import { createStoredValue, pickOne } from "../lib/stored-value";

export const COUNTDOWN_MODES = ["off", "quicker", "normal"] as const;
export type CountdownMode = (typeof COUNTDOWN_MODES)[number];
export const COUNTDOWN_FROM = 3;
export const STEP_MS: Record<Exclude<CountdownMode, "off">, number> = {
  normal: 1000,
  quicker: 2000 / COUNTDOWN_FROM
};

/**
 * How long the 3, 2, 1 before a timed exercise takes: off, quicker (2s) or
 * normal (3s). One setting shared by every timed exercise, since how long
 * someone wants to settle their hands is about them, not the game.
 */
export const countdownStore = createStoredValue<CountdownMode>("brain-dumbell:countdown", "normal", (raw) =>
  pickOne(raw, COUNTDOWN_MODES, "normal"),
);

/**
 * Puts a 3, 2, 1… in front of `start`. Call `begin` wherever the game would
 * have called `start` (Start, Try again), and render `screen` instead of the
 * game while it isn't null:
 *
 *     const countdown = useCountdown(start);
 *     if (countdown.screen) return countdown.screen;
 *     <SetupCard onStart={countdown.begin} countdown … />
 *
 * `start` runs when the countdown ends, so the game's clock starts then. With
 * the countdown off, `begin` simply calls `start`. Esc or Cancel goes back to
 * whatever was showing before.
 */
export function useCountdown(start: () => void) {
  const mode = countdownStore.useValue();
  const [left, setLeft] = useState<number | null>(null);
  const latestStart = useRef(start);
  useLayoutEffect(() => {
    latestStart.current = start;
  });

  useEffect(() => {
    if (left === null) return;
    const id = setTimeout(() => {
      if (left > 1) {
        setLeft(left - 1);
      } else {
        setLeft(null);
        latestStart.current();
      }
    }, STEP_MS[mode as Exclude<CountdownMode, "off">]);
    return () => clearTimeout(id);
  }, [left, mode]);

  const counting = left !== null;
  useEffect(() => {
    if (!counting) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setLeft(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [counting]);

  function begin() {
    if (mode === "off") start();
    else setLeft(COUNTDOWN_FROM);
  }

  const screen = counting ? <CountdownScreen left={left} onCancel={() => setLeft(null)} /> : null;
  return { begin, screen };
}

/** The big "Get ready · 3" number, laid over a game board or on its own. */
export function CountdownNumber({ value }: { value: number }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2" role="status">
      <span className="text-sm uppercase tracking-widest text-muted">Get ready</span>
      <span key={value} className="animate-pulse text-8xl font-bold tabular-nums text-accent">
        {value}
      </span>
    </div>
  );
}

function CountdownScreen({ left, onCancel }: { left: number; onCancel: () => void }) {
  return (
    <Card>
      <div className="flex flex-col items-center gap-8 py-12">
        <CountdownNumber value={left} />
        <button type="button" onClick={onCancel} className="text-xs text-muted hover:text-foreground">
          Cancel
        </button>
      </div>
    </Card>
  );
}

/** The countdown setting, shown by SetupCard for timed exercises. */
export function CountdownField() {
  const mode = countdownStore.useValue();
  return (
    <Field
      label="Countdown"
      hint={`${mode === "off" ? "The clock starts the moment you press Start." : `3, 2, 1 over ${mode === "quicker" ? 2 : 3} seconds before the clock starts.`} Applies to every timed exercise.`}
    >
      <Segmented
        options={[
          { value: "off", label: "Off" },
          { value: "quicker", label: "Quicker" },
          { value: "normal", label: "Normal" }
        ]}
        value={mode}
        onChange={countdownStore.save}
      />
    </Field>
  );
}
