"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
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
import { playFrames } from "../lib/frames";
import { createSettingsStore } from "../lib/settings-store";
import { mean } from "../lib/stats";
import { recordBest } from "../lib/stored-value";
import {
  accuracy,
  CUE_MS,
  DIRECTIONS,
  isCorrect,
  makeTrials,
  opposite,
  type Direction,
  type Response,
  type Side,
  type Trial,
} from "./look-away";
import { bestKey, lookAwaySettings, TARGET_TIMES, TRIAL_CHOICES, type Settings } from "./settings";

const store = createSettingsStore(lookAwaySettings);

/** How long each answer's feedback stays up. */
export const FEEDBACK_MS = 600;
/** How long to wait for an answer once the arrow is covered. */
export const ANSWER_MS = 4000;

type Phase = "idle" | "playing" | "done";
/** wait at the cross → flash on one side → arrow on the other → arrow covered → feedback */
type Stage = "fixation" | "cue" | "target" | "mask" | "feedback";

const ARROWS: Record<Direction, string> = { left: "←", up: "↑", right: "→" };
const KEYS: Record<string, Direction> = { ArrowLeft: "left", ArrowUp: "up", ArrowRight: "right" };
const AT_SIDE: Record<Side, string> = { left: "left-[5%]", right: "right-[5%]" };

export function LookAwayGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [trials, setTrials] = useState<Trial[]>([]);
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<Stage>("fixation");
  const [responses, setResponses] = useState<Response[]>([]);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const targetAt = useRef(0);
  const stopFrames = useRef<(() => void) | null>(null);

  const trial = trials[index];

  // Each trial: the cross for a varying wait, the flash, then the arrow for
  // exactly its time before the cover goes over it.
  useEffect(() => {
    if (phase !== "playing" || !trial) return;
    const stop = playFrames(
      [
        { ms: trial.fixationMs, show: () => flushSync(() => setStage("fixation")) },
        { ms: CUE_MS, show: () => flushSync(() => setStage("cue")) },
        {
          ms: round.targetMs,
          show: (now) => {
            targetAt.current = now;
            flushSync(() => setStage("target"));
          },
        },
      ],
      () => flushSync(() => setStage((s) => (s === "target" ? "mask" : s))),
    );
    stopFrames.current = stop;
    return stop;
  }, [phase, trial, round.targetMs]);

  function start() {
    setRound(settings);
    setTrials(makeTrials(settings.trials));
    setIndex(0);
    setResponses([]);
    setBest(null);
    setStage("fixation");
    setPhase("playing");
  }

  // `at` is the input event's time (same clock as the frame times).
  function answer(choice: Direction | null, at: number) {
    if (phase !== "playing" || !trial || (stage !== "target" && stage !== "mask")) return;
    stopFrames.current?.();
    setResponses([...responses, { trial, answer: choice, rt: choice ? Math.max(0, at - targetAt.current) : null }]);
    setStage("feedback");
  }

  const tooSlow = useEffectEvent(() => answer(null, performance.now()));

  useEffect(() => {
    if (phase !== "playing" || stage !== "mask") return;
    const id = setTimeout(tooSlow, ANSWER_MS);
    return () => clearTimeout(id);
  }, [phase, stage]);

  const nextTrial = useEffectEvent(() => {
    if (index + 1 < trials.length) {
      setIndex(index + 1);
      setStage("fixation");
      return;
    }
    setBest(recordBest(bestKey(round), accuracy(responses)));
    setPhase("done");
  });

  useEffect(() => {
    if (phase !== "playing" || stage !== "feedback") return;
    const id = setTimeout(nextTrial, FEEDBACK_MS);
    return () => clearTimeout(id);
  }, [phase, stage]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const direction = KEYS[e.key];
    if (!direction) return;
    e.preventDefault();
    answer(direction, eventTime(e));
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
        summary={`${settings.trials} arrows · each shown for ${settings.targetMs} ms`}
        settings={
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Arrow time" hint="How long the arrow shows before it's covered">
              <Segmented
                options={TARGET_TIMES.map((ms) => ({ value: ms, label: `${ms} ms` }))}
                value={settings.targetMs}
                onChange={(v) => set("targetMs", v)}
              />
            </Field>
            <Field label="Arrows" hint="How many trials">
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
    const right = responses.filter(isCorrect);
    const rt = mean(right.map((r) => r.rt ?? 0));
    const missed = responses.filter((r) => r.answer === null).length;
    const pct = accuracy(responses);
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={lookAwaySettings.levelOf(round)}
            label="Accuracy"
            value={`${pct}%`}
            best={best && { ...best, value: `${best.value}%` }}
            meta={`${responses.length} arrows · ${round.targetMs} ms each · chance is 33%`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Arrows read" value={`${right.length}/${responses.length}`} />
            <Stat label="Answer time" value={rt === null ? "—" : `${Math.round(rt)} ms`} />
            <Stat label="Too slow" value={missed} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            Your eyes jump to anything that flashes up at the edge of your vision; looking the other way means
            stopping that reflex. This antisaccade task, first described by Hallett in 1978, is one of the main tests of
            inhibition in research on executive function (Miyake and colleagues, 2000). The arrow is too brief to read
            unless your eyes are already heading away from the flash.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Play again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  if (!trial) return null;
  const response = stage === "feedback" ? responses.at(-1) : undefined;
  const targetSide = opposite(trial.cue);
  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            {index + 1} <span className="text-muted">of {trials.length}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {responses.filter(isCorrect).length} <span className="text-muted">right</span>
          </span>
        </div>
        <ProgressBar value={responses.length / trials.length} />
        <div className="relative h-44 w-full select-none overflow-hidden rounded-2xl bg-background">
          <span
            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl font-bold ${
              response ? (isCorrect(response) ? "text-success" : "text-danger") : "text-muted"
            }`}
          >
            {response ? (isCorrect(response) ? "✓" : response.answer ? "✗" : "Too slow") : "+"}
          </span>
          {stage === "cue" && (
            <span
              data-testid="flash"
              className={`absolute top-1/2 size-3 -translate-y-1/2 bg-foreground ${AT_SIDE[trial.cue]}`}
            />
          )}
          {(stage === "target" || stage === "mask" || stage === "feedback") && (
            <span
              className={`absolute top-1/2 grid size-8 -translate-y-1/2 place-items-center border-2 border-foreground ${AT_SIDE[targetSide]}`}
            >
              {stage === "mask" ? (
                <Mask />
              ) : (
                <span
                  data-testid="arrow"
                  className={`text-base leading-none font-bold ${
                    response ? (isCorrect(response) ? "text-success" : "text-danger") : ""
                  }`}
                >
                  {ARROWS[trial.arrow]}
                </span>
              )}
            </span>
          )}
        </div>
        <div className="flex justify-center gap-3">
          {DIRECTIONS.map((d) => (
            <button
              key={d}
              type="button"
              aria-label={d[0].toUpperCase() + d.slice(1)}
              onPointerDown={(e) => {
                if (e.button === 0) answer(d, eventTime(e));
              }}
              className="grid size-16 touch-manipulation place-items-center rounded-2xl border border-border text-2xl font-bold transition active:scale-95 enabled:hover:border-accent"
            >
              {ARROWS[d]}
            </button>
          ))}
        </div>
        <p className="text-center text-xs text-muted">
          Look away from the flash: the arrow is on the other side · answer with ← ↑ → · Esc to exit
        </p>
      </div>
    </Card>
  );
}

/** Grey cross-hatching over where the arrow was. */
function Mask() {
  const offsets = [-6, -3, 0, 3, 6];
  return (
    <svg viewBox="0 0 10 10" className="size-full" role="img" aria-label="Covered">
      <g className="stroke-muted" strokeWidth={0.7}>
        {offsets.map((o) => (
          <line key={`a${o}`} x1={o} y1={0} x2={o + 10} y2={10} />
        ))}
        {offsets.map((o) => (
          <line key={`b${o}`} x1={10 - o} y1={0} x2={-o} y2={10} />
        ))}
      </g>
    </svg>
  );
}
