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
} from "../components/ui";
import { SetupCard } from "../components/SetupCard";
import { useCountdown } from "../components/Countdown";
import { mean } from "../lib/stats";
import { recordBest } from "../lib/stored-value";
import { createSettingsStore } from "../lib/settings-store";
import { assess, makeRun, markerAt, RING, signalsFor, STEPS, type Tick } from "./vigilance";
import { bestKey, LENGTH_CHOICES, TICK_CHOICES, vigilanceSettings, type Settings } from "./settings";

const store = createSettingsStore(vigilanceSettings);

/** How long the immediate "caught it / wrong step / missed it" cue stays up. */
export const CUE_MS = 650;

type Phase = "idle" | "playing" | "done";
type Report = ReturnType<typeof assess> & { reactions: number[] };
/** `window` is the tick the cue is about, so a miss can point at the lost skip. */
type Cue = { kind: "hit" | "false" | "miss"; window: number };

const CUE_TEXT: Record<Cue["kind"], string> = {
  hit: "Caught it",
  false: "Wrong — that step was a normal one",
  miss: "Missed a skip — it jumped two steps",
};

export function VigilanceGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [run, setRun] = useState<Tick[]>([]);
  const [tick, setTick] = useState(0);
  const [report, setReport] = useState<Report | null>(null);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const [cue, setCue] = useState<Cue | null>(null);

  // The tick loop and the press window read these rather than state, so a
  // press lands on the tick it happened in even if the render lags behind.
  const tickRef = useRef(0);
  const movedAt = useRef(0);
  const pressed = useRef<boolean[]>([]);
  const reactions = useRef<(number | null)[]>([]);
  const cueTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Says what just happened, then takes the cue down again. */
  function showCue(kind: Cue["kind"], window: number) {
    setCue({ kind, window });
    if (cueTimer.current) clearTimeout(cueTimer.current);
    cueTimer.current = setTimeout(() => {
      cueTimer.current = null;
      setCue(null);
    }, CUE_MS);
  }

  /** Takes the cue down now, e.g. when the board is about to go away. */
  function clearCue() {
    if (cueTimer.current) clearTimeout(cueTimer.current);
    cueTimer.current = null;
    setCue(null);
  }

  function start() {
    // Nothing is lost by starting the marker moving at once: the first tick is
    // never a skip, so the opening window is always a normal step.
    clearCue();
    const next = makeRun(settings.ticks, signalsFor(settings.ticks));
    tickRef.current = 1;
    movedAt.current = performance.now();
    pressed.current = Array(settings.ticks).fill(false);
    reactions.current = Array(settings.ticks).fill(null);
    setRound(settings);
    setRun(next);
    setTick(1);
    setReport(null);
    setBest(null);
    setPhase("playing");
  }

  const finish = useEffectEvent(() => {
    clearCue();
    const outcome = assess(run, pressed.current);
    const times = reactions.current.filter((r, i) => r !== null && run[i] === 2) as number[];
    setReport({ ...outcome, reactions: times });
    setBest(recordBest(bestKey(round), outcome.score));
    setPhase("done");
  });

  // One tick at a time, chained, so a slow frame doesn't bunch the marker up.
  useEffect(() => {
    if (phase !== "playing") return;
    let id: ReturnType<typeof setTimeout>;
    const step = () => {
      // The window that just closed is now known: a skip in it with no press
      // is a miss, and it is answered for on the spot rather than at the end.
      const closed = tickRef.current - 1;
      if (run[closed] === 2 && !pressed.current[closed]) showCue("miss", closed);
      const next = tickRef.current + 1;
      tickRef.current = next;
      movedAt.current = performance.now();
      setTick(next);
      // The last move still gets a full window to be answered in.
      if (next < round.ticks) id = setTimeout(step, round.tickMs);
      else id = setTimeout(finish, round.tickMs);
    };
    id = setTimeout(step, round.tickMs);
    return () => clearTimeout(id);
  }, [phase, round, run]);

  /**
   * Credits the press to the tick it is in and answers it at once: a press on a
   * skip is a catch, a press on a normal step is the mistake to learn from.
   * Further presses in the same tick are ignored, so mashing gains nothing.
   */
  function press() {
    if (phase !== "playing") return;
    const window = tickRef.current - 1;
    if (window < 0 || window >= pressed.current.length || pressed.current[window]) return;
    pressed.current[window] = true;
    reactions.current[window] = performance.now() - movedAt.current;
    showCue(run[window] === 2 ? "hit" : "false", window);
  }

  function leave() {
    clearCue();
    setPhase("idle");
  }

  // Only the timer needs taking down on unmount; the screen clears its own cue.
  useEffect(() => () => {
    if (cueTimer.current) clearTimeout(cueTimer.current);
  }, []);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return leave();
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key !== " " && e.key !== "Enter") return;
    const target = e.target as Element | null;
    // Buttons and fields handle their own keys.
    if (target?.closest?.("button, a, input, textarea, select")) return;
    e.preventDefault();
    press();
  });

  useEffect(() => {
    if (phase === "idle") return;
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
        summary={`${settings.ticks} ticks · ${signalsFor(settings.ticks)} skips · ${settings.tickMs / 1000} s apart`}
        settings={
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Tick speed" hint={`The marker moves every ${settings.tickMs} ms`}>
              <Segmented
                options={TICK_CHOICES.map((ms) => ({ value: ms, label: `${ms / 1000} s` }))}
                value={settings.tickMs}
                onChange={(v) => set("tickMs", v)}
              />
            </Field>
            <Field
              label="Length"
              hint={`${settings.ticks} ticks — about ${Math.round((settings.ticks * settings.tickMs) / 1000)} s a run`}
            >
              <Segmented
                options={LENGTH_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                value={settings.ticks}
                onChange={(v) => set("ticks", v)}
              />
            </Field>
          </div>
        }
      />
    );
  }

  if (phase === "done" && report) {
    const average = mean(report.reactions);
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={vigilanceSettings.levelOf(round)}
            label="Net catches"
            value={report.score}
            best={best}
            meta={`${round.ticks} ticks · ${report.signals} skips · ${round.tickMs / 1000} s apart · higher is better`}
          />
          <dl className="grid w-full max-w-md grid-cols-2 gap-4">
            <Stat label="Skips caught" value={`${report.hits}/${report.signals}`} />
            <Stat label="Missed" value={report.misses} />
            <Stat label="False alarms" value={report.falseAlarms} />
            <Stat label="Average reaction" value={average === null ? "—" : `${Math.round(average)} ms`} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            This is Mackworth&rsquo;s clock from 1943, built to study the radar operators watching
            for blips on the screen. He found that misses climb steadily after the first half hour:
            vigilance fades most when the task is long, monotonous and gives nothing back. A wrong
            press here cancels a catch, which is why mashing the key is no help at all; a skip that
            slips past is called out in red the moment the marker jumps it.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Try again</PrimaryButton>
            <SecondaryButton onClick={leave}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  const marker = markerAt(run, tick);
  // On a miss the marker has already jumped, so point at the dot it jumped over.
  const skipped = cue?.kind === "miss" ? (markerAt(run, cue.window) + 1) % STEPS : -1;
  const markerTone = cue === null ? "fill-accent" : cue.kind === "hit" ? "fill-success" : "fill-danger";
  return (
    <Card>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="font-medium tabular-nums">
            Tick {tick} <span className="text-muted">of {round.ticks}</span>
          </span>
          <ExitButton onClick={leave} />
          <span className="font-medium tabular-nums text-muted">{round.tickMs} ms</span>
        </div>
        <ProgressBar value={tick / round.ticks} />
        <button
          type="button"
          aria-label="Catch the skip: press when the marker jumps two steps"
          onPointerDown={(e) => {
            if (e.button === 0) press();
          }}
          onKeyDown={(e) => {
            if (
              (e.key === " " || e.key === "Enter") &&
              !e.repeat &&
              !e.ctrlKey &&
              !e.metaKey &&
              !e.altKey
            ) {
              e.preventDefault();
              press();
            }
          }}
          className="mx-auto block w-full max-w-md touch-manipulation select-none rounded-2xl outline-offset-4"
        >
          <svg
            viewBox="0 0 100 100"
            className="block aspect-square w-full rounded-2xl bg-background"
            aria-hidden
          >
            <circle cx={50} cy={50} r={40} className="fill-none stroke-border" strokeWidth={0.6} />
            {RING.map((p, i) => (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={i === skipped ? 5.5 : 3.5}
                className={i === skipped ? "fill-danger" : "fill-border"}
              />
            ))}
            <circle cx={RING[marker].x} cy={RING[marker].y} r={6} className={markerTone} />
          </svg>
        </button>
        <p
          className={`text-center text-sm font-semibold ${
            cue === null ? "text-muted" : cue.kind === "hit" ? "text-success" : "text-danger"
          }`}
          aria-live="polite"
        >
          {cue ? CUE_TEXT[cue.kind] : "\u00a0"}
        </p>
        <p className="text-center text-xs text-muted">
          Press when the marker skips a step — anywhere on the ring, Space or Enter · every catch,
          wrong step and missed skip is called out as it happens · Esc to exit
        </p>
      </div>
    </Card>
  );
}
