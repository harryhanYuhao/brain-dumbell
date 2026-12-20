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
import { mean } from "../lib/stats";
import { asRecord, createStoredValue, pickOne, recordBest } from "../lib/stored-value";
import {
  changePlan,
  colorVar,
  cowanK,
  FIELD_H,
  makeTrial,
  rates,
  SIZE,
  type ColorId,
  type Trial,
} from "./snapshot";

const SET_SIZES = [3, 4, 6, 8] as const;
const SHOW_TIMES = [
  { value: 100, label: "Blink" },
  { value: 250, label: "Quick" },
  { value: 500, label: "Relaxed" },
] as const;
const TRIAL_COUNTS = [24, 40, 60] as const;

type Settings = { setSize: number; showMs: number; trials: number };
const DEFAULTS: Settings = { setSize: 6, showMs: 250, trials: 40 };

const store = createStoredValue("brain-dumbell:snapshot-settings", DEFAULTS, (raw) => {
  const r = asRecord(raw);
  return {
    setSize: pickOne(r.setSize, SET_SIZES, DEFAULTS.setSize),
    showMs: pickOne(r.showMs, SHOW_TIMES.map((s) => s.value), DEFAULTS.showMs),
    trials: pickOne(r.trials, TRIAL_COUNTS, DEFAULTS.trials),
  };
});

export const bestKey = (s: Settings) => `brain-dumbell:snapshot-best:${s.setSize}|${s.showMs}`;

export const FIXATION_MS = 500;
/** The blank pause between the squares and the one that comes back. */
export const RETENTION_MS = 900;
export const FEEDBACK_MS = 700;

type Stage = "fixation" | "memory" | "blank" | "probe" | "feedback";
type Result = { trial: Trial; saidChange: boolean; correct: boolean; rt: number };
type Phase = "idle" | "playing" | "done";

export function SnapshotGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [plan, setPlan] = useState<boolean[]>([]);
  const [trial, setTrial] = useState<Trial | null>(null);
  const [stage, setStage] = useState<Stage>("fixation");
  const [results, setResults] = useState<Result[]>([]);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const probeAt = useRef(0);

  // fixation → squares for the show time → blank → the probe square.
  useEffect(() => {
    if (phase !== "playing" || !trial) return;
    return playFrames(
      [
        { ms: FIXATION_MS, show: () => flushSync(() => setStage("fixation")) },
        { ms: round.showMs, show: () => flushSync(() => setStage("memory")) },
        { ms: RETENTION_MS, show: () => flushSync(() => setStage("blank")) },
      ],
      (shownAt) => {
        probeAt.current = shownAt.at(-1)!;
        flushSync(() => setStage("probe"));
      },
    );
  }, [phase, trial, round.showMs]);

  const nextTrial = useEffectEvent(() => {
    if (results.length >= round.trials) {
      const k = cowanK(round.setSize, results.map((r) => ({ change: r.trial.change, saidChange: r.saidChange })));
      const recorded = recordBest(bestKey(round), Math.round(k * 10) / 10);
      setBest(recorded.isNew || recorded.value > 0 ? recorded : null);
      setPhase("done");
      return;
    }
    setTrial(makeTrial(round.setSize, plan[results.length]));
    setStage("fixation");
  });

  useEffect(() => {
    if (phase !== "playing" || stage !== "feedback") return;
    const id = setTimeout(nextTrial, FEEDBACK_MS);
    return () => clearTimeout(id);
  }, [phase, stage]);

  function start() {
    const changes = changePlan(settings.trials);
    setRound(settings);
    setPlan(changes);
    setResults([]);
    setBest(null);
    setTrial(makeTrial(settings.setSize, changes[0]));
    setStage("fixation");
    setPhase("playing");
  }

  // `at` is the input event's timeStamp (same clock as the frame times).
  function answer(saidChange: boolean, at: number) {
    if (phase !== "playing" || !trial || stage !== "probe") return;
    setResults([
      ...results,
      { trial, saidChange, correct: saidChange === trial.change, rt: Math.max(0, at - probeAt.current) },
    ]);
    setStage("feedback");
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (e.key === "ArrowLeft" || key === "f") answer(false, e.timeStamp);
    else if (e.key === "ArrowRight" || key === "j") answer(true, e.timeStamp);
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
    const example = makeTrial(settings.setSize, true, seededRng(5));
    return (
      <SetupCard
        onStart={countdown.begin}
        countdown
        summary={`${settings.setSize} squares · shown for ${settings.showMs} ms · ${settings.trials} rounds`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Squares" hint="Pick more than you think you can hold: that's what measures capacity">
                <Segmented
                  options={SET_SIZES.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.setSize}
                  onChange={(v) => set("setSize", v)}
                />
              </Field>
              <Field label="Show time" hint={`The squares are visible for ${settings.showMs} ms`}>
                <Segmented
                  options={SHOW_TIMES.map((s) => ({ value: s.value, label: s.label }))}
                  value={settings.showMs}
                  onChange={(v) => set("showMs", v)}
                />
              </Field>
              <Field label="Rounds" hint="Half of them bring back a changed colour">
                <Segmented
                  options={TRIAL_COUNTS.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.trials}
                  onChange={(v) => set("trials", v)}
                />
              </Field>
            </div>
            <div className="grid gap-4 rounded-xl bg-background px-4 py-6 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <span className="text-center text-xs uppercase tracking-wider text-muted">Flash</span>
                <SquareField squares={example.squares} />
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-center text-xs uppercase tracking-wider text-muted">Comes back</span>
                <SquareField squares={[{ ...example.squares[example.probe], color: example.probeColor }]} />
              </div>
              <p className="text-center text-sm text-muted sm:col-span-2">
                That square was {example.squares[example.probe].color}, so the answer is{" "}
                <strong className="text-foreground">Changed</strong>.
              </p>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const answers = results.map((r) => ({ change: r.trial.change, saidChange: r.saidChange }));
    const k = cowanK(round.setSize, answers);
    const { hits, falseAlarms } = rates(answers);
    const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
    const avg = mean(results.map((r) => r.rt));
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            label="Squares held"
            value={k.toFixed(1)}
            best={best && { ...best, value: best.value.toFixed(1) }}
            meta={`${round.setSize} squares · ${round.showMs} ms · ${round.trials} rounds`}
          />
          <dl className="grid w-full max-w-md grid-cols-2 gap-4">
            <Stat label="Changes spotted" value={pct(hits)} />
            <Stat label="False alarms" value={pct(falseAlarms)} />
            <Stat label="Accuracy" value={pct(results.filter((r) => r.correct).length / results.length)} />
            <Stat label="Avg. time" value={avg === null ? "—" : `${Math.round(avg)} ms`} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            Squares held is Cowan&apos;s K: the number of squares × (changes spotted − false
            alarms), which corrects for lucky guesses. Most adults hold about three or four
            {round.setSize <= 4 ? ", so with this few squares you may be hitting the ceiling" : ""}.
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
  const probe = trial.squares[trial.probe];
  const shown =
    stage === "memory"
      ? trial.squares
      : stage === "probe" || stage === "feedback"
        ? [{ ...probe, color: trial.probeColor }]
        : [];
  const prompt = last
    ? last.correct
      ? "Right"
      : trial.change
        ? `Missed it: that square was ${probe.color}`
        : "It was the same colour"
    : stage === "probe"
      ? "Same colour, or changed?"
      : "Watch the squares…";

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
        <SquareField
          squares={shown}
          fixation
          tone={last ? (last.correct ? "border-success" : "border-danger") : "border-transparent"}
        />
        <p
          className={`text-center text-lg font-semibold ${
            last ? (last.correct ? "text-success" : "text-danger") : stage === "probe" ? "text-accent" : "text-muted"
          }`}
          aria-live="polite"
        >
          {prompt}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {([false, true] as const).map((change) => (
            <button
              key={String(change)}
              type="button"
              disabled={stage !== "probe"}
              onPointerDown={(e) => {
                if (e.button === 0) answer(change, e.timeStamp);
              }}
              className="flex touch-manipulation select-none items-center justify-center gap-2 rounded-xl border border-border bg-surface py-4 text-lg font-semibold transition-colors enabled:hover:border-accent enabled:active:bg-accent-soft disabled:opacity-50"
            >
              {change ? "Changed" : "Same"}
              <kbd className="hidden rounded border border-border px-1.5 font-mono text-xs text-muted sm:inline">
                {change ? "J" : "F"}
              </kbd>
            </button>
          ))}
        </div>
        <p className="text-center text-xs text-muted">
          Keep your eyes on the cross · F / ← same, J / → changed · Esc to exit
        </p>
      </div>
    </Card>
  );
}

function SquareField({
  squares,
  fixation = false,
  tone = "border-transparent",
}: {
  squares: readonly { x: number; y: number; color: ColorId }[];
  fixation?: boolean;
  tone?: string;
}) {
  return (
    <div
      className={`relative mx-auto w-full overflow-hidden rounded-xl border-2 bg-background transition-colors ${tone}`}
      style={{
        aspectRatio: `100 / ${FIELD_H}`,
        // Short enough that Same and Changed stay on screen without scrolling.
        maxWidth: `min(100%, calc((100svh - 24rem) * ${100 / FIELD_H}))`,
      }}
    >
      {fixation && (
        <span aria-hidden className="absolute left-1/2 top-1/2 -translate-1/2 text-2xl font-light text-muted">
          +
        </span>
      )}
      {squares.map((s, i) => (
        <span
          key={i}
          aria-hidden
          data-color={s.color}
          className="absolute -translate-1/2 rounded-md border border-black/15"
          style={{
            left: `${s.x}%`,
            top: `${(s.y / FIELD_H) * 100}%`,
            width: `${SIZE}%`,
            height: `${(SIZE / FIELD_H) * 100}%`,
            background: colorVar(s.color),
          }}
        />
      ))}
    </div>
  );
}
