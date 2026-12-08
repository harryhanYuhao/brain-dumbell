"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Card, PrimaryButton, SecondaryButton } from "./ui";
import { CountdownField } from "./Countdown";

type Intro = { title: string; instructions: string };

const IntroContext = createContext<Intro>({ title: "", instructions: "" });

/**
 * Supplies the exercise's title and how-to-play text to its setup card, so a
 * page can keep that copy next to its metadata.
 */
export function ExerciseIntro({ children, ...intro }: Intro & { children: ReactNode }) {
  return <IntroContext.Provider value={intro}>{children}</IntroContext.Provider>;
}

/**
 * The card an exercise opens on: title, how to play, Start and Settings.
 * Settings swap into the same card and Done swaps back, so the first thing a
 * player sees is never a wall of options.
 */
export function SetupCard({
  onStart,
  startLabel = "Start",
  summary,
  settings,
  countdown = false,
}: {
  onStart: () => void;
  startLabel?: ReactNode;
  /** One line describing what Start will play, e.g. "2-back · normal speed". */
  summary?: ReactNode;
  /** Omit for exercises with nothing to configure. */
  settings?: ReactNode;
  /** Timed exercises: adds the shared countdown setting (see useCountdown). */
  countdown?: boolean;
}) {
  const { title, instructions } = useContext(IntroContext);
  const [view, setView] = useState<"main" | "settings">("main");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const switched = useRef(false);

  // Keep keyboard focus with the content when the card swaps views.
  useEffect(() => {
    if (switched.current) headingRef.current?.focus();
  }, [view]);

  function show(next: typeof view) {
    switched.current = true;
    setView(next);
  }

  const hasSettings = !!settings || countdown;

  if (view === "settings" && hasSettings) {
    return (
      <Card>
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-1">
            <p className="text-sm text-muted">{title}</p>
            <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold tracking-tight outline-none">
              Settings
            </h2>
          </div>
          {settings}
          {countdown && (
            <div className={settings ? "border-t border-border pt-6" : undefined}>
              <CountdownField />
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            <SecondaryButton onClick={() => show("main")}>Done</SecondaryButton>
            <PrimaryButton onClick={onStart}>{startLabel}</PrimaryButton>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex flex-col items-center gap-6 py-4 text-center">
        <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold tracking-tight outline-none">
          {title}
        </h1>
        <p className="max-w-xl text-muted">{instructions}</p>
        {summary && <p className="text-sm font-medium text-accent">{summary}</p>}
        <div className="flex flex-wrap justify-center gap-3">
          <PrimaryButton onClick={onStart}>{startLabel}</PrimaryButton>
          {hasSettings && <SecondaryButton onClick={() => show("settings")}>Settings</SecondaryButton>}
        </div>
      </div>
    </Card>
  );
}
