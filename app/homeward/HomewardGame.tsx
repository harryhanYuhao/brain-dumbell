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
import { recordBest } from "../lib/stored-value";
import {
  angleDiff,
  corners,
  endPose,
  makeWalk,
  pointingError,
  poseAt,
  scatterStones,
  step,
  walkMs,
  type Pose,
  type Stone,
  type Walk,
} from "./homeward";
import { bestKey, homewardSettings, LEG_CHOICES, TRIAL_CHOICES, type Settings } from "./settings";

const store = createSettingsStore(homewardSettings);

type Phase = "idle" | "playing" | "done";
/** watch the walk → point home → see the map */
type Stage = "watch" | "point" | "reveal";
type Result = { walk: Walk; pointed: number; error: number };

// The view: you stand at (0, 0), two thirds of the way down, facing up.
const VIEW = { x: -50, y: -65, size: 100 };
const SIGHT = { cy: -15, r: 48 };
/** Home is in plain view until you're this far away, then fades out by FADE_TO. */
const FADE_FROM = 5;
const FADE_TO = 14;
// Enough pebbles to cover any walk (at most five 40-unit legs) plus the view around it.
const FIELD = 270;
const STONES = 6000;
/** Pebbles further than this from you are out of sight (the view reaches 15 units ahead, then 48 round). */
const SEEN = 64;

export function HomewardGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [walk, setWalk] = useState<Walk | null>(null);
  const [stones, setStones] = useState<Stone[]>([]);
  const [stage, setStage] = useState<Stage>("watch");
  const [t, setT] = useState(0);
  const [pointed, setPointed] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);

  function newWalk(s: Settings) {
    setWalk(makeWalk(s.legs));
    setStones(scatterStones(STONES, FIELD));
    setT(0);
    setPointed(0);
    setStage("watch");
  }

  function start() {
    setRound(settings);
    setResults([]);
    setBest(null);
    newWalk(settings);
    setPhase("playing");
  }

  // Play the walk on animation frames.
  useEffect(() => {
    if (phase !== "playing" || stage !== "watch" || !walk) return;
    const total = walkMs(walk);
    let raf = 0;
    let began: number | null = null;
    const frame = (now: number) => {
      began ??= now;
      const elapsed = now - began;
      setT(Math.min(elapsed, total));
      if (elapsed >= total) {
        setStage("point");
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, stage, walk]);

  function confirm() {
    if (phase !== "playing" || stage !== "point" || !walk) return;
    setResults([...results, { walk, pointed, error: pointingError(walk, pointed) }]);
    setStage("reveal");
  }

  function next() {
    if (phase !== "playing" || stage !== "reveal") return;
    if (results.length < round.trials) return newWalk(round);
    const average = Math.round(results.reduce((s, r) => s + r.error, 0) / results.length);
    setBest(recordBest(bestKey(round), average));
    setPhase("done");
  }

  function aim(e: ReactPointerEvent<SVGSVGElement>) {
    if (stage !== "point") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = VIEW.x + ((e.clientX - rect.left) / rect.width) * VIEW.size;
    const y = VIEW.y + ((e.clientY - rect.top) / rect.height) * VIEW.size;
    if (Math.hypot(x, y) < 1) return;
    setPointed(Math.round((Math.atan2(x, -y) * 180) / Math.PI));
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (stage === "point" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      const by = (e.shiftKey ? 1 : 5) * (e.key === "ArrowLeft" ? -1 : 1);
      setPointed((p) => angleDiff(p + by, 0));
    } else if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
      e.preventDefault();
      if (stage === "point") confirm();
      else next();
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
        summary={`${settings.trials} walks · ${settings.legs} legs each`}
        settings={
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Legs" hint="Straight stretches in each walk, with a turn between each">
              <Segmented
                options={LEG_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                value={settings.legs}
                onChange={(v) => set("legs", v)}
              />
            </Field>
            <Field label="Walks" hint="How many times to find your way home">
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
    const average = Math.round(errors.reduce((a, b) => a + b, 0) / errors.length);
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={homewardSettings.levelOf(round)}
            label="Average error"
            value={`${average}°`}
            best={best && { ...best, value: `${best.value}°` }}
            meta={`${results.length} walks · ${round.legs} legs each · guessing at random averages 90°`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Closest" value={`${Math.min(...errors)}°`} />
            <Stat label="Within 20°" value={`${errors.filter((e) => e <= 20).length}/${errors.length}`} />
            <Stat label="Furthest" value={`${Math.max(...errors)}°`} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            With no landmarks, you can only find home by adding up every turn and stretch you&apos;ve walked: path
            integration. Loomis and colleagues tested it in 1993 by walking people round two sides of a triangle and
            asking them to head back. It depends on grid cells in the entorhinal cortex, one of the first brain areas
            Alzheimer&apos;s disease reaches: a virtual-reality version picked out early Alzheimer&apos;s better than
            standard memory tests (Howett and colleagues, 2019).
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Play again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  if (!walk) return null;
  const pose = stage === "watch" ? poseAt(walk, t) : endPose(walk);
  const last = stage === "reveal" ? results.at(-1) : undefined;
  const homeOpacity = Math.max(0, Math.min(1, (FADE_TO - Math.hypot(pose.x, pose.y)) / (FADE_TO - FADE_FROM)));
  return (
    <Card>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Walk {Math.min(results.length + (stage === "reveal" ? 0 : 1), round.trials)}{" "}
            <span className="text-muted">of {round.trials}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {results.length ? `${Math.round(results.reduce((s, r) => s + r.error, 0) / results.length)}°` : "—"}{" "}
            <span className="text-muted">average error</span>
          </span>
        </div>
        <ProgressBar value={results.length / round.trials} />
        <div className="mx-auto w-full max-w-md">
          {last ? (
            <OverviewMap result={last} />
          ) : (
            <svg
              viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.size} ${VIEW.size}`}
              onPointerDown={aim}
              onPointerMove={(e) => {
                if (e.buttons & 1) aim(e);
              }}
              className={`block w-full touch-none select-none rounded-2xl bg-background ${stage === "point" ? "cursor-crosshair" : ""}`}
              role="img"
              aria-label={stage === "point" ? `Pointing ${describeAngle(pointed)}` : "Walking through an open field"}
            >
              <defs>
                <clipPath id="homeward-sight">
                  <circle cx={0} cy={SIGHT.cy} r={SIGHT.r} />
                </clipPath>
              </defs>
              <g clipPath="url(#homeward-sight)">
                <circle cx={0} cy={SIGHT.cy} r={SIGHT.r} className="fill-surface" />
                <g transform={`rotate(${-pose.heading}) translate(${-pose.x} ${-pose.y})`}>
                  {stones.map(
                    (st, i) =>
                      Math.abs(st.x - pose.x) < SEEN &&
                      Math.abs(st.y - pose.y) < SEEN && (
                        <circle key={i} cx={st.x} cy={st.y} r={st.r} className="fill-muted/60" />
                      ),
                  )}
                  {homeOpacity > 0 && (
                    <g opacity={homeOpacity} transform={`rotate(${pose.heading})`}>
                      <House />
                    </g>
                  )}
                </g>
              </g>
              <circle cx={0} cy={SIGHT.cy} r={SIGHT.r} fill="none" className="stroke-border" strokeWidth={0.6} />
              {stage === "point" && (
                <g transform={`rotate(${pointed})`} className="stroke-accent" strokeWidth={1.4} strokeLinecap="round">
                  <line x1={0} y1={0} x2={0} y2={-34} />
                  <path d="M-3 -30L0 -35 3 -30" fill="none" />
                </g>
              )}
              <path d="M0 -3.2L2.4 2.6 0 1.3-2.4 2.6Z" className="fill-foreground" />
            </svg>
          )}
        </div>
        <p className="text-center text-sm font-medium" aria-live="polite">
          {last ? (
            <span className={last.error <= 20 ? "text-success" : last.error <= 45 ? "text-accent" : "text-danger"}>
              Off by {last.error}° · green is the way home, blue is where you pointed
            </span>
          ) : stage === "point" ? (
            "Which way is home? Drag to point, or use ← →"
          ) : t < 1000 ? (
            "This is home. Keep track of it…"
          ) : (
            <span className="text-muted">Keep track of the way home…</span>
          )}
        </p>
        <div className="flex justify-center">
          {stage === "point" && <PrimaryButton onClick={confirm}>That way</PrimaryButton>}
          {stage === "reveal" && (
            <PrimaryButton onClick={next}>{results.length < round.trials ? "Next walk" : "See results"}</PrimaryButton>
          )}
        </div>
        <p className="text-center text-xs text-muted">Enter to confirm · Esc to exit</p>
      </div>
    </Card>
  );
}

function describeAngle(angle: number) {
  if (Math.abs(angle) < 3) return "straight ahead";
  if (Math.abs(angle) > 177) return "straight behind you";
  return `${Math.abs(angle)}° to the ${angle < 0 ? "left" : "right"}`;
}

function House() {
  return (
    <g className="fill-peg-amber stroke-foreground" strokeWidth={0.4} strokeLinejoin="round">
      <path d="M-4 0.5L0 -3.5 4 0.5V4.5H-4Z" />
      <rect x={-1} y={1.8} width={2} height={2.7} className="fill-foreground" />
    </g>
  );
}

/** The walk seen from above, north up, with where you pointed and where home really was. */
function OverviewMap({ result }: { result: Result }) {
  const poses = corners(result.walk);
  const end = poses[poses.length - 1];
  const xs = poses.map((p) => p.x);
  const ys = poses.map((p) => p.y);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 30;
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const reach = Math.hypot(end.x, end.y);
  const tip = step({ ...end, heading: end.heading + result.pointed }, reach);
  const s = size / 100;
  const arrow = (from: Pose, to: { x: number; y: number }) => `M${from.x} ${from.y}L${to.x} ${to.y}`;
  return (
    <svg
      viewBox={`${cx - size / 2} ${cy - size / 2} ${size} ${size}`}
      className="block w-full rounded-2xl bg-background"
      role="img"
      aria-label={`Map of the walk: you pointed ${result.error}° away from home`}
    >
      <polyline
        points={poses.map((p) => `${p.x},${p.y}`).join(" ")}
        fill="none"
        className="stroke-muted"
        strokeWidth={1.5 * s}
        strokeDasharray={`${3 * s} ${2 * s}`}
        strokeLinejoin="round"
      />
      <path d={arrow(end, { x: 0, y: 0 })} className="stroke-success" strokeWidth={1.6 * s} strokeLinecap="round" />
      <path d={arrow(end, tip)} className="stroke-accent" strokeWidth={1.6 * s} strokeLinecap="round" />
      <g transform={`translate(0 ${-0.5 * s}) scale(${s * 1.2})`}>
        <House />
      </g>
      <g transform={`translate(${end.x} ${end.y}) rotate(${end.heading}) scale(${s * 1.3})`}>
        <path d="M0 -3.2L2.4 2.6 0 1.3-2.4 2.6Z" className="fill-foreground" />
      </g>
      <text x={cx - size / 2 + 3 * s} y={cy - size / 2 + 7 * s} className="fill-muted" fontSize={5 * s}>
        N ↑
      </text>
      <text x={end.x} y={end.y + 8 * s} textAnchor="middle" className="fill-muted" fontSize={4 * s}>
        you
      </text>
    </svg>
  );
}
