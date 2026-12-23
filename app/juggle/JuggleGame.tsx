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
} from "../components/ui";
import { createSettingsStore } from "../lib/settings-store";
import { recordBest } from "../lib/stored-value";
import { LETTER_MS, LETTERS, makeSum, pickLetters, planSets, scoreRecall, SUM_CRITERION, type Sum } from "./juggle";
import {
  bestKey,
  juggleSettings,
  ROUND_CHOICES,
  SPANS,
  SUM_TIMES,
  totalLetters,
  type Settings,
  type Span,
} from "./settings";

const store = createSettingsStore(juggleSettings);

type Phase = "idle" | "playing" | "done";
/** sum to check → letter to remember → … → recall the letters → how that set went */
type Stage = "sum" | "letter" | "recall" | "feedback";
type SetResult = { letters: string[]; recalled: (string | null)[]; sumsRight: number; sums: number };

const SPAN_LABELS: Record<Span, string> = { short: "2–5", medium: "3–6", long: "4–7" };
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

export function JuggleGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [plan, setPlan] = useState<number[]>([]);
  const [setIndex, setSetIndex] = useState(0);
  const [letters, setLetters] = useState<string[]>([]);
  const [item, setItem] = useState(0);
  const [stage, setStage] = useState<Stage>("sum");
  const [sum, setSum] = useState<Sum | null>(null);
  const [tally, setTally] = useState({ right: 0, total: 0 });
  const [recall, setRecall] = useState<(string | null)[]>([]);
  const [results, setResults] = useState<SetResult[]>([]);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);

  function beginSet(size: number) {
    setLetters(pickLetters(size));
    setItem(0);
    setSum(makeSum());
    setTally({ right: 0, total: 0 });
    setRecall([]);
    setStage("sum");
  }

  function start() {
    const sets = planSets(SPANS[settings.span][0], SPANS[settings.span][1], settings.rounds);
    setRound(settings);
    setPlan(sets);
    setSetIndex(0);
    setResults([]);
    setBest(null);
    beginSet(sets[0]);
    setPhase("playing");
  }

  /** `said` is null when time ran out, which counts as a wrong answer. */
  function answerSum(said: boolean | null) {
    if (phase !== "playing" || stage !== "sum" || !sum) return;
    setTally((t) => ({ right: t.right + (said === sum.truth ? 1 : 0), total: t.total + 1 }));
    setStage("letter");
  }

  const sumTimeUp = useEffectEvent(() => answerSum(null));

  useEffect(() => {
    if (phase !== "playing" || stage !== "sum") return;
    const id = setTimeout(sumTimeUp, round.sumMs);
    return () => clearTimeout(id);
  }, [phase, stage, sum, round.sumMs]);

  const letterGone = useEffectEvent(() => {
    if (item + 1 < letters.length) {
      setItem(item + 1);
      setSum(makeSum());
      setStage("sum");
    } else {
      setStage("recall");
    }
  });

  useEffect(() => {
    if (phase !== "playing" || stage !== "letter") return;
    const id = setTimeout(letterGone, LETTER_MS);
    return () => clearTimeout(id);
  }, [phase, stage]);

  function pick(letter: string | null) {
    if (stage !== "recall" || recall.length >= letters.length) return;
    setRecall([...recall, letter]);
  }

  function submit() {
    if (stage !== "recall") return;
    setResults([...results, { letters, recalled: recall, sumsRight: tally.right, sums: tally.total }]);
    setStage("feedback");
  }

  function next() {
    if (stage !== "feedback") return;
    if (setIndex + 1 < plan.length) {
      setSetIndex(setIndex + 1);
      beginSet(plan[setIndex + 1]);
      return;
    }
    const score = results.reduce((n, r) => n + scoreRecall(r.letters, r.recalled), 0);
    const right = results.reduce((n, r) => n + r.sumsRight, 0);
    const sums = results.reduce((n, r) => n + r.sums, 0);
    setBest(sums && right / sums >= SUM_CRITERION ? recordBest(bestKey(round), score) : null);
    setPhase("done");
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toUpperCase();
    if (stage === "sum") {
      if (e.key === "ArrowLeft" || key === "T") answerSum(true);
      else if (e.key === "ArrowRight" || key === "F") answerSum(false);
    } else if (stage === "recall") {
      if ((LETTERS as readonly string[]).includes(key)) pick(key);
      else if (e.key === "Backspace") setRecall(recall.slice(0, -1));
      else if (e.key === " " || e.key === "-") pick(null);
      else if (e.key === "Enter") submit();
      else return;
      e.preventDefault();
    } else if (stage === "feedback" && e.key === "Enter") {
      e.preventDefault();
      next();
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
    const [min, max] = SPANS[settings.span];
    return (
      <SetupCard
        levels={store}
        onStart={countdown.begin}
        countdown
        summary={`Sets of ${SPAN_LABELS[settings.span]} letters · ${settings.sumMs / 1000} s per sum`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Set sizes" hint={`Every set size from ${min} to ${max} letters comes up`}>
                <Segmented
                  options={(Object.keys(SPANS) as Span[]).map((s) => ({ value: s, label: SPAN_LABELS[s] }))}
                  value={settings.span}
                  onChange={(v) => set("span", v)}
                />
              </Field>
              <Field label="Time per sum" hint="Too slow counts as wrong, so there's no time to rehearse">
                <Segmented
                  options={SUM_TIMES.map((ms) => ({ value: ms, label: `${ms / 1000} s` }))}
                  value={settings.sumMs}
                  onChange={(v) => set("sumMs", v)}
                />
              </Field>
              <Field label="Rounds" hint={`${totalLetters(settings)} letters to remember in all`}>
                <Segmented
                  options={ROUND_CHOICES.map((n) => ({ value: n, label: n === 1 ? "Once" : "Twice" }))}
                  value={settings.rounds}
                  onChange={(v) => set("rounds", v)}
                />
              </Field>
            </div>
            <div className="flex flex-col items-center gap-2 rounded-xl bg-background px-4 py-5 text-center">
              <span className="text-xs uppercase tracking-wider text-muted">How a set goes</span>
              <p className="font-mono text-lg font-semibold">(6 × 2) − 5 = 7 ✓ → K → (9 ÷ 3) + 4 = 8 ✗ → R → recall: K R</p>
              <p className="text-sm text-muted">
                Keep at least {Math.round(SUM_CRITERION * 100)}% of the sums right, or the run doesn&apos;t count:
                skipping the sums would make it a different, easier test.
              </p>
            </div>
          </div>
        }
      />
    );
  }

  const sumsRight = results.reduce((n, r) => n + r.sumsRight, 0) + (phase === "playing" && stage !== "feedback" ? tally.right : 0);
  const sumsDone = results.reduce((n, r) => n + r.sums, 0) + (phase === "playing" && stage !== "feedback" ? tally.total : 0);

  if (phase === "done") {
    const total = plan.reduce((a, b) => a + b, 0);
    const score = results.reduce((n, r) => n + scoreRecall(r.letters, r.recalled), 0);
    const perfect = results.filter((r) => scoreRecall(r.letters, r.recalled) === r.letters.length);
    const accuracy = percent(sumsRight, sumsDone);
    const counts = sumsDone > 0 && sumsRight / sumsDone >= SUM_CRITERION;
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={juggleSettings.levelOf(round)}
            label="Letters recalled"
            value={`${score}/${total}`}
            best={best && { ...best, value: `${best.value}/${total}` }}
            meta={`Sets of ${SPAN_LABELS[round.span]} · ${round.sumMs / 1000} s per sum · in the right place`}
          />
          {!counts && (
            <p className="max-w-md rounded-xl bg-background px-4 py-3 text-sm text-danger">
              Only {accuracy}% of the sums were right, under the {Math.round(SUM_CRITERION * 100)}% the test needs, so
              this run isn&apos;t kept as a best. The sums are what make it hard: give them your full attention.
            </p>
          )}
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Perfect sets" value={`${perfect.length}/${results.length}`} />
            <Stat label="Longest perfect" value={perfect.length ? Math.max(...perfect.map((r) => r.letters.length)) : "—"} />
            <Stat label="Sums right" value={`${accuracy}%`} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            This is the operation span task (Turner &amp; Engle, 1989), in the automated form Unsworth and colleagues
            published in 2005, with the same twelve letters. Remembering while doing something else draws on the
            attention that keeps goals in mind, which is why spans like this predict reasoning ability far better than
            repeating a list straight back.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  const last = results.at(-1);
  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Set {setIndex + 1} <span className="text-muted">of {plan.length}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {sumsDone ? `${percent(sumsRight, sumsDone)}%` : "—"} <span className="text-muted">sums right</span>
          </span>
        </div>

        {stage === "sum" && sum && (
          <div className="flex flex-col gap-4">
            <div className="h-1.5 overflow-hidden rounded-full bg-accent-soft">
              <div
                key={sum.text + item}
                className="h-full origin-left rounded-full bg-accent"
                style={{ animation: `drain ${round.sumMs}ms linear forwards` }}
              />
            </div>
            <div className="rounded-2xl bg-background px-4 py-10 text-center">
              <p className="text-xs uppercase tracking-wider text-muted">Is this right?</p>
              <p className="mt-2 font-mono text-3xl font-bold sm:text-4xl">{sum.text}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <ChoiceButton label="True" hint="← or T" onPress={() => answerSum(true)} />
              <ChoiceButton label="False" hint="→ or F" onPress={() => answerSum(false)} />
            </div>
          </div>
        )}

        {stage === "letter" && (
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-background py-12" role="status">
            <span className="text-xs uppercase tracking-wider text-muted">Remember</span>
            <span className="text-8xl font-bold text-accent">{letters[item]}</span>
          </div>
        )}

        {stage === "recall" && (
          <div className="flex flex-col items-center gap-5">
            <p className="font-semibold">Recall the letters in the order you saw them</p>
            <ol className="flex flex-wrap justify-center gap-2" aria-label="Your recall so far">
              {letters.map((_, i) => (
                <li
                  key={i}
                  className={`grid size-11 place-items-center rounded-lg border-2 font-mono text-xl font-bold ${
                    i < recall.length ? "border-accent" : "border-dashed border-border"
                  }`}
                >
                  {i < recall.length ? (recall[i] ?? "—") : ""}
                </li>
              ))}
            </ol>
            <div className="grid grid-cols-4 gap-2">
              {LETTERS.map((letter) => (
                <button
                  key={letter}
                  type="button"
                  disabled={recall.length >= letters.length}
                  onClick={() => pick(letter)}
                  className="size-12 touch-manipulation rounded-lg border border-border bg-surface font-mono text-lg font-bold transition enabled:hover:border-accent disabled:opacity-40"
                >
                  {letter}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <SecondaryButton onClick={() => pick(null)}>Blank</SecondaryButton>
              <SecondaryButton onClick={() => setRecall(recall.slice(0, -1))}>Undo</SecondaryButton>
              <PrimaryButton onClick={submit}>Done</PrimaryButton>
            </div>
          </div>
        )}

        {stage === "feedback" && last && (
          <div className="flex flex-col items-center gap-4 rounded-2xl bg-background px-4 py-6 text-center" aria-live="polite">
            <p className="text-lg font-semibold">
              {scoreRecall(last.letters, last.recalled)} of {last.letters.length} letters in the right place
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {last.letters.map((letter, i) => (
                <span
                  key={i}
                  className={`grid size-11 place-items-center rounded-lg font-mono text-xl font-bold text-white ${
                    last.recalled[i] === letter ? "bg-success" : "bg-danger"
                  }`}
                >
                  {letter}
                </span>
              ))}
            </div>
            <p className="text-sm text-muted">
              Sums this set: {last.sumsRight} of {last.sums} right
            </p>
            <PrimaryButton onClick={next}>{setIndex + 1 < plan.length ? "Next set" : "See results"}</PrimaryButton>
          </div>
        )}

        <p className="text-center text-xs text-muted">
          {stage === "recall"
            ? "Type or tap the letters · Space for one you've forgotten · Backspace undoes · Enter when done"
            : "Check each sum, then remember the letter after it · ← / T true · → / F false · Esc to exit"}
        </p>
      </div>
    </Card>
  );
}

function ChoiceButton({ label, hint, onPress }: { label: string; hint: string; onPress: () => void }) {
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (e.button === 0) onPress();
      }}
      className="flex touch-manipulation select-none flex-col items-center gap-0.5 rounded-xl border border-border bg-surface py-4 font-semibold transition hover:border-accent active:scale-[0.98]"
    >
      <span className="text-lg">{label}</span>
      <span className="text-xs font-normal text-muted">{hint}</span>
    </button>
  );
}
