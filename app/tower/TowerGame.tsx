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
} from "../components/ui";
import { SetupCard } from "../components/SetupCard";
import { seededRng } from "../lib/random";
import { mean } from "../lib/stats";
import { asRecord, createStoredValue, pickOne, recordBest } from "../lib/stored-value";
import {
  CAPACITY,
  canMove,
  makeProblem,
  MAX_MOVES,
  move,
  moveSchedule,
  sameTower,
  solution,
  type Problem,
  type Tower,
} from "./tower";

const MODES = ["move", "plan"] as const;
type Mode = (typeof MODES)[number];
const LEVELS = [
  { value: "easy", label: "Easy", range: [2, 4] },
  { value: "medium", label: "Medium", range: [3, 6] },
  { value: "hard", label: "Hard", range: [5, 8] },
] as const;
type Level = (typeof LEVELS)[number]["value"];
const levelOf = (level: Level) => LEVELS.find((l) => l.value === level)!;
export const PROBLEMS = 10;

type Settings = { mode: Mode; level: Level };
const DEFAULTS: Settings = { mode: "move", level: "medium" };

const store = createStoredValue("brain-dumbell:tower-settings", DEFAULTS, (raw) => {
  const r = asRecord(raw);
  return {
    mode: pickOne(r.mode, MODES, DEFAULTS.mode),
    level: pickOne(r.level, LEVELS.map((l) => l.value), DEFAULTS.level),
  };
});

export const bestKey = (s: Settings) => `brain-dumbell:tower-best:${s.mode}|${s.level}|${PROBLEMS}`;

const BALLS = [
  { name: "red", color: "var(--stroop-red)" },
  { name: "blue", color: "var(--stroop-blue)" },
  { name: "yellow", color: "var(--stroop-yellow)" },
];

// How long a finished problem stays up, and each step of a replayed solution.
const FEEDBACK_MS = 1200;
const REPLAY_STEP_MS = 600;

type Outcome = {
  min: number;
  /** Moves used, or in plan mode the number answered. */
  moves: number;
  /** Time before the first move, or in plan mode before answering. */
  thinkMs: number;
  totalMs: number;
  success: boolean;
  skipped: boolean;
};
type Phase = "idle" | "playing" | "feedback" | "done";

export function TowerGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [tower, setTower] = useState<Tower>([[], [], []]);
  const [held, setHeld] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [replay, setReplay] = useState<{ route: Tower[]; step: number } | null>(null);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const shownAt = useRef(0);
  const firstMoveAt = useRef<number | null>(null);

  function beginProblem(index: number, from: Tower | undefined, s: Settings) {
    const next = makeProblem(moveSchedule(levelOf(s.level).range, PROBLEMS)[index], Math.random, from);
    setProblem(next);
    setTower(next.start);
    setHeld(null);
    setMoves(0);
    setNotice(null);
    setReplay(null);
    shownAt.current = performance.now();
    firstMoveAt.current = null;
    setPhase("playing");
  }

  function start() {
    setRound(settings);
    setOutcomes([]);
    setBest(null);
    beginProblem(0, undefined, settings);
  }

  function finish(all: Outcome[]) {
    const recorded = recordBest(bestKey(round), all.filter((o) => o.success).length);
    setBest(recorded.isNew || recorded.value > 0 ? recorded : null);
    setPhase("done");
  }

  function record(outcome: Outcome) {
    setOutcomes([...outcomes, outcome]);
  }

  /** Leaves a finished problem for the next one, or the results. */
  function next() {
    if (phase !== "feedback" || !problem) return;
    if (outcomes.length >= PROBLEMS) finish(outcomes);
    else beginProblem(outcomes.length, round.mode === "plan" ? problem.goal : tower, round);
  }
  const nextLater = useEffectEvent(next);

  // Move mode: a short pause on the solved board, then the next problem.
  useEffect(() => {
    if (phase !== "feedback" || round.mode !== "move") return;
    const id = setTimeout(nextLater, FEEDBACK_MS);
    return () => clearTimeout(id);
  }, [phase, round.mode]);

  // Plan mode: play the shortest route on the board, then move on. Quicker
  // when the answer was right, since it only confirms what you saw.
  useEffect(() => {
    if (phase !== "feedback" || round.mode !== "plan" || !replay) return;
    const done = replay.step >= replay.route.length - 1;
    const stepMs = outcomes.at(-1)?.success ? REPLAY_STEP_MS / 2 : REPLAY_STEP_MS;
    const id = setTimeout(
      () => (done ? nextLater() : setReplay({ ...replay, step: replay.step + 1 })),
      done ? FEEDBACK_MS : stepMs,
    );
    return () => clearTimeout(id);
  }, [phase, round.mode, replay, outcomes]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 1500);
    return () => clearTimeout(id);
  }, [notice]);

  function tapPeg(peg: number) {
    if (phase !== "playing" || round.mode !== "move" || !problem) return;
    if (held === null) {
      if (tower[peg].length > 0) setHeld(peg);
      return;
    }
    if (held === peg) {
      setHeld(null);
      return;
    }
    if (!canMove(tower, held, peg)) {
      setNotice(`That peg only holds ${CAPACITY[peg] === 1 ? "one ball" : `${CAPACITY[peg]} balls`}`);
      return;
    }
    const now = performance.now();
    firstMoveAt.current ??= now;
    const next = move(tower, held, peg);
    const used = moves + 1;
    setTower(next);
    setHeld(null);
    setMoves(used);
    if (sameTower(next, problem.goal)) {
      record({
        min: problem.min,
        moves: used,
        thinkMs: firstMoveAt.current - shownAt.current,
        totalMs: now - shownAt.current,
        success: used === problem.min,
        skipped: false,
      });
      setPhase("feedback");
    }
  }

  function skip() {
    if (phase !== "playing" || !problem) return;
    const now = performance.now();
    record({
      min: problem.min,
      moves,
      thinkMs: (firstMoveAt.current ?? now) - shownAt.current,
      totalMs: now - shownAt.current,
      success: false,
      skipped: true,
    });
    if (round.mode === "plan") {
      setReplay({ route: solution(problem.start, problem.goal), step: 0 });
    }
    setPhase("feedback");
  }

  function answer(count: number) {
    if (phase !== "playing" || round.mode !== "plan" || !problem) return;
    const ms = performance.now() - shownAt.current;
    record({
      min: problem.min,
      moves: count,
      thinkMs: ms,
      totalMs: ms,
      success: count === problem.min,
      skipped: false,
    });
    setReplay({ route: solution(problem.start, problem.goal), step: 0 });
    setPhase("feedback");
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (phase === "feedback" && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      return next();
    }
    const n = Number(e.key);
    if (!Number.isInteger(n) || n < 1) return;
    if (round.mode === "move" && n <= 3) tapPeg(n - 1);
    else if (round.mode === "plan" && n <= MAX_MOVES) answer(n);
  });

  useEffect(() => {
    if (phase !== "playing" && phase !== "feedback") return;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  if (phase === "idle") {
    const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
      store.save({ ...settings, [key]: value });
    // Seeded, so the server and browser draw the same example.
    const example = makeProblem(levelOf(settings.level).range[0], seededRng(3));
    const [lo, hi] = levelOf(settings.level).range;
    return (
      <SetupCard
        onStart={start}
        summary={`${settings.mode === "move" ? "Move the balls" : "Plan only"} · ${settings.level} · ${PROBLEMS} problems of ${lo}–${hi} moves`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field
                label="Mode"
                hint={
                  settings.mode === "move"
                    ? "Move the balls yourself. Only solutions in the fewest moves count as perfect"
                    : "Don't move anything: work out the fewest moves in your head and say the number"
                }
              >
                <Segmented
                  options={[
                    { value: "move", label: "Move the balls" },
                    { value: "plan", label: "Plan only" },
                  ]}
                  value={settings.mode}
                  onChange={(v) => set("mode", v)}
                />
              </Field>
              <Field label="Difficulty" hint={`Problems take ${lo} to ${hi} moves, getting harder as you go`}>
                <Segmented
                  options={LEVELS.map((l) => ({ value: l.value, label: l.label }))}
                  value={settings.level}
                  onChange={(v) => set("level", v)}
                />
              </Field>
            </div>
            <div className="grid gap-4 rounded-xl bg-background px-4 py-6 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <span className="text-center text-xs uppercase tracking-wider text-muted">Start</span>
                <Board tower={example.start} small label="Example start" />
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-center text-xs uppercase tracking-wider text-muted">Goal</span>
                <Board tower={example.goal} small label="Example goal" />
              </div>
              <p className="text-center text-sm text-muted sm:col-span-2">
                This one takes <strong className="text-foreground">{example.min} moves</strong>.
              </p>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const score = outcomes.filter((o) => o.success).length;
    const solved = outcomes.filter((o) => !o.skipped);
    const think = mean(solved.map((o) => o.thinkMs));
    const seconds = (ms: number | null) => (ms === null ? "—" : `${(ms / 1000).toFixed(1)}s`);
    const plan = round.mode === "plan";
    const hardest = Math.max(0, ...outcomes.filter((o) => o.success).map((o) => o.min));
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            label={plan ? "Correct answers" : "Perfect solves"}
            value={`${score}/${PROBLEMS}`}
            best={best && { ...best, value: `${best.value}/${PROBLEMS}` }}
            meta={`${plan ? "plan only" : "move the balls"} · ${round.level}`}
          />
          {plan ? (
            <dl className="grid w-full max-w-md grid-cols-2 gap-4">
              <Stat label="Hardest right" value={hardest ? `${hardest} moves` : "—"} />
              <Stat label="Avg. answer time" value={seconds(think)} />
            </dl>
          ) : (
            <dl className="grid w-full max-w-md grid-cols-2 gap-4">
              <Stat label="Solved" value={`${solved.length}/${PROBLEMS}`} />
              <Stat
                label="Extra moves"
                value={solved.reduce((n, o) => n + o.moves - o.min, 0)}
              />
              <Stat label="Thinking time" value={seconds(think)} />
              <Stat label="Avg. solve time" value={seconds(mean(solved.map((o) => o.totalMs)))} />
            </dl>
          )}
          <p className="max-w-md text-sm text-muted">
            {plan
              ? "Work backwards from the goal: which ball has to end up at the bottom of the tall peg, and what has to move out of its way first?"
              : "Thinking time is how long you looked before the first move. Strong planners take longer to start, then finish without stopping."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={start}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  if (!problem) return null;
  const last = outcomes.at(-1);
  const index = phase === "playing" ? outcomes.length : outcomes.length - 1;
  const plan = round.mode === "plan";
  const shown = replay ? replay.route[replay.step] : tower;

  let status: string;
  let tone = "text-muted";
  if (phase === "feedback" && last) {
    if (plan) {
      status = last.skipped
        ? `It takes ${last.min} moves`
        : last.success
          ? `Right: ${last.min} moves`
          : `Not quite: it takes ${last.min} moves, not ${last.moves}`;
      tone = last.success ? "text-success" : "text-danger";
    } else if (last.skipped) {
      status = "Skipped";
      tone = "text-danger";
    } else {
      status = last.success ? `Perfect: ${last.moves} moves` : `Solved in ${last.moves} moves. ${last.min} was possible`;
      tone = last.success ? "text-success" : "text-accent";
    }
  } else if (notice) {
    status = notice;
    tone = "text-danger";
  } else if (plan) {
    status = "What's the fewest number of moves?";
    tone = "text-accent";
  } else {
    status = held === null ? `Solve in ${problem.min} moves` : "Now tap where it goes";
    tone = "text-accent";
  }

  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Problem {index + 1} <span className="text-muted">of {PROBLEMS}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {outcomes.filter((o) => o.success).length}{" "}
            <span className="text-muted">{plan ? "right" : "perfect"}</span>
          </span>
        </div>
        <div className="grid items-end gap-6 sm:grid-cols-[2fr_1fr]">
          <div className="flex flex-col gap-2">
            <span className="text-center text-xs uppercase tracking-wider text-muted">
              {plan ? (replay ? `Shortest route · move ${replay.step} of ${replay.route.length - 1}` : "Start") : "Your board"}
            </span>
            <Board
              tower={shown}
              held={plan ? null : held}
              onPeg={plan ? undefined : tapPeg}
              disabled={phase !== "playing"}
              label={plan ? "Start" : "Your board"}
            />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-center text-xs uppercase tracking-wider text-muted">Goal</span>
            <Board tower={problem.goal} small label="Goal" />
          </div>
        </div>
        <p className={`text-center text-lg font-semibold ${tone}`} aria-live="polite">
          {status}
        </p>
        {plan ? (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {Array.from({ length: MAX_MOVES }, (_, i) => i + 1).map((n) => {
              const picked = phase === "feedback" && last?.moves === n && !last.skipped;
              const right = phase === "feedback" && last?.min === n;
              return (
                <button
                  key={n}
                  type="button"
                  disabled={phase !== "playing"}
                  onClick={() => answer(n)}
                  className={`rounded-xl border py-3 text-lg font-semibold tabular-nums transition-colors ${
                    right
                      ? "border-success bg-success text-white"
                      : picked
                        ? "border-danger bg-danger text-white"
                        : "border-border bg-surface enabled:hover:border-accent"
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-center text-sm text-muted tabular-nums">
            Moves:{" "}
            <span className={`font-semibold ${moves > problem.min ? "text-danger" : "text-foreground"}`}>
              {moves}
            </span>{" "}
            / {problem.min}
          </p>
        )}
        <div className="flex items-center justify-center gap-4 text-xs text-muted">
          <span>
            {plan ? "Tap a number or press 1–8" : "Tap a peg to lift its top ball, then tap where it goes · keys 1 2 3"}
          </span>
          {phase === "playing" ? (
            <button type="button" onClick={skip} className="underline hover:text-foreground">
              {plan ? "Show me" : "Skip"}
            </button>
          ) : (
            phase === "feedback" && (
              <button type="button" onClick={next} className="underline hover:text-foreground">
                Next
              </button>
            )
          )}
        </div>
      </div>
    </Card>
  );
}

function Board({
  tower,
  held = null,
  onPeg,
  small = false,
  disabled = false,
  label,
}: {
  tower: Tower;
  held?: number | null;
  onPeg?: (peg: number) => void;
  small?: boolean;
  disabled?: boolean;
  label: string;
}) {
  const ball = small ? 1.4 : 3; // rem
  const base = ball * 0.2;
  const describe = (balls: readonly number[]) =>
    balls.length ? balls.map((b) => BALLS[b].name).join(", ") : "empty";
  return (
    <div
      role="group"
      aria-label={label}
      className="relative mx-auto w-full"
      style={{ maxWidth: `${ball * 7.5}rem`, height: `${(CAPACITY[0] + 1.3) * ball + base}rem` }}
    >
      <div className="absolute inset-x-0 bottom-0 rounded-full bg-border" style={{ height: `${base}rem` }} />
      {tower.map((balls, peg) => (
        <button
          key={peg}
          type="button"
          disabled={disabled || !onPeg}
          aria-pressed={onPeg ? held === peg : undefined}
          aria-label={`Peg ${peg + 1} (holds ${CAPACITY[peg]}): ${describe(balls)}`}
          onClick={() => onPeg?.(peg)}
          className={`absolute inset-y-0 rounded-xl transition-colors ${
            onPeg && !disabled ? "cursor-pointer hover:bg-accent-soft/60" : "cursor-default"
          } ${held === peg ? "bg-accent-soft" : ""}`}
          style={{ left: `${(peg * 100) / 3}%`, width: `${100 / 3}%` }}
        >
          <span
            aria-hidden
            className="absolute left-1/2 -translate-x-1/2 rounded-t-full bg-muted/40"
            style={{
              bottom: `${base}rem`,
              width: `${Math.max(0.2, ball * 0.16)}rem`,
              height: `${CAPACITY[peg] * ball + ball * 0.25}rem`,
            }}
          />
        </button>
      ))}
      {tower.flatMap((balls, peg) =>
        balls.map((b, i) => {
          const lifted = held === peg && i === balls.length - 1;
          return (
            <span
              key={b}
              aria-hidden
              className="pointer-events-none absolute rounded-full border border-black/20 shadow-sm transition-[left,bottom] duration-200"
              style={{
                width: `${ball}rem`,
                height: `${ball}rem`,
                background: BALLS[b].color,
                left: `calc(${((2 * peg + 1) * 100) / 6}% - ${ball / 2}rem)`,
                bottom: `${base + (lifted ? CAPACITY[0] + 0.3 : i) * ball}rem`,
              }}
            />
          );
        }),
      )}
    </div>
  );
}
