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
import { rate } from "../lib/stats";
import { asRecord, createStoredValue, pickBool, pickOne, recordBest } from "../lib/stored-value";
import {
  DURATIONS,
  makeTrial,
  ringPath,
  SPOKE_COUNT,
  SPOKES,
  spokePoint,
  starPath,
  TARGET_RING,
  threshold,
  trianglePath,
  type Gap,
  type Trial,
} from "./flash-field";

const TRIAL_COUNTS = [20, 30, 40] as const;

type Settings = { clutter: boolean; trials: number };
const DEFAULTS: Settings = { clutter: false, trials: 30 };

const store = createStoredValue("brain-dumbell:flash-field-settings", DEFAULTS, (raw) => {
  const r = asRecord(raw);
  return {
    clutter: pickBool(r.clutter, DEFAULTS.clutter),
    trials: pickOne(r.trials, TRIAL_COUNTS, DEFAULTS.trials),
  };
});

export const bestKey = (s: Settings) =>
  `brain-dumbell:flash-field-best:${s.clutter ? "clutter" : "clear"}|${s.trials}`;

export const FIXATION_MS = 600;
export const MASK_MS = 300;
export const FEEDBACK_MS = 900;
// A flash that ran this much over (say the tab was hidden mid-flash) is
// thrown away and shown again.
const OVERRUN_MS = 50;

/** Location keys laid out like the directions: the number pad, or Q W E / A D / Z X C. */
const SPOKE_KEYS: Record<string, number> = {
  "8": 0, w: 0, "9": 1, e: 1, "6": 2, d: 2, "3": 3, c: 3,
  "2": 4, x: 4, "1": 5, z: 5, "4": 6, a: 6, "7": 7, q: 7,
};

type Stage = "fixation" | "flash" | "mask" | "respond" | "feedback";
type Result = { level: number; gapRight: boolean; spokeRight: boolean; correct: boolean; spoke: number };
type Phase = "idle" | "playing" | "done";

export function FlashFieldGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [trial, setTrial] = useState<(Trial & { level: number }) | null>(null);
  const [stage, setStage] = useState<Stage>("fixation");
  const [gap, setGap] = useState<Gap | null>(null);
  const [spoke, setSpoke] = useState<number | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [score, setScore] = useState<number | null>(null);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const staircase = useRef<Staircase>(startStaircase());

  function newTrial(level: number, clutter: boolean) {
    setTrial({ ...makeTrial(clutter), level });
    setGap(null);
    setSpoke(null);
    setStage("fixation");
  }

  const retry = useEffectEvent(() => {
    if (trial) newTrial(trial.level, round.clutter);
  });

  // fixation → the flash → the mask → answer.
  useEffect(() => {
    if (phase !== "playing" || !trial) return;
    const planned = DURATIONS[trial.level];
    return playFrames(
      [
        { ms: FIXATION_MS, show: () => flushSync(() => setStage("fixation")) },
        { ms: planned, show: () => flushSync(() => setStage("flash")) },
        { ms: MASK_MS, show: () => flushSync(() => setStage("mask")) },
      ],
      (shownAt) => {
        if (shownAt[2] - shownAt[1] > planned + OVERRUN_MS) retry();
        else flushSync(() => setStage("respond"));
      },
    );
  }, [phase, trial]);

  const nextTrial = useEffectEvent(() => {
    if (results.length >= round.trials) {
      const ms = threshold(results.map((r) => r.level), staircase.current.reversals);
      setScore(ms);
      setBest(recordBest(bestKey(round), ms));
      setPhase("done");
      return;
    }
    newTrial(staircase.current.level, round.clutter);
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
    setScore(null);
    setBest(null);
    newTrial(0, settings.clutter);
    setPhase("playing");
  }

  function complete(g: Gap, s: number) {
    if (!trial) return;
    const gapRight = g === trial.gap;
    const spokeRight = s === trial.spoke;
    const correct = gapRight && spokeRight;
    staircase.current = stepStaircase(staircase.current, correct, DURATIONS.length - 1);
    setGap(g);
    setSpoke(s);
    setResults([...results, { level: trial.level, gapRight, spokeRight, correct, spoke: s }]);
    setStage("feedback");
  }

  function answerGap(g: Gap) {
    if (phase !== "playing" || stage !== "respond") return;
    if (spoke === null) setGap(g);
    else complete(g, spoke);
  }

  function answerSpoke(s: number) {
    if (phase !== "playing" || stage !== "respond") return;
    if (gap === null) setSpoke(s);
    else complete(gap, s);
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      return answerGap(e.key === "ArrowUp" ? "up" : "down");
    }
    const s = SPOKE_KEYS[e.key.toLowerCase()];
    if (s !== undefined) answerSpoke(s);
  });

  useEffect(() => {
    if (phase !== "playing") return;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  const countdown = useCountdown(start);
  if (countdown.screen) return countdown.screen;

  if (phase === "idle") {
    // Seeded, so the server and browser draw the same example.
    const example = { ...makeTrial(settings.clutter, seededRng(4)), level: 0 };
    return (
      <SetupCard
        onStart={countdown.begin}
        countdown
        summary={`${settings.trials} flashes · ${settings.clutter ? "with clutter" : "clear field"}`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field
                label="Clutter"
                hint={
                  settings.clutter
                    ? "The star hides among 23 outline triangles. Much harder"
                    : "Just the ring and the star on a clear field"
                }
              >
                <Segmented
                  options={[
                    { value: "off", label: "Off" },
                    { value: "on", label: "On" },
                  ]}
                  value={settings.clutter ? "on" : "off"}
                  onChange={(v) => store.save({ ...settings, clutter: v === "on" })}
                />
              </Field>
              <Field label="Flashes" hint="More flashes give a steadier score">
                <Segmented
                  options={TRIAL_COUNTS.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.trials}
                  onChange={(v) => store.save({ ...settings, trials: v })}
                />
              </Field>
            </div>
            <div className="flex flex-col items-center gap-3 rounded-xl bg-background px-4 py-6 text-center">
              <span className="text-xs uppercase tracking-wider text-muted">Example flash</span>
              <div className="w-full max-w-56">
                <Scene trial={example} stage="flash" />
              </div>
              <span className="text-sm text-muted">
                Gap at the <strong className="text-foreground">{example.gap === "up" ? "top" : "bottom"}</strong>,
                star at the <strong className="text-foreground">{SPOKES[example.spoke]}</strong>.
              </span>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
    const passed = results.filter((r) => r.correct).map((r) => DURATIONS[r.level]);
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            label="Flash time"
            value={`${score ?? DURATIONS[0]} ms`}
            best={best && { ...best, value: `${best.value} ms` }}
            meta={`${round.clutter ? "with clutter" : "clear field"} · ${round.trials} flashes · lower is faster`}
          />
          <dl className="grid w-full max-w-md grid-cols-2 gap-4">
            <Stat label="Both right" value={pct(rate(results, (r) => r.correct))} />
            <Stat label="Fastest pass" value={passed.length ? `${Math.min(...passed)} ms` : "—"} />
            <Stat label="Centre right" value={pct(rate(results, (r) => r.gapRight))} />
            <Stat label="Star found" value={pct(rate(results, (r) => r.spokeRight))} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            Flash time is the shortest flash at which you get both answers right about 7 times
            in 10. In the ACTIVE study, about ten hours on this kind of task made older adults
            much quicker at it, and the gain was still there ten years later.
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
  const prompt = last
    ? last.correct
      ? "Both right"
      : !last.spokeRight && !last.gapRight
        ? `Star was at the ${SPOKES[trial.spoke]}, gap at the ${trial.gap === "up" ? "top" : "bottom"}`
        : !last.spokeRight
          ? `The star was at the ${SPOKES[trial.spoke]}`
          : `The gap was at the ${trial.gap === "up" ? "top" : "bottom"}`
    : stage === "respond"
      ? gap === null && spoke === null
        ? "Where was the star, and where was the gap?"
        : gap === null
          ? "And the gap?"
          : "And the star?"
      : "Look at the centre";

  return (
    <Card>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            {Math.min(results.length + 1, round.trials)} <span className="text-muted">of {round.trials}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {DURATIONS[trial.level]} ms <span className="text-muted">flash</span>
          </span>
        </div>
        <ProgressBar value={results.length / round.trials} />
        <div className="relative mx-auto w-full" style={{ maxWidth: "min(28rem, calc(100svh - 19rem))" }}>
          <Scene trial={trial} stage={stage} />
          {(stage === "respond" || stage === "feedback") &&
            Array.from({ length: SPOKE_COUNT }, (_, s) => {
              const { x, y } = spokePoint(s, TARGET_RING);
              const tone =
                stage === "feedback"
                  ? s === trial.spoke
                    ? "border-success bg-success/80"
                    : s === spoke
                      ? "border-danger bg-danger/70"
                      : "border-border bg-surface"
                  : s === spoke
                    ? "border-accent bg-accent"
                    : "border-border bg-surface hover:border-accent";
              return (
                <button
                  key={s}
                  type="button"
                  aria-label={`Star at the ${SPOKES[s]}`}
                  aria-pressed={s === spoke}
                  disabled={stage !== "respond"}
                  onClick={() => answerSpoke(s)}
                  className={`absolute size-[12%] -translate-1/2 touch-manipulation rounded-full border-2 transition-colors ${tone}`}
                  style={{ left: `${x}%`, top: `${y}%` }}
                />
              );
            })}
        </div>
        <p
          className={`text-center text-lg font-semibold ${
            last ? (last.correct ? "text-success" : "text-danger") : stage === "respond" ? "text-accent" : "text-muted"
          }`}
          aria-live="polite"
        >
          {prompt}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {(["up", "down"] as const).map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={gap === g}
              disabled={stage !== "respond"}
              onClick={() => answerGap(g)}
              className={`flex touch-manipulation items-center justify-center gap-2 rounded-xl border py-3 font-semibold transition-colors ${
                stage === "feedback" && g === trial.gap
                  ? "border-success"
                  : gap === g
                    ? "border-accent bg-accent-soft"
                    : "border-border bg-surface enabled:hover:border-accent"
              } disabled:cursor-default`}
            >
              <svg viewBox="0 0 20 20" className="size-6" aria-hidden>
                <path d={ringPath(10, 10, 6.5, g)} fill="none" stroke="currentColor" strokeWidth={2.4} />
              </svg>
              Gap at {g === "up" ? "top" : "bottom"}
              <kbd className="hidden rounded border border-border px-1.5 font-mono text-xs text-muted sm:inline">
                {g === "up" ? "↑" : "↓"}
              </kbd>
            </button>
          ))}
        </div>
        <p className="text-center text-xs text-muted">
          Tap where the star was, or use the number pad or Q W E / A D / Z X C · ↑ ↓ for the gap · Esc to exit
        </p>
      </div>
    </Card>
  );
}

function Scene({ trial, stage }: { trial: Trial; stage: Stage }) {
  const star = spokePoint(trial.spoke, TARGET_RING);
  const showTarget = stage === "flash" || stage === "feedback";
  return (
    <svg viewBox="0 0 100 100" className="block aspect-square w-full rounded-2xl bg-background text-foreground" aria-hidden>
      <rect x={41} y={41} width={18} height={18} rx={3} fill="none" className="stroke-border" strokeWidth={0.8} />
      {stage === "fixation" && <circle cx={50} cy={50} r={1} fill="currentColor" />}
      {showTarget && (
        <>
          <path d={ringPath(50, 50, 5, trial.gap)} fill="none" stroke="currentColor" strokeWidth={1.7} />
          {stage === "flash" &&
            trial.distractors.map((p, i) => (
              <path key={i} d={trianglePath(p.x, p.y, 3)} fill="none" stroke="currentColor" strokeWidth={0.9} />
            ))}
          {stage === "flash" && <path d={starPath(star.x, star.y, 3.6)} fill="currentColor" />}
        </>
      )}
      {stage === "mask" &&
        trial.mask.map((s, i) => (
          <line key={i} {...s} stroke="currentColor" strokeWidth={1.1} strokeLinecap="round" />
        ))}
    </svg>
  );
}
