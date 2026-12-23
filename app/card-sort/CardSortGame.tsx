"use client";

import { useEffect, useEffectEvent, useState } from "react";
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
  dealCards,
  describe,
  KEY_CARDS,
  SHAPES,
  sortCard,
  startSort,
  type Card as SortCard,
  type SortState,
} from "./card-sort";
import { bestKey, CARD_COUNTS, cardSortSettings, STREAKS, type Settings } from "./settings";

const store = createSettingsStore(cardSortSettings);

/** How long "Right" or "Wrong" stays up before the next card. */
export const FEEDBACK_MS = 650;

type Phase = "idle" | "playing" | "done";
type Result = { card: SortCard; choice: number; correct: boolean; perseverative: boolean; changed: boolean };

// Spelled out so the compiler generates every class.
const FILL = ["fill-peg-red", "fill-peg-green", "fill-peg-amber", "fill-peg-blue"] as const;

export function CardSortGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [cards, setCards] = useState<SortCard[]>([]);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [feedback, setFeedback] = useState<Result | null>(null);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const [sort, setSort] = useState<SortState>(startSort);

  function start() {
    setSort(startSort());
    setRound(settings);
    setCards(dealCards(settings.cards, settings.deck));
    setIndex(0);
    setResults([]);
    setFeedback(null);
    setBest(null);
    setPhase("playing");
  }

  function choose(choice: number) {
    if (phase !== "playing" || feedback || index >= cards.length) return;
    const card = cards[index];
    const sorted = sortCard(sort, card, choice, round.streak);
    setSort(sorted.state);
    const result: Result = { card, choice, ...sorted };
    setResults((r) => [...r, result]);
    setFeedback(result);
  }

  const advance = useEffectEvent(() => {
    setFeedback(null);
    if (index + 1 >= cards.length) {
      setBest(recordBest(bestKey(round), sort.found));
      setPhase("done");
      return;
    }
    setIndex(index + 1);
  });

  useEffect(() => {
    if (!feedback) return;
    const id = setTimeout(advance, FEEDBACK_MS);
    return () => clearTimeout(id);
  }, [feedback]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= 4) choose(n - 1);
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
        summary={`${settings.cards} cards · a rule lasts ${settings.streak} right answers · ${
          settings.announce ? "changes announced" : "changes kept secret"
        }`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Cards" hint="How many cards in a run">
                <Segmented
                  options={CARD_COUNTS.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.cards}
                  onChange={(v) => set("cards", v)}
                />
              </Field>
              <Field label="Rule length" hint={`The rule changes after ${settings.streak} right answers in a row`}>
                <Segmented
                  options={STREAKS.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.streak}
                  onChange={(v) => set("streak", v)}
                />
              </Field>
              <Field
                label="Rule changes"
                hint={settings.announce ? "You're told the moment the rule changes" : "Nothing tells you: notice it yourself"}
              >
                <Segmented
                  options={[
                    { value: "silent", label: "Secret" },
                    { value: "told", label: "Announced" },
                  ]}
                  value={settings.announce ? "told" : "silent"}
                  onChange={(v) => set("announce", v === "told")}
                />
              </Field>
              <Field
                label="Deck"
                hint={
                  settings.deck === "clear"
                    ? "Every card matches each key card in one way at most"
                    : "Some cards match a key card two ways, so a “right” can be ambiguous"
                }
              >
                <Segmented
                  options={[
                    { value: "clear", label: "Clear" },
                    { value: "full", label: "Full" },
                  ]}
                  value={settings.deck}
                  onChange={(v) => set("deck", v)}
                />
              </Field>
            </div>
            <div className="flex flex-col items-center gap-3 rounded-xl bg-background px-4 py-5 text-center">
              <span className="text-xs uppercase tracking-wider text-muted">The four key cards</span>
              <div className="grid w-full max-w-xs grid-cols-4 gap-2">
                {KEY_CARDS.map((k, i) => (
                  <CardFace key={i} card={k} />
                ))}
              </div>
              <p className="text-sm text-muted">
                Two red circles could go with the red triangle (colour), the blue circles (shape) or the two green
                stars (number). Only right or wrong tells you which is wanted.
              </p>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const errors = results.filter((r) => !r.correct).length;
    const perseverative = results.filter((r) => r.perseverative).length;
    const first = results.findIndex((r) => r.changed);
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={cardSortSettings.levelOf(round)}
            label="Rules found"
            value={sort.found}
            best={best}
            meta={`${round.cards} cards · ${round.streak} in a row per rule · ${round.deck} deck · ${
              round.announce ? "changes announced" : "changes secret"
            }`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Errors" value={errors} />
            <Stat label="Stuck on old rule" value={perseverative} />
            <Stat label="Cards to 1st rule" value={first < 0 ? "—" : first + 1} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            This is the Wisconsin Card Sorting Test, in the shorter form Hazel Nelson made in 1976. Brenda Milner
            found in 1963 that people with frontal lobe damage could often say the rule had changed yet kept sorting
            by the old one. Those &ldquo;stuck on the old rule&rdquo; errors are the ones to watch: one wrong answer
            after a run of right ones is your cue to try something new.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  const card = cards[index];
  if (!card) return null;
  const announced = round.announce && results.at(-1)?.changed && !feedback;
  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Card {index + 1} <span className="text-muted">of {cards.length}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {sort.found} <span className="text-muted">{sort.found === 1 ? "rule" : "rules"} found</span>
          </span>
        </div>
        <ProgressBar value={index / cards.length} />
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {KEY_CARDS.map((k, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Put it with ${describe(k)}`}
              onPointerDown={(e) => {
                if (e.button === 0) choose(i);
              }}
              className={`touch-manipulation rounded-xl border-2 p-1 transition-colors ${
                feedback?.choice === i
                  ? feedback.correct
                    ? "border-success"
                    : "border-danger"
                  : "border-transparent hover:border-accent"
              }`}
            >
              <CardFace card={k} />
            </button>
          ))}
        </div>
        <div className="flex flex-col items-center gap-3">
          <div className="w-24 sm:w-28">
            <CardFace card={card} label={`This card: ${describe(card)}`} />
          </div>
          <p
            className={`h-7 text-lg font-semibold ${
              feedback ? (feedback.correct ? "text-success" : "text-danger") : "text-accent"
            }`}
            aria-live="polite"
          >
            {feedback ? (feedback.correct ? "Right" : "Wrong") : announced ? "The rule has changed" : ""}
          </p>
        </div>
        <p className="text-center text-xs text-muted">
          Tap the key card this one goes with, or press 1–4 · you&apos;re only told right or wrong · Esc to exit
        </p>
      </div>
    </Card>
  );
}

// Where each of 1–4 shapes sits on a 100 × 130 card.
const LAYOUTS: readonly (readonly [number, number])[][] = [
  [[50, 65]],
  [
    [50, 40],
    [50, 90],
  ],
  [
    [50, 28],
    [50, 65],
    [50, 102],
  ],
  [
    [29, 42],
    [71, 42],
    [29, 88],
    [71, 88],
  ],
];

function Shape({ shape, x, y, fill }: { shape: number; x: number; y: number; fill: string }) {
  const kind = SHAPES[shape];
  if (kind === "circle") return <circle cx={x} cy={y} r={11} className={fill} />;
  const points =
    kind === "triangle"
      ? [
          [0, -12],
          [12, 9],
          [-12, 9],
        ]
      : kind === "cross"
        ? [
            [-4, -12],
            [4, -12],
            [4, -4],
            [12, -4],
            [12, 4],
            [4, 4],
            [4, 12],
            [-4, 12],
            [-4, 4],
            [-12, 4],
            [-12, -4],
            [-4, -4],
          ]
        : Array.from({ length: 10 }, (_, i) => {
            const r = i % 2 === 0 ? 13 : 5.5;
            const a = (i * Math.PI) / 5;
            return [r * Math.sin(a), -r * Math.cos(a)];
          });
  return (
    <polygon
      points={points.map(([px, py]) => `${(x + px).toFixed(2)},${(y + py).toFixed(2)}`).join(" ")}
      className={fill}
    />
  );
}

function CardFace({ card, label }: { card: SortCard; label?: string }) {
  return (
    <svg
      viewBox="0 0 100 130"
      className="block w-full"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <rect x={2} y={2} width={96} height={126} rx={10} className="fill-white stroke-border" strokeWidth={2} />
      {LAYOUTS[card.count].map(([x, y], i) => (
        <Shape key={i} shape={card.shape} x={x} y={y} fill={FILL[card.colour]} />
      ))}
      <title>{label ?? describe(card)}</title>
    </svg>
  );
}
