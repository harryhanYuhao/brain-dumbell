"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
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
import { eventTime } from "../lib/event-time";
import { seededRng } from "../lib/random";
import { createSettingsStore } from "../lib/settings-store";
import { mean } from "../lib/stats";
import { recordBest } from "../lib/stored-value";
import { KINDS, makeItem, netScore, nextItem, type Answer, type Forms, type Item } from "./letter-logic";
import { bestKey, DURATIONS, letterLogicSettings, type Settings } from "./settings";

const store = createSettingsStore(letterLogicSettings);

type Phase = "idle" | "playing" | "done";

const FORM_OPTIONS: { value: Forms; label: string; hint: string }[] = [
  { value: "plain", label: "Plain", hint: "No negatives: “A precedes B”, “B is followed by A”" },
  {
    value: "baddeley",
    label: "Baddeley",
    hint: "The original set: active or passive, with or without “not”",
  },
  {
    value: "twisted",
    label: "Twisted",
    hint: "Adds “It is not true that …” and letters other than A and B",
  },
];

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function LetterLogicGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [item, setItem] = useState<Item | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [remaining, setRemaining] = useState(0);
  const [flash, setFlash] = useState<{ ok: boolean; id: number } | null>(null);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const shownAt = useRef(0);
  const answersRef = useRef<Answer[]>([]);

  // Reading time runs from when each sentence goes up.
  useEffect(() => {
    if (item) shownAt.current = performance.now();
  }, [item]);

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 250);
    return () => clearTimeout(id);
  }, [flash]);

  const finish = useEffectEvent(() => {
    setBest(recordBest(bestKey(round), netScore(answersRef.current)));
    setPhase("done");
  });

  useEffect(() => {
    if (phase !== "playing") return;
    const endAt = performance.now() + round.seconds * 1000;
    const id = setInterval(() => {
      const left = Math.max(0, endAt - performance.now());
      setRemaining(left);
      if (left === 0) {
        clearInterval(id);
        finish();
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase, round]);

  function start() {
    answersRef.current = [];
    setRound(settings);
    setAnswers([]);
    setFlash(null);
    setBest(null);
    setRemaining(settings.seconds * 1000);
    setItem(nextItem(settings.forms, null));
    setPhase("playing");
  }

  function answer(said: boolean, at: number) {
    if (phase !== "playing" || !item) return;
    answersRef.current = [...answersRef.current, { item, said, rt: Math.max(0, at - shownAt.current) }];
    setAnswers(answersRef.current);
    setFlash({ ok: said === item.truth, id: answersRef.current.length });
    setItem(nextItem(round.forms, item));
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (phase !== "playing" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (e.key === "ArrowLeft" || key === "t") {
      e.preventDefault();
      answer(true, eventTime(e));
    } else if (e.key === "ArrowRight" || key === "f") {
      e.preventDefault();
      answer(false, eventTime(e));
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
    const form = FORM_OPTIONS.find((f) => f.value === settings.forms)!;
    // Seeded, so the server and the browser show the same example.
    const example = makeItem(settings.forms, seededRng(5));
    return (
      <SetupCard
        levels={store}
        onStart={countdown.begin}
        countdown
        summary={`${form.label} sentences · ${settings.seconds} seconds`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Sentences" hint={form.hint}>
                <Segmented
                  options={FORM_OPTIONS.map((f) => ({ value: f.value, label: f.label }))}
                  value={settings.forms}
                  onChange={(v) => set("forms", v)}
                />
              </Field>
              <Field
                label="Time"
                hint={settings.seconds === 180 ? "Baddeley's original three minutes" : `${settings.seconds} seconds of sentences`}
              >
                <Segmented
                  options={DURATIONS.map((s) => ({ value: s, label: `${s} s` }))}
                  value={settings.seconds}
                  onChange={(v) => set("seconds", v)}
                />
              </Field>
            </div>
            <div className="flex flex-col items-center gap-2 rounded-xl bg-background px-4 py-5 text-center">
              <span className="text-xs uppercase tracking-wider text-muted">Example</span>
              <p className="text-lg font-semibold">{example.sentence}</p>
              <p className="font-mono text-3xl font-bold tracking-[0.3em]">{example.pair}</p>
              <p className="text-sm text-muted">
                The pair {example.truth ? "fits" : "doesn't fit"}, so the answer is{" "}
                <strong className="text-foreground">{example.truth ? "True" : "False"}</strong>.
              </p>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const right = answers.filter((a) => a.said === a.item.truth);
    const score = netScore(answers);
    const accuracy = answers.length ? Math.round((right.length / answers.length) * 100) : 0;
    const kinds = KINDS.map((kind) => ({
      label: kind.label,
      rt: mean(
        right
          .filter((a) => !a.item.wrapped && a.item.voice === kind.voice && a.item.polarity === kind.polarity)
          .map((a) => a.rt),
      ),
    }));
    if (round.forms === "twisted") {
      kinds.push({ label: "“It is not true that…”", rt: mean(right.filter((a) => a.item.wrapped).map((a) => a.rt)) });
    }
    const shown = kinds.filter((k): k is { label: string; rt: number } => k.rt !== null);
    const slowest = Math.max(1, ...shown.map((k) => k.rt));
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={letterLogicSettings.levelOf(round)}
            label="Net score"
            value={score}
            best={best}
            meta={`${FORM_OPTIONS.find((f) => f.value === round.forms)!.label} sentences · ${round.seconds} s · right answers minus wrong ones`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Right" value={right.length} />
            <Stat label="Wrong" value={answers.length - right.length} />
            <Stat label="Accuracy" value={`${accuracy}%`} />
          </dl>
          {shown.length > 0 && (
            <div className="flex w-full max-w-md flex-col gap-2 text-left">
              <p className="text-xs uppercase tracking-wider text-muted">Time per right answer</p>
              {shown.map((k) => (
                <div key={k.label} className="flex items-center gap-3 text-sm">
                  <span className="w-36 shrink-0 text-muted">{k.label}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-accent-soft">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${(k.rt / slowest) * 100}%` }} />
                  </span>
                  <span className="w-14 text-right font-medium tabular-nums">{seconds(k.rt)}</span>
                </div>
              ))}
            </div>
          )}
          <p className="max-w-md text-sm text-muted">
            Alan Baddeley built this test in 1968 to show how nitrogen narcosis slowed the thinking of
            deep-sea divers. Any one sentence is easy given time; passives and negatives just take longer
            to untangle, so the slowest bar is almost always the passive negatives. A wrong answer cancels
            a right one, so guessing gets you nowhere.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  if (!item) return null;
  const right = answers.filter((a) => a.said === a.item.truth).length;
  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">{Math.ceil(remaining / 1000)}s</span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {right} <span className="text-muted">right</span>
          </span>
        </div>
        <ProgressBar value={remaining / (round.seconds * 1000)} />
        <div
          className={`flex flex-col items-center gap-5 rounded-2xl border-2 bg-background px-4 py-10 text-center transition-colors ${
            flash ? (flash.ok ? "border-success" : "border-danger") : "border-transparent"
          }`}
        >
          <p className="text-xl font-semibold sm:text-2xl" aria-live="polite">
            {item.sentence}
          </p>
          <p className="font-mono text-5xl font-bold tracking-[0.3em]" aria-label={`Pair ${item.pair.split("").join(" ")}`}>
            {item.pair}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <AnswerButton label="True" hint="← or T" onPress={(at) => answer(true, at)} />
          <AnswerButton label="False" hint="→ or F" onPress={(at) => answer(false, at)} />
        </div>
        <p className="text-center text-xs text-muted">
          Does the pair fit the sentence? ← or T for true · → or F for false · Esc to exit
        </p>
      </div>
    </Card>
  );
}

function AnswerButton({ label, hint, onPress }: { label: string; hint: string; onPress: (at: number) => void }) {
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (e.button === 0) onPress(eventTime(e));
      }}
      className="flex touch-manipulation select-none flex-col items-center gap-0.5 rounded-xl border border-border bg-surface py-4 font-semibold transition hover:border-accent active:scale-[0.98]"
    >
      <span className="text-lg">{label}</span>
      <span className="text-xs font-normal text-muted">{hint}</span>
    </button>
  );
}
