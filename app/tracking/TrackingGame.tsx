"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  Card,
  ExitButton,
  Field,
  PrimaryButton,
  ResultHeadline,
  SecondaryButton,
  Segmented,
  Stat,
  Stepper,
} from "../components/ui";
import { SetupCard } from "../components/SetupCard";
import { seededRng, shuffle } from "../lib/random";
import { asRecord, createStoredValue, pickInt, pickOne, recordBest } from "../lib/stored-value";
import { DOT_R, dotCountFor, FIELD_H, scorePicks, spawn, speedFor, step, type Dot } from "./tracking";

const TARGET_RANGE = [2, 6] as const;
const TRACK_TIMES = [5, 8, 12] as const;
export const LIVES = 3;

type Settings = { targets: number; trackSec: number };
const DEFAULTS: Settings = { targets: 3, trackSec: 8 };

const store = createStoredValue("brain-dumbell:tracking-settings", DEFAULTS, (raw) => {
  const r = asRecord(raw);
  return {
    targets: pickInt(r.targets, TARGET_RANGE, DEFAULTS.targets),
    trackSec: pickOne(r.trackSec, TRACK_TIMES, DEFAULTS.trackSec),
  };
});

export const bestKey = (s: Settings) => `brain-dumbell:tracking-best:${s.targets}|${s.trackSec}`;

/** How long the targets are marked before everything moves. */
export const CUE_MS = 2000;
export const FEEDBACK_MS = 1600;

type Phase = "idle" | "cue" | "track" | "pick" | "feedback" | "done";
type Round = { level: number; hits: number; correct: boolean };

const pickTargets = (count: number, total: number) =>
  new Set(shuffle(Array.from({ length: total }, (_, i) => i)).slice(0, count));

export function TrackingGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [game, setGame] = useState<Settings>(settings);
  const [level, setLevel] = useState(1);
  const [lives, setLives] = useState(LIVES);
  const [dots, setDots] = useState<Dot[]>([]);
  const [targets, setTargets] = useState<Set<number>>(new Set());
  const [picks, setPicks] = useState<Set<number>>(new Set());
  const [rounds, setRounds] = useState<Round[]>([]);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const world = useRef<Dot[]>([]);

  function beginRound(nextLevel: number, s: Settings) {
    const total = dotCountFor(s.targets);
    world.current = spawn(total, speedFor(nextLevel));
    setDots(world.current.map((d) => ({ ...d })));
    setTargets(pickTargets(s.targets, total));
    setPicks(new Set());
    setLevel(nextLevel);
    setPhase("cue");
  }

  function start() {
    setGame(settings);
    setLives(LIVES);
    setRounds([]);
    setBest(null);
    beginRound(1, settings);
  }

  function finish(all: Round[]) {
    const cleared = Math.max(0, ...all.filter((r) => r.correct).map((r) => r.level));
    const recorded = recordBest(bestKey(game), cleared);
    setBest(recorded.isNew || recorded.value > 0 ? recorded : null);
    setPhase("done");
  }

  useEffect(() => {
    if (phase !== "cue") return;
    const id = setTimeout(() => setPhase("track"), CUE_MS);
    return () => clearTimeout(id);
  }, [phase]);

  // Move the dots for the tracking time. Time only counts while frames run,
  // so a hidden tab pauses the round rather than skipping it.
  useEffect(() => {
    if (phase !== "track") return;
    const speed = speedFor(level);
    let raf = 0;
    let last: number | null = null;
    let elapsed = 0;
    const frame = (now: number) => {
      const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      step(world.current, dt, speed);
      setDots(world.current.map((d) => ({ ...d })));
      if (elapsed >= game.trackSec) {
        setPhase("pick");
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, level, game.trackSec]);

  const continueRun = useEffectEvent(() => {
    const last = rounds.at(-1);
    if (!last) return;
    if (last.correct) beginRound(level + 1, game);
    else if (lives > 0) beginRound(level, game);
    else finish(rounds);
  });

  useEffect(() => {
    if (phase !== "feedback") return;
    const id = setTimeout(continueRun, FEEDBACK_MS);
    return () => clearTimeout(id);
  }, [phase]);

  function tap(i: number) {
    if (phase !== "pick") return;
    const next = new Set(picks);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setPicks(next);
    if (next.size < targets.size) return;
    const { hits, correct } = scorePicks(targets, next);
    setRounds([...rounds, { level, hits, correct }]);
    if (!correct) setLives(lives - 1);
    setPhase("feedback");
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") setPhase("idle");
  });

  useEffect(() => {
    if (phase === "idle" || phase === "done") return;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  if (phase === "idle") {
    const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
      store.save({ ...settings, [key]: value });
    // Seeded, so the server and browser draw the same example.
    const example = spawn(dotCountFor(settings.targets), 0, seededRng(9));
    return (
      <SetupCard
        onStart={start}
        summary={`${settings.targets} targets among ${dotCountFor(settings.targets)} dots · ${settings.trackSec}s of tracking`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Targets" hint={`Follow ${settings.targets} of ${dotCountFor(settings.targets)} dots. Most people top out around four`}>
                <Stepper
                  value={settings.targets}
                  range={TARGET_RANGE}
                  onChange={(v) => set("targets", v)}
                  label="targets"
                />
              </Field>
              <Field label="Tracking time" hint={`The dots move for ${settings.trackSec}s each round`}>
                <Segmented
                  options={TRACK_TIMES.map((t) => ({ value: t, label: `${t}s` }))}
                  value={settings.trackSec}
                  onChange={(v) => set("trackSec", v)}
                />
              </Field>
            </div>
            <div className="flex flex-col gap-2">
              <DotField
                dots={example}
                look={(i) => (i < settings.targets ? "target" : "plain")}
              />
              <p className="text-center text-xs text-muted">
                The blue dots are the ones to follow. Once they turn grey, everything moves.
              </p>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const cleared = Math.max(0, ...rounds.filter((r) => r.correct).map((r) => r.level));
    const found = rounds.reduce((n, r) => n + r.hits, 0);
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            label="Levels cleared"
            value={cleared}
            best={best}
            meta={`${game.targets} targets · ${game.trackSec}s tracking`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-3">
            <Stat label="Top speed" value={cleared ? `${(speedFor(cleared) / speedFor(1)).toFixed(1)}×` : "—"} />
            <Stat
              label="Targets found"
              value={rounds.length ? `${Math.round((found / (rounds.length * game.targets)) * 100)}%` : "—"}
            />
            <Stat label="Rounds" value={rounds.length} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            Top speed is how much faster than level 1 the dots were moving. Rather than chasing
            each target, try seeing them as the corners of one stretchy shape that bends and
            turns as they move.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={start}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  const last = phase === "feedback" ? rounds.at(-1) : undefined;
  const status =
    phase === "cue"
      ? `Remember the ${targets.size} blue dots`
      : phase === "track"
        ? "Keep your eyes on them…"
        : phase === "pick"
          ? `Tap the ${targets.size} you followed · ${targets.size - picks.size} to go`
          : last?.correct
            ? "All found! Faster next time"
            : `${last?.hits ?? 0} of ${targets.size} found${lives > 0 ? ". One life gone" : ". Out of lives"}`;

  return (
    <Card>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Level {level} <span className="text-muted">· {(speedFor(level) / speedFor(1)).toFixed(1)}× speed</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium" aria-label={`${lives} lives`}>
            {"♥".repeat(lives)}
            <span className="text-muted">{"♡".repeat(LIVES - lives)}</span>
          </span>
        </div>
        <p
          className={`text-center text-lg font-semibold ${
            phase === "feedback" ? (last?.correct ? "text-success" : "text-danger") : phase === "pick" ? "text-accent" : "text-muted"
          }`}
          aria-live="polite"
        >
          {status}
        </p>
        <DotField
          dots={dots}
          onTap={phase === "pick" ? tap : undefined}
          look={(i) => {
            if (phase === "cue") return targets.has(i) ? "target" : "plain";
            if (phase === "pick") return picks.has(i) ? "picked" : "plain";
            if (phase === "feedback") {
              if (picks.has(i)) return targets.has(i) ? "right" : "wrong";
              return targets.has(i) ? "missed" : "plain";
            }
            return "plain";
          }}
        />
      </div>
    </Card>
  );
}

type Look = "plain" | "target" | "picked" | "right" | "wrong" | "missed";
const LOOKS: Record<Look, string> = {
  plain: "border-transparent bg-muted",
  target: "border-accent bg-accent ring-4 ring-accent/30",
  picked: "border-accent bg-accent",
  right: "border-success bg-success",
  wrong: "border-danger bg-danger",
  missed: "border-success bg-muted ring-4 ring-success/40",
};

function DotField({
  dots,
  look,
  onTap,
}: {
  dots: readonly Dot[];
  look: (i: number) => Look;
  onTap?: (i: number) => void;
}) {
  return (
    <div
      className="relative mx-auto w-full rounded-xl bg-background"
      style={{
        aspectRatio: `100 / ${FIELD_H}`,
        maxWidth: `min(100%, calc((100svh - 15rem) * ${100 / FIELD_H}))`,
      }}
    >
      {dots.map((d, i) => (
        <button
          key={i}
          type="button"
          aria-label={`Dot ${i + 1}`}
          disabled={!onTap}
          onPointerDown={(e) => {
            if (e.button === 0) onTap?.(i);
          }}
          onKeyDown={(e) => {
            if ((e.key === " " || e.key === "Enter") && !e.repeat) {
              e.preventDefault();
              onTap?.(i);
            }
          }}
          className={`absolute aspect-square -translate-1/2 touch-manipulation rounded-full border-2 transition-[background-color,border-color,box-shadow] ${LOOKS[look(i)]} ${
            onTap ? "cursor-pointer hover:border-accent" : "cursor-default"
          }`}
          style={{ left: `${d.x}%`, top: `${(d.y / FIELD_H) * 100}%`, width: `${DOT_R * 2}%` }}
        />
      ))}
    </div>
  );
}
