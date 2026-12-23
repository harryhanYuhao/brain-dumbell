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
import { CHEST, layout, openChest, startHunt, steadyStarts, type Hunt, type Outcome, type Point } from "./gem-hunt";
import { BOARD_CHOICES, bestKey, CHEST_CHOICES, gemHuntSettings, type Settings } from "./settings";

const store = createSettingsStore(gemHuntSettings);

/** How long an opened chest stays open, by what was in it. */
export const REVEAL_MS: Record<Outcome, number> = { empty: 400, gem: 850, between: 750, within: 750 };
/** The pause on a cleared board before the next one. */
export const CLEARED_MS = 1000;

const MESSAGES: Record<Outcome, string> = {
  empty: "Empty",
  gem: "A gem!",
  between: "That chest already gave up its gem",
  within: "You already looked in there this time",
};

type Phase = "idle" | "playing" | "done";
type Reveal = { chest: number; outcome: Outcome };

export function GemHuntGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [board, setBoard] = useState(0);
  const [points, setPoints] = useState<Point[]>([]);
  const [hunt, setHunt] = useState<Hunt | null>(null);
  const [finished, setFinished] = useState<Hunt[]>([]);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [cleared, setCleared] = useState(false);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);

  function deal(chests: number) {
    setPoints(layout(chests));
    setHunt(startHunt(chests));
    setReveal(null);
    setCleared(false);
  }

  function start() {
    setRound(settings);
    setBoard(0);
    setFinished([]);
    setBest(null);
    deal(settings.chests);
    setPhase("playing");
  }

  function open(i: number) {
    if (phase !== "playing" || !hunt || reveal || cleared) return;
    const opened = openChest(hunt, i);
    setHunt(opened.hunt);
    setReveal({ chest: i, outcome: opened.outcome });
  }

  const close = useEffectEvent(() => {
    setReveal(null);
    if (hunt && hunt.found === round.chests) setCleared(true);
  });

  useEffect(() => {
    if (!reveal) return;
    const id = setTimeout(close, REVEAL_MS[reveal.outcome]);
    return () => clearTimeout(id);
  }, [reveal]);

  const nextBoard = useEffectEvent(() => {
    if (!hunt) return;
    const all = [...finished, hunt];
    setFinished(all);
    if (board + 1 < round.boards) {
      setBoard(board + 1);
      deal(round.chests);
      return;
    }
    const errors = all.reduce((n, h) => n + h.between + h.within, 0);
    setBest(recordBest(bestKey(round), errors));
    setPhase("done");
  });

  useEffect(() => {
    if (!cleared) return;
    const id = setTimeout(nextBoard, CLEARED_MS);
    return () => clearTimeout(id);
  }, [cleared]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") setPhase("idle");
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
        summary={`${settings.boards} boards · ${settings.chests} chests each`}
        settings={
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Chests" hint={`${settings.chests} chests, so ${settings.chests} gems to find on every board`}>
              <Segmented
                options={CHEST_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                value={settings.chests}
                onChange={(v) => set("chests", v)}
              />
            </Field>
            <Field label="Boards" hint="Each board has the chests in new places">
              <Segmented
                options={BOARD_CHOICES.map((n) => ({ value: n, label: String(n) }))}
                value={settings.boards}
                onChange={(v) => set("boards", v)}
              />
            </Field>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const between = finished.reduce((n, h) => n + h.between, 0);
    const within = finished.reduce((n, h) => n + h.within, 0);
    const steady = finished.map((h) => steadyStarts(h.starts)).filter((s): s is number => s !== null);
    const steadiness = steady.length ? steady.reduce((a, b) => a + b, 0) / steady.length : null;
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            level={gemHuntSettings.levelOf(round)}
            label="Errors"
            value={between + within}
            best={best}
            meta={`${round.boards} boards · ${round.chests} chests each · lower is better`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Emptied chest" value={between} />
            <Stat label="Same search" value={within} />
            <Stat label="Same start" value={steadiness === null ? "—" : `${Math.round(steadiness * 100)}%`} />
          </dl>
          <p className="max-w-md text-sm text-muted">
            This is the spatial working memory test from the CANTAB battery, which Adrian Owen and colleagues built
            in 1990 to study the frontal lobes. Going back to a chest that already gave up its gem is the error it
            counts most. The trick most strong players find: start every search from the same chest and go round in
            a fixed order, skipping the emptied ones. &ldquo;Same start&rdquo; shows how often you did.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  if (!hunt) return null;
  const errors = [...finished, hunt].reduce((n, h) => n + h.between + h.within, 0);
  const message = cleared
    ? board + 1 < round.boards
      ? "Board cleared! New chests coming…"
      : "All gems found!"
    : reveal
      ? MESSAGES[reveal.outcome]
      : "Open a chest";
  return (
    <Card>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Board {board + 1} <span className="text-muted">of {round.boards}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {errors} <span className="text-muted">{errors === 1 ? "error" : "errors"}</span>
          </span>
        </div>
        <div className="flex flex-wrap justify-center gap-1.5" aria-label={`${hunt.found} of ${round.chests} gems found`}>
          {hunt.emptied.map((_, i) => (
            <span
              key={i}
              aria-hidden
              className={`text-xl leading-none ${i < hunt.found ? "text-accent" : "text-border"}`}
            >
              ◆
            </span>
          ))}
        </div>
        <div
          className="relative mx-auto aspect-square w-full rounded-2xl bg-background"
          style={{ maxWidth: "min(32rem, calc(100svh - 16rem))" }}
        >
          {points.map((p, i) => {
            const shown = reveal?.chest === i ? reveal.outcome : null;
            return (
              <button
                key={i}
                type="button"
                aria-label={`Chest ${i + 1}`}
                onClick={() => open(i)}
                className={`absolute grid -translate-1/2 touch-manipulation select-none place-items-center rounded-xl border-2 text-2xl font-bold shadow-sm transition-colors ${
                  shown === "gem"
                    ? "border-accent bg-accent-soft text-accent"
                    : shown === "between" || shown === "within"
                      ? "border-danger bg-background text-danger"
                      : shown === "empty"
                        ? "border-border bg-background"
                        : "border-border bg-surface hover:border-accent"
                }`}
                style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${CHEST}%`, height: `${CHEST}%` }}
              >
                {shown === "gem" ? (
                  "◆"
                ) : shown === "between" || shown === "within" ? (
                  "✗"
                ) : shown === "empty" ? null : (
                  <span aria-hidden className="h-1/2 w-3/4 rounded-t-md border-b-2 border-border bg-accent-soft/60" />
                )}
              </button>
            );
          })}
        </div>
        <p
          className={`text-center text-sm font-semibold ${
            cleared || reveal?.outcome === "gem"
              ? "text-success"
              : reveal && reveal.outcome !== "empty"
                ? "text-danger"
                : "text-muted"
          }`}
          aria-live="polite"
        >
          {message}
        </p>
        <p className="text-center text-xs text-muted">
          One gem is hidden at a time, and no chest ever holds a second one · Esc to exit
        </p>
      </div>
    </Card>
  );
}
