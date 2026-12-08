"use client";

import { useEffect, useEffectEvent, useId, useRef, useState, type PointerEvent } from "react";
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
  Stepper,
} from "../components/ui";
import { SetupCard } from "../components/SetupCard";
import { COUNTDOWN_FROM, CountdownNumber, countdownStore, STEP_MS } from "../components/Countdown";
import { asRecord, createStoredValue, pickInt, pickOne, recordBest } from "../lib/stored-value";

const SPEEDS = ["relaxed", "steady", "quick"] as const;
type Speed = (typeof SPEEDS)[number];
const WALLS = ["solid", "wrap"] as const;
type Walls = (typeof WALLS)[number];
const SIZE_RANGE = [8, 30] as const;

type Settings = { speed: Speed; size: number; walls: Walls };
const DEFAULTS: Settings = { speed: "relaxed", size: 18, walls: "solid" };

const store = createStoredValue("brain-dumbell:two-snakes-settings", DEFAULTS, (raw) => {
  const r = asRecord(raw);
  return {
    speed: pickOne(r.speed, SPEEDS, DEFAULTS.speed),
    size: pickInt(r.size, SIZE_RANGE, DEFAULTS.size),
    walls: pickOne(r.walls, WALLS, DEFAULTS.walls),
  };
});

export const bestKey = (s: Settings) => `brain-dumbell:two-snakes-best:${s.speed}:${s.size}:${s.walls}`;

/** Milliseconds per move. */
export const TICK_MS: Record<Speed, number> = { relaxed: 240, steady: 170, quick: 120 };
export const START_LENGTH = 3;

type Hand = "left" | "right";
type Dir = "up" | "down" | "left" | "right";
type Cell = { x: number; y: number };
type Crash = "wall" | "self";
export type Snake = {
  /** Head first. */
  body: Cell[];
  /** `body` before the last move, which the board animates from. */
  prev: Cell[];
  dir: Dir;
  /** Turns pressed but not yet taken, so a quick double tap isn't lost. */
  queue: Dir[];
  food: Cell | null;
  eaten: number;
  crash: Crash | null;
};
type World = { snakes: Record<Hand, Snake>; ticks: number };
type Phase = "idle" | "countdown" | "playing" | "paused" | "done";

const HANDS = ["left", "right"] as const;
const COLOR: Record<Hand, string> = { left: "text-hand-left", right: "text-hand-right" };
const NAME: Record<Hand, string> = { left: "Red", right: "Blue" };
const STEP: Record<Dir, Cell> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const OPPOSITE: Record<Dir, Dir> = { up: "down", down: "up", left: "right", right: "left" };
const KEYS: Record<string, [Hand, Dir]> = {
  KeyW: ["left", "up"],
  KeyA: ["left", "left"],
  KeyS: ["left", "down"],
  KeyD: ["left", "right"],
  ArrowUp: ["right", "up"],
  ArrowLeft: ["right", "left"],
  ArrowDown: ["right", "down"],
  ArrowRight: ["right", "right"],
};

const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

function placeFood(body: Cell[], size: number): Cell | null {
  const free: Cell[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!body.some((c) => c.x === x && c.y === y)) free.push({ x, y });
    }
  }
  return free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

function newSnake(size: number): Snake {
  // Bottom centre, heading up.
  const x = Math.floor(size / 2);
  const body = Array.from({ length: START_LENGTH }, (_, i) => ({ x, y: size - START_LENGTH + i }));
  return { body, prev: body, dir: "up", queue: [], food: placeFood(body, size), eaten: 0, crash: null };
}

function newWorld(size: number): World {
  return { snakes: { left: newSnake(size), right: newSnake(size) }, ticks: 0 };
}

/** Moves one snake a cell, in place. */
function advance(s: Snake, size: number, walls: Walls) {
  const turn = s.queue.shift();
  if (turn) s.dir = turn;
  const head = s.body[0];
  let next = { x: head.x + STEP[s.dir].x, y: head.y + STEP[s.dir].y };
  const outside = next.x < 0 || next.y < 0 || next.x >= size || next.y >= size;
  if (outside) {
    if (walls === "solid") {
      s.crash = "wall";
      return;
    }
    next = { x: (next.x + size) % size, y: (next.y + size) % size };
  }
  const eats = s.food !== null && same(next, s.food);
  // The tail moves out of the way this tick unless the snake is growing.
  const blocking = eats ? s.body : s.body.slice(0, -1);
  if (blocking.some((c) => same(c, next))) {
    s.crash = "self";
    return;
  }
  s.prev = [...s.body];
  s.body.unshift(next);
  if (eats) {
    s.eaten += 1;
    s.food = placeFood(s.body, size);
  } else {
    s.body.pop();
  }
}

function steerSnake(s: Snake, dir: Dir) {
  const last = s.queue.at(-1) ?? s.dir;
  if (dir === last || dir === OPPOSITE[last] || s.queue.length >= 2) return;
  s.queue.push(dir);
}

const snapshot = (w: World): World => ({
  ticks: w.ticks,
  snakes: {
    left: { ...w.snakes.left, body: [...w.snakes.left.body], queue: [...w.snakes.left.queue] },
    right: { ...w.snakes.right, body: [...w.snakes.right.body], queue: [...w.snakes.right.queue] },
  },
});

const CELL = 20;
const toPx = (c: Cell) => ({ x: c.x * CELL + CELL / 2, y: c.y * CELL + CELL / 2 });

/** `b` shifted by whole boards so it sits next to `a`, undoing a wrap-around. */
function near(a: Cell, b: Cell, size: number): Cell {
  const fix = (d: number) => (d > 1 ? d - size : d < -1 ? d + size : d);
  return { x: a.x + fix(b.x - a.x), y: a.y + fix(b.y - a.y) };
}

const lerp = (a: Cell, b: Cell, t: number): Cell => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/**
 * The snake's centre line, `t` of the way through its last move: the head
 * glides from its old square to the new one and the tail follows, so it moves
 * smoothly even though the game itself steps a square at a time. Squares that
 * wrapped are unwrapped into one continuous line, which may run off the board.
 */
export function centreLine(s: Snake, t: number, size: number): Cell[] {
  const line = [s.body[0]];
  for (let i = 1; i < s.body.length; i++) line.push(near(line[i - 1], s.body[i], size));
  const last = line.length - 1;
  const head = lerp(near(line[0], s.prev[0], size), line[0], t);
  // The tail glides from where it was up to the current last square. That
  // square stays in the line, so a tail going round a corner follows the
  // corner instead of cutting across it.
  const tail = lerp(near(line[last], s.prev[s.prev.length - 1], size), line[last], t);
  return [head, ...line.slice(1), tail];
}

function Board({
  hand,
  snake,
  size,
  walls,
  progress,
  onSwipe,
}: {
  hand: Hand;
  snake: Snake;
  size: number;
  walls: Walls;
  progress: number;
  onSwipe?: (hand: Hand, dir: Dir) => void;
}) {
  const from = useRef<{ x: number; y: number } | null>(null);
  const clipId = useId();
  const extent = size * CELL;
  const line = centreLine(snake, progress, size).map(toPx);
  // With wrap-around walls a snake crossing an edge shows up on both sides, so
  // draw it shifted by a board in every direction and clip to the board.
  const shifts = walls === "wrap" ? [-extent, 0, extent] : [0];

  function move(e: PointerEvent<SVGSVGElement>) {
    if (!from.current || !onSwipe) return;
    const dx = e.clientX - from.current.x;
    const dy = e.clientY - from.current.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    onSwipe(hand, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
    // Keep tracking from here so one finger can chain several turns.
    from.current = { x: e.clientX, y: e.clientY };
  }

  return (
    <svg
      viewBox={`-2 -2 ${extent + 4} ${extent + 4}`}
      className={`aspect-square w-full touch-none select-none ${COLOR[hand]}`}
      role="img"
      aria-label={`${NAME[hand]} snake board`}
      onPointerDown={(e) => {
        from.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={move}
      onPointerUp={() => (from.current = null)}
      onPointerCancel={() => (from.current = null)}
    >
      <defs>
        <clipPath id={clipId}>
          <rect width={extent} height={extent} rx={5} />
        </clipPath>
      </defs>
      <rect
        x={-1}
        y={-1}
        width={extent + 2}
        height={extent + 2}
        rx={6}
        fill="currentColor"
        fillOpacity={snake.crash ? 0.2 : 0.05}
        stroke="currentColor"
        strokeOpacity={walls === "solid" ? 0.6 : 0.2}
        strokeWidth={2}
        strokeDasharray={walls === "wrap" ? "6 6" : undefined}
      />
      {snake.food && (
        <circle
          cx={toPx(snake.food).x}
          cy={toPx(snake.food).y}
          r={CELL * 0.32}
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
        />
      )}
      <g clipPath={`url(#${clipId})`}>
        {shifts.flatMap((dx) =>
          shifts.map((dy) => (
            <g key={`${dx},${dy}`} transform={`translate(${dx} ${dy})`}>
              <polyline
                points={line.map((p) => `${p.x},${p.y}`).join(" ")}
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.7}
                strokeWidth={CELL * 0.72}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx={line[0].x} cy={line[0].y} r={CELL * 0.46} fill="currentColor" />
            </g>
          )),
        )}
      </g>
    </svg>
  );
}

function Boards({
  world,
  round,
  progress,
  onSwipe,
}: {
  world: World;
  round: Settings;
  progress: number;
  onSwipe?: (hand: Hand, dir: Dir) => void;
}) {
  return (
    <div className="mx-auto grid w-full grid-cols-2 gap-3 sm:gap-6" style={{ maxWidth: "min(56rem, 120svh)" }}>
      {HANDS.map((hand) => (
        <Board
          key={hand}
          hand={hand}
          snake={world.snakes[hand]}
          size={round.size}
          walls={round.walls}
          progress={progress}
          onSwipe={onSwipe}
        />
      ))}
    </div>
  );
}

const crashText = (hand: Hand, crash: Crash) =>
  `${NAME[hand]} ${crash === "wall" ? "hit the wall" : "ran into itself"}`;

const kbd = "rounded border border-border px-1.5 font-mono text-xs text-foreground";

export function TwoSnakesGame() {
  const settings = store.useValue();
  const countdownMode = countdownStore.useValue();
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState<Settings>(settings);
  const [view, setView] = useState<World | null>(null);
  const [best, setBest] = useState<{ value: number; isNew: boolean } | null>(null);
  const [count, setCount] = useState(COUNTDOWN_FROM);
  // How far through the current move the snakes are drawn, 0 to 1.
  const [progress, setProgress] = useState(1);
  // Set by start(); nothing reads it before then.
  const world = useRef<World>(null!);
  /** performance.now() of the last move. */
  const movedAt = useRef(0);
  /** How far into the current move (ms) the game was when it paused. */
  const pausedInto = useRef<number | null>(null);

  // 3, 2, 1… then the snakes start moving.
  useEffect(() => {
    if (phase !== "countdown") return;
    const id = setTimeout(() => {
      if (count > 1) setCount(count - 1);
      else setPhase("playing");
    }, countdownMode === "off" ? 0 : STEP_MS[countdownMode]);
    return () => clearTimeout(id);
  }, [phase, count, countdownMode]);

  // One frame loop both moves the snakes and draws them part-way through the
  // current move, so drawing and moving share a clock and the snakes glide
  // without hitching at each square. Moves are due every `ms` from `movedAt`,
  // not from whenever a frame happened to land, so the pace never drifts.
  useEffect(() => {
    if (phase !== "playing") return;
    const ms = TICK_MS[round.speed];
    // Resuming from a pause picks up part-way through the move. A fresh round
    // makes its first move on the very first frame, so the snakes set off
    // gliding the moment the countdown ends instead of standing still a beat.
    movedAt.current = performance.now() - (pausedInto.current ?? ms);
    pausedInto.current = null;
    let raf = 0;
    const frame = (now: number) => {
      const w = world.current;
      // After a long stall (e.g. a frozen tab) carry on rather than catch up.
      if (now - movedAt.current > 3 * ms) movedAt.current = now - ms;
      let moved = false;
      let crashed = false;
      while (!crashed && now - movedAt.current >= ms) {
        movedAt.current += ms;
        w.ticks += 1;
        for (const hand of HANDS) advance(w.snakes[hand], round.size, round.walls);
        moved = true;
        crashed = HANDS.some((h) => w.snakes[h].crash);
      }
      if (crashed) {
        setView(snapshot(w));
        setProgress(1);
        setBest(recordBest(bestKey(round), w.snakes.left.eaten + w.snakes.right.eaten));
        setPhase("done");
        return;
      }
      const t = Math.min(1, Math.max(0, (now - movedAt.current) / ms));
      // Draw now, inside this frame. Left to React's scheduler the update lands
      // in a later task, which Firefox often paints a frame late, so the snakes
      // stutter: one frame stands still, the next jumps twice as far.
      flushSync(() => {
        if (moved) setView(snapshot(w));
        setProgress(t);
      });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      pausedInto.current = Math.min(ms, Math.max(0, performance.now() - movedAt.current));
    };
  }, [phase, round]);

  function start() {
    world.current = newWorld(settings.size);
    // Turns pressed during the countdown are kept, so the first move can be planned.
    setRound(settings);
    setView(snapshot(world.current));
    setBest(null);
    setCount(COUNTDOWN_FROM);
    setProgress(1);
    pausedInto.current = null;
    // The board's own countdown (rather than useCountdown's) so the snakes
    // are on show and turns can be queued while it runs.
    setPhase(countdownMode !== "off" ? "countdown" : "playing");
  }

  function steer(hand: Hand, dir: Dir) {
    if (phase === "playing" || phase === "countdown") steerSnake(world.current.snakes[hand], dir);
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      if (phase === "playing") setPhase("paused");
      else if (phase === "paused") setPhase("playing");
      else setPhase("idle");
    } else if (KEYS[e.code]) {
      steer(...KEYS[e.code]);
    } else return;
    e.preventDefault();
  });

  const onBlur = useEffectEvent(() => {
    if (phase === "playing") setPhase("paused");
  });

  const live = phase === "countdown" || phase === "playing" || phase === "paused";
  useEffect(() => {
    if (!live) return;
    const key = (e: KeyboardEvent) => onKey(e);
    const blur = () => onBlur();
    window.addEventListener("keydown", key);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", blur);
    };
  }, [live]);

  if (phase === "idle") {
    return (
      <SetupCard
        onStart={start}
        countdown
        summary={`${settings.size} × ${settings.size} · ${settings.speed} · ${settings.walls === "wrap" ? "wrap-around" : "solid"} walls`}
        settings={
          <div className="flex flex-col gap-8">
            <div className="grid gap-8 sm:grid-cols-2">
              <Field label="Speed" hint="How often the snakes move a square.">
                <Segmented
                  options={SPEEDS.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))}
                  value={settings.speed}
                  onChange={(speed) => store.save({ ...settings, speed })}
                />
              </Field>
              <Field label="Board size" hint={`${settings.size} × ${settings.size} squares per snake.`}>
                <Stepper
                  label="squares"
                  value={settings.size}
                  range={SIZE_RANGE}
                  onChange={(size) => store.save({ ...settings, size })}
                />
              </Field>
              <Field
                label="Walls"
                hint={
                  settings.walls === "solid"
                    ? "Touching the edge ends the round."
                    : "Leave one edge and come back in on the opposite side."
                }
              >
                <Segmented
                  options={[
                    { value: "solid", label: "Solid" },
                    { value: "wrap", label: "Wrap around" },
                  ]}
                  value={settings.walls}
                  onChange={(walls) => store.save({ ...settings, walls })}
                />
              </Field>
            </div>
            <div className="grid gap-4 rounded-xl bg-background px-4 py-6 text-sm text-muted sm:grid-cols-2">
              <p>
                <strong className="text-hand-left">Red snake</strong> · left hand ·{" "}
                {["W", "A", "S", "D"].map((k) => (
                  <kbd key={k} className={`${kbd} mr-1`}>
                    {k}
                  </kbd>
                ))}
              </p>
              <p>
                <strong className="text-hand-right">Blue snake</strong> · right hand ·{" "}
                {["↑", "←", "↓", "→"].map((k) => (
                  <kbd key={k} className={`${kbd} mr-1`}>
                    {k}
                  </kbd>
                ))}
              </p>
              <p className="sm:col-span-2">
                On a touchscreen, swipe on a board to turn its snake. The round ends as soon as{" "}
                <strong className="text-foreground">either</strong> snake crashes. Esc pauses.
              </p>
            </div>
          </div>
        }
      />
    );
  }

  if (!view) return null;
  const eaten = view.snakes.left.eaten + view.snakes.right.eaten;

  if (phase === "done") {
    const crashes = HANDS.flatMap((h) => {
      const c = view.snakes[h].crash;
      return c ? [crashText(h, c)] : [];
    });
    return (
      <Card>
        <div className="flex flex-col items-center gap-8 py-6 text-center">
          <ResultHeadline
            label="Food eaten"
            value={eaten}
            best={best}
            meta={`${round.size} × ${round.size} · ${round.speed} · ${round.walls} walls`}
          />
          <p className="font-medium">{crashes.join(" · ")}</p>
          <dl className="grid w-full max-w-md grid-cols-3 gap-4">
            <Stat label="Survived" value={`${((view.ticks * TICK_MS[round.speed]) / 1000).toFixed(1)}s`} />
            <Stat label="Red length" value={view.snakes.left.body.length} />
            <Stat label="Blue length" value={view.snakes.right.body.length} />
          </dl>
          <div className="flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={start}>Try again</PrimaryButton>
            <SecondaryButton onClick={() => setPhase("idle")}>Change settings</SecondaryButton>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 whitespace-nowrap text-xs sm:text-sm">
          <span className="font-medium tabular-nums text-hand-left">
            Red · length {view.snakes.left.body.length}
          </span>
          <span className="flex items-center gap-2 sm:gap-3">
            <span className="font-medium tabular-nums">
              {eaten} <span className="text-muted">eaten</span>
            </span>
            <ExitButton onClick={() => setPhase("idle")} />
          </span>
          <span className="text-right font-medium tabular-nums text-hand-right">
            Blue · length {view.snakes.right.body.length}
          </span>
        </div>
        <div className="relative">
          <div className={phase === "playing" ? "" : "opacity-40"}>
            <Boards world={view} round={round} progress={progress} onSwipe={steer} />
          </div>
          {phase === "countdown" && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <CountdownNumber value={count} />
            </div>
          )}
          {phase === "paused" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
              <p className="text-3xl font-bold">Paused</p>
              <div className="flex flex-wrap justify-center gap-3">
                <PrimaryButton onClick={() => setPhase("playing")}>Resume</PrimaryButton>
                <SecondaryButton onClick={() => setPhase("idle")}>Quit</SecondaryButton>
              </div>
            </div>
          )}
        </div>
        <p className="text-center text-xs text-muted">
          Red: W A S D · Blue: ↑ ← ↓ → · or swipe on a board · Esc to pause
        </p>
      </div>
    </Card>
  );
}
