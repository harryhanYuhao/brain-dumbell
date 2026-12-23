"use client";

import { useEffect, useEffectEvent, useState } from "react";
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
  Switch,
} from "../components/ui";
import { eventTime } from "../lib/event-time";
import { seededRng } from "../lib/random";
import { createSettingsStore } from "../lib/settings-store";
import { recordBest } from "../lib/stored-value";
import { FACE_NAMES, FACES, makeDesign, RED, sameDesign, TRIANGLES, type Design, type Face } from "./block-design";
import { bestKey, blockDesignSettings, DESIGN_CHOICES, SIZES, type Settings } from "./settings";

const store = createSettingsStore(blockDesignSettings);

/** How long a finished design stays up before the next one. */
export const SOLVED_MS = 900;

type Phase = "idle" | "playing" | "done";
type Solve = { ms: number; moves: number };

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function BlockDesignGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [target, setTarget] = useState<Design>([]);
  const [build, setBuild] = useState<(Face | null)[]>([]);
  const [brush, setBrush] = useState<Face>(RED);
  const [shownAt, setShownAt] = useState(0);
  const [moves, setMoves] = useState(0);
  const [solves, setSolves] = useState<Solve[]>([]);
  const [solved, setSolved] = useState(false);
  const [now, setNow] = useState(0);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);

  function showDesign(s: Settings, previous?: Design) {
    setTarget(makeDesign(s.size, Math.random, previous));
    setBuild(Array(s.size * s.size).fill(null));
    setMoves(0);
    setSolved(false);
    const t = performance.now();
    setShownAt(t);
    setNow(t);
  }

  function start() {
    setRound(settings);
    setSolves([]);
    setBest(null);
    setBrush(RED);
    showDesign(settings);
    setPhase("playing");
  }

  // `at` is the click's time (performance.now() clock).
  function paint(i: number, at: number) {
    if (phase !== "playing" || solved || build[i] === brush) return;
    const next = build.slice();
    next[i] = brush;
    setBuild(next);
    setMoves(moves + 1);
    if (sameDesign(next, target)) {
      setSolves([...solves, { ms: Math.max(0, at - shownAt), moves: moves + 1 }]);
      setSolved(true);
    }
  }

  const nextDesign = useEffectEvent(() => {
    if (solves.length < round.designs) return showDesign(round, target);
    const total = Math.round(solves.reduce((sum, s) => sum + s.ms, 0));
    setBest(recordBest(bestKey(round), total));
    setPhase("done");
  });

  useEffect(() => {
    if (phase !== "playing" || !solved) return;
    const id = setTimeout(nextDesign, SOLVED_MS);
    return () => clearTimeout(id);
  }, [phase, solved]);

  // The clock on screen; the times themselves come from the clicks.
  useEffect(() => {
    if (phase !== "playing" || solved) return;
    const id = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(id);
  }, [phase, solved]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= FACES.length) {
      setBrush(FACES[n - 1]);
      e.preventDefault();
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
        summary={`${settings.designs} designs · ${settings.size * settings.size} blocks${settings.guides ? " · with lines" : ""}`}
        settings={
          <div className="grid gap-6 sm:grid-cols-[1fr_auto]">
            <div className="flex flex-col gap-6">
              <Field label="Blocks" hint="Blocks along each side of the design">
                <Segmented
                  options={SIZES.map((n) => ({ value: n, label: `${n} × ${n}` }))}
                  value={settings.size}
                  onChange={(v) => set("size", v)}
                />
              </Field>
              <Field label="Designs" hint="How many to copy">
                <Segmented
                  options={DESIGN_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.designs}
                  onChange={(v) => set("designs", v)}
                />
              </Field>
              <Field label="Guide lines" hint="Show where the blocks meet on the pattern. Without them you have to find the blocks yourself">
                <Switch checked={settings.guides} onChange={(v) => set("guides", v)}>
                  Show the block edges
                </Switch>
              </Field>
            </div>
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs text-muted">For example</span>
              <div className="w-28">
                <Pattern design={makeDesign(settings.size, seededRng(7))} size={settings.size} guides={settings.guides} />
              </div>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const total = solves.reduce((sum, s) => sum + s.ms, 0);
    const fastest = Math.min(...solves.map((s) => s.ms));
    const extra = solves.reduce((sum, s) => sum + s.moves, 0) - solves.length * round.size * round.size;
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={blockDesignSettings.levelOf(round)}
            label="Time"
            value={seconds(total)}
            best={best && { ...best, value: seconds(best.value) }}
            meta={`${solves.length} designs · ${round.size} × ${round.size} blocks · ${round.guides ? "with lines" : "no lines"}`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Per design" value={seconds(total / solves.length)} />
            <Stat label="Fastest" value={seconds(fastest)} />
            <Stat label="Extra moves" value={extra} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            Samuel Kohs published this test in 1920, and it is still part of the Wechsler intelligence scales, where
            it measures how well you can break a whole picture into parts and rebuild it. The lines matter: once a
            design is split into its blocks it gets much easier (Shah and Frith, 1993). Try it without them.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Play again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  const elapsed = solved ? (solves.at(-1)?.ms ?? 0) : Math.max(0, now - shownAt);
  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Design {solves.length + (solved ? 0 : 1)} <span className="text-muted">of {round.designs}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">{seconds(elapsed)}</span>
        </div>
        <div className="grid items-start gap-6 sm:grid-cols-2">
          <figure className="flex flex-col items-center gap-2">
            <figcaption className="text-xs uppercase tracking-wider text-muted">Copy this</figcaption>
            <div className="w-full max-w-60">
              <Pattern design={target} size={round.size} guides={round.guides} />
            </div>
          </figure>
          <div className="flex flex-col items-center gap-2">
            <span className="text-xs uppercase tracking-wider text-muted">Your blocks</span>
            <div
              className={`grid w-full max-w-60 gap-1 rounded-lg p-1 transition-colors ${solved ? "bg-success" : "bg-border"}`}
              style={{ gridTemplateColumns: `repeat(${round.size}, minmax(0, 1fr))` }}
            >
              {build.map((face, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={(e) => paint(i, eventTime(e))}
                  aria-label={`Block ${Math.floor(i / round.size) + 1}, ${(i % round.size) + 1}: ${face === null ? "empty" : FACE_NAMES[face]}`}
                  className="aspect-square overflow-hidden rounded-sm bg-background transition hover:opacity-80"
                >
                  {face !== null && <FaceSvg face={face} />}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <div role="group" aria-label="Block faces" className="flex flex-wrap justify-center gap-2">
            {FACES.map((face, i) => (
              <button
                key={face}
                type="button"
                aria-label={FACE_NAMES[face]}
                aria-pressed={brush === face}
                onClick={() => setBrush(face)}
                className={`flex flex-col items-center gap-1 rounded-lg p-1.5 transition ${
                  brush === face ? "bg-accent-soft ring-2 ring-accent" : "hover:bg-accent-soft"
                }`}
              >
                <span className="block size-10 overflow-hidden rounded-sm border border-border">
                  <FaceSvg face={face} />
                </span>
                <span className="text-xs text-muted">{i + 1}</span>
              </button>
            ))}
          </div>
          <p className="text-center text-xs text-muted" aria-live="polite">
            {solved
              ? `Done in ${seconds(elapsed)}`
              : "Pick a face (or press 1–6), then tap your squares to lay blocks · Esc to exit"}
          </p>
        </div>
      </div>
    </Card>
  );
}

/** One block face filling its box. */
function FaceSvg({ face }: { face: Face }) {
  const triangle = TRIANGLES[face];
  return (
    <svg viewBox="0 0 1 1" className="block size-full" aria-hidden>
      <rect width={1} height={1} className={face === RED ? "fill-peg-red" : "fill-white"} />
      {triangle && <polygon points={triangle} className="fill-peg-red" />}
    </svg>
  );
}

/** The design to copy, drawn as one picture so the blocks only show where the lines do. */
function Pattern({ design, size, guides }: { design: Design; size: number; guides: boolean }) {
  return (
    <svg
      viewBox={`-0.05 -0.05 ${size + 0.1} ${size + 0.1}`}
      className="block w-full"
      role="img"
      aria-label={`A red and white pattern, ${size} blocks by ${size}`}
    >
      <rect width={size} height={size} className="fill-white" />
      {design.map((face, i) => {
        const x = i % size;
        const y = Math.floor(i / size);
        // A hairline of the same red covers the seams between neighbouring shapes.
        if (face === RED)
          return <rect key={i} x={x} y={y} width={1} height={1} className="fill-peg-red stroke-peg-red" strokeWidth={0.02} />;
        const triangle = TRIANGLES[face];
        return triangle ? (
          <polygon
            key={i}
            points={triangle}
            transform={`translate(${x} ${y})`}
            className="fill-peg-red stroke-peg-red"
            strokeWidth={0.02}
            strokeLinejoin="round"
          />
        ) : null;
      })}
      {guides &&
        Array.from({ length: size - 1 }, (_, k) => (
          <g key={k} className="stroke-foreground/50" strokeWidth={0.025}>
            <line x1={k + 1} y1={0} x2={k + 1} y2={size} />
            <line x1={0} y1={k + 1} x2={size} y2={k + 1} />
          </g>
        ))}
      <rect width={size} height={size} fill="none" className="stroke-foreground" strokeWidth={0.05} />
    </svg>
  );
}
