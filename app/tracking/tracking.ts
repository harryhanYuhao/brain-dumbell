import type { Rng } from "../lib/random";

/**
 * Multiple object tracking (Pylyshyn & Storm, 1988): a few dots are marked,
 * then every dot moves and the marked ones must be kept track of by attention
 * alone. Dots wander, bounce off the walls and off each other, and all move at
 * one speed, which is what the levels turn up.
 */

/** The field is 100 units wide and FIELD_H tall. */
export const FIELD_H = 70;
export const DOT_R = 2.8;
// Dots bounce apart before they touch, so two never merge into one blob.
const CLEARANCE = 1.2;
/** How fast headings wander, in radians per √second. */
const WANDER = 1.3;

export type Dot = { x: number; y: number; vx: number; vy: number };

/** Field units per second at `level`; each level is 15% faster. */
export const speedFor = (level: number) => 9 * 1.15 ** (level - 1);

/** Dots for a round: `targets` to follow and `targets + 4` more to ignore. */
export const dotCountFor = (targets: number) => targets * 2 + 4;

/** `count` dots spread over the field, heading in random directions. */
export function spawn(count: number, speed: number, rng: Rng = Math.random): Dot[] {
  const heading = () => {
    const angle = rng() * Math.PI * 2;
    return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
  };
  let spacing = DOT_R * 5;
  for (let attempt = 0; attempt < 30; attempt++, spacing *= 0.9) {
    const dots: Dot[] = [];
    for (let tries = 0; dots.length < count && tries < 3000; tries++) {
      const x = DOT_R + rng() * (100 - 2 * DOT_R);
      const y = DOT_R + rng() * (FIELD_H - 2 * DOT_R);
      if (dots.some((d) => Math.hypot(d.x - x, d.y - y) < spacing)) continue;
      dots.push({ x, y, ...heading() });
    }
    if (dots.length === count) return dots;
  }
  // Only reachable with a broken random source: fall back to a grid.
  const cols = Math.ceil(Math.sqrt((count * 100) / FIELD_H));
  const rows = Math.ceil(count / cols);
  return Array.from({ length: count }, (_, i) => ({
    x: ((i % cols) + 0.5) * (100 / cols),
    y: (Math.floor(i / cols) + 0.5) * (FIELD_H / rows),
    ...heading(),
  }));
}

function bounceWalls(d: Dot) {
  if (d.x < DOT_R) {
    d.x = DOT_R;
    d.vx = Math.abs(d.vx);
  } else if (d.x > 100 - DOT_R) {
    d.x = 100 - DOT_R;
    d.vx = -Math.abs(d.vx);
  }
  if (d.y < DOT_R) {
    d.y = DOT_R;
    d.vy = Math.abs(d.vy);
  } else if (d.y > FIELD_H - DOT_R) {
    d.y = FIELD_H - DOT_R;
    d.vy = -Math.abs(d.vy);
  }
}

function bounceEachOther(a: Dot, b: Dot) {
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  let dist = Math.hypot(dx, dy);
  const min = DOT_R * 2 + CLEARANCE;
  if (dist >= min) return;
  if (dist === 0) {
    dx = 1;
    dy = 0;
    dist = 1;
  }
  const nx = dx / dist;
  const ny = dy / dist;
  // Push them apart, then swap their speeds along the line between them
  // (an elastic bounce between equal masses) if they're still closing.
  const push = (min - dist) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const an = a.vx * nx + a.vy * ny;
  const bn = b.vx * nx + b.vy * ny;
  if (an - bn <= 0) return;
  a.vx += (bn - an) * nx;
  a.vy += (bn - an) * ny;
  b.vx += (an - bn) * nx;
  b.vy += (an - bn) * ny;
}

/** Moves every dot on by `dt` seconds, in place. */
export function step(dots: Dot[], dt: number, speed: number, rng: Rng = Math.random) {
  // Small enough steps that no dot jumps through another.
  const steps = Math.max(1, Math.ceil((speed * dt) / (DOT_R * 0.5)));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    for (const d of dots) {
      // A random walk on the heading (uniform, with the variance of WANDER²·h).
      const angle = Math.atan2(d.vy, d.vx) + (rng() - 0.5) * 2 * WANDER * Math.sqrt(3 * h);
      d.vx = Math.cos(angle) * speed;
      d.vy = Math.sin(angle) * speed;
      d.x += d.vx * h;
      d.y += d.vy * h;
    }
    for (let i = 0; i < dots.length; i++) {
      for (let j = i + 1; j < dots.length; j++) bounceEachOther(dots[i], dots[j]);
    }
    dots.forEach(bounceWalls);
  }
}

/** How many picks were targets, and whether every target was picked. */
export function scorePicks(targets: ReadonlySet<number>, picks: ReadonlySet<number>) {
  const hits = [...picks].filter((p) => targets.has(p)).length;
  return { hits, correct: hits === targets.size && picks.size === targets.size };
}
