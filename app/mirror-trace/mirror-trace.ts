/**
 * Mirror tracing (Starch, 1910): go round a star when the controls are
 * mirrored. Brenda Milner (1962) found that H.M., who could form no new
 * memories of events, got better at it day after day without remembering
 * ever having done it: skills are learned by a memory system of their own.
 */

export const MIRRORS = ["leftright", "updown", "both", "swap"] as const;
export type Mirror = (typeof MIRRORS)[number];

export const WIDTH_CHOICES = ["wide", "normal", "narrow"] as const;
export type Width = (typeof WIDTH_CHOICES)[number];
/** How far from the line you can stray, in board units (the board is 100 across). */
export const HALF_WIDTHS: Record<Width, number> = { wide: 5, normal: 4, narrow: 3 };

export type Point = { x: number; y: number };

/** Turns a movement of your hand into the dot's movement. */
export function mirrored(mirror: Mirror, dx: number, dy: number): [number, number] {
  switch (mirror) {
    case "leftright":
      return [-dx, dy];
    case "updown":
      return [dx, -dy];
    case "both":
      return [-dx, -dy];
    case "swap":
      return [dy, dx];
  }
}

/** A five-pointed star, starting at the top point and going clockwise. */
export const STAR: Point[] = Array.from({ length: 10 }, (_, k) => {
  const angle = ((-90 + k * 36) * Math.PI) / 180;
  const radius = k % 2 ? 17 : 40;
  return { x: 50 + radius * Math.cos(angle), y: 54 + radius * Math.sin(angle) };
});

const SEGMENTS = STAR.map((a, i) => {
  const b = STAR[(i + 1) % STAR.length];
  return { a, b, length: Math.hypot(b.x - a.x, b.y - a.y) };
});
const STARTS = SEGMENTS.reduce<number[]>((acc, seg, i) => [...acc, i ? acc[i - 1] + SEGMENTS[i - 1].length : 0], []);
/** Once round the star. */
export const LENGTH = SEGMENTS.reduce((s, seg) => s + seg.length, 0);

/** The nearest point on the star: how far along it is (0 to LENGTH) and how far away. */
export function nearest(p: Point) {
  let best = { along: 0, distance: Infinity };
  SEGMENTS.forEach(({ a, b, length }, i) => {
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length * length)));
    const distance = Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y);
    if (distance < best.distance) best = { along: STARTS[i] + t * length, distance };
  });
  return best;
}

/** The point `along` the star from the start, going clockwise. */
export function pointAt(along: number): Point {
  const s = ((along % LENGTH) + LENGTH) % LENGTH;
  let i = SEGMENTS.length - 1;
  while (i > 0 && STARTS[i] > s) i--;
  const { a, b, length } = SEGMENTS[i];
  const t = Math.min(1, (s - STARTS[i]) / length);
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
}

/** The star's outline from `from` to `to` along it, for drawing what's been traced. */
export function arc(from: number, to: number): Point[] {
  const points = [pointAt(from)];
  for (let k = 0; k < STAR.length * 2; k++) {
    const corner = STARTS[k % STAR.length] + Math.floor(k / STAR.length) * LENGTH;
    if (corner > from && corner < to) points.push(STAR[k % STAR.length]);
  }
  points.push(pointAt(to));
  return points;
}

/**
 * How much of the star has been traced from the start, clockwise and
 * anticlockwise; you can go either way, or both.
 */
export type Progress = { clockwise: number; anticlockwise: number };
export const NO_PROGRESS: Progress = { clockwise: 0, anticlockwise: 0 };

// The dot has to move along the star, not jump onto a far part of it.
const REACH = 6;

/** Progress after the dot, on the band, reaches the point `along` the star. */
export function advance(progress: Progress, along: number): Progress {
  const back = (LENGTH - along) % LENGTH;
  return {
    clockwise:
      along >= progress.clockwise - REACH && along <= progress.clockwise + REACH
        ? Math.max(progress.clockwise, along)
        : progress.clockwise,
    anticlockwise:
      back >= progress.anticlockwise - REACH && back <= progress.anticlockwise + REACH
        ? Math.max(progress.anticlockwise, back)
        : progress.anticlockwise,
  };
}

/** Round the whole star, give or take the last unit. */
export const isComplete = (p: Progress) => p.clockwise + p.anticlockwise >= LENGTH - 1;

/** One trip round the star. Times are performance.now() readings. */
export type TraceState = {
  dot: Point;
  progress: Progress;
  onPath: boolean;
  /** Times the dot has left the path. */
  slips: number;
  startedAt: number | null;
  endedAt: number | null;
};

export const startTrace = (): TraceState => ({
  dot: STAR[0],
  progress: NO_PROGRESS,
  onPath: true,
  slips: 0,
  startedAt: null,
  endedAt: null,
});

const clamp = (v: number) => Math.max(0, Math.min(100, v));

/**
 * Moves the dot by (dx, dy), already mirrored, in steps small enough that it
 * can't hop over the path. The clock starts with the first move.
 */
export function moveDot(state: TraceState, dx: number, dy: number, at: number, halfWidth: number): TraceState {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  let s = state;
  for (let k = 0; k < steps && s.endedAt === null; k++) {
    const dot = { x: clamp(s.dot.x + dx / steps), y: clamp(s.dot.y + dy / steps) };
    const startedAt = s.startedAt ?? at;
    const { along, distance } = nearest(dot);
    if (distance > halfWidth) {
      s = { ...s, dot, startedAt, onPath: false, slips: s.slips + (s.onPath ? 1 : 0) };
      continue;
    }
    const progress = advance(s.progress, along);
    s = { ...s, dot, startedAt, onPath: true, progress, endedAt: isComplete(progress) ? at : null };
  }
  return s;
}
