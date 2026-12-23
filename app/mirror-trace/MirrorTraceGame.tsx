"use client";

import { useEffect, useEffectEvent, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useCountdown } from "../components/Countdown";
import { SetupCard } from "../components/SetupCard";
import {
  Card,
  ExitButton,
  Field,
  PrimaryButton,
  ResultHeadline,
  SecondaryButton,
  Segmented,
  Stat,
} from "../components/ui";
import { eventTime } from "../lib/event-time";
import { createSettingsStore } from "../lib/settings-store";
import { recordBest } from "../lib/stored-value";
import {
  arc,
  HALF_WIDTHS,
  LENGTH,
  mirrored,
  MIRRORS,
  moveDot,
  STAR,
  startTrace,
  WIDTH_CHOICES,
  type Mirror,
  type Point,
  type TraceState,
  type Width,
} from "./mirror-trace";
import { bestKey, mirrorTraceSettings, TRACE_CHOICES, type Settings } from "./settings";

const store = createSettingsStore(mirrorTraceSettings);

/** How long a finished trace's time stays up before the next. */
export const DONE_MS = 1500;

type Phase = "idle" | "playing" | "done";
type Trace = { ms: number; slips: number };

const MIRROR_LABELS: Record<Mirror, string> = {
  leftright: "Left ↔ right",
  updown: "Up ↕ down",
  both: "Both",
  swap: "Diagonal",
};
const MIRROR_HINTS: Record<Mirror, string> = {
  leftright: "Moving right sends the dot left",
  updown: "Moving up sends the dot down, as with a mirror on the desk in the original test",
  both: "Every direction is reversed",
  swap: "Moving right sends the dot down, and moving down sends it right",
};
const WIDTH_LABELS: Record<Width, string> = { wide: "Wide", normal: "Normal", narrow: "Narrow" };

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const toPoints = (points: Point[]) => points.map((p) => `${p.x},${p.y}`).join(" ");
const STAR_POINTS = toPoints(STAR);

export function MirrorTraceGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [trace, setTrace] = useState<TraceState>(startTrace);
  const [traces, setTraces] = useState<Trace[]>([]);
  const [now, setNow] = useState(0);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  function start() {
    setRound(settings);
    setTraces([]);
    setBest(null);
    setTrace(startTrace());
    setPhase("playing");
  }

  // (dx, dy) is how far your hand moved, in board units; the dot goes the mirrored way.
  function move(dx: number, dy: number, at: number) {
    if (phase !== "playing") return;
    const [mx, my] = mirrored(round.mirror, dx, dy);
    if (!mx && !my) return;
    const halfWidth = HALF_WIDTHS[round.width];
    setTrace((t) => moveDot(t, mx, my, at, halfWidth));
  }

  function onPointerDown(e: ReactPointerEvent<SVGSVGElement>) {
    if (phase !== "playing" || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }

  function onPointerMove(e: ReactPointerEvent<SVGSVGElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const width = e.currentTarget.getBoundingClientRect().width;
    if (width <= 0) return;
    drag.current = { ...d, x: e.clientX, y: e.clientY };
    move(((e.clientX - d.x) * 100) / width, ((e.clientY - d.y) * 100) / width, eventTime(e));
  }

  function onPointerUp(e: ReactPointerEvent<SVGSVGElement>) {
    if (drag.current?.id === e.pointerId) drag.current = null;
  }

  const nextTrace = useEffectEvent(() => {
    if (trace.startedAt === null || trace.endedAt === null) return;
    const done = [...traces, { ms: Math.round(trace.endedAt - trace.startedAt), slips: trace.slips }];
    setTraces(done);
    if (done.length < round.traces) return setTrace(startTrace());
    const average = Math.round(done.reduce((s, t) => s + t.ms, 0) / done.length);
    setBest(recordBest(bestKey(round), average));
    setPhase("done");
  });

  useEffect(() => {
    if (phase !== "playing" || trace.endedAt === null) return;
    const id = setTimeout(nextTrace, DONE_MS);
    return () => clearTimeout(id);
  }, [phase, trace.endedAt]);

  // The clock on screen; the times themselves come from the moves.
  const running = phase === "playing" && trace.startedAt !== null && trace.endedAt === null;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(id);
  }, [running]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? 0.4 : 1;
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const delta = arrows[e.key];
    if (!delta) return;
    e.preventDefault();
    move(delta[0], delta[1], eventTime(e));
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
        summary={`${settings.traces} ${settings.traces === 1 ? "trace" : "traces"} · ${MIRROR_LABELS[settings.mirror].toLowerCase()} mirror`}
        settings={
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Mirror" wide hint={MIRROR_HINTS[settings.mirror]}>
              <Segmented
                options={MIRRORS.map((m) => ({ value: m, label: MIRROR_LABELS[m] }))}
                value={settings.mirror}
                onChange={(v) => set("mirror", v)}
              />
            </Field>
            <Field label="Path" hint="How far you can stray from the line">
              <Segmented
                options={WIDTH_CHOICES.map((w) => ({ value: w, label: WIDTH_LABELS[w] }))}
                value={settings.width}
                onChange={(v) => set("width", v)}
              />
            </Field>
            <Field label="Traces" hint="Go round more than once to see yourself learn">
              <Segmented
                options={TRACE_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                value={settings.traces}
                onChange={(v) => set("traces", v)}
              />
            </Field>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const average = traces.reduce((s, t) => s + t.ms, 0) / traces.length;
    const slips = traces.reduce((s, t) => s + t.slips, 0);
    const first = traces[0];
    const last = traces.at(-1);
    const faster = first && last && traces.length > 1 ? Math.round((1 - last.ms / first.ms) * 100) : null;
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={mirrorTraceSettings.levelOf(round)}
            label={traces.length > 1 ? "Average time" : "Time"}
            value={seconds(average)}
            best={best && { ...best, value: seconds(best.value) }}
            meta={`${traces.length} ${traces.length === 1 ? "trace" : "traces"} · ${MIRROR_LABELS[round.mirror].toLowerCase()} mirror · ${WIDTH_LABELS[round.width].toLowerCase()} path`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Slips" value={slips} />
            <Stat label="First trace" value={first ? seconds(first.ms) : "—"} />
            <Stat
              label={faster !== null && faster < 0 ? "Slower by" : "Faster by"}
              value={faster === null ? "—" : `${Math.abs(faster)}%`}
            />
          </dl>
          <p className="max-w-md text-sm text-muted">
            Mirror drawing has been used to study learning since Daniel Starch in 1910. Its most famous player was H.M.,
            who after brain surgery could form no new memories of events: Brenda Milner (1962) found he got better at
            it day after day while never remembering having tried it. Skills like this are learned by a memory system
            of their own. Come back tomorrow and see if yours has kept practising.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Trace again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  const { dot, progress, onPath, startedAt, endedAt } = trace;
  const elapsed = startedAt === null ? 0 : (endedAt ?? Math.max(startedAt, now)) - startedAt;
  return (
    <Card>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Trace {Math.min(traces.length + 1, round.traces)} <span className="text-muted">of {round.traces}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {seconds(elapsed)} · {trace.slips} <span className="text-muted">{trace.slips === 1 ? "slip" : "slips"}</span>
          </span>
        </div>
        <div className="mx-auto w-full max-w-lg">
          <svg
            viewBox="0 0 100 100"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className={`block w-full cursor-none touch-none select-none rounded-2xl bg-background ring-2 transition-shadow ${
              endedAt !== null ? "ring-success" : onPath ? "ring-transparent" : "ring-danger"
            }`}
            role="application"
            aria-label="A star to trace: drag anywhere to move the dot, mirrored"
          >
            <polygon
              points={STAR_POINTS}
              fill="none"
              className="stroke-accent-soft"
              strokeWidth={HALF_WIDTHS[round.width] * 2}
              strokeLinejoin="round"
            />
            <polygon points={STAR_POINTS} fill="none" className="stroke-border" strokeWidth={0.3} strokeDasharray="1 1" />
            {[
              progress.clockwise > 0 && arc(0, progress.clockwise),
              progress.anticlockwise > 0 && arc(LENGTH - progress.anticlockwise, LENGTH),
            ].map(
              (points, i) =>
                points && (
                  <polyline
                    key={i}
                    points={toPoints(points)}
                    fill="none"
                    className="stroke-accent"
                    strokeWidth={1.2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                ),
            )}
            <circle cx={STAR[0].x} cy={STAR[0].y} r={2.2} className="fill-success/60" />
            <circle
              data-testid="dot"
              cx={dot.x}
              cy={dot.y}
              r={1.5}
              className={onPath ? "fill-foreground" : "fill-danger"}
            />
          </svg>
        </div>
        <p
          className={`text-center text-sm ${endedAt !== null ? "font-semibold text-success" : onPath ? "text-muted" : "font-semibold text-danger"}`}
          aria-live="polite"
        >
          {endedAt !== null
            ? `Round in ${seconds(elapsed)}!`
            : startedAt === null
              ? `Drag anywhere on the board to steer the dot round the star, either way. ${MIRROR_HINTS[round.mirror]}.`
              : onPath
                ? "Keep inside the band"
                : "Off the path: steer back on to carry on"}
        </p>
        <p className="text-center text-xs text-muted">Or steer with the arrow keys (Shift for small steps) · Esc to exit</p>
      </div>
    </Card>
  );
}
