"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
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
import { playFrames } from "../lib/frames";
import { asRecord, createStoredValue, pickOne, recordBest } from "../lib/stored-value";
import {
  BLOCK_TRIALS,
  blockSpeed,
  KEYS,
  LAMPS,
  learningEffect,
  makePlan,
  RECALL_PRESSES,
  recallScore,
  type Plan,
  type Trial,
} from "./hidden-pattern";

const LENGTHS = [
  { value: 6, label: "Short", hint: "6 blocks of 48, about 4 minutes" },
  { value: 9, label: "Full", hint: "9 blocks of 48, about 6 minutes: more practice, a clearer effect" },
] as const;

type Settings = { blocks: number };
const DEFAULTS: Settings = { blocks: 6 };

const store = createStoredValue("brain-dumbell:hidden-pattern-settings", DEFAULTS, (raw) => {
  const r = asRecord(raw);
  return { blocks: pickOne(r.blocks, LENGTHS.map((l) => l.value), DEFAULTS.blocks) };
});

export const bestKey = (s: Settings) => `brain-dumbell:hidden-pattern-best:${s.blocks}`;

/** The dark gap between a right press and the next lamp (plus the frame sync). */
export const GAP_MS = 250;
/** The wait before a block's first lamp. */
export const BLOCK_START_MS = 800;
const WRONG_MS = 200;
const RECALL_FLASH_MS = 150;

type Phase = "idle" | "block" | "break" | "recall" | "done";

export function HiddenPatternGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [block, setBlock] = useState(0);
  const [finished, setFinished] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [wrong, setWrong] = useState<{ lamp: number; n: number } | null>(null);
  const [flash, setFlash] = useState<{ lamp: number; n: number } | null>(null);
  const [results, setResults] = useState<Trial[][]>([]);
  const [presses, setPresses] = useState<number[]>([]);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const onset = useRef(0);
  const errors = useRef(0);
  const trials = useRef<Trial[]>([]);
  const stopFrames = useRef<(() => void) | null>(null);

  useEffect(() => () => stopFrames.current?.(), []);

  /** Lights `lamp` after `wait` ms of darkness. */
  function schedule(lamp: number, wait: number) {
    stopFrames.current?.();
    stopFrames.current = playFrames([
      { ms: wait, show: () => {} },
      {
        ms: 0,
        show: (now) => {
          onset.current = now;
          errors.current = 0;
          flushSync(() => setLit(lamp));
        },
      },
    ]);
  }

  function beginBlock(b: number, p: Plan) {
    trials.current = [];
    setBlock(b);
    setFinished(0);
    setLit(null);
    setWrong(null);
    setPhase("block");
    schedule(p.blocks[b][0], BLOCK_START_MS);
  }

  function start() {
    const p = makePlan(settings.blocks);
    setRound(settings);
    setPlan(p);
    setResults([]);
    setPresses([]);
    setBest(null);
    beginBlock(0, p);
  }

  function exit() {
    stopFrames.current?.();
    setLit(null);
    setPhase("idle");
  }

  function finish(all: Trial[][], p: Plan) {
    const effect = learningEffect(all.map(blockSpeed), p.transfer);
    if (effect !== null) {
      const recorded = recordBest(bestKey(round), Math.round(effect));
      setBest(recorded.isNew || recorded.value > 0 ? recorded : null);
    }
    setPhase("done");
  }

  // `at` is the input event's timeStamp (same clock as the frame times).
  function press(lamp: number, at: number) {
    if (phase === "recall" && plan) {
      const next = [...presses, lamp];
      setPresses(next);
      setFlash({ lamp, n: next.length });
      if (next.length >= RECALL_PRESSES) finish(results, plan);
      return;
    }
    if (phase !== "block" || !plan || lit === null) return;
    if (lamp !== lit) {
      errors.current++;
      setWrong({ lamp, n: errors.current });
      return;
    }
    trials.current = [...trials.current, { lamp, rt: Math.max(0, at - onset.current), errors: errors.current }];
    const n = trials.current.length;
    setLit(null);
    setWrong(null);
    setFinished(n);
    if (n < BLOCK_TRIALS) {
      schedule(plan.blocks[block][n], GAP_MS);
      return;
    }
    setResults([...results, trials.current]);
    setPhase(block + 1 < plan.blocks.length ? "break" : "recall");
  }

  useEffect(() => {
    if (!wrong) return;
    const id = setTimeout(() => setWrong(null), WRONG_MS);
    return () => clearTimeout(id);
  }, [wrong]);

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), RECALL_FLASH_MS);
    return () => clearTimeout(id);
  }, [flash]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return exit();
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (phase === "break" && plan && (e.key === " " || e.key === "Enter")) {
      // A focused button handles its own Enter and Space.
      if (e.target instanceof Element && e.target.closest("button")) return;
      e.preventDefault();
      return beginBlock(block + 1, plan);
    }
    const lamp = KEYS.indexOf(e.key.toLowerCase() as (typeof KEYS)[number]);
    if (lamp >= 0) press(lamp, e.timeStamp);
  });

  useEffect(() => {
    if (phase === "idle" || phase === "done") return;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  const countdown = useCountdown(start);
  if (countdown.screen) return countdown.screen;

  if (phase === "idle") {
    const length = LENGTHS.find((l) => l.value === settings.blocks)!;
    return (
      <SetupCard
        onStart={countdown.begin}
        countdown
        summary={`${length.label} · ${settings.blocks} blocks · keys D F J K`}
        settings={
          <div className="flex flex-col gap-8">
            <Field label="Length" hint={length.hint}>
              <Segmented
                options={LENGTHS.map((l) => ({ value: l.value, label: l.label }))}
                value={settings.blocks}
                onChange={(v) => store.save({ blocks: v })}
              />
            </Field>
            <div className="flex flex-col items-center gap-3 rounded-xl bg-background px-4 py-6 text-center">
              <span className="text-xs uppercase tracking-wider text-muted">Example</span>
              <Lamps lit={1} label="Example lamps" />
              <span className="text-sm text-muted">
                The second lamp is lit, so press <strong className="text-foreground">F</strong>. Rest two
                fingers of each hand on D F and J K.
              </span>
            </div>
          </div>
        }
      />
    );
  }

  if (!plan) return null;

  if (phase === "done") return <Results plan={plan} results={results} presses={presses} best={best} round={round} onAgain={countdown.begin} onSettings={() => setPhase("idle")} />;

  if (phase === "break") {
    const last = results.at(-1) ?? [];
    const speed = blockSpeed(last);
    const slips = last.filter((t) => t.errors > 0).length;
    return (
      <Card>
        <div className="flex flex-col items-center gap-6 py-6 text-center">
          <p className="text-sm uppercase tracking-widest text-muted">
            Block {block + 1} of {plan.blocks.length} done
          </p>
          <p className="text-5xl font-bold tabular-nums">{speed === null ? "—" : `${Math.round(speed)} ms`}</p>
          <p className="text-muted">
            typical time · {slips} {slips === 1 ? "slip" : "slips"}
          </p>
          <PrimaryButton onClick={() => beginBlock(block + 1, plan)}>Next block</PrimaryButton>
          <p className="text-xs text-muted">Take a breath. Space or Enter when you&apos;re ready · Esc to exit</p>
        </div>
      </Card>
    );
  }

  if (phase === "recall") {
    return (
      <Card>
        <div className="flex flex-col items-center gap-6 py-4 text-center">
          <div className="flex flex-col gap-2">
            <p className="text-sm uppercase tracking-widest text-muted">One last thing</p>
            <p className="max-w-md text-lg font-semibold">
              The lamps may have been following a pattern. Press {RECALL_PRESSES} keys in the order you think
              they came.
            </p>
            <p className="text-sm text-muted">Guess if you&apos;re not sure. Nothing will light up by itself.</p>
          </div>
          <Lamps lit={flash?.lamp ?? null} onPress={press} label="Lamps" />
          <p className="font-medium tabular-nums" aria-live="polite">
            {presses.length} <span className="text-muted">of {RECALL_PRESSES}</span>
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Block {block + 1} <span className="text-muted">of {plan.blocks.length}</span>
          </span>
          <ExitButton onClick={exit} />
          <span className="font-medium tabular-nums">
            {finished} <span className="text-muted">of {BLOCK_TRIALS}</span>
          </span>
        </div>
        <ProgressBar value={finished / BLOCK_TRIALS} />
        <div className="py-10">
          <Lamps lit={lit} wrong={wrong?.lamp ?? null} onPress={press} label="Lamps" />
        </div>
        <p className="text-center text-xs text-muted">
          Press the key under the lamp that lights, as fast as you can: D F J K, or tap it · Esc to exit
        </p>
      </div>
    </Card>
  );
}

function Lamps({
  lit,
  wrong = null,
  onPress,
  label,
}: {
  lit: number | null;
  wrong?: number | null;
  onPress?: (lamp: number, at: number) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="mx-auto grid w-full max-w-md grid-cols-4 gap-3 sm:gap-5">
      {Array.from({ length: LAMPS }, (_, i) => (
        <button
          key={i}
          type="button"
          disabled={!onPress}
          aria-label={`Lamp ${KEYS[i].toUpperCase()}${lit === i ? ", lit" : ""}`}
          onPointerDown={(e) => {
            if (e.button === 0) onPress?.(i, e.timeStamp);
          }}
          className="flex touch-manipulation select-none flex-col items-center gap-2"
        >
          <span
            className={`block aspect-square w-full rounded-full border-4 ${
              lit === i
                ? "border-accent bg-accent shadow-[0_0_24px_var(--accent)]"
                : wrong === i
                  ? "border-danger bg-background"
                  : "border-border bg-background"
            }`}
          />
          <span className="font-mono text-sm font-semibold text-muted">{KEYS[i].toUpperCase()}</span>
        </button>
      ))}
    </div>
  );
}

function Results({
  plan,
  results,
  presses,
  best,
  round,
  onAgain,
  onSettings,
}: {
  plan: Plan;
  results: Trial[][];
  presses: number[];
  best: { value: number; isNew: boolean } | null;
  round: Settings;
  onAgain: () => void;
  onSettings: () => void;
}) {
  const speeds = results.map(blockSpeed);
  const effect = learningEffect(speeds, plan.transfer);
  const before = speeds[plan.transfer - 1];
  const after = speeds[plan.transfer + 1];
  const practised = before != null && after != null ? (before + after) / 2 : null;
  const recall = recallScore(presses, plan.trained);
  const all = results.flat();
  const slips = all.length ? all.filter((t) => t.errors > 0).length / all.length : null;
  const ms = (v: number | null | undefined) => (v == null ? "—" : `${Math.round(v)} ms`);
  const signed = (v: number) => `${v > 0 ? "+" : ""}${Math.round(v)} ms`;
  const learned = effect !== null && effect >= 15;

  return (
    <Card>
      <div className="flex flex-col items-center gap-8 py-6 text-center">
        <ResultHeadline
          label="Learning effect"
          value={effect === null ? "—" : signed(effect)}
          best={best && { ...best, value: signed(best.value) }}
          meta={`${round.blocks} blocks · how much the switch slowed you down`}
        />
        <div className="flex max-w-md flex-col items-center gap-3">
          <p className="text-muted">
            Apart from block {plan.transfer + 1}, the lamps went round one 12-step loop:
          </p>
          <p className="grid grid-cols-6 gap-1 sm:grid-cols-12" aria-label={`The loop: ${plan.trained.map((l) => KEYS[l].toUpperCase()).join(" ")}`}>
            {plan.trained.map((l, i) => (
              <kbd key={i} className="grid size-7 place-items-center rounded-md border border-border bg-background font-mono text-sm font-semibold">
                {KEYS[l].toUpperCase()}
              </kbd>
            ))}
          </p>
          <p className="text-muted">
            {learned
              ? `When block ${plan.transfer + 1} switched to a new loop you slowed down by ${Math.round(effect)} ms: your fingers had learned the old one, whether or not you noticed it.`
              : `Switching to a new loop in block ${plan.transfer + 1} made little difference this time. Learning a loop takes practice: try the full length.`}
          </p>
        </div>
        <dl className="grid w-full max-w-md grid-cols-2 gap-4">
          <Stat label="Old loop" value={ms(practised)} />
          <Stat label="New loop" value={ms(speeds[plan.transfer])} />
          <Stat label="Slips" value={slips === null ? "—" : `${Math.round(slips * 100)}%`} />
          <Stat label="Recalled" value={`${recall.hits}/${recall.of}`} />
        </dl>
        <SpeedChart speeds={speeds} transfer={plan.transfer} />
        <p className="max-w-md text-sm text-muted">
          Recalled counts the runs of three keys you typed at the end that came from the loop; guessing gets
          about {Math.round(recall.of / 3)}. People often learn the loop with their fingers well before they can
          say what it was: that gap is implicit learning.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <PrimaryButton onClick={onAgain}>Try again</PrimaryButton>
          <SecondaryButton onClick={onSettings}>Change settings</SecondaryButton>
        </div>
      </div>
    </Card>
  );
}

/** Typical response time block by block, with the switched block marked. */
function SpeedChart({ speeds, transfer }: { speeds: (number | null)[]; transfer: number }) {
  const [active, setActive] = useState<number | null>(null);
  const values = speeds.filter((v): v is number => v !== null);
  if (values.length < 2) return null;
  const tick = Math.max(...values) - Math.min(...values) > 150 ? 100 : 50;
  const lo = Math.floor((Math.min(...values) - 10) / tick) * tick;
  const hi = Math.ceil((Math.max(...values) + 10) / tick) * tick;
  const ticks = Array.from({ length: (hi - lo) / tick + 1 }, (_, i) => lo + i * tick);
  const x = (i: number) => ((i + 0.5) / speeds.length) * 100;
  const y = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const labelled = new Set([transfer - 1, transfer, transfer + 1]);
  const line = speeds
    .map((v, i) => (v === null ? null : `${x(i)},${100 - y(v)}`))
    .filter((p): p is string => p !== null)
    .join(" ");
  const name = (i: number) => (i === transfer ? `Block ${i + 1} (new loop)` : `Block ${i + 1}`);

  return (
    <figure className="flex w-full max-w-md flex-col gap-3 text-left">
      <figcaption className="text-sm font-medium">
        Typical time, block by block
        <span className="block text-xs font-normal text-muted">Lower is faster · the hollow point is the new loop</span>
      </figcaption>
      <div className="flex gap-2">
        <div className="relative h-40 w-12 text-right text-xs tabular-nums text-muted" aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 translate-y-1/2" style={{ bottom: `${y(t)}%` }}>
              {t} ms
            </span>
          ))}
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <div className="relative h-40">
            {ticks.map((t) => (
              <div key={t} aria-hidden className="absolute inset-x-0 border-t border-border" style={{ bottom: `${y(t)}%` }} />
            ))}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible">
              <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </svg>
            {speeds.map((v, i) =>
              v === null ? null : (
                <button
                  key={i}
                  type="button"
                  aria-label={`${name(i)}: ${Math.round(v)} ms`}
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive((a) => (a === i ? null : a))}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive((a) => (a === i ? null : a))}
                  className="absolute grid size-7 -translate-x-1/2 translate-y-1/2 place-items-center outline-none"
                  style={{ left: `${x(i)}%`, bottom: `${y(v)}%` }}
                >
                  <span
                    className={`block size-3 rounded-full ring-2 ring-surface ${
                      i === transfer ? "border-2 border-accent bg-surface" : "bg-accent"
                    } ${active === i ? "scale-125" : ""}`}
                  />
                  {labelled.has(i) && active !== i && (
                    <span className="absolute bottom-full whitespace-nowrap text-xs font-medium tabular-nums">
                      {i === transfer ? `new loop ${Math.round(v)}` : Math.round(v)}
                    </span>
                  )}
                  {active === i && (
                    <span
                      role="tooltip"
                      className="absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1.5 text-center shadow-md"
                    >
                      <span className="block text-sm font-semibold tabular-nums">{Math.round(v)} ms</span>
                      <span className="block text-xs text-muted">{name(i)}</span>
                    </span>
                  )}
                </button>
              ),
            )}
          </div>
          <div className="relative h-4 text-xs tabular-nums text-muted" aria-hidden>
            {speeds.map((_, i) => (
              <span key={i} className="absolute -translate-x-1/2" style={{ left: `${x(i)}%` }}>
                {i + 1}
              </span>
            ))}
          </div>
          <p className="text-center text-xs text-muted" aria-hidden>
            Block
          </p>
        </div>
      </div>
      <details className="text-xs text-muted">
        <summary className="cursor-pointer hover:text-foreground">Show as a table</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead>
            <tr className="text-left">
              <th className="py-1 font-medium">Block</th>
              <th className="py-1 font-medium">Loop</th>
              <th className="py-1 text-right font-medium">Typical time</th>
            </tr>
          </thead>
          <tbody>
            {speeds.map((v, i) => (
              <tr key={i} className="border-t border-border">
                <td className="py-1">{i + 1}</td>
                <td className="py-1">{i === transfer ? "new" : "practised"}</td>
                <td className="py-1 text-right">{v === null ? "—" : `${Math.round(v)} ms`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
