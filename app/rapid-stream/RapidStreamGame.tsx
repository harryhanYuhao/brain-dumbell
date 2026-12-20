"use client";

import { useEffect, useEffectEvent, useState } from "react";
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
import { rate } from "../lib/stats";
import { asRecord, createStoredValue, pickOne, recordBest } from "../lib/stored-value";
import {
  blinkCurve,
  blinkDepth,
  DIGITS,
  lagPlan,
  makeStream,
  scoreReport,
  STREAM_LENGTH,
  type LagPoint,
  type Report,
  type Stream,
} from "./rapid-stream";

const SPEEDS = [
  { value: 133, label: "Slow" },
  { value: 100, label: "Normal" },
  { value: 83, label: "Fast" },
] as const;
const TRIAL_COUNTS = [20, 30, 40] as const;

type Settings = { soa: number; trials: number };
const DEFAULTS: Settings = { soa: 100, trials: 30 };

const store = createStoredValue("brain-dumbell:rapid-stream-settings", DEFAULTS, (raw) => {
  const r = asRecord(raw);
  return {
    soa: pickOne(r.soa, SPEEDS.map((s) => s.value), DEFAULTS.soa),
    trials: pickOne(r.trials, TRIAL_COUNTS, DEFAULTS.trials),
  };
});

export const bestKey = (s: Settings) => `brain-dumbell:rapid-stream-best:${s.soa}|${s.trials}`;

export const FIXATION_MS = 700;
export const BLANK_MS = 300;
export const FEEDBACK_MS = 1300;
// A stream that ran this much long (say the tab was hidden) is shown again.
const OVERRUN_MS = 120;

type Stage = "fixation" | "stream" | "blank" | "respond" | "feedback";
type Phase = "idle" | "playing" | "done";

export function RapidStreamGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [plan, setPlan] = useState<number[]>([]);
  const [stream, setStream] = useState<Stream | null>(null);
  const [stage, setStage] = useState<Stage>("fixation");
  const [item, setItem] = useState(0);
  const [picks, setPicks] = useState<string[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);

  function newStream(lag: number) {
    setStream(makeStream(lag));
    setPicks([]);
    setItem(0);
    setStage("fixation");
  }

  const retry = useEffectEvent(() => {
    if (stream) newStream(stream.lag);
  });

  // fixation → every item for one beat each → a blank → answer.
  useEffect(() => {
    if (phase !== "playing" || !stream) return;
    return playFrames(
      [
        { ms: FIXATION_MS, show: () => flushSync(() => setStage("fixation")) },
        ...stream.items.map((_, i) => ({
          ms: round.soa,
          show: () =>
            flushSync(() => {
              setStage("stream");
              setItem(i);
            }),
        })),
        { ms: BLANK_MS, show: () => flushSync(() => setStage("blank")) },
      ],
      (shownAt) => {
        const ran = shownAt[STREAM_LENGTH + 1] - shownAt[1];
        if (ran > round.soa * STREAM_LENGTH + OVERRUN_MS) retry();
        else flushSync(() => setStage("respond"));
      },
    );
  }, [phase, stream, round.soa]);

  const next = useEffectEvent(() => {
    if (reports.length >= plan.length) {
      const both = reports.filter((r) => r.first && r.second).length;
      const recorded = recordBest(bestKey(round), Math.round((both / reports.length) * 100));
      setBest(recorded.isNew || recorded.value > 0 ? recorded : null);
      setPhase("done");
      return;
    }
    newStream(plan[reports.length]);
  });

  useEffect(() => {
    if (phase !== "playing" || stage !== "feedback") return;
    const id = setTimeout(next, FEEDBACK_MS);
    return () => clearTimeout(id);
  }, [phase, stage]);

  function start() {
    const lags = lagPlan(settings.trials);
    setRound(settings);
    setPlan(lags);
    setReports([]);
    setBest(null);
    newStream(lags[0]);
    setPhase("playing");
  }

  function pick(digit: string) {
    if (phase !== "playing" || stage !== "respond" || !stream) return;
    if (picks.includes(digit)) {
      setPicks(picks.filter((d) => d !== digit));
      return;
    }
    const chosen = [...picks, digit];
    setPicks(chosen);
    if (chosen.length === 2) {
      setReports([...reports, scoreReport(stream, chosen)]);
      setStage("feedback");
    }
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return setPhase("idle");
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (DIGITS.includes(e.key)) pick(e.key);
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
        onStart={countdown.begin}
        countdown
        summary={`${settings.trials} streams · ${Math.round(1000 / settings.soa)} letters a second`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Speed" hint={`Each letter shows for ${settings.soa} ms`}>
                <Segmented
                  options={SPEEDS.map((s) => ({ value: s.value, label: s.label }))}
                  value={settings.soa}
                  onChange={(v) => set("soa", v)}
                />
              </Field>
              <Field label="Streams" hint="More streams draw a clearer blink curve">
                <Segmented
                  options={TRIAL_COUNTS.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.trials}
                  onChange={(v) => set("trials", v)}
                />
              </Field>
            </div>
            <div className="flex flex-col items-center gap-3 rounded-xl bg-background px-4 py-6 text-center">
              <span className="text-xs uppercase tracking-wider text-muted">Example stream</span>
              <p className="font-mono text-lg tracking-[0.3em]">
                K R <strong className="text-accent">4</strong> M <strong className="text-accent">7</strong> T H
              </p>
              <span className="text-sm text-muted">
                Shown one at a time in the same spot. The answer is{" "}
                <strong className="text-foreground">4 and 7</strong>, in either order.
              </span>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const curve = blinkCurve(reports);
    const depth = blinkDepth(curve);
    const both = rate(reports, (r) => r.first && r.second) ?? 0;
    const firstSeen = reports.filter((r) => r.first);
    const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            label="Both digits caught"
            value={`${Math.round(both * 100)}%`}
            best={best && { ...best, value: `${best.value}%` }}
            meta={`${round.soa} ms per letter · ${reports.length} streams`}
          />
          <dl className="grid w-full max-w-md grid-cols-3 gap-3">
            <Stat label="First digit" value={pct(rate(reports, (r) => r.first))} />
            <Stat label="Second, too" value={pct(rate(firstSeen, (r) => r.second))} />
            <Stat label="Blink" value={depth === null ? "—" : `${depth} pts`} />
          </dl>
          <BlinkChart curve={curve} soa={round.soa} />
          <p className="max-w-md text-sm text-muted">
            The dip is the attentional blink. For a few hundred milliseconds after you spot the
            first digit your attention is still busy with it, and a second one arriving then
            slips past. Right after the first, it often sneaks through with it.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  if (!stream) return null;
  const last = stage === "feedback" ? reports.at(-1) : undefined;
  const [d1, d2] = stream.digits;
  const prompt = last
    ? last.first && last.second
      ? `Both: ${d1} then ${d2}`
      : `It was ${d1} then ${d2}`
    : stage === "respond"
      ? picks.length === 0
        ? "Which two digits did you see?"
        : "And the other one? Guess if you have to"
      : "Watch for two digits…";

  return (
    <Card>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            {Math.min(reports.length + 1, plan.length)} <span className="text-muted">of {plan.length}</span>
          </span>
          <ExitButton onClick={() => setPhase("idle")} />
          <span className="font-medium tabular-nums">
            {reports.filter((r) => r.first && r.second).length} <span className="text-muted">both right</span>
          </span>
        </div>
        <ProgressBar value={reports.length / plan.length} />
        <div
          className="grid h-44 place-items-center rounded-xl bg-background sm:h-52"
          aria-hidden={stage === "stream" || stage === "fixation"}
        >
          <span className="select-none font-mono text-7xl font-bold sm:text-8xl">
            {stage === "fixation" ? <span className="text-4xl font-light text-muted">+</span> : stage === "stream" ? stream.items[item] : ""}
          </span>
        </div>
        <p
          className={`text-center text-lg font-semibold ${
            last ? (last.first && last.second ? "text-success" : "text-danger") : stage === "respond" ? "text-accent" : "text-muted"
          }`}
          aria-live="polite"
        >
          {prompt}
        </p>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {DIGITS.map((d) => {
            const target = stage === "feedback" && (d === d1 || d === d2);
            const picked = picks.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={picked}
                disabled={stage !== "respond"}
                onClick={() => pick(d)}
                className={`rounded-xl border-2 py-3 font-mono text-xl font-semibold transition-colors ${
                  target
                    ? picked
                      ? "border-success bg-success text-white"
                      : "border-success"
                    : picked
                      ? stage === "feedback"
                        ? "border-danger bg-danger text-white"
                        : "border-accent bg-accent text-white"
                      : "border-border bg-surface enabled:hover:border-accent"
                } disabled:cursor-default`}
              >
                {d}
              </button>
            );
          })}
        </div>
        <p className="text-center text-xs text-muted">
          Pick two digits by tapping or typing them · Esc to exit
        </p>
      </div>
    </Card>
  );
}

/** Second-digit accuracy by how soon it followed the first: the blink curve. */
function BlinkChart({ curve, soa }: { curve: LagPoint[]; soa: number }) {
  const [active, setActive] = useState<number | null>(null);
  const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
  // Label only the two bars the blink is measured from: the deepest dip and the last.
  const dipLag = curve
    .filter((p) => (p.lag === 2 || p.lag === 3) && p.caught !== null)
    .sort((a, b) => a.caught! - b.caught!)[0]?.lag;
  const labelled = new Set([dipLag, curve.at(-1)?.lag]);
  return (
    <figure className="flex w-full max-w-md flex-col gap-3 text-left">
      <figcaption className="text-sm font-medium">
        Second digit caught, by how soon it came after the first
        <span className="block text-xs font-normal text-muted">Only streams where you caught the first digit</span>
      </figcaption>
      <div className="flex gap-2">
        <div className="relative flex h-36 w-9 flex-col justify-between text-right text-xs tabular-nums text-muted" aria-hidden>
          <span className="-translate-y-1/2">100%</span>
          <span>50%</span>
          <span className="translate-y-1/2">0%</span>
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <div className="relative h-36">
            {[0, 50, 100].map((y) => (
              <div key={y} aria-hidden className="absolute inset-x-0 border-t border-border" style={{ bottom: `${y}%` }} />
            ))}
            <div className="absolute inset-0 flex">
              {curve.map((p, i) => {
                const label = `${p.lag * soa} ms after the first`;
                return (
                  <button
                    key={p.lag}
                    type="button"
                    aria-label={`${label}: ${pct(p.caught)} caught, from ${p.trials} streams`}
                    onPointerEnter={() => setActive(i)}
                    onPointerLeave={() => setActive((a) => (a === i ? null : a))}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive((a) => (a === i ? null : a))}
                    className="relative flex flex-1 items-end justify-center outline-none"
                  >
                    {p.caught !== null && (
                      <span
                        className={`relative w-full max-w-6 rounded-t bg-accent transition-opacity ${
                          active !== null && active !== i ? "opacity-60" : ""
                        }`}
                        style={{ height: `${Math.max(p.caught * 100, 1)}%` }}
                      >
                        {labelled.has(p.lag) && active !== i && (
                          <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-xs font-medium tabular-nums">
                            {pct(p.caught)}
                          </span>
                        )}
                      </span>
                    )}
                    {active === i && (
                      <span
                        role="tooltip"
                        className="absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1.5 text-center shadow-md"
                        style={{ bottom: `calc(${(p.caught ?? 0) * 100}% + 0.5rem)` }}
                      >
                        <span className="block text-sm font-semibold tabular-nums">{pct(p.caught)}</span>
                        <span className="block text-xs text-muted">
                          {label} · {p.trials} {p.trials === 1 ? "stream" : "streams"}
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex text-xs tabular-nums text-muted" aria-hidden>
            {curve.map((p) => (
              <span key={p.lag} className="flex-1 text-center">
                {p.lag * soa} ms
              </span>
            ))}
          </div>
        </div>
      </div>
      <details className="text-xs text-muted">
        <summary className="cursor-pointer hover:text-foreground">Show as a table</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead>
            <tr className="text-left">
              <th className="py-1 font-medium">After the first</th>
              <th className="py-1 text-right font-medium">Caught</th>
              <th className="py-1 text-right font-medium">Streams</th>
            </tr>
          </thead>
          <tbody>
            {curve.map((p) => (
              <tr key={p.lag} className="border-t border-border">
                <td className="py-1">{p.lag * soa} ms</td>
                <td className="py-1 text-right">{pct(p.caught)}</td>
                <td className="py-1 text-right">{p.trials}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
