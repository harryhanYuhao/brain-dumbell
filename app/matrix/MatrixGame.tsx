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
  ATTRIBUTES,
  attributeLabel,
  describeCell,
  describeRule,
  differences,
  isCircle,
  LEVELS,
  levelFor,
  listOf,
  makePuzzle,
  MAX_COUNT,
  polygonPoints,
  puzzleSlot,
  sameCell,
  SHADES,
  shapeRadius,
  SIZES,
  slotFor,
  spots,
  valueName,
  type Attribute,
  type Cell,
  type Puzzle,
} from "./matrix";

const MODES = [
  { value: "pick", label: "Pick from 8" },
  { value: "build", label: "Build it" },
] as const;
type Mode = (typeof MODES)[number]["value"];
const PUZZLE_COUNTS = [8, 12, 16] as const;

type Settings = { mode: Mode; puzzles: number };
const DEFAULTS: Settings = { mode: "pick", puzzles: 12 };

const store = createStoredValue("brain-dumbell:matrix-settings", DEFAULTS, (raw) => {
  const r = asRecord(raw);
  return {
    mode: pickOne(r.mode, MODES.map((m) => m.value), DEFAULTS.mode),
    puzzles: pickOne(r.puzzles, PUZZLE_COUNTS, DEFAULTS.puzzles),
  };
});

export const bestKey = (s: Settings) => `brain-dumbell:matrix-best:${s.mode}|${s.puzzles}`;

/** The choices in "Build it", in the order they're laid out. */
const BUILD_VALUES: Record<Attribute, readonly number[]> = {
  shape: [0, 1, 2, 3, 4],
  count: Array.from({ length: MAX_COUNT }, (_, i) => i + 1),
  size: [0, 1, 2],
  shade: [0, 1, 2, 3],
};

type Outcome = {
  level: number;
  correct: boolean;
  skipped: boolean;
  ms: number;
  /** The piece picked or built; null when skipped. */
  given: Cell | null;
};
type Phase = "idle" | "playing" | "feedback" | "done";

const isComplete = (build: Partial<Cell>): build is Cell => ATTRIBUTES.every((a) => build[a] !== undefined);
const firstRow = (puzzle: Puzzle, attr: Attribute) => [0, 1, 2].map((c) => puzzle.cells[c][attr]);
const lower = (attr: Attribute) => attributeLabel(attr).toLowerCase();

export function MatrixGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [build, setBuild] = useState<Partial<Cell>>({});
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const shownAt = useRef(0);

  const index = phase === "feedback" ? outcomes.length - 1 : outcomes.length;
  const puzzle = puzzles[index];

  function start() {
    setRound(settings);
    // Rising from one rule to four over the round.
    setPuzzles(Array.from({ length: settings.puzzles }, (_, i) => makePuzzle(levelFor(i, settings.puzzles))));
    setOutcomes([]);
    setBuild({});
    setBest(null);
    shownAt.current = performance.now();
    setPhase("playing");
  }

  function answer(given: Cell | null) {
    if (phase !== "playing" || !puzzle) return;
    const outcome: Outcome = {
      level: puzzle.level,
      correct: given !== null && sameCell(given, puzzle.cells[8]),
      skipped: given === null,
      ms: performance.now() - shownAt.current,
      given,
    };
    setOutcomes([...outcomes, outcome]);
    setPhase("feedback");
  }

  function next() {
    if (phase !== "feedback") return;
    if (outcomes.length >= round.puzzles) {
      const recorded = recordBest(bestKey(round), outcomes.filter((o) => o.correct).length);
      setBest(recorded.isNew || recorded.value > 0 ? recorded : null);
      setPhase("done");
      return;
    }
    setBuild({});
    shownAt.current = performance.now();
    setPhase("playing");
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Enter" || e.key === " ") {
      // Buttons handle their own Enter and Space, except the pickers: after
      // tapping one, Enter should still mean "check".
      const button = e.target instanceof Element ? e.target.closest("button") : null;
      if (button && (e.key === " " || !button.hasAttribute("data-picker"))) return;
      if (phase === "feedback") {
        e.preventDefault();
        next();
      } else if (e.key === "Enter" && round.mode === "build" && isComplete(build)) {
        e.preventDefault();
        answer(build);
      }
      return;
    }
    if (phase !== "playing" || !puzzle) return;
    const n = Number(e.key);
    if (!Number.isInteger(n) || n < 1) return;
    if (round.mode === "pick" && n <= puzzle.options.length) answer(puzzle.options[n - 1]);
    else if (round.mode === "build" && n <= MAX_COUNT) setBuild({ ...build, count: n });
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
    const example = makePuzzle(1, seededRng(5));
    const rule = ATTRIBUTES.find((a) => example.rules[a].kind !== "constant")!;
    return (
      <SetupCard
        onStart={start}
        summary={`${settings.mode === "pick" ? "Pick from 8" : "Build it"} · ${settings.puzzles} puzzles · no time limit`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field
                label="Answer by"
                hint={
                  settings.mode === "pick"
                    ? "Choose the missing piece from eight options"
                    : "Set its shape, number, size and shade yourself. With no options to rule out, it's harder"
                }
              >
                <Segmented
                  options={MODES.map((m) => ({ value: m.value, label: m.label }))}
                  value={settings.mode}
                  onChange={(v) => set("mode", v)}
                />
              </Field>
              <Field label="Puzzles" hint="Every round climbs from one rule to four at once">
                <Segmented
                  options={PUZZLE_COUNTS.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.puzzles}
                  onChange={(v) => set("puzzles", v)}
                />
              </Field>
            </div>
            <div className="flex flex-col items-center gap-3 rounded-xl bg-background px-4 py-6 text-center">
              <span className="text-xs uppercase tracking-wider text-muted">Example</span>
              <div className="w-full max-w-56">
                <Matrix puzzle={example} reveal label="Example" />
              </div>
              <span className="text-sm text-muted">
                {describeRule(rule, example.rules[rule], firstRow(example, rule))}, so the missing piece is{" "}
                <strong className="text-foreground">{describeCell(example.cells[8])}</strong>.
              </span>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const score = outcomes.filter((o) => o.correct).length;
    const hardest = Math.max(0, ...outcomes.filter((o) => o.correct).map((o) => o.level));
    const avg = mean(outcomes.filter((o) => !o.skipped).map((o) => o.ms));
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            label="Puzzles solved"
            value={`${score}/${round.puzzles}`}
            best={best && { ...best, value: `${best.value}/${round.puzzles}` }}
            meta={`${round.mode === "pick" ? "pick from 8" : "build it"} · ${round.puzzles} puzzles`}
          />
          <dl className="grid w-full max-w-md grid-cols-2 gap-4">
            <Stat label="Hardest solved" value={hardest ? `Level ${hardest} of ${LEVELS}` : "—"} />
            <Stat label="Avg. time" value={avg === null ? "—" : `${(avg / 1000).toFixed(1)}s`} />
          </dl>
          <PuzzleStrip outcomes={outcomes} />
          <p className="max-w-md text-sm text-muted">
            Matrices like these are the classic test of fluid reasoning: finding rules in something
            you&apos;ve never seen, and keeping several in mind at once. Each level adds another rule.{" "}
            {round.mode === "pick"
              ? "The wrong options are built from the answer, so each of its features turns up in exactly half of them: spotting what they have in common won't find it."
              : "Building the piece is harder than picking it, since there are no options to rule out."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={start}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  if (!puzzle) return null;
  const last = phase === "feedback" ? outcomes.at(-1) : undefined;
  const pick = round.mode === "pick";

  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Puzzle {index + 1} <span className="text-muted">of {round.puzzles}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {outcomes.filter((o) => o.correct).length} <span className="text-muted">solved</span>
          </span>
        </div>
        <div className="grid items-start gap-6 sm:grid-cols-[3fr_4fr]">
          <div className="mx-auto w-full max-w-72 sm:max-w-none">
            <Matrix puzzle={puzzle} reveal={!!last} preview={!last && !pick && isComplete(build) ? build : null} />
          </div>
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted">
                Level {puzzle.level} of {LEVELS}
              </p>
              {!last && (
                <p className="text-lg font-semibold text-accent">
                  {pick ? "Which piece completes the grid?" : "Build the missing piece"}
                </p>
              )}
            </div>
            {last ? (
              <Explanation
                puzzle={puzzle}
                outcome={last}
                final={outcomes.length >= round.puzzles}
                onNext={next}
              />
            ) : pick ? (
              <div className="grid grid-cols-4 gap-2">
                {puzzle.options.map((option, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Option ${i + 1}: ${describeCell(option)}`}
                    onClick={() => answer(option)}
                    className="relative rounded-xl border-2 border-border bg-surface p-1 transition-colors hover:border-accent"
                  >
                    <CellArt cell={option} slot={puzzleSlot(puzzle)} />
                    <span
                      aria-hidden
                      className="absolute -left-1.5 -top-1.5 grid size-5 place-items-center rounded-full border border-border bg-surface text-[0.65rem] font-semibold text-muted"
                    >
                      {i + 1}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <Builder build={build} onChange={setBuild} onCheck={answer} />
            )}
          </div>
        </div>
        <div className="flex items-center justify-center gap-4 text-xs text-muted">
          <span>
            {last
              ? "Press Enter for the next puzzle"
              : pick
                ? "Tap a piece or press 1–8 · Esc to exit"
                : "Press 1–9 to set the number, Enter to check · Esc to exit"}
          </span>
          {!last && (
            <button type="button" onClick={() => answer(null)} className="underline hover:text-foreground">
              Show me
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}

/** The 3×3 grid, with the missing piece as a "?", the player's build, or the answer. */
function Matrix({
  puzzle,
  reveal = false,
  preview = null,
  label = "Puzzle",
}: {
  puzzle: Puzzle;
  reveal?: boolean;
  preview?: Cell | null;
  label?: string;
}) {
  const slot = puzzleSlot(puzzle);
  return (
    <div
      role="group"
      aria-label={label}
      className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border"
    >
      {puzzle.cells.map((cell, i) => {
        if (i < 8) {
          return (
            <div key={i} className="bg-surface p-1">
              <CellArt cell={cell} slot={slot} label={describeCell(cell)} />
            </div>
          );
        }
        const shown = reveal ? cell : preview;
        return (
          <div
            key={i}
            className={`p-1 ${reveal ? "bg-surface ring-2 ring-inset ring-success" : "bg-accent-soft"}`}
          >
            {shown ? (
              <CellArt
                cell={shown}
                slot={Math.min(slot, slotFor(shown.count))}
                label={reveal ? `The answer: ${describeCell(shown)}` : `Your piece: ${describeCell(shown)}`}
              />
            ) : (
              <div
                role="img"
                aria-label="Missing piece"
                className="grid aspect-square place-items-center text-4xl font-bold text-accent"
              >
                ?
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function CellArt({ cell, slot, label }: { cell: Cell; slot: number; label?: string }) {
  const r = shapeRadius(slot, cell.size);
  return (
    <svg
      viewBox="0 0 100 100"
      className="block aspect-square w-full text-foreground"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <g fill="currentColor" fillOpacity={SHADES[cell.shade]} stroke="currentColor" strokeLinejoin="round">
        {spots(cell.count).map(([x, y], i) =>
          isCircle(cell.shape) ? (
            <circle key={i} cx={x} cy={y} r={r} strokeWidth={1.75} vectorEffect="non-scaling-stroke" />
          ) : (
            <polygon
              key={i}
              points={polygonPoints(cell.shape, x, y, r)}
              strokeWidth={1.75}
              vectorEffect="non-scaling-stroke"
            />
          ),
        )}
      </g>
    </svg>
  );
}

/** A small picture of one choice in "Build it". */
function Swatch({ attr, value }: { attr: Attribute; value: number }) {
  if (attr === "count") return <span>{value}</span>;
  const shape = attr === "shape" ? value : 4;
  const r = attr === "size" ? 10 * SIZES[value] : 9;
  const fill = attr === "shade" ? SHADES[value] : 0;
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-6 text-foreground">
      {isCircle(shape) ? (
        <circle cx={12} cy={12} r={r} fill="currentColor" fillOpacity={fill} stroke="currentColor" strokeWidth={1.5} />
      ) : (
        <polygon
          points={polygonPoints(shape, 12, 12, r)}
          fill="currentColor"
          fillOpacity={fill}
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function Builder({
  build,
  onChange,
  onCheck,
}: {
  build: Partial<Cell>;
  onChange: (build: Partial<Cell>) => void;
  onCheck: (cell: Cell) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {(["shape", "count", "size", "shade"] as const).map((attr) => (
        <div key={attr} role="group" aria-label={attributeLabel(attr)} className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">{attributeLabel(attr)}</span>
          <div className="flex flex-wrap gap-1.5">
            {BUILD_VALUES[attr].map((v) => {
              const on = build[attr] === v;
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${attributeLabel(attr)}: ${valueName(attr, v)}`}
                  data-picker
                  onClick={() => onChange({ ...build, [attr]: v })}
                  className={`grid size-10 place-items-center rounded-lg border-2 text-base font-semibold tabular-nums transition-colors ${
                    on ? "border-accent bg-accent-soft" : "border-border bg-surface hover:border-accent"
                  }`}
                >
                  <Swatch attr={attr} value={v} />
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <button
        type="button"
        disabled={!isComplete(build)}
        onClick={() => {
          if (isComplete(build)) onCheck(build);
        }}
        className="self-start rounded-full bg-accent px-8 py-3 font-semibold text-white transition enabled:hover:opacity-90 enabled:active:scale-95 disabled:opacity-40"
      >
        Check
      </button>
    </div>
  );
}

/** After an answer: was it right, and what the rules were. */
function Explanation({
  puzzle,
  outcome,
  final,
  onNext,
}: {
  puzzle: Puzzle;
  outcome: Outcome;
  final: boolean;
  onNext: () => void;
}) {
  const answer = puzzle.cells[8];
  const varying = ATTRIBUTES.filter((a) => puzzle.rules[a].kind !== "constant");
  const steady = ATTRIBUTES.filter((a) => puzzle.rules[a].kind === "constant");
  const off = outcome.given ? differences(outcome.given, answer) : [];
  const steadyText = listOf(steady.map(lower));
  const slot = puzzleSlot(puzzle);
  return (
    <div className="flex flex-col gap-4">
      <p
        aria-live="polite"
        className={`text-lg font-semibold ${outcome.correct ? "text-success" : outcome.skipped ? "text-accent" : "text-danger"}`}
      >
        {outcome.correct
          ? "✓ Right"
          : outcome.skipped
            ? "Here's the answer"
            : `✗ Not quite: the ${listOf(off.map(lower))} ${off.length === 1 ? "was" : "were"} off`}
      </p>
      {outcome.given && !outcome.correct && (
        <div className="grid max-w-56 grid-cols-2 gap-3">
          <figure className="flex flex-col gap-1">
            <div className="rounded-lg border-2 border-danger bg-surface p-1">
              <CellArt
                cell={outcome.given}
                slot={Math.min(slot, slotFor(outcome.given.count))}
                label={`Your answer: ${describeCell(outcome.given)}`}
              />
            </div>
            <figcaption className="text-xs text-muted">Yours</figcaption>
          </figure>
          <figure className="flex flex-col gap-1">
            <div className="rounded-lg border-2 border-success bg-surface p-1">
              <CellArt cell={answer} slot={slot} />
            </div>
            <figcaption className="text-xs text-muted">The answer</figcaption>
          </figure>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <p className="text-xs uppercase tracking-wider text-muted">The rules, along every row</p>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          {varying.map((a) => (
            <li key={a}>{describeRule(a, puzzle.rules[a], firstRow(puzzle, a))}</li>
          ))}
          {steady.length > 0 && (
            <li>
              {steadyText.charAt(0).toUpperCase() + steadyText.slice(1)} {steady.length === 1 ? "stays" : "stay"} the
              same along each row
            </li>
          )}
        </ul>
      </div>
      <div>
        <PrimaryButton onClick={onNext}>{final ? "See results" : "Next puzzle"}</PrimaryButton>
      </div>
    </div>
  );
}

function PuzzleStrip({ outcomes }: { outcomes: readonly Outcome[] }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <ol className="flex flex-wrap justify-center gap-1.5" aria-label="Puzzle by puzzle">
        {outcomes.map((o, i) => {
          const result = o.correct ? "solved" : o.skipped ? "shown" : "missed";
          return (
            <li
              key={i}
              aria-label={`Puzzle ${i + 1}, level ${o.level}: ${result}`}
              className="flex w-8 flex-col items-center gap-0.5"
            >
              <span
                aria-hidden
                className={`grid size-8 place-items-center rounded-md text-sm font-bold ${
                  o.correct ? "bg-success/15 text-success" : o.skipped ? "bg-background text-muted" : "bg-danger/10 text-danger"
                }`}
              >
                {o.correct ? "✓" : o.skipped ? "–" : "✗"}
              </span>
              <span aria-hidden className="text-[0.65rem] tabular-nums text-muted">
                {o.level}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted">Puzzle by puzzle, with each one&apos;s level</p>
    </div>
  );
}
