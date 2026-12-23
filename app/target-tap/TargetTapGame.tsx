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
import { eventTime } from "../lib/event-time";
import { createSettingsStore } from "../lib/settings-store";
import { recordBest } from "../lib/stored-value";
import { bestKey, ROUND_CHOICES, targetTapSettings, type Settings } from "./settings";
import {
  makeConditions,
  measure,
  overallThroughput,
  RING_SIZE,
  ringPoint,
  SEQUENCE,
  SIZE_CHOICES,
  summarize,
  type Condition,
  type Point,
  type RingResult,
  type Size,
  type Tap,
} from "./target-tap";

const store = createSettingsStore(targetTapSettings);

type Phase = "idle" | "playing" | "done";
type Mark = Point & { hit: boolean };

const SIZE_LABELS: Record<Size, string> = { large: "Large", medium: "Medium", small: "Small" };
const DEVICES: Record<string, string> = { mouse: "with a mouse", touch: "by touch", pen: "with a pen" };

export function TargetTapGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [ring, setRing] = useState(0);
  const [taps, setTaps] = useState<Tap[]>([]);
  const [rings, setRings] = useState<RingResult[]>([]);
  const [mark, setMark] = useState<Mark | null>(null);
  const [device, setDevice] = useState("");
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);

  function start() {
    setRound(settings);
    setConditions(makeConditions(settings.size, settings.rounds));
    setRing(0);
    setTaps([]);
    setRings([]);
    setMark(null);
    setDevice("");
    setBest(null);
    setPhase("playing");
  }

  function tap(e: ReactPointerEvent<SVGSVGElement>) {
    const condition = conditions[ring];
    if (phase !== "playing" || e.button !== 0 || !condition) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const point: Tap = {
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      t: eventTime(e),
    };
    const aim = ringPoint(SEQUENCE[taps.length], condition.amplitude);
    const hit = Math.hypot(point.x - aim.x, point.y - aim.y) <= condition.width / 2;
    // Each ring starts the clock with a tap on its first target.
    if (!taps.length && !hit) return;
    if (!device) setDevice(e.pointerType);
    setMark({ ...point, hit });
    const next = [...taps, point];
    if (next.length < SEQUENCE.length) return setTaps(next);
    const done = [...rings, summarize(condition, measure(condition, next))];
    setRings(done);
    setTaps([]);
    setMark(null);
    if (ring + 1 < conditions.length) return setRing(ring + 1);
    setBest(recordBest(bestKey(round), overallThroughput(done)));
    setPhase("done");
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") setPhase("idle");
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
        summary={`${settings.rounds * 4} rings of ${RING_SIZE} · ${SIZE_LABELS[settings.size].toLowerCase()} targets`}
        settings={
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Targets" hint="Smaller targets take more care; throughput allows for that">
              <Segmented
                options={SIZE_CHOICES.map((s) => ({ value: s, label: SIZE_LABELS[s] }))}
                value={settings.size}
                onChange={(v) => set("size", v)}
              />
            </Field>
            <Field label="Rounds" hint="Each round is four rings: two distances by two sizes">
              <Segmented
                options={ROUND_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                value={settings.rounds}
                onChange={(v) => set("rounds", v)}
              />
            </Field>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const tp = overallThroughput(rings);
    const moves = rings.reduce((s, r) => s + r.moves, 0);
    const misses = rings.reduce((s, r) => s + r.misses, 0);
    const ms = rings.reduce((s, r) => s + r.ms * r.moves, 0) / Math.max(1, moves);
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={targetTapSettings.levelOf(round)}
            label="Throughput"
            value={tp.toFixed(2)}
            best={best && { ...best, value: `${best.value.toFixed(2)} bits/s` }}
            meta={`bits per second · ${moves} taps ${DEVICES[device] ?? ""} · higher is better`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Per tap" value={`${Math.round(ms)} ms`} />
            <Stat label="Missed" value={`${Math.round((misses / Math.max(1, moves)) * 100)}%`} />
            <Stat label="Rings" value={rings.length} />
          </dl>
          <FittsPlot rings={rings} />
          <p className="max-w-md text-sm text-muted">
            In 1954 Paul Fitts showed that the time to hit a target grows with how many &ldquo;bits&rdquo; of precision
            it takes: log₂(distance ÷ width + 1). Throughput divides those bits by your time, using the spread of your
            actual taps, so rushing and missing doesn&apos;t pay. It&apos;s the ISO 9241-9 test for pointing devices;
            across studies a mouse scores about 3.7 to 4.9 bits/s (Soukoreff and MacKenzie, 2004).
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Play again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  const condition = conditions[ring];
  if (!condition) return null;
  const active = SEQUENCE[taps.length];
  return (
    <Card>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Ring {ring + 1} <span className="text-muted">of {conditions.length}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {Math.max(0, taps.length - 1)}/{RING_SIZE} <span className="text-muted">taps</span>
          </span>
        </div>
        <ProgressBar value={(ring + Math.max(0, taps.length - 1) / RING_SIZE) / conditions.length} />
        <div className="mx-auto w-full max-w-lg">
          <svg
            viewBox="0 0 100 100"
            onPointerDown={tap}
            className="block w-full cursor-crosshair touch-none select-none rounded-2xl bg-background"
            role="application"
            aria-label={`A ring of ${RING_SIZE} targets: tap the highlighted one`}
          >
            {Array.from({ length: RING_SIZE }, (_, i) => {
              const p = ringPoint(i, condition.amplitude);
              return (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={condition.width / 2}
                  data-active={i === active || undefined}
                  className={i === active ? "fill-accent" : "fill-surface stroke-border"}
                  strokeWidth={0.4}
                />
              );
            })}
            {mark && (
              <g className={mark.hit ? "stroke-success" : "stroke-danger"} strokeWidth={0.5} strokeLinecap="round">
                <line x1={mark.x - 1} y1={mark.y - 1} x2={mark.x + 1} y2={mark.y + 1} />
                <line x1={mark.x - 1} y1={mark.y + 1} x2={mark.x + 1} y2={mark.y - 1} />
              </g>
            )}
          </svg>
        </div>
        <p className="text-center text-sm text-muted" aria-live="polite">
          {taps.length
            ? "Tap each blue circle as quickly as you can while still hitting it"
            : `Tap the blue circle to start ring ${ring + 1}`}
        </p>
      </div>
    </Card>
  );
}

/** Time per tap against difficulty for each ring, with the straight line Fitts' law predicts. */
function FittsPlot({ rings }: { rings: RingResult[] }) {
  const ids = rings.map((r) => r.ide);
  const times = rings.map((r) => r.ms);
  const [x0, x1] = [Math.min(...ids, 1), Math.max(...ids, 5)];
  const [y0, y1] = [0, Math.max(...times, 600) * 1.1];
  const x = (v: number) => 10 + ((v - x0) / (x1 - x0)) * 85;
  const y = (v: number) => 90 - ((v - y0) / (y1 - y0)) * 80;
  const n = rings.length;
  const mx = ids.reduce((a, b) => a + b, 0) / n;
  const my = times.reduce((a, b) => a + b, 0) / n;
  const sxx = ids.reduce((s, v) => s + (v - mx) ** 2, 0);
  const slope = sxx > 0 ? ids.reduce((s, v, i) => s + (v - mx) * (times[i] - my), 0) / sxx : 0;
  const at = (v: number) => my + slope * (v - mx);
  return (
    <figure className="flex w-full max-w-xs flex-col items-center gap-1">
      <svg viewBox="0 0 100 100" className="w-full rounded-xl bg-background" role="img" aria-label="Time per tap against difficulty">
        <line x1={10} y1={90} x2={95} y2={90} className="stroke-muted" strokeWidth={0.5} />
        <line x1={10} y1={90} x2={10} y2={8} className="stroke-muted" strokeWidth={0.5} />
        {n > 1 && (
          <line x1={x(x0)} y1={y(at(x0))} x2={x(x1)} y2={y(at(x1))} className="stroke-border" strokeWidth={0.8} strokeDasharray="2 2" />
        )}
        {rings.map((r, i) => (
          <circle key={i} cx={x(r.ide)} cy={y(r.ms)} r={2} className="fill-accent" />
        ))}
      </svg>
      <figcaption className="text-xs text-muted">Across: difficulty in bits · Up: time per tap</figcaption>
    </figure>
  );
}
