/** What a truck knows of a leg of its way: how it stands at each point of it, and how fast it can go there. */
import { turned } from '../../frames';
import type { Floor, Point } from '../../people/ways/floor';
import { trackOf } from '../../people/ways/track';
import type { Spot } from '../../types';

export interface Leg {
  /** On the stage, its points evenly apart. */
  line: Point[];
  /** Whether it goes with its forks first. */
  forks: boolean;
}

/** How fast it comes round, in a bend and on the spot (rad/s), and how fast it slows down (m/s²). */
export const TURN = 0.95, SLOWS = 0.8;

export interface Run {
  /** Between its points and altogether (m). */
  pace: number;
  long: number;
  /** At each point: the way it stands there, going on past π, and the fastest it may be (m/s). */
  yaw: Float64Array;
  top: Float64Array;
}

const kept = new WeakMap<readonly Point[], Run & { floor: Floor }>();
const toward = ([x, y]: Point, [u, v]: Point): number => Math.atan2(v - y, u - x);

/** A line doesn't change once it is driven along, so this is worked out once for each, and again for another floor. */
export function runOf({ line, forks }: Leg, floor: Floor): Run {
  const was = kept.get(line);
  if (was?.floor === floor) return was;
  const { pace, long, fast } = trackOf(line, floor), n = line.length, steps = Array.from({ length: Math.max(n - 1, 1) }, (_, i) => toward(line[i], line[Math.min(i + 1, n - 1)]));
  const yaw = new Float64Array(n), top = Float64Array.from(fast), bends = steps.slice(1).map((s, i) => turned(s - steps[i])), last = bends.length;
  // At its ends the bend goes on as it is beside them, so that an arc begins and ends the way an arc does.
  yaw[0] = steps[0] - (bends[0] ?? 0) / 2 + (forks ? 0 : Math.PI);
  for (let i = 1; i < n; i++) yaw[i] = yaw[i - 1] + (last ? ((bends[i - 2] ?? bends[0]) + (bends[i - 1] ?? bends[last - 1])) / 2 : 0);
  for (let i = 0; i < n; i++) {
    // Between two points it comes round evenly, so the sharper of the two sides counts.
    const by = Math.max(i ? Math.abs(yaw[i] - yaw[i - 1]) : 0, i < n - 1 ? Math.abs(yaw[i + 1] - yaw[i]) : 0);
    if (by > 1e-6) top[i] = Math.min(top[i], (TURN * pace) / by);
  }
  for (let i = n - 2; i >= 0; i--) top[i] = Math.min(top[i], Math.sqrt(top[i + 1] ** 2 + 2 * SLOWS * pace));
  const run = { pace, long, yaw, top, floor };
  kept.set(line, run);
  return run;
}

const between = ({ pace }: Run, all: Float64Array, s: number): [number, number, number] => {
  const u = Math.min(Math.max(pace ? s / pace : 0, 0), all.length - 1), i = Math.min(Math.floor(u), Math.max(all.length - 2, 0));
  return [i, Math.min(i + 1, all.length - 1), u - i];
};

/** Where it is `s` metres along a leg. */
export function spotOn({ line }: Leg, run: Run, s: number): Spot {
  const [i, j, t] = between(run, run.yaw, s), [x, y] = line[i], [u, v] = line[j];
  return { x: x + (u - x) * t, y: y + (v - y) * t, yaw: run.yaw[i] + (run.yaw[j] - run.yaw[i]) * t };
}

export function topAt(run: Run, s: number): number {
  const [i, j] = between(run, run.top, s);
  return Math.min(run.top[i], run.top[j]);
}
