"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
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
import { SetupCard } from "../components/SetupCard";
import { useCountdown } from "../components/Countdown";
import { playFrames } from "../lib/frames";
import { seededRng } from "../lib/random";
import { startStaircase, stepStaircase, type Staircase } from "../lib/staircase";
import { mean, rate } from "../lib/stats";
import { asRecord, createStoredValue, pickOne, recordBest } from "../lib/stored-value";
import { fitWeber, makeTrial, RATIOS, ratioAt75, type Side, type Trial } from "./number-sense";

const SHOW_TIMES = [
  { value: 500, label: "Quick" },
  { value: 750, label: "Normal" },
  { value: 1200, label: "Relaxed" },
] as const;
const TRIAL_COUNTS = [24, 40, 60] as const;

type Settings = { showMs: number; trials: number };
const DEFAULTS: Settings = { showMs: 750, trials: 40 };

const store = createStoredValue("brain-dumbell:number-sense-settings", DEFAULTS, (raw) => {
  const r = asRecord(raw);
  return {
    showMs: pickOne(r.showMs, SHOW_TIMES.map((s) => s.value), DEFAULTS.showMs),
    trials: pickOne(r.trials, TRIAL_COUNTS, DEFAULTS.trials),
  };
});

export const bestKey = (s: Settings) => `brain-dumbell:number-sense-best:${s.showMs}|${s.trials}`;

export const FIXATION_MS = 500;
export const FEEDBACK_MS = 400;
// The "you can tell N dots from M" example on the results screen.
const EXAMPLE_COUNT = 20;

/** fixation → dots → wait (dots gone, still answering) → feedback */
type Stage = "fixation" | "dots" | "wait" | "feedback";
type Result = { trial: Trial; choice: Side; correct: boolean; rt: number };
type Phase = "idle" | "playing" | "done";

export function NumberSenseGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [trial, setTrial] = useState<Trial | null>(null);
  const [stage, setStage] = useState<Stage>("fixation");
  const [results, setResults] = useState<Result[]>([]);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const [weber, setWeber] = useState<number | null>(null);
  const staircase = useRef<Staircase>(startStaircase());
  const dotsAt = useRef(0);
  const stopFrames = useRef<(() => void) | null>(null);

  // Each trial: a fixation cross, then the dots for exactly the show time.
  useEffect(() => {
    if (phase !== "playing" || !trial) return;
    const stop = playFrames(
      [
        { ms: FIXATION_MS, show: () => flushSync(() => setStage("fixation")) },
        {
          ms: round.showMs,
          show: (now) => {
            dotsAt.current = now;
            flushSync(() => setStage("dots"));
          },
        },
      ],
      () => flushSync(() => setStage((s) => (s === "dots" ? "wait" : s))),
    );
    stopFrames.current = stop;
    return stop;
  }, [phase, trial, round.showMs]);

  const nextTrial = useEffectEvent(() => {
    if (results.length >= round.trials) {
      const w = fitWeber(results.map((r) => ({ counts: r.trial.counts, correct: r.correct })));
      setWeber(w);
      setBest(recordBest(bestKey(round), w));
      setPhase("done");
      return;
    }
    setTrial(makeTrial(staircase.current.level));
    setStage("fixation");
  });

  useEffect(() => {
    if (phase !== "playing" || stage !== "feedback") return;
    const id = setTimeout(nextTrial, FEEDBACK_MS);
    return () => clearTimeout(id);
  }, [phase, stage]);

  function start() {
    staircase.current = startStaircase();
    setRound(settings);
    setResults([]);
    setBest(null);
    setWeber(null);
    setTrial(makeTrial(0));
    setStage("fixation");
    setPhase("playing");
  }

  // `at` is the input event's timeStamp (same clock as the frame times).
  function answer(choice: Side, at: number) {
    if (phase !== "playing" || !trial || (stage !== "dots" && stage !== "wait")) return;
    stopFrames.current?.();
    const correct = choice === trial.more;
    staircase.current = stepStaircase(staircase.current, correct, RATIOS.length - 1);
    setResults([...results, { trial, choice, correct, rt: Math.max(0, at - dotsAt.current) }]);
    setStage("feedback");
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (e.key === "ArrowLeft" || key === "f") answer("left", e.timeStamp);
    else if (e.key === "ArrowRight" || key === "j") answer("right", e.timeStamp);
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
    // Seeded, so the server and browser draw the same example.
    const example = makeTrial(1, seededRng(11));
    return (
      <SetupCard
        onStart={countdown.begin}
        countdown
        summary={`${settings.trials} pairs · dots shown for ${settings.showMs / 1000}s`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Show time" hint={`The dots are visible for ${settings.showMs / 1000}s: enough to judge, too short to count`}>
                <Segmented
                  options={SHOW_TIMES.map((s) => ({ value: s.value, label: s.label }))}
                  value={settings.showMs}
                  onChange={(v) => set("showMs", v)}
                />
              </Field>
              <Field label="Pairs" hint="More pairs give a steadier score">
                <Segmented
                  options={TRIAL_COUNTS.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.trials}
                  onChange={(v) => set("trials", v)}
                />
              </Field>
            </div>
            <div className="flex flex-col items-center gap-3 rounded-xl bg-background px-4 py-6 text-center">
              <span className="text-xs uppercase tracking-wider text-muted">Example</span>
              <div className="grid w-full max-w-sm grid-cols-2 gap-3">
                <DotPanel dots={example.dots.left} label="Left example" />
                <DotPanel dots={example.dots.right} label="Right example" />
              </div>
              <span className="text-sm text-muted">
                {example.counts.left} against {example.counts.right}: the answer is{" "}
                <strong className="text-foreground">{example.more === "left" ? "Left" : "Right"}</strong>.
                Bigger dots don&apos;t mean more of them.
              </span>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const w = weber ?? 0;
    const accuracy = rate(results, (r) => r.correct) ?? 0;
    const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
    const r75 = ratioAt75(w);
    const sameSize = rate(results.filter((r) => r.trial.control === "size"), (r) => r.correct);
    const sameInk = rate(results.filter((r) => r.trial.control === "area"), (r) => r.correct);
    const avg = mean(results.filter((r) => r.correct).map((r) => r.rt));
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            label="Weber fraction"
            value={w.toFixed(2)}
            best={best && { ...best, value: best.value.toFixed(2) }}
            meta={`${round.trials} pairs · ${round.showMs / 1000}s show time · lower is sharper`}
          />
          <p className="max-w-md text-muted">
            {r75 < 3 ? (
              <>
                You can tell{" "}
                <strong className="text-foreground">
                  {EXAMPLE_COUNT} dots from {Math.max(EXAMPLE_COUNT + 1, Math.round(EXAMPLE_COUNT * r75))}
                </strong>{" "}
                three times out of four.
              </>
            ) : (
              "You couldn't reliably tell the sides apart this time. Try a longer show time."
            )}
          </p>
          <dl className="grid w-full max-w-md grid-cols-2 gap-4">
            <Stat label="Accuracy" value={pct(accuracy)} />
            <Stat label="Avg. time" value={avg === null ? "—" : `${Math.round(avg)} ms`} />
            <Stat label="Same-size dots" value={pct(sameSize)} />
            <Stat label="Same total ink" value={pct(sameInk)} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            The Weber fraction is the smallest difference in amount you notice, as a share of the
            amount. Adults usually score somewhere between 0.1 and 0.3. If you do much better with
            same-size dots than same-ink ones, you&apos;re judging the ink, not the number.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  if (!trial) return null;
  const last = stage === "feedback" ? results.at(-1) : undefined;
  const prompt =
    stage === "fixation"
      ? "Look at the cross…"
      : last
        ? `${last.correct ? "Right" : "Wrong"}: ${trial.counts.left} against ${trial.counts.right}`
        : "Which side has more dots?";

  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            {Math.min(results.length + 1, round.trials)} <span className="text-muted">of {round.trials}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {results.filter((r) => r.correct).length} <span className="text-muted">correct</span>
          </span>
        </div>
        <ProgressBar value={results.length / round.trials} />
        <div className="relative grid grid-cols-2 gap-3">
          {(["left", "right"] as const).map((side) => (
            <button
              key={side}
              type="button"
              aria-label={side === "left" ? "Left side" : "Right side"}
              onPointerDown={(e) => {
                if (e.button === 0) answer(side, e.timeStamp);
              }}
              className={`touch-manipulation rounded-2xl border-2 bg-background transition-colors ${
                last?.choice === side ? (last.correct ? "border-success" : "border-danger") : "border-transparent"
              }`}
            >
              <DotPanel dots={stage === "dots" ? trial.dots[side] : []} />
            </button>
          ))}
          {stage === "fixation" && (
            <span
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-1/2 text-3xl font-light text-muted"
            >
              +
            </span>
          )}
        </div>
        <p
          className={`text-center text-lg font-semibold ${
            last ? (last.correct ? "text-success" : "text-danger") : stage === "fixation" ? "text-muted" : "text-accent"
          }`}
          aria-live="polite"
        >
          {prompt}
        </p>
        <p className="text-center text-xs text-muted">
          Tap the side with more dots, or press ← → (or F / J) · Esc to exit
        </p>
      </div>
    </Card>
  );
}

function DotPanel({ dots, label }: { dots: readonly { x: number; y: number; r: number }[]; label?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className="block aspect-square w-full text-foreground"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="currentColor" />
      ))}
    </svg>
  );
}
