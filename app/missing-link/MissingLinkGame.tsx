"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useCountdown } from "../components/Countdown";
import { SetupCard } from "../components/SetupCard";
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
} from "../components/ui";
import { createSettingsStore } from "../lib/settings-store";
import { mean } from "../lib/stats";
import { recordBest } from "../lib/stored-value";
import type { Link } from "./links";
import { createDeck, isAnswer, splitForm } from "./missing-link";
import { bestKey, COUNT_CHOICES, missingLinkSettings, TIME_CHOICES, type Settings } from "./settings";

const store = createSettingsStore(missingLinkSettings);

// One deck for the visit, so the next run carries on with puzzles not yet seen.
const deck = createDeck();

type Phase = "idle" | "playing" | "done";
type Status = "solving" | "solved" | "missed";
type Result = { link: Link; solved: boolean; ms: number };

/** The answer counts as soon as it's typed, so an Enter this soon after was meant for the box. */
const LATE_ENTER_MS = 600;

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function MissingLinkGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [hand, setHand] = useState<Link[]>([]);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<Status>("solving");
  const [guess, setGuess] = useState("");
  const [nudge, setNudge] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [remaining, setRemaining] = useState(0);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const startedAt = useRef(0);
  const solvedAt = useRef(-Infinity);
  const input = useRef<HTMLInputElement>(null);

  const link = hand[index];

  function begin(next: Settings, at: number) {
    setStatus("solving");
    setGuess("");
    setNudge(0);
    setRemaining(next.seconds * 1000);
    startedAt.current = at;
  }

  function start() {
    setRound(settings);
    setHand(deck.deal(settings.count));
    setIndex(0);
    setResults([]);
    setBest(null);
    begin(settings, performance.now());
    setPhase("playing");
  }

  function settle(solved: boolean) {
    if (phase !== "playing" || status !== "solving" || !link) return;
    const now = performance.now();
    if (solved) solvedAt.current = now;
    const ms = solved ? Math.min(round.seconds * 1000, now - startedAt.current) : round.seconds * 1000;
    setResults((r) => [...r, { link, solved, ms }]);
    setStatus(solved ? "solved" : "missed");
  }

  function next() {
    if (phase !== "playing" || status === "solving") return;
    if (index + 1 >= hand.length) {
      const found = results.filter((r) => r.solved).length;
      setBest(recordBest(bestKey(round), found));
      setPhase("done");
      return;
    }
    setIndex(index + 1);
    begin(round, performance.now());
  }

  const timeUp = useEffectEvent(() => settle(false));

  useEffect(() => {
    if (phase !== "playing" || status !== "solving") return;
    const endAt = startedAt.current + round.seconds * 1000;
    const id = setInterval(() => {
      const left = Math.max(0, endAt - performance.now());
      setRemaining(left);
      if (left === 0) {
        clearInterval(id);
        timeUp();
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase, status, index, round]);

  // Each new puzzle puts the cursor straight in the box.
  useEffect(() => {
    if (phase === "playing" && status === "solving") input.current?.focus();
  }, [phase, status, index]);

  useEffect(() => {
    if (!nudge) return;
    const id = setTimeout(() => setNudge(0), 900);
    return () => clearTimeout(id);
  }, [nudge]);

  function type(value: string) {
    setGuess(value);
    if (link && isAnswer(link, value)) settle(true);
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === "Enter" && status !== "solving") {
      e.preventDefault();
      if (!e.repeat && performance.now() - solvedAt.current >= LATE_ENTER_MS) next();
    }
  });

  useEffect(() => {
    if (phase !== "playing") return;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  const countdown = useCountdown(start);
  if (countdown.screen) return countdown.screen;

  if (phase === "idle") {
    const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
      store.save({ ...settings, [key]: value });
    return (
      <SetupCard
        levels={store}
        onStart={countdown.begin}
        countdown
        summary={`${settings.count} puzzles · ${settings.seconds} seconds each`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Time per puzzle" hint="Most solutions come in the first fifteen seconds, or not at all">
                <Segmented
                  options={TIME_CHOICES.map((s) => ({ value: s, label: `${s} s` }))}
                  value={settings.seconds}
                  onChange={(v) => set("seconds", v)}
                />
              </Field>
              <Field label="Puzzles" hint="How many in a run">
                <Segmented
                  options={COUNT_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.count}
                  onChange={(v) => set("count", v)}
                />
              </Field>
            </div>
            <div className="flex flex-col items-center gap-2 rounded-xl bg-background px-4 py-5 text-center">
              <span className="text-xs uppercase tracking-wider text-muted">Example</span>
              <p className="text-lg font-semibold">flower · glasses · burn</p>
              <p className="text-sm text-muted">
                The link is <strong className="text-foreground">sun</strong>: sunflower, sunglasses, sunburn. It
                can go before or after each word.
              </p>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const found = results.filter((r) => r.solved);
    const average = mean(found.map((r) => r.ms));
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={missingLinkSettings.levelOf(round)}
            label="Links found"
            value={`${found.length}/${round.count}`}
            best={best && { ...best, value: `${best.value}/${round.count}` }}
            meta={`${round.count} puzzles · ${round.seconds} seconds each`}
          />
          <dl className="grid w-full max-w-md grid-cols-2 gap-4">
            <Stat label="Average solve" value={average === null ? "—" : seconds(average)} />
            <Stat label="Fastest" value={found.length ? seconds(Math.min(...found.map((r) => r.ms))) : "—"} />
          </dl>
          <ol className="flex w-full max-w-md flex-col gap-1.5 text-left text-sm">
            {results.map((r, i) => (
              <li key={i} className="flex items-center gap-3 rounded-lg bg-background px-3 py-2">
                <span aria-hidden className={r.solved ? "text-success" : "text-danger"}>
                  {r.solved ? "✓" : "✗"}
                </span>
                <span className="flex-1 text-muted">{r.link.cues.join(" · ")}</span>
                <span className="font-semibold">{r.link.answer}</span>
              </li>
            ))}
          </ol>
          <p className="max-w-md text-sm text-muted">
            Sarnoff Mednick invented puzzles like these in 1962 to measure creative thinking. Hunting through
            words one by one rarely finds the link; it tends to pop into mind whole, often just after you stop
            trying. Brain scans catch a burst of activity above the right ear a third of a second before such
            an &ldquo;aha&rdquo;, and a good mood makes them come more often.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  if (!link) return null;
  const solvedCount = results.filter((r) => r.solved).length;
  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Puzzle {index + 1} <span className="text-muted">of {hand.length}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {solvedCount} <span className="text-muted">found</span>
          </span>
        </div>
        <ProgressBar value={status === "solving" ? remaining / (round.seconds * 1000) : 0} />
        <ul className="grid grid-cols-3 gap-2" aria-label="Clue words">
          {link.cues.map((cue, i) => (
            <li
              key={i}
              className="rounded-xl bg-background px-2 py-5 text-center text-lg font-semibold sm:text-2xl"
            >
              {cue}
            </li>
          ))}
        </ul>
        {status === "solving" ? (
          <form
            className="flex flex-col items-center gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (guess.trim() && !isAnswer(link, guess)) setNudge(Date.now());
            }}
          >
            <label className="flex w-full max-w-sm flex-col gap-1.5 text-center text-sm font-medium">
              The word that goes with all three
              <input
                ref={input}
                value={guess}
                onChange={(e) => type(e.target.value)}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                placeholder="Type the link…"
                className={`rounded-xl border-2 bg-background px-4 py-3 text-center text-2xl font-semibold outline-none transition-colors focus:border-accent ${
                  nudge ? "border-danger" : "border-border"
                }`}
              />
            </label>
            <p className="h-5 text-sm text-danger" aria-live="polite">
              {nudge ? "Not that one — keep thinking" : ""}
            </p>
            <SecondaryButton onClick={() => settle(false)}>Pass</SecondaryButton>
          </form>
        ) : (
          <div className="flex flex-col items-center gap-4 rounded-xl bg-background px-4 py-5 text-center" aria-live="polite">
            <p className={`text-lg font-semibold ${status === "solved" ? "text-success" : "text-danger"}`}>
              {status === "solved"
                ? `Got it in ${seconds(results.at(-1)?.ms ?? 0)}`
                : remaining === 0
                  ? "Time's up"
                  : "Passed"}
            </p>
            <p className="text-4xl font-bold">{link.answer}</p>
            <p className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-muted">
              {link.forms.map((form, i) => {
                const [before, shared, after] = splitForm(form, link.answer);
                return (
                  <span key={i}>
                    {before}
                    <strong className="text-foreground">{shared}</strong>
                    {after}
                  </span>
                );
              })}
            </p>
            <PrimaryButton onClick={next}>{index + 1 >= hand.length ? "See results" : "Next puzzle"}</PrimaryButton>
          </div>
        )}
        <p className="text-center text-xs text-muted">
          The link can go before or after each word · it&apos;s accepted as soon as you type it · Enter for the next
          puzzle · Esc to exit
        </p>
      </div>
    </Card>
  );
}
