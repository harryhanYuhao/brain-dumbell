"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  Card,
  ExitButton,
  Field,
  PrimaryButton,
  ProgressBar,
  ResultHeadline,
  SecondaryButton,
  Segmented,
  Stat,
  Stepper,
} from "../components/ui";
import { SetupCard } from "../components/SetupCard";
import { useCountdown } from "../components/Countdown";
import { rate } from "../lib/stats";
import { recordBest } from "../lib/stored-value";
import { createSettingsStore } from "../lib/settings-store";
import { MAX_ITEMS, MIN_ITEMS, makeRound, scorePicks } from "./shopping-list";
import { bestKey, shoppingListSettings, WORD_MS_CHOICES, type Settings } from "./settings";

const store = createSettingsStore(shoppingListSettings);

type Phase = "idle" | "study" | "recall" | "done";
type Result = { hits: number; misses: number; falsePicks: number };

export function ShoppingListGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [targets, setTargets] = useState<string[]>([]);
  const [options, setOptions] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [word, setWord] = useState("");
  const [shown, setShown] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  // The words are chained timeouts, so the index has to outlive each render.
  const index = useRef(0);

  const nextWord = useEffectEvent(() => {
    const i = index.current + 1;
    if (i >= round.items) {
      setPhase("recall");
      return;
    }
    index.current = i;
    setWord(targets[i]);
    setShown(i + 1);
  });

  // Each word stays up for wordMs, then the next replaces it.
  useEffect(() => {
    if (phase !== "study" || !word) return;
    const id = setTimeout(nextWord, round.wordMs);
    return () => clearTimeout(id);
  }, [phase, word, round.wordMs]);

  function start() {
    const next = makeRound(settings.items);
    setRound(settings);
    setTargets(next.targets);
    setOptions(next.options);
    setPicked([]);
    setResult(null);
    setBest(null);
    index.current = 0;
    setWord(next.targets[0]);
    setShown(1);
    setPhase("study");
  }

  function toggle(item: string) {
    if (phase !== "recall") return;
    if (picked.includes(item)) setPicked(picked.filter((p) => p !== item));
    else if (picked.length < round.items) setPicked([...picked, item]);
  }

  function finish() {
    if (picked.length !== round.items) return;
    const scored = scorePicks(targets, picked);
    setResult(scored);
    setBest(recordBest(bestKey(round), scored.hits));
    setPhase("done");
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") setPhase("idle");
  });

  useEffect(() => {
    if (phase === "idle") return;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  const countdown = useCountdown(start);
  if (countdown.screen) return countdown.screen;

  if (phase === "idle") {
    return (
      <SetupCard
        levels={store}
        onStart={countdown.begin}
        countdown
        summary={`${settings.items} items · ${settings.wordMs / 1000} s each`}
        settings={
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Items" hint={`Between ${MIN_ITEMS} and ${MAX_ITEMS} words to remember`}>
              <Stepper
                value={settings.items}
                range={[MIN_ITEMS, MAX_ITEMS]}
                onChange={(items) => store.save({ ...settings, items })}
                label="items"
              />
            </Field>
            <Field label="Time per word" hint={`Each word is on screen for ${settings.wordMs / 1000} s`}>
              <Segmented
                options={WORD_MS_CHOICES.map((ms) => ({ value: ms, label: `${ms / 1000} s` }))}
                value={settings.wordMs}
                onChange={(wordMs) => store.save({ ...settings, wordMs })}
              />
            </Field>
          </div>
        }
      />
    );
  }

  if (phase === "done" && result) {
    const recalled = targets.map((t) => picked.includes(t));
    const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={shoppingListSettings.levelOf(round)}
            label="Items recalled"
            value={`${result.hits}/${round.items}`}
            best={best && { ...best, value: `${best.value}/${round.items}` }}
            meta={`${round.items} items · ${round.wordMs / 1000} s each`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Missed" value={result.misses} />
            <Stat label="False picks" value={result.falsePicks} />
            <Stat label="Hit rate" value={pct(rate(recalled, Boolean))} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            Items arriving one at a time is the shape of the Rey Auditory Verbal Learning Test
            and its cousin, the California Verbal Learning Test. Those ask you to recall the
            list from nothing, which is the harder feat; here you only have to recognise the
            studied words among lures from the same aisles, and recognition holds up well even
            when free recall feels shaky.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  if (phase === "recall") {
    const left = round.items - picked.length;
    return (
      <Card>
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium tabular-nums">
              {picked.length} of {round.items} chosen
            </span>
            <ExitButton onClick={() => setPhase("idle")} />
            <span className="font-medium tabular-nums">{round.items} shown</span>
          </div>
          <p className="text-center text-lg font-semibold text-accent" aria-live="polite">
            Which of these did you just see? Pick {round.items} of them
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {options.map((item) => {
              const chosen = picked.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => toggle(item)}
                  className={`touch-manipulation rounded-xl border px-3 py-3 font-semibold transition-colors ${
                    chosen
                      ? "border-accent bg-accent-soft"
                      : "border-border bg-surface enabled:hover:border-accent"
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={picked.length !== round.items}
            onClick={finish}
            className="mx-auto rounded-full bg-accent px-8 py-3 font-semibold text-white transition enabled:hover:opacity-90 enabled:active:scale-95 disabled:opacity-40"
          >
            Done
          </button>
          <p className="text-center text-xs text-muted">
            {left > 0 ? `${left} more to pick` : "Ready when you are"} · pick the lures by
            mistake and they cost you a pick · Esc to exit
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Item {shown} of {round.items}
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">{round.wordMs / 1000} s each</span>
        </div>
        <ProgressBar value={shown / round.items} />
        <div
          className="mx-auto flex w-full items-center justify-center rounded-xl bg-background"
          style={{ minHeight: "min(18rem, calc(100svh - 22rem))" }}
        >
          <span
            role="status"
            aria-live="polite"
            className="px-4 text-center text-5xl font-bold tracking-tight sm:text-6xl"
          >
            {word}
          </span>
        </div>
        <p className="text-center text-xs text-muted">Read each word as it comes · Esc to exit</p>
      </div>
    </Card>
  );
}
