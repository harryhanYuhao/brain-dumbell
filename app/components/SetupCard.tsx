"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Card, Field, PrimaryButton, SecondaryButton, Segmented } from "./ui";
import { CountdownField } from "./Countdown";
import { FavouriteButton } from "./FavouriteButton";
import { exercises } from "../exercises";
import { DIFFICULTY_NAMES, listLevels, type Difficulty } from "../lib/levels";
import type { LevelState } from "../lib/settings-store";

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
 * The card an exercise opens on: title, how to play, difficulty, Start and
 * Settings. Settings swap into the same card and Done swaps back, so the first
 * thing a player sees is never a wall of options.
 */
export function SetupCard({
  onStart,
  startLabel = "Start",
  summary,
  settings,
  countdown = false,
  levels,
}: {
  onStart: () => void;
  startLabel?: ReactNode;
  /** One line describing what Start will play, e.g. "2-back · normal speed". */
  summary?: ReactNode;
  /** Omit for exercises with nothing to configure. */
  settings?: ReactNode;
  /** Timed exercises: adds the shared countdown setting (see useCountdown). */
  countdown?: boolean;
  /** The game's settings store (see createSettingsStore), for the difficulty picker. */
  levels?: { useLevel: () => LevelState };
}) {
  const { title, instructions } = useContext(IntroContext);
  // Null outside the app router (e.g. in tests), which just leaves the star out.
  const pathname = usePathname();
  const exercise = exercises.find((e) => e.href === pathname);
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

  const hasSettings = !!settings || countdown || !!levels;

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
          {levels && (
            <div className={settings ? "border-b border-border pb-8" : undefined}>
              <LevelField source={levels} />
            </div>
          )}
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
      <div className="relative flex flex-col items-center gap-6 py-4 text-center">
        {exercise && (
          <FavouriteButton
            href={exercise.href}
            name={exercise.name}
            className="absolute top-4.5 right-0"
          />
        )}
        {/* Side padding keeps a long title centred and clear of the star. */}
        <h1 ref={headingRef} tabIndex={-1} className="px-10 text-3xl font-bold tracking-tight outline-none">
          {title}
        </h1>
        <p className="max-w-xl text-muted">{instructions}</p>
        {(levels || summary) && (
          <div className="flex flex-col items-center gap-3">
            {levels && <LevelPicker source={levels} onCustomize={() => show("settings")} />}
            {summary && <p className="text-sm font-medium text-accent">{summary}</p>}
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <PrimaryButton onClick={onStart}>{startLabel}</PrimaryButton>
          {hasSettings && <SecondaryButton onClick={() => show("settings")}>Settings</SecondaryButton>}
        </div>
      </div>
    </Card>
  );
}

type LevelSource = { useLevel: () => LevelState };

/** The difficulty picker on the opening card. Custom with nothing saved yet opens Settings. */
function LevelPicker({ source, onCustomize }: { source: LevelSource; onCustomize: () => void }) {
  return <LevelButtons state={source.useLevel()} onCustomize={onCustomize} />;
}

/** The difficulty picker at the top of Settings, saying what the levels are for. */
function LevelField({ source }: { source: LevelSource }) {
  const state = source.useLevel();
  const named = listLevels(state.levels);
  const hint = !state.customizable
    ? `${named} are the same for every player, so scores on them can be compared.`
    : state.level === "custom"
      ? `A custom setup keeps its own personal best, apart from ${named}. Pick a level to play the same game as everyone else.`
      : `${named} are the same for every player, so scores on them can be compared. Change anything below to play your own custom setup.`;
  return (
    <Field label="Difficulty" hint={hint}>
      <LevelButtons state={state} />
    </Field>
  );
}

/**
 * Easy · Standard · Hard · Custom. Custom brings back the last custom setup.
 * With none saved yet it calls `onCustomize`, or stays disabled without one.
 */
function LevelButtons({ state, onCustomize }: { state: LevelState; onCustomize?: () => void }) {
  const { level, levels, customizable, hasCustom, choose } = state;
  const options: { value: Difficulty; label: string; disabled?: boolean }[] = levels.map((l) => ({
    value: l,
    label: DIFFICULTY_NAMES[l],
  }));
  const fresh = level !== "custom" && !hasCustom;
  if (customizable) options.push({ value: "custom", label: DIFFICULTY_NAMES.custom, disabled: fresh && !onCustomize });
  return (
    <Segmented
      options={options}
      value={level}
      onChange={(next) => (next === "custom" && fresh ? onCustomize?.() : choose(next))}
      label="Difficulty"
    />
  );
}
