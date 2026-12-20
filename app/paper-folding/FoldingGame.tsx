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
  answerOf,
  centroid,
  chord,
  describeFold,
  GRID,
  LEVELS,
  makeSheet,
  pathOf,
  planFor,
  SHEETS,
  SQUARE,
  type Level,
  type Point,
  type Polygon,
  type Sheet,
} from "./folding";

const LEVEL_OPTIONS: { value: Level; label: string; hint: string }[] = [
  { value: "easy", label: "Easy", hint: "One or two folds, straight across" },
  { value: "medium", label: "Medium", hint: "Two or three folds, straight across" },
  { value: "hard", label: "Hard", hint: "Diagonal folds too, and the last sheets are punched twice" },
];

type Settings = { level: Level };
const DEFAULTS: Settings = { level: "medium" };

const store = createStoredValue("brain-dumbell:paper-folding-settings", DEFAULTS, (raw) => {
  const r = asRecord(raw);
  return { level: pickOne(r.level, LEVELS, DEFAULTS.level) };
});

export const bestKey = (s: Settings) => `brain-dumbell:paper-folding-best:${s.level}|${SHEETS}`;

type Outcome = { holes: number; hits: number; wrong: number; solved: boolean; ms: number };
type Phase = "idle" | "playing" | "feedback" | "done";

const keyOf = (row: number, col: number) => `${col},${row}`;

export function FoldingGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [marks, setMarks] = useState<ReadonlySet<string>>(new Set());
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const shownAt = useRef(0);

  const index = phase === "feedback" ? outcomes.length - 1 : outcomes.length;
  const sheet = sheets[index];

  function start() {
    setRound(settings);
    setSheets(Array.from({ length: SHEETS }, (_, i) => makeSheet(planFor(settings.level, i))));
    setOutcomes([]);
    setMarks(new Set());
    setBest(null);
    shownAt.current = performance.now();
    setPhase("playing");
  }

  function toggle(key: string) {
    if (phase !== "playing") return;
    const next = new Set(marks);
    if (!next.delete(key)) next.add(key);
    setMarks(next);
  }

  function check() {
    if (phase !== "playing" || !sheet || marks.size === 0) return;
    const answer = answerOf(sheet);
    const hits = [...marks].filter((k) => answer.has(k)).length;
    const wrong = marks.size - hits;
    const outcome: Outcome = {
      holes: answer.size,
      hits,
      wrong,
      solved: hits === answer.size && wrong === 0,
      ms: performance.now() - shownAt.current,
    };
    setOutcomes([...outcomes, outcome]);
    setPhase("feedback");
  }

  function next() {
    if (phase !== "feedback") return;
    if (outcomes.length >= SHEETS) {
      const recorded = recordBest(bestKey(round), outcomes.filter((o) => o.solved).length);
      setBest(recorded.isNew || recorded.value > 0 ? recorded : null);
      setPhase("done");
      return;
    }
    setMarks(new Set());
    shownAt.current = performance.now();
    setPhase("playing");
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key !== "Enter" && e.key !== " ") return;
    // Buttons handle their own Enter and Space, except the squares of the
    // sheet: after tapping one, Enter should still mean "check".
    const button = e.target instanceof Element ? e.target.closest("button") : null;
    if (button && (e.key === " " || !button.hasAttribute("data-square"))) return;
    if (phase === "feedback") {
      e.preventDefault();
      next();
    } else if (e.key === "Enter" && marks.size > 0) {
      e.preventDefault();
      check();
    }
  });

  useEffect(() => {
    if (phase !== "playing" && phase !== "feedback") return;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  if (phase === "idle") {
    // Seeded, so the server and browser draw the same example.
    const example = makeSheet({ folds: 1, diagonal: false, punches: 1 }, seededRng(2));
    const level = LEVEL_OPTIONS.find((l) => l.value === settings.level)!;
    return (
      <SetupCard
        onStart={start}
        summary={`${level.label} · ${SHEETS} sheets · no time limit`}
        settings={
          <div className="flex flex-col gap-8">
            <Field label="Difficulty" hint={level.hint}>
              <Segmented
                options={LEVEL_OPTIONS.map((l) => ({ value: l.value, label: l.label }))}
                value={settings.level}
                onChange={(v) => store.save({ level: v })}
              />
            </Field>
            <div className="flex flex-col items-center gap-3 rounded-xl bg-background px-4 py-6 text-center">
              <span className="text-xs uppercase tracking-wider text-muted">Example</span>
              <div className="flex w-full max-w-sm items-center gap-2">
                <div className="flex-[2]">
                  <Strip sheet={example} reveal={false} columns="grid-cols-2" />
                </div>
                <span aria-hidden className="pb-5 text-muted">
                  →
                </span>
                <figure className="flex flex-1 flex-col items-center gap-1">
                  <Picture paper={SQUARE} holes={example.holes[0]} grid label="Example, opened out" />
                  <figcaption className="text-xs text-muted">Opened</figcaption>
                </figure>
              </div>
              <span className="text-sm text-muted">
                The punch goes through both layers, so the opened sheet has{" "}
                <strong className="text-foreground">two holes</strong>, mirrored across the fold.
              </span>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const score = outcomes.filter((o) => o.solved).length;
    const holes = outcomes.reduce((n, o) => n + o.holes, 0);
    const found = outcomes.reduce((n, o) => n + o.hits, 0);
    const wrong = outcomes.reduce((n, o) => n + o.wrong, 0);
    const avg = mean(outcomes.map((o) => o.ms));
    const level = LEVEL_OPTIONS.find((l) => l.value === round.level)!;
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            label="Sheets solved"
            value={`${score}/${SHEETS}`}
            best={best && { ...best, value: `${best.value}/${SHEETS}` }}
            meta={`${level.label.toLowerCase()} · every hole, and only the holes`}
          />
          <dl className="grid w-full max-w-lg grid-cols-3 gap-4">
            <Stat label="Holes found" value={holes ? `${Math.round((found / holes) * 100)}%` : "—"} />
            <Stat label="Wrong marks" value={wrong} />
            <Stat label="Avg. time" value={avg === null ? "—" : `${(avg / 1000).toFixed(1)}s`} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            This is the paper folding test of spatial visualization: holding a shape in mind and
            changing it one step at a time. Work backwards from the punch, undoing one fold at a time:
            each fold mirrors every hole across its crease, wherever there was paper underneath.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={start}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  if (!sheet) return null;
  const last = phase === "feedback" ? outcomes.at(-1) : undefined;
  const answer = answerOf(sheet);
  const final = outcomes.length >= SHEETS;
  const strip = sheet.folds.length + 1;

  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Sheet {index + 1} <span className="text-muted">of {SHEETS}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {outcomes.filter((o) => o.solved).length} <span className="text-muted">solved</span>
          </span>
        </div>
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:justify-center">
          <div className="w-full sm:w-84">
            <Strip
              sheet={sheet}
              reveal={!!last}
              columns={`${["", "", "grid-cols-2", "grid-cols-3", "grid-cols-4"][strip]} sm:grid-cols-2`}
            />
          </div>
          <div className="flex flex-col items-center gap-4">
            <p
              aria-live="polite"
              className={`text-center text-lg font-semibold ${
                last ? (last.solved ? "text-success" : "text-danger") : "text-accent"
              }`}
            >
              {last
                ? last.solved
                  ? `✓ All ${last.holes} holes`
                  : `Found ${last.hits} of ${last.holes}${last.wrong ? ` · ${last.wrong} wrong` : ""}`
                : "Where are the holes, opened out?"}
            </p>
            <OpenedSheet marks={marks} answer={last ? answer : null} onToggle={last ? undefined : toggle} />
            {last ? (
              <>
                <Legend />
                <PrimaryButton onClick={next}>{final ? "See results" : "Next sheet"}</PrimaryButton>
              </>
            ) : (
              <button
                type="button"
                disabled={marks.size === 0}
                onClick={check}
                className="rounded-full bg-accent px-8 py-3 font-semibold text-white transition enabled:hover:opacity-90 enabled:active:scale-95 disabled:opacity-40"
              >
                Check
              </button>
            )}
          </div>
        </div>
        <p className="text-center text-xs text-muted">
          {last
            ? "The pictures now show the holes at every step · Enter for the next sheet"
            : "Follow the folds, then tap every square that will have a hole · Enter to check · Esc to exit"}
        </p>
      </div>
    </Card>
  );
}

/** The folding, step by step: each fold, then the punch. */
function Strip({ sheet, reveal, columns }: { sheet: Sheet; reveal: boolean; columns: string }) {
  const n = sheet.folds.length;
  return (
    <ol className={`grid gap-2 sm:gap-3 ${columns}`}>
      {Array.from({ length: n + 1 }, (_, step) => {
        const done = step > 0 ? sheet.folds[step - 1] : null;
        const coming = step < n ? sheet.folds[step] : null;
        const paper = done ? done.after : SQUARE;
        const what = coming
          ? describeFold(coming.line)
          : `${sheet.punches.length === 1 ? "a hole is" : "two holes are"} punched through every layer`;
        return (
          <li key={step} className="flex flex-col items-center gap-1">
            <Picture
              paper={paper}
              ghost={done?.moving}
              flap={done?.flap}
              holes={step === n ? sheet.punches : reveal ? sheet.holes[step] : []}
              fold={coming ? { line: chord(paper, coming.line), from: centroid(coming.moving), to: centroid(coming.flap) } : null}
              label={`Step ${step + 1}: ${what}`}
            />
            <span className="text-xs text-muted">
              {step + 1}. {coming ? "Fold" : "Punch"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * One picture of the paper: the original square faintly behind, where the
 * last flap came from (dashed), the flap lying on top, any holes, and the
 * next fold line with an arrow showing which way it goes.
 */
function Picture({
  paper,
  ghost,
  flap,
  holes,
  fold = null,
  grid = false,
  label,
}: {
  paper: Polygon;
  ghost?: Polygon;
  flap?: Polygon;
  holes: readonly Point[];
  fold?: { line: [Point, Point] | null; from: Point; to: Point } | null;
  grid?: boolean;
  label: string;
}) {
  return (
    <svg viewBox="-0.4 -0.4 4.8 4.8" role="img" aria-label={label} className="block aspect-square w-full rounded-lg bg-background">
      {paper !== SQUARE && <path d={pathOf(SQUARE)} fill="none" stroke="var(--border)" strokeWidth={0.04} />}
      {ghost && (
        <path d={pathOf(ghost)} fill="none" stroke="var(--muted)" strokeWidth={0.035} strokeDasharray="0.12 0.1" />
      )}
      <path d={pathOf(paper)} fill="var(--surface)" stroke="var(--foreground)" strokeWidth={0.045} strokeLinejoin="round" />
      {grid &&
        Array.from({ length: GRID - 1 }, (_, i) => (
          <g key={i} stroke="var(--border)" strokeWidth={0.03}>
            <line x1={i + 1} y1={0} x2={i + 1} y2={GRID} />
            <line x1={0} y1={i + 1} x2={GRID} y2={i + 1} />
          </g>
        ))}
      {flap && (
        <path d={pathOf(flap)} fill="var(--accent-soft)" stroke="var(--foreground)" strokeWidth={0.045} strokeLinejoin="round" />
      )}
      {holes.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={0.2} fill="var(--foreground)" />
      ))}
      {fold?.line && (
        <line
          x1={fold.line[0][0]}
          y1={fold.line[0][1]}
          x2={fold.line[1][0]}
          y2={fold.line[1][1]}
          stroke="var(--accent)"
          strokeWidth={0.07}
          strokeDasharray="0.22 0.14"
          strokeLinecap="round"
        />
      )}
      {fold && <FoldArrow from={fold.from} to={fold.to} />}
    </svg>
  );
}

/** A curved arrow from where the flap is to where it lands. */
function FoldArrow({ from, to }: { from: Point; to: Point }) {
  const at = (t: number): Point => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  const [x1, y1] = at(0.12);
  const [x2, y2] = at(0.88);
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1e-6) return null;
  // Bow the arrow sideways, like the paper lifting as it turns over.
  const cx = (x1 + x2) / 2 - ((y2 - y1) / len) * len * 0.3;
  const cy = (y1 + y2) / 2 + ((x2 - x1) / len) * len * 0.3;
  const tl = Math.hypot(x2 - cx, y2 - cy);
  const [ux, uy] = [(x2 - cx) / tl, (y2 - cy) / tl];
  const head = 0.3;
  const wing = (s: number) => `${x2 - ux * head - s * uy * head * 0.6},${y2 - uy * head + s * ux * head * 0.6}`;
  return (
    <g stroke="var(--accent)" fill="var(--accent)" strokeWidth={0.07} strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`} fill="none" />
      <polygon points={`${wing(1)} ${x2},${y2} ${wing(-1)}`} />
    </g>
  );
}

/** The 4×4 answer sheet: tap squares to mark holes; afterwards, each is marked right or wrong. */
function OpenedSheet({
  marks,
  answer,
  onToggle,
}: {
  marks: ReadonlySet<string>;
  /** The real holes, once checked. */
  answer: ReadonlySet<string> | null;
  onToggle?: (key: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Opened sheet"
      className="grid grid-cols-4 gap-px overflow-hidden rounded-lg border-2 border-foreground/70 bg-border"
    >
      {Array.from({ length: GRID * GRID }, (_, i) => {
        const row = Math.floor(i / GRID);
        const col = i % GRID;
        const key = keyOf(row, col);
        const marked = marks.has(key);
        const hole = answer?.has(key) ?? false;
        let mark = marked ? <span className="size-5 rounded-full bg-foreground" /> : null;
        let result = "";
        if (answer) {
          if (marked && hole) {
            result = ": found";
            mark = <span className="size-5 rounded-full bg-foreground ring-2 ring-success ring-offset-2 ring-offset-surface" />;
          } else if (marked) {
            result = ": no hole here";
            mark = <span className="text-xl font-bold leading-none text-danger">✗</span>;
          } else if (hole) {
            result = ": missed";
            mark = <span className="size-5 rounded-full border-2 border-dashed border-danger" />;
          }
        }
        return (
          <button
            key={key}
            type="button"
            aria-pressed={marked}
            aria-label={`Hole at row ${row + 1}, column ${col + 1}${result}`}
            data-square
            disabled={!onToggle}
            onClick={() => onToggle?.(key)}
            className="grid size-12 place-items-center bg-surface transition-colors enabled:hover:bg-accent-soft"
          >
            {mark}
          </button>
        );
      })}
    </div>
  );
}

function Legend() {
  return (
    <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
      <span className="flex items-center gap-1.5">
        <span className="size-3 rounded-full bg-foreground ring-2 ring-success ring-offset-1 ring-offset-surface" /> found
      </span>
      <span className="flex items-center gap-1.5">
        <span className="font-bold text-danger">✗</span> no hole there
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-3 rounded-full border-2 border-dashed border-danger" /> missed
      </span>
    </p>
  );
}
