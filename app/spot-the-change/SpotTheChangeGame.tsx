"use client";

import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from "react";
import { flushSync } from "react-dom";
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
import { useCountdown } from "../components/Countdown";
import { playFrames, type FrameStep } from "../lib/frames";
import { seededRng } from "../lib/random";
import { median } from "../lib/stats";
import { asRecord, createStoredValue, pickOne, recordBest } from "../lib/stored-value";
import {
  BLANK_MS,
  CHANGES,
  changeSchedule,
  COLOURS,
  CYCLES,
  describeChange,
  FIELD,
  IMAGE_MS,
  makeScene,
  MAX_MS,
  RADIUS,
  TAP_SLACK,
  type Change,
  type Scene,
  type Thing,
} from "./spot-the-change";

const MODES = [
  { value: "flicker", label: "Flicker", hint: "The scenes take turns with a blank in between" },
  { value: "mudsplash", label: "Mudsplash", hint: "No blank: splotches land on the scene each time it swaps" },
] as const;
type Mode = (typeof MODES)[number]["value"];
const OBJECT_COUNTS = [12, 18, 24] as const;
const SCENE_COUNTS = [8, 12] as const;

type Settings = { mode: Mode; objects: number; scenes: number };
const DEFAULTS: Settings = { mode: "flicker", objects: 18, scenes: 8 };

const store = createStoredValue("brain-dumbell:spot-the-change-settings", DEFAULTS, (raw) => {
  const r = asRecord(raw);
  return {
    mode: pickOne(r.mode, MODES.map((m) => m.value), DEFAULTS.mode),
    objects: pickOne(r.objects, OBJECT_COUNTS, DEFAULTS.objects),
    scenes: pickOne(r.scenes, SCENE_COUNTS, DEFAULTS.scenes),
  };
});

export const bestKey = (s: Settings) => `brain-dumbell:spot-the-change-best:${s.mode}|${s.objects}`;

const CHANGE_NAMES: Record<Change, string> = { colour: "Colour", shape: "Shape", gone: "Gone", moved: "Moved" };

type View = { image: "before" | "after" | null; mud: 0 | 1 | null };
type Outcome = { change: Change; found: boolean; ms: number; misses: number };
type Phase = "idle" | "playing" | "reveal" | "done";

/** A scene's score: how long it took, with a miss counting as the full time. */
const timeOf = (o: Outcome) => (o.found ? o.ms : MAX_MS);
const seconds = (ms: number | null) => (ms === null ? "—" : `${(ms / 1000).toFixed(1)}s`);

export function SpotTheChangeGame() {
  const settings = store.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<View>({ image: null, mud: null });
  const [marks, setMarks] = useState<{ x: number; y: number }[]>([]);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const startAt = useRef(0);
  const misses = useRef(0);
  const stopFrames = useRef<(() => void) | null>(null);

  useEffect(() => () => stopFrames.current?.(), []);

  function beginScene(i: number, list: Scene[], mode: Mode) {
    const scene = list[i];
    setIndex(i);
    setMarks([]);
    setView({ image: null, mud: null });
    misses.current = 0;
    setPhase("playing");
    const show = (next: View) => () => flushSync(() => setView(next));
    const steps: FrameStep[] = [];
    for (let c = 0; c < CYCLES; c++) {
      const first: FrameStep = {
        ms: IMAGE_MS,
        show: (now) => {
          if (c === 0) startAt.current = now;
          flushSync(() => setView({ image: "before", mud: null }));
        },
      };
      if (mode === "flicker") {
        steps.push(
          first,
          { ms: BLANK_MS, show: show({ image: null, mud: null }) },
          { ms: IMAGE_MS, show: show({ image: "after", mud: null }) },
          { ms: BLANK_MS, show: show({ image: null, mud: null }) },
        );
      } else {
        steps.push(
          first,
          { ms: BLANK_MS, show: show({ image: "after", mud: 0 }) },
          { ms: IMAGE_MS, show: show({ image: "after", mud: null }) },
          { ms: BLANK_MS, show: show({ image: "before", mud: 1 }) },
        );
      }
    }
    stopFrames.current?.();
    // Out of time: show the change. Functional updates, since this runs long after the closure was made.
    stopFrames.current = playFrames(steps, () =>
      flushSync(() => {
        setOutcomes((o) => [...o, { change: scene.change, found: false, ms: MAX_MS, misses: misses.current }]);
        setPhase("reveal");
      }),
    );
  }

  function start() {
    const list = changeSchedule(settings.scenes).map((change) => makeScene(settings.objects, change));
    setRound(settings);
    setScenes(list);
    setOutcomes([]);
    setBest(null);
    beginScene(0, list, settings.mode);
  }

  function exit() {
    stopFrames.current?.();
    setPhase("idle");
  }

  function endScene(found: boolean) {
    if (phase !== "playing") return;
    stopFrames.current?.();
    const ms = found ? Math.min(MAX_MS, performance.now() - startAt.current) : MAX_MS;
    setOutcomes([...outcomes, { change: scenes[index].change, found, ms, misses: misses.current }]);
    setPhase("reveal");
  }

  function miss(e: PointerEvent<SVGSVGElement>) {
    if (phase !== "playing" || e.button !== 0) return;
    misses.current++;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width > 0) {
      setMarks([
        ...marks,
        { x: ((e.clientX - rect.left) / rect.width) * FIELD.w, y: ((e.clientY - rect.top) / rect.height) * FIELD.h },
      ]);
    }
  }

  function next() {
    if (phase !== "reveal") return;
    if (outcomes.length < round.scenes) return beginScene(outcomes.length, scenes, round.mode);
    const score = Math.round(median(outcomes.map(timeOf))! / 100) * 100;
    setBest(recordBest(bestKey(round), score));
    setPhase("done");
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") return exit();
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (phase === "reveal" && (e.key === "Enter" || e.key === " ")) {
      if (e.target instanceof Element && e.target.closest("button")) return;
      e.preventDefault();
      next();
    }
  });

  useEffect(() => {
    if (phase !== "playing" && phase !== "reveal") return;
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  const countdown = useCountdown(start);
  if (countdown.screen) return countdown.screen;

  if (phase === "idle") {
    const set = <K extends keyof Settings>(key: K, value: Settings[K]) => store.save({ ...settings, [key]: value });
    const mode = MODES.find((m) => m.value === settings.mode)!;
    // Seeded, so the server and browser draw the same example.
    const example = makeScene(10, "colour", seededRng(6));
    return (
      <SetupCard
        onStart={countdown.begin}
        countdown
        summary={`${mode.label} · ${settings.scenes} scenes of ${settings.objects} things · up to ${MAX_MS / 1000}s each`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Mode" hint={mode.hint}>
                <Segmented
                  options={MODES.map((m) => ({ value: m.value, label: m.label }))}
                  value={settings.mode}
                  onChange={(v) => set("mode", v)}
                />
              </Field>
              <Field label="Things in a scene" hint="More things, longer hunts">
                <Segmented
                  options={OBJECT_COUNTS.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.objects}
                  onChange={(v) => set("objects", v)}
                />
              </Field>
              <Field label="Scenes" hint="Your score is the middle time of them all">
                <Segmented
                  options={SCENE_COUNTS.map((n) => ({ value: n, label: String(n) }))}
                  value={settings.scenes}
                  onChange={(v) => set("scenes", v)}
                />
              </Field>
            </div>
            <div className="flex flex-col items-center gap-3 rounded-xl bg-background px-4 py-6 text-center">
              <span className="text-xs uppercase tracking-wider text-muted">Side by side it&apos;s easy</span>
              <BeforeAfter scene={example} />
              <span className="text-sm text-muted">
                {describeChange(example)}. In the game the two take turns in the same place, with a blink between,
                and the change gets much harder to see. The change might be a new colour, a new shape, something
                gone or something moved.
              </span>
            </div>
          </div>
        }
      />
    );
  }

  if (phase === "done") {
    const found = outcomes.filter((o) => o.found).length;
    const taps = outcomes.reduce((n, o) => n + o.misses, 0);
    const score = Math.round(median(outcomes.map(timeOf))! / 100) * 100;
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            label="Time to spot"
            value={seconds(score)}
            best={best && { ...best, value: seconds(best.value) }}
            meta={`${round.mode} · ${round.objects} things · middle of ${round.scenes} scenes · lower is better`}
          />
          <dl className="grid w-full max-w-md grid-cols-2 gap-4">
            <Stat label="Found" value={`${found}/${round.scenes}`} />
            <Stat label="Wrong taps" value={taps} />
          </dl>
          <table className="w-full max-w-md text-sm tabular-nums">
            <caption className="pb-2 text-left text-sm font-medium">By kind of change</caption>
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-1 font-medium">Change</th>
                <th className="py-1 text-right font-medium">Found</th>
                <th className="py-1 text-right font-medium">Typical time</th>
              </tr>
            </thead>
            <tbody>
              {CHANGES.map((change) => {
                const these = outcomes.filter((o) => o.change === change);
                return (
                  <tr key={change} className="border-t border-border">
                    <th scope="row" className="py-1.5 text-left font-medium">
                      {CHANGE_NAMES[change]}
                    </th>
                    <td className="py-1.5 text-right">
                      {these.filter((o) => o.found).length}/{these.length}
                    </td>
                    <td className="py-1.5 text-right">{seconds(median(these.map(timeOf)))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="max-w-md text-sm text-muted">
            This is change blindness. A change normally catches your eye because it flickers; the blank (or the
            mud) flickers everywhere at once, so that signal is lost and you have to check things one by one.
            Most people take several seconds, and some changes take far longer, even once you know a change is
            coming. Time counts the full {MAX_MS / 1000} seconds for any you didn&apos;t find.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={countdown.begin}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  const scene = scenes[index];
  if (!scene) return null;
  const last = phase === "reveal" ? outcomes.at(-1) : undefined;
  const places = [scene.before[scene.target], ...(scene.movedTo ? [scene.movedTo] : [])];

  return (
    <Card>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            Scene {index + 1} <span className="text-muted">of {round.scenes}</span>
          </span>
          <ExitButton onClick={exit} />
          <span className="font-medium tabular-nums">
            {outcomes.filter((o) => o.found).length} <span className="text-muted">found</span>
          </span>
        </div>
        {last ? (
          <>
            <p
              aria-live="polite"
              className={`text-center text-lg font-semibold ${last.found ? "text-success" : "text-danger"}`}
            >
              {last.found ? `✓ Found in ${seconds(last.ms)}` : "Here it is"}
              <span className="block text-sm font-normal text-muted">{describeChange(scene)}</span>
            </p>
            <BeforeAfter scene={scene} />
            <div className="flex justify-center">
              <PrimaryButton onClick={next}>{outcomes.length >= round.scenes ? "See results" : "Next scene"}</PrimaryButton>
            </div>
          </>
        ) : (
          <>
            <svg
              viewBox={`0 0 ${FIELD.w} ${FIELD.h}`}
              role="img"
              aria-label="Flickering scene"
              className="mx-auto block w-full touch-manipulation select-none rounded-xl border border-border"
              // Short enough to see the whole scene at once without scrolling: the change could be anywhere.
              style={{ maxWidth: `min(100%, calc((100svh - 13rem) * ${FIELD.w / FIELD.h}))` }}
              onPointerDown={miss}
            >
              <rect width={FIELD.w} height={FIELD.h} fill={view.image ? "var(--surface)" : "var(--border)"} />
              {view.image && <Things things={view.image === "before" ? scene.before : scene.after} />}
              {view.mud !== null &&
                scene.splashes[view.mud].map((s, i) => (
                  <ellipse
                    key={i}
                    cx={s.x}
                    cy={s.y}
                    rx={s.rx}
                    ry={s.ry}
                    transform={`rotate(${s.turn} ${s.x} ${s.y})`}
                    fill="var(--foreground)"
                    fillOpacity={0.85}
                  />
                ))}
              {marks.map((m, i) => (
                <g key={i} stroke="var(--danger)" strokeWidth={0.8} strokeLinecap="round">
                  <path d={`M${m.x - 1.5} ${m.y - 1.5}L${m.x + 1.5} ${m.y + 1.5}M${m.x + 1.5} ${m.y - 1.5}L${m.x - 1.5} ${m.y + 1.5}`} />
                </g>
              ))}
              {/* Where a tap counts: the changing thing, where it was and where it went. */}
              {places.map((p, i) => (
                <circle
                  key={i}
                  data-change
                  cx={p.x}
                  cy={p.y}
                  r={RADIUS + TAP_SLACK}
                  fill="transparent"
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.stopPropagation();
                    endScene(true);
                  }}
                />
              ))}
            </svg>
            <div className="flex items-center justify-center gap-4 text-xs text-muted">
              <span>Tap the thing that changes · Esc to exit</span>
              <button type="button" onClick={() => endScene(false)} className="underline hover:text-foreground">
                Show me
              </button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

function BeforeAfter({ scene }: { scene: Scene }) {
  const from = scene.before[scene.target];
  const to = scene.movedTo ?? from;
  return (
    <div className="grid w-full grid-cols-2 gap-3">
      {(["before", "after"] as const).map((which) => {
        const ring = which === "before" ? from : to;
        return (
          <figure key={which} className="flex flex-col items-center gap-1">
            <svg viewBox={`0 0 ${FIELD.w} ${FIELD.h}`} aria-hidden className="block w-full rounded-lg border border-border bg-surface">
              <Things things={which === "before" ? scene.before : scene.after} />
              <circle cx={ring.x} cy={ring.y} r={RADIUS + 2.5} fill="none" stroke="var(--accent)" strokeWidth={0.8} strokeDasharray="1.6 1" />
            </svg>
            <figcaption className="text-xs text-muted">{which === "before" ? "Before" : "After"}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}

function Things({ things }: { things: readonly Thing[] }) {
  return (
    <g stroke="var(--foreground)" strokeWidth={0.35} strokeLinejoin="round">
      {things.map((t, i) => (
        <ThingMark key={i} thing={t} />
      ))}
    </g>
  );
}

function ThingMark({ thing: { x, y, shape, colour } }: { thing: Thing }) {
  const fill = `var(--stroop-${COLOURS[colour]})`;
  const r = RADIUS;
  const poly = (pts: [number, number][]) => pts.map(([px, py]) => `${(x + px * r).toFixed(2)},${(y + py * r).toFixed(2)}`).join(" ");
  switch (shape) {
    case 0:
      return <circle cx={x} cy={y} r={r * 0.95} fill={fill} />;
    case 1:
      return <rect x={x - r * 0.8} y={y - r * 0.8} width={r * 1.6} height={r * 1.6} fill={fill} />;
    case 2:
      return <polygon points={poly([[0, -1], [1, 0.75], [-1, 0.75]])} fill={fill} />;
    case 3:
      return <polygon points={poly([[0, -1.05], [0.8, 0], [0, 1.05], [-0.8, 0]])} fill={fill} />;
    case 4: {
      const pts = Array.from({ length: 10 }, (_, k): [number, number] => {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const m = k % 2 ? 0.45 : 1.05;
        return [Math.cos(a) * m, Math.sin(a) * m];
      });
      return <polygon points={poly(pts)} fill={fill} />;
    }
    case 5:
      return (
        <polygon
          points={poly([
            [-0.3, -0.95], [0.3, -0.95], [0.3, -0.3], [0.95, -0.3], [0.95, 0.3], [0.3, 0.3],
            [0.3, 0.95], [-0.3, 0.95], [-0.3, 0.3], [-0.95, 0.3], [-0.95, -0.3], [-0.3, -0.3],
          ])}
          fill={fill}
        />
      );
    case 6:
      return (
        <path
          d={`M${x - r * 0.95} ${y}a${r * 0.95} ${r * 0.95} 0 1 0 ${r * 1.9} 0a${r * 0.95} ${r * 0.95} 0 1 0 ${-r * 1.9} 0ZM${x - r * 0.45} ${y}a${r * 0.45} ${r * 0.45} 0 1 1 ${r * 0.9} 0a${r * 0.45} ${r * 0.45} 0 1 1 ${-r * 0.9} 0Z`}
          fill={fill}
          fillRule="evenodd"
        />
      );
    default:
      return <path d={`M${x - r} ${y + r * 0.45}a${r} ${r} 0 0 1 ${2 * r} 0Z`} fill={fill} />;
  }
}
