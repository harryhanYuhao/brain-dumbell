/**
 * An adaptive staircase over difficulty levels 0 (easiest) to `max`
 * (hardest): `down` right answers in a row step one level harder and any wrong
 * answer steps one level easier, so it settles where you are right about
 * 71% (down = 2) or 79% (down = 3) of the time. Until the first mistake every
 * right answer steps harder, so a run gets out of the easy end quickly.
 */
export type Staircase = {
  level: number;
  /** Right answers in a row at the current level. */
  streak: number;
  /** Whether a mistake has been made yet. */
  slipped: boolean;
  /** Last direction moved: 1 harder, -1 easier, 0 not yet. */
  direction: -1 | 0 | 1;
  /** The level at each change of direction. */
  reversals: number[];
};

export const startStaircase = (level = 0): Staircase => ({
  level,
  streak: 0,
  slipped: false,
  direction: 0,
  reversals: [],
});

export function stepStaircase(s: Staircase, correct: boolean, max: number, down = 2): Staircase {
  let { level, streak, direction } = s;
  let move: -1 | 0 | 1 = 0;
  if (correct) {
    streak += 1;
    if (!s.slipped || streak >= down) {
      move = 1;
      streak = 0;
    }
  } else {
    move = -1;
    streak = 0;
  }
  const next = Math.min(max, Math.max(0, level + move));
  const reversals = [...s.reversals];
  if (move !== 0 && next !== level) {
    if (direction !== 0 && move !== direction) reversals.push(level);
    direction = move;
    level = next;
  }
  return { level, streak, slipped: s.slipped || !correct, direction, reversals };
}
