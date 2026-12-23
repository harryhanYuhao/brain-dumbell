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
import { eventTime } from "../lib/event-time";
import { createSettingsStore } from "../lib/settings-store";
import { mean } from "../lib/stats";
import { recordBest } from "../lib/stored-value";
import { makeRun, MAX_ERROR_MS, meanAbsolute, positionAt, timingError, TRACK, type Run } from "./arrival-time";
import {
  arrivalTimeSettings,
  bestKey,
  HIDDEN_CHOICES,
  HIDDEN_RANGES,
  TRIAL_CHOICES,
  type Hidden,
  type Settings,
} from "./settings";

const store = createSettingsStore(arrivalTimeSettings);

/** The pause with the ball on its mark before it sets off. */
export const READY_MS = 700;
/** How long the result of each run stays up. */
export const FEEDBACK_MS = 1300;

type Phase = "idle" | "playing" | "done";
type Stage = "ready" | "moving" | "feedback";
/** `ms` is when the press came, from when the ball set off; `error` is capped. */
type Result = { run: Run; ms: number; error: number; pressed: boolean };

const HIDDEN_LABELS: Record<Hidden, string> = { short: "Short", medium: "Medium", long: "Long" };
const BOARD_HEIGHT = 90;

function describe(error: number) {
  if (Math.abs(error) < 15) return "Spot on";
  if (Math.abs(error) >= MAX_ERROR_MS) return error < 0 ? "Over a second early" : "Over a second late";
  return error < 0 ? `${-error} ms early` : `${error} ms late`;
}

export function ArrivalTimeGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [run, setRun] = useState<Run | null>(null);
  const [runIndex, setRunIndex] = useState(0);
  const [stage, setStage] = useState<Stage>("ready");
  const [results, setResults] = useState<Result[]>([]);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const ball = useRef<SVGCircleElement>(null);
  const setOffAt = useRef<number | null>(null);

  function newRun(s: Settings) {
    setRun(makeRun(HIDDEN_RANGES[s.hidden]));
    setStage("ready");
  }

  function start() {
    setRound(settings);
    setRunIndex(0);
    setResults([]);
    setBest(null);
    newRun(settings);
    setPhase("playing");
  }

  useEffect(() => {
    if (phase !== "playing" || stage !== "ready") return;
    const id = setTimeout(() => setStage("moving"), READY_MS);
    return () => clearTimeout(id);
  }, [phase, stage, run]);

  function record(ms: number, pressed: boolean) {
    if (!run) return;
    setResults([...results, { run, ms, error: timingError(run, ms), pressed }]);
    setStage("feedback");
  }

  const missed = useEffectEvent((ms: number) => record(ms, false));

  // Roll the ball on animation frames, straight to the DOM; give up once it's
  // well past the line.
  useEffect(() => {
    if (phase !== "playing" || stage !== "moving" || !run) return;
    setOffAt.current = null;
    let raf = 0;
    const frame = (now: number) => {
      setOffAt.current ??= now;
      const ms = now - setOffAt.current;
      ball.current?.setAttribute("cx", String(positionAt(run, ms)));
      if (ms > run.arriveMs + MAX_ERROR_MS) return missed(ms);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, stage, run]);

  // `at` is the input event's time (same clock as the frame times).
  function press(at: number) {
    if (phase !== "playing" || stage !== "moving" || setOffAt.current === null) return;
    record(at - setOffAt.current, true);
  }

  const nextRun = useEffectEvent(() => {
    if (results.length < round.trials) {
      setRunIndex(runIndex + 1);
      return newRun(round);
    }
    setBest(recordBest(bestKey(round), meanAbsolute(results.map((r) => r.error))));
    setPhase("done");
  });

  useEffect(() => {
    if (phase !== "playing" || stage !== "feedback") return;
    const id = setTimeout(nextRun, FEEDBACK_MS);
    return () => clearTimeout(id);
  }, [phase, stage]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.ctrlKey || e.metaKey || e.altKey || (e.key !== " " && e.key !== "Enter")) return;
    e.preventDefault();
    if (!e.repeat) press(eventTime(e));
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
    const [lo, hi] = HIDDEN_RANGES[settings.hidden];
    return (
      <SetupCard
        levels={store}
        onStart={countdown.begin}
        countdown
        summary={`${settings.trials} runs · hidden for ${lo / 1000}–${hi / 1000} s`}
        settings={
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Tunnel" hint={`The ball is out of sight for ${lo / 1000} to ${hi / 1000} seconds before it reaches the line`}>
              <Segmented
                options={HIDDEN_CHOICES.map((h) => ({ value: h, label: HIDDEN_LABELS[h] }))}
                value={settings.hidden}
                onChange={(v) => set("hidden", v)}
              />
            </Field>
            <Field label="Runs" hint="How many balls to time">
              <Segmented
                options={TRIAL_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                value={settings.trials}
                onChange={(v) => set("trials", v)}
              />
            </Field>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const errors = results.map((r) => r.error);
    const score = meanAbsolute(errors);
    const bias = Math.round(mean(errors) ?? 0);
    const closest = Math.min(...errors.map(Math.abs));
    const close = errors.filter((e) => Math.abs(e) <= 50).length;
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={arrivalTimeSettings.levelOf(round)}
            label="Timing error"
            value={`${score} ms`}
            best={best && { ...best, value: `${best.value} ms` }}
            meta={`${results.length} runs · ${HIDDEN_LABELS[round.hidden].toLowerCase()} tunnel · average, early or late · lower is better`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="You tend to be" value={Math.abs(bias) < 15 ? "On time" : bias < 0 ? `${-bias} ms early` : `${bias} ms late`} />
            <Stat label="Closest" value={`${closest} ms`} />
            <Stat label="Within 50 ms" value={`${close}/${results.length}`} />
          </dl>
          <ErrorPlot results={results} range={HIDDEN_RANGES[round.hidden]} />
          <p className="max-w-md text-sm text-muted">
            Catching a ball or pulling out into traffic means keeping track of something you can&apos;t fully see. In
            this &ldquo;prediction motion&rdquo; task you carry the ball&apos;s motion on in your head, and your timing
            spreads out the longer it stays hidden, much as it does when you judge any stretch of time (Tresilian,
            1995). Follow the hidden ball with your eyes: it helps.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Play again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  if (!run) return null;
  const last = stage === "feedback" ? results.at(-1) : undefined;
  const ghostX = last && Math.min(TRACK.width - 6, positionAt(last.run, last.ms));
  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Run {runIndex + 1} <span className="text-muted">of {round.trials}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {results.length ? `${meanAbsolute(results.map((r) => r.error))} ms` : "—"}{" "}
            <span className="text-muted">average error</span>
          </span>
        </div>
        <ProgressBar value={results.length / round.trials} />
        <div
          onPointerDown={(e) => {
            if (e.button === 0) press(eventTime(e));
          }}
          className="cursor-pointer touch-manipulation select-none rounded-2xl bg-background"
        >
          <svg
            viewBox={`0 0 ${TRACK.width} ${BOARD_HEIGHT}`}
            className="block w-full"
            role="img"
            aria-label="A ball rolling towards a red line inside a tunnel"
          >
            <line x1={0} y1={64} x2={TRACK.width} y2={64} className="stroke-border" strokeWidth={2} />
            {/* A new circle for each run, so it starts from its mark however far the last one rolled. */}
            <circle key={runIndex} ref={ball} cx={run.from} cy={54} r={9} className="fill-accent" />
            <rect x={run.tunnelAt} y={22} width={TRACK.width - run.tunnelAt + 8} height={46} rx={6} className="fill-muted" />
            <line x1={TRACK.finish} y1={12} x2={TRACK.finish} y2={78} className="stroke-peg-red" strokeWidth={3} />
            {last && ghostX !== undefined && (
              <circle
                data-testid="ghost"
                cx={ghostX}
                cy={54}
                r={9}
                className={Math.abs(last.error) <= 50 ? "fill-success/70 stroke-success" : "fill-accent/50 stroke-accent"}
                strokeWidth={2}
              />
            )}
          </svg>
        </div>
        <p
          className={`h-6 text-center text-sm font-semibold ${
            last ? (Math.abs(last.error) <= 50 ? "text-success" : "text-danger") : "text-muted"
          }`}
          aria-live="polite"
        >
          {last
            ? last.pressed
              ? `${describe(last.error)} · the circle shows where the ball really was`
              : "Missed it: the ball went by"
            : stage === "ready"
              ? "Get ready…"
              : "Press when the ball crosses the red line"}
        </p>
        <p className="text-center text-xs text-muted">Space, Enter or tap the track · Esc to exit</p>
      </div>
    </Card>
  );
}

/** Each run's error against how long the ball was hidden. */
function ErrorPlot({ results, range: [lo, hi] }: { results: Result[]; range: readonly [number, number] }) {
  const LIMIT = 500;
  const x = (ms: number) => 8 + ((ms - lo) / Math.max(1, hi - lo)) * 84;
  const y = (error: number) => 30 - (Math.max(-LIMIT, Math.min(LIMIT, error)) / LIMIT) * 24;
  return (
    <figure className="flex w-full max-w-sm flex-col items-center gap-1">
      <svg viewBox="0 0 100 60" className="w-full rounded-xl bg-background" role="img" aria-label="Your errors against how long the ball was hidden">
        <line x1={4} y1={30} x2={96} y2={30} className="stroke-border" strokeWidth={0.6} />
        <text x={3} y={9} className="fill-muted text-[4px]">
          late
        </text>
        <text x={3} y={55} className="fill-muted text-[4px]">
          early
        </text>
        {results.map((r, i) => (
          <circle key={i} cx={x(r.run.hiddenMs)} cy={y(r.error)} r={1.6} className="fill-accent" />
        ))}
      </svg>
      <figcaption className="text-xs text-muted">
        Across: time hidden, {lo / 1000}–{hi / 1000} s · Up and down: late or early, to ±{LIMIT} ms
      </figcaption>
    </figure>
  );
}
