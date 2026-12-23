"use client";

import { useEffect, useEffectEvent, useMemo, useState } from "react";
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
import { mean } from "../lib/stats";
import { recordBest } from "../lib/stored-value";
import { candidates, COLOURS, makeSecret, scoreGuess, type Colour, type Guess } from "./code-breaker";
import {
  bestKey,
  codeBreakerSettings,
  COLOUR_CHOICES,
  GUESS_CHOICES,
  PEG_CHOICES,
  PUZZLE_CHOICES,
  type Settings,
} from "./settings";

const store = createSettingsStore(codeBreakerSettings);

// Spelled out so the compiler can see every peg class it has to generate.
const PEG_CLASS: Record<Colour, string> = {
  red: "bg-peg-red",
  blue: "bg-peg-blue",
  green: "bg-peg-green",
  amber: "bg-peg-amber",
  purple: "bg-peg-purple",
  cyan: "bg-peg-cyan",
  brown: "bg-peg-brown",
  pink: "bg-peg-pink",
};

type Phase = "idle" | "playing" | "done";
type Outcome = "guessing" | "cracked" | "failed";
type PuzzleResult = { cracked: boolean; guesses: number };

export function CodeBreakerGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [puzzle, setPuzzle] = useState(0);
  const [secret, setSecret] = useState<number[]>([]);
  const [history, setHistory] = useState<Guess[]>([]);
  const [draft, setDraft] = useState<number[]>([]);
  const [outcome, setOutcome] = useState<Outcome>("guessing");
  const [results, setResults] = useState<PuzzleResult[]>([]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);

  // How many codes still fit every clue: the deduction the board leaves you.
  const left = useMemo(
    () => (history.length ? candidates(round.pegs, round.colours, round.repeats, history).length : null),
    [history, round],
  );

  function begin(next: Settings) {
    setSecret(makeSecret(next.pegs, next.colours, next.repeats));
    setHistory([]);
    setDraft([]);
    setOutcome("guessing");
  }

  function start() {
    setRound(settings);
    setPuzzle(0);
    setResults([]);
    setScore(0);
    setBest(null);
    begin(settings);
    setPhase("playing");
  }

  function addPeg(colour: number) {
    if (phase !== "playing" || outcome !== "guessing" || draft.length >= round.pegs) return;
    setDraft([...draft, colour]);
  }

  function submit() {
    if (phase !== "playing" || outcome !== "guessing" || draft.length !== round.pegs) return;
    const feedback = scoreGuess(secret, draft);
    const played = [...history, { code: draft, feedback }];
    setHistory(played);
    setDraft([]);
    if (feedback.exact === round.pegs) {
      setOutcome("cracked");
      setResults((r) => [...r, { cracked: true, guesses: played.length }]);
    } else if (played.length >= round.guesses) {
      setOutcome("failed");
      setResults((r) => [...r, { cracked: false, guesses: played.length }]);
    }
  }

  function nextPuzzle() {
    if (outcome === "guessing") return;
    if (puzzle + 1 >= round.puzzles) {
      const cracked = results.filter((r) => r.cracked).length;
      setScore(cracked);
      setBest(recordBest(bestKey(round), cracked));
      setPhase("done");
      return;
    }
    setPuzzle(puzzle + 1);
    begin(round);
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setPhase("idle");
      return;
    }
    if (phase !== "playing" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Backspace") {
      e.preventDefault();
      setDraft((d) => d.slice(0, -1));
      return;
    }
    if (e.key === "Enter") {
      // A focused button handles its own Enter.
      if (e.target instanceof Element && e.target.closest("button")) return;
      e.preventDefault();
      if (outcome === "guessing") submit();
      else nextPuzzle();
      return;
    }
    const pressed = Number(e.key);
    if (Number.isInteger(pressed) && pressed >= 1 && pressed <= round.colours) addPeg(pressed - 1);
  });

  useEffect(() => {
    if (phase !== "playing") return;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  const countdown = useCountdown(start);
  if (countdown.screen) return countdown.screen;

  if (phase === "idle") {
    const plural = settings.puzzles === 1 ? "code" : "codes";
    return (
      <SetupCard
        levels={store}
        onStart={countdown.begin}
        countdown
        summary={`${settings.pegs} pegs · ${settings.colours} colours · ${settings.puzzles} ${plural} · ${settings.guesses} guesses each`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Pegs" hint="How long the hidden code is">
                <Segmented
                  options={PEG_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.pegs}
                  onChange={(v) => store.save({ ...settings, pegs: v })}
                />
              </Field>
              <Field label="Colours" hint="How big the palette is">
                <Segmented
                  options={COLOUR_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.colours}
                  onChange={(v) => store.save({ ...settings, colours: v })}
                />
              </Field>
              <Field label="Guesses" hint="How many tries each code gets">
                <Segmented
                  options={GUESS_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.guesses}
                  onChange={(v) => store.save({ ...settings, guesses: v })}
                />
              </Field>
              <Field label="Run length" hint="How many codes to crack in a row">
                <Segmented
                  options={PUZZLE_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.puzzles}
                  onChange={(v) => store.save({ ...settings, puzzles: v })}
                />
              </Field>
            </div>
            <Field
              label="Repeats"
              hint={
                settings.repeats
                  ? "A colour can appear more than once, which makes the code much harder to pin down"
                  : "Every colour in the code is different"
              }
            >
              <Segmented
                options={[
                  { value: "off", label: "Off" },
                  { value: "on", label: "On" },
                ]}
                value={settings.repeats ? "on" : "off"}
                onChange={(v) => store.save({ ...settings, repeats: v === "on" })}
              />
            </Field>
            <div className="flex flex-col gap-2 rounded-xl bg-background px-4 py-4">
              <span className="text-xs uppercase tracking-wider text-muted">How clues read</span>
              <p className="text-sm text-muted">
                <strong className="text-foreground">2 in place</strong> means two pegs are the right colour in
                the right spot. <strong className="text-foreground">1 right colour, wrong place</strong> means
                one peg is in the code but sits somewhere else.
              </p>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const cracked = results.filter((r) => r.cracked).length;
    const average = mean(results.map((r) => r.guesses));
    const fastest = results.filter((r) => r.cracked).map((r) => r.guesses);
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={codeBreakerSettings.levelOf(round)}
            label="Codes cracked"
            value={`${score}/${round.puzzles}`}
            best={best && { ...best, value: `${best.value}/${round.puzzles}` }}
            meta={`${round.pegs} pegs · ${round.colours} colours · ${round.repeats ? "repeats allowed" : "no repeats"} · ${round.guesses} guesses each`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Average guesses" value={average === null ? "—" : average.toFixed(1)} />
            <Stat label="Fastest crack" value={fastest.length ? Math.min(...fastest) : "—"} />
            <Stat label="Codes failed" value={round.puzzles - cracked} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            Every clue narrows the set of codes that still fit. Cracking one is deduction, not luck: a good
            opening guess splits the possibilities as evenly as it can.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Code {puzzle + 1} <span className="text-muted">of {round.puzzles}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {history.length} <span className="text-muted">of {round.guesses} guesses</span>
          </span>
        </div>
        <ProgressBar value={history.length / round.guesses} />
        {history.length > 0 && (
          <ol aria-label="Guesses so far" className="flex flex-col gap-2">
            {history.map((guess, i) => (
              <GuessRow key={i} guess={guess} index={i} />
            ))}
          </ol>
        )}
        <div className="flex flex-col items-center gap-3 rounded-xl bg-background px-4 py-5">
          <span className="text-xs uppercase tracking-wider text-muted">Your guess</span>
          <div className="flex gap-2" aria-hidden>
            {Array.from({ length: round.pegs }, (_, i) => (
              <span
                key={i}
                className={`size-10 rounded-full border-2 ${
                  i < draft.length
                    ? `border-transparent ${PEG_CLASS[COLOURS[draft[i]]]}`
                    : "border-dashed border-border"
                }`}
              />
            ))}
          </div>
          {left !== null && (
            <p className="text-sm text-muted" aria-live="polite">
              {left === 1 ? "One code still fits every clue" : `${left} codes still fit every clue`}
            </p>
          )}
        </div>
        {outcome === "guessing" ? (
          <>
            <div className="flex flex-col gap-3">
              <span className="text-sm font-medium">Add a colour</span>
              <div className="flex flex-wrap gap-2">
                {COLOURS.slice(0, round.colours).map((name, c) => (
                  <button
                    key={name}
                    type="button"
                    aria-label={`Add ${name}`}
                    disabled={draft.length >= round.pegs}
                    onClick={() => addPeg(c)}
                    className={`size-11 touch-manipulation rounded-full border-2 border-transparent transition enabled:hover:scale-105 disabled:opacity-40 ${PEG_CLASS[name]}`}
                  />
                ))}
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <SecondaryButton onClick={() => setDraft(draft.slice(0, -1))}>Undo</SecondaryButton>
              <PrimaryButton onClick={submit}>Submit guess</PrimaryButton>
            </div>
            <p className="text-center text-xs text-muted">
              Number keys 1–{round.colours} add a colour · Backspace undoes · Enter submits · Esc to exit
            </p>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl bg-background px-4 py-5 text-center">
            <p className={`text-lg font-semibold ${outcome === "cracked" ? "text-success" : "text-danger"}`}>
              {outcome === "cracked" ? `Cracked in ${history.length}` : "Out of guesses"}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-sm text-muted">
                {outcome === "cracked" ? "The code was" : "It was"}
              </span>
              <span className="flex gap-2" aria-label="The secret code">
                {secret.map((c, i) => <Peg key={i} colour={c} />)}
              </span>
            </div>
            <PrimaryButton onClick={nextPuzzle}>
              {puzzle + 1 >= round.puzzles ? "See results" : "Next code"}
            </PrimaryButton>
          </div>
        )}
      </div>
    </Card>
  );
}

function Peg({ colour }: { colour: number }) {
  return (
    <span
      role="img"
      aria-label={COLOURS[colour]}
      className={`inline-block size-5 rounded-full ${PEG_CLASS[COLOURS[colour]]}`}
    />
  );
}

function GuessRow({ guess, index }: { guess: Guess; index: number }) {
  const { exact, partial } = guess.feedback;
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl bg-background px-3 py-2">
      <span className="w-4 text-xs tabular-nums text-muted">{index + 1}</span>
      <span className="flex gap-1.5" aria-hidden>
        {guess.code.map((colour, i) => (
          <span key={i} className={`inline-block size-5 rounded-full ${PEG_CLASS[COLOURS[colour]]}`} />
        ))}
      </span>
      <span className="ml-auto flex items-center gap-1" aria-hidden>
        {Array.from({ length: exact }, (_, i) => (
          <span key={`exact-${i}`} className="inline-block size-2.5 rounded-full bg-foreground" />
        ))}
        {Array.from({ length: partial }, (_, i) => (
          <span key={`partial-${i}`} className="inline-block size-2.5 rounded-full border border-foreground" />
        ))}
      </span>
      <span className="w-full text-xs text-muted">
        {exact} in place · {partial} right colour, wrong place
      </span>
    </li>
  );
}
