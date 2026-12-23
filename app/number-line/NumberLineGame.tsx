"use client";

import { useEffect, useEffectEvent, useState, type PointerEvent as ReactPointerEvent } from "react";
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
import { linearFit, makeTargets, percentError, SCALE_INFO, SCALES, type Scale, type Target } from "./number-line";
import { bestKey, ITEM_CHOICES, numberLineSettings, type Settings } from "./settings";

const store = createSettingsStore(numberLineSettings);

/** How long the right answer stays up after each mark. */
export const FEEDBACK_MS = 1100;
// Where the line starts and ends, in % of the board's width.
const LEFT = 5;
const RIGHT = 95;

type Phase = "idle" | "playing" | "done";
type Placement = { target: Target; estimate: number; error: number };

const SCALE_LABELS: Record<Scale, string> = {
  "100": "0–100",
  "1000": "0–1,000",
  fraction1: "Fractions to 1",
  fraction5: "Fractions to 5",
  billion: "To 1 billion",
};

const pct = (v: number) => `${v.toFixed(1)}%`;
const xAt = (fraction: number) => LEFT + fraction * (RIGHT - LEFT);

export function NumberLineGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [targets, setTargets] = useState<Target[]>([]);
  const [index, setIndex] = useState(0);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [feedback, setFeedback] = useState<Placement | null>(null);
  const [cursor, setCursor] = useState(0.5);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);

  const max = SCALE_INFO[round.scale].max;

  function start() {
    setRound(settings);
    setTargets(makeTargets(settings.scale, settings.items));
    setIndex(0);
    setPlacements([]);
    setFeedback(null);
    setCursor(0.5);
    setBest(null);
    setPhase("playing");
  }

  /** Marks the current number at `fraction` of the way along the line. */
  function place(fraction: number) {
    const target = targets[index];
    if (phase !== "playing" || feedback || !target) return;
    const estimate = Math.min(1, Math.max(0, fraction)) * max;
    const placed = { target, estimate, error: percentError(estimate, target.value, max) };
    setPlacements([...placements, placed]);
    setFeedback(placed);
  }

  const nextNumber = useEffectEvent(() => {
    setFeedback(null);
    if (index + 1 < targets.length) {
      setIndex(index + 1);
      return;
    }
    const average = Math.round((mean(placements.map((p) => p.error)) ?? 0) * 10) / 10;
    setBest(recordBest(bestKey(round), average));
    setPhase("done");
  });

  useEffect(() => {
    if (phase !== "playing" || !feedback) return;
    const id = setTimeout(nextNumber, FEEDBACK_MS);
    return () => clearTimeout(id);
  }, [phase, feedback]);

  function onBoardPointer(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    place((x - LEFT) / (RIGHT - LEFT));
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.ctrlKey || e.metaKey || e.altKey || feedback) return;
    const step = e.shiftKey ? 0.002 : 0.01;
    if (e.key === "ArrowLeft") setCursor((c) => Math.max(0, c - step));
    else if (e.key === "ArrowRight") setCursor((c) => Math.min(1, c + step));
    else if ((e.key === "Enter" || e.key === " ") && !e.repeat) place(cursor);
    else return;
    e.preventDefault();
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
        summary={`${settings.items} numbers · ${SCALE_INFO[settings.scale].name}`}
        settings={
          <div className="grid gap-6 sm:grid-cols-2">
            <Field
              label="Line"
              wide
              hint={
                settings.scale === "billion"
                  ? "Thousands, millions and hundreds of millions on one line: a known blind spot for adults"
                  : settings.scale.startsWith("fraction")
                    ? "Fractions like 7/4 and 13/9: place them by size, not by their digits"
                    : `Whole numbers from ${SCALE_INFO[settings.scale].ends[0]} to ${SCALE_INFO[settings.scale].ends[1]}`
              }
            >
              <Segmented
                options={SCALES.map((s) => ({ value: s, label: SCALE_LABELS[s] }))}
                value={settings.scale}
                onChange={(v) => set("scale", v)}
              />
            </Field>
            <Field label="Numbers" hint="How many to place">
              <Segmented
                options={ITEM_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                value={settings.items}
                onChange={(v) => set("items", v)}
              />
            </Field>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const average = mean(placements.map((p) => p.error)) ?? 0;
    const fit = linearFit(placements.map((p) => ({ value: p.target.value, estimate: p.estimate })));
    const worst = placements.reduce<Placement | null>((w, p) => (!w || p.error > w.error ? p : w), null);
    const close = placements.filter((p) => p.error <= 2).length;
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={numberLineSettings.levelOf(round)}
            label="Average error"
            value={pct(average)}
            best={best && { ...best, value: pct(best.value) }}
            meta={`${placements.length} numbers · ${SCALE_INFO[round.scale].name} · share of the line · lower is better`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Within 2%" value={`${close}/${placements.length}`} />
            <Stat label="Furthest off" value={worst ? worst.target.label : "—"} />
            <Stat label="Straightness" value={fit ? fit.r2.toFixed(2) : "—"} />
          </dl>
          <FitPlot placements={placements} max={max} />
          <p className="max-w-md text-sm text-muted">
            {round.scale === "billion"
              ? "Landy and colleagues found that many adults put one million near the middle of a line to one billion, when it belongs a thousandth of the way along: 'million' and 'billion' feel like neighbours, though one is a thousand times the other."
              : round.scale.startsWith("fraction")
                ? "Knowing how big a fraction is, not just how to calculate with it, predicts success in algebra years later (Siegler and colleagues, 2011–2012). The usual slip is judging 7/9 by its digits rather than seeing it is just under 1."
                : "Siegler and Opfer found in 2003 that young children squash the big numbers together, as if the line were logarithmic, and straighten out as they learn. Across 263 studies, accuracy on this task goes hand in hand with maths achievement. Straightness 1.00 means your marks rise in a perfectly straight line."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  const target = targets[index];
  if (!target) return null;
  const [lo, hi] = SCALE_INFO[round.scale].ends;
  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            {index + 1} <span className="text-muted">of {targets.length}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {placements.length ? pct(mean(placements.map((p) => p.error)) ?? 0) : "—"}{" "}
            <span className="text-muted">average error</span>
          </span>
        </div>
        <ProgressBar value={placements.length / targets.length} />
        <div className="flex flex-col items-center gap-1 py-2">
          <span className="text-xs uppercase tracking-wider text-muted">Where does this go?</span>
          <NumberLabel label={target.label} />
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={`Number line from ${lo} to ${hi}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(cursor * 100)}
          aria-valuetext={`${Math.round(cursor * 100)}% of the way along`}
          onPointerDown={onBoardPointer}
          className="relative h-28 w-full cursor-crosshair touch-manipulation select-none rounded-2xl bg-background outline-offset-4"
        >
          <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
            <line x1={LEFT} y1={20} x2={RIGHT} y2={20} className="stroke-foreground" strokeWidth={0.6} />
            <line x1={LEFT} y1={14} x2={LEFT} y2={26} className="stroke-foreground" strokeWidth={0.6} />
            <line x1={RIGHT} y1={14} x2={RIGHT} y2={26} className="stroke-foreground" strokeWidth={0.6} />
            {!feedback && (
              <line x1={xAt(cursor)} y1={12} x2={xAt(cursor)} y2={28} className="stroke-accent/40" strokeWidth={0.5} />
            )}
            {feedback && (
              <>
                <line
                  x1={xAt(feedback.target.value / max)}
                  y1={8}
                  x2={xAt(feedback.target.value / max)}
                  y2={32}
                  className="stroke-success"
                  strokeWidth={0.8}
                />
                <line
                  x1={xAt(feedback.estimate / max)}
                  y1={11}
                  x2={xAt(feedback.estimate / max)}
                  y2={29}
                  className="stroke-accent"
                  strokeWidth={0.8}
                />
              </>
            )}
          </svg>
          <span className="absolute bottom-2 -translate-x-1/2 text-sm font-semibold" style={{ left: `${LEFT}%` }}>
            {lo}
          </span>
          <span className="absolute bottom-2 -translate-x-1/2 text-sm font-semibold" style={{ left: `${RIGHT}%` }}>
            {hi}
          </span>
        </div>
        <p
          className={`h-6 text-center text-sm font-semibold ${
            feedback ? (feedback.error <= 2 ? "text-success" : feedback.error <= 8 ? "text-accent" : "text-danger") : "text-muted"
          }`}
          aria-live="polite"
        >
          {feedback
            ? `${feedback.error <= 2 ? "Spot on" : "Off"} by ${pct(feedback.error)} of the line · green marks the real place`
            : "Tap the line where the number belongs"}
        </p>
        <p className="text-center text-xs text-muted">
          Tap the line, or move with ← → (Shift for fine steps) and press Enter · Esc to exit
        </p>
      </div>
    </Card>
  );
}

/** A number as it's read: fractions stacked, everything else as written. */
function NumberLabel({ label }: { label: string }) {
  const [top, bottom] = label.split("/");
  if (bottom === undefined)
    return (
      <span data-testid="target" className="text-5xl font-bold tabular-nums">
        {label}
      </span>
    );
  return (
    <span
      data-testid="target"
      className="inline-flex flex-col items-center text-4xl font-bold leading-none tabular-nums"
      aria-label={label}
    >
      <span>{top}</span>
      <span aria-hidden className="my-1 h-0.5 w-full min-w-10 bg-foreground" />
      <span>{bottom}</span>
    </span>
  );
}

/** Each mark against where it belonged; perfect marks sit on the diagonal. */
function FitPlot({ placements, max }: { placements: Placement[]; max: number }) {
  const at = (v: number) => 10 + (v / max) * 80;
  return (
    <figure className="flex w-full max-w-xs flex-col items-center gap-1">
      <svg viewBox="0 0 100 100" className="w-full rounded-xl bg-background" role="img" aria-label="Your marks against the right places">
        <line x1={10} y1={90} x2={90} y2={10} className="stroke-border" strokeWidth={0.8} strokeDasharray="2 2" />
        <line x1={10} y1={90} x2={90} y2={90} className="stroke-muted" strokeWidth={0.5} />
        <line x1={10} y1={90} x2={10} y2={10} className="stroke-muted" strokeWidth={0.5} />
        {placements.map((p, i) => (
          <circle key={i} cx={at(p.target.value)} cy={100 - at(p.estimate)} r={2} className="fill-accent" />
        ))}
      </svg>
      <figcaption className="text-xs text-muted">Across: the right place · Up: your mark</figcaption>
    </figure>
  );
}
