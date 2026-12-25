/**
 * The clock of the stage: while it is built, robots, things and people run on it alike, at the pace picked.
 * In every other mode robots have their own play and pause, and the stage runs beside them in real time.
 */
import { probeSteps } from '../../../core/collision/move';
import type { Placed, StageCheck } from '../../collision/stage';
import { closest } from '../../collision/touched';
import { bodyFor } from '../../robots/body';
import type { RobotSession } from '../../robots/session';
import type { StudioState } from '../../state/types';

/** Seconds one frame may count for: a tab left in the background goes on from where it was. */
export const MAX_STEP = 0.25;

/** Whether robots run. */
export const runs = (s: StudioState): boolean => (s.mode === 'stage' ? s.surroundings.motion : s.playing);

/** Seconds of their clock that robots are to make in `step` seconds. */
export const paced = (s: StudioState, step: number): number => (!runs(s) ? 0 : s.mode === 'stage' ? step * s.sitePace : step);

/** Seconds that things and people make in a frame of `wall` seconds, in which robots made `made`: also in the one that ends in a stop. */
export const stageTime = (s: StudioState, wall: number, made: number): number =>
  (s.mode === 'stage' ? made : s.surroundings.motion ? Math.min(wall, MAX_STEP) : 0);

/** What changes when robots have to stop: while the stage is built, all of it stops with them. */
export const halted = (s: StudioState): Partial<StudioState> =>
  ({ playing: false, ...(s.mode === 'stage' ? { surroundings: { ...s.surroundings, motion: false } } : {}) });

/** Seconds from one look at robots on their way to the next, the most looks in between, and the milliseconds a frame has for looking. */
const LOOK = 0.02, MOST = 5, BUDGET = 3;

const known = new WeakMap<RobotSession, number[]>();

/** How far each joint may go between two looks: any way for wheels and rotors, which turn in their place. */
function stepsOf(s: RobotSession): number[] {
  const steps = known.get(s) ?? probeSteps(s.joints.map((j) => j.type));
  if (known.has(s)) return steps;
  const parts = s.limbs.length > 1 ? bodyFor(s).partOf : [];
  s.limbs.forEach(({ index }, i) => {
    if (parts[i]?.kind === 'wheel' || (s.category === 'aerial' && index.length === 1)) for (const k of index) steps[k] = Infinity;
  });
  known.set(s, steps);
  return steps;
}

/** Looks it takes from one pose to the next. A path that starts over is at its end and then at its start, with nothing in between. */
const looks = (from: Placed[], to: Placed[]): number =>
  Math.ceil(Math.min(MOST, Math.max(1, ...to.flatMap(({ q, session }, i) => stepsOf(session).map((step, k) => Math.abs(q[k] - from[i].q[k]) / step)))));

/**
 * How much of a frame of `dt` seconds may be played, 0 to 1: up to where two robots come to touch, or as far as there
 * was time to look. Two that touch already may part, but not go into each other, as in `advance`.
 */
export function ahead(check: Pick<StageCheck, 'meetings'>, stage: (u: number) => Placed[], dt: number): number {
  if (dt <= LOOK) return 1;
  let from = stage(0);
  if (from.length < 2) return 1;
  const meet = (at: Placed[]) => new Map(check.meetings(at).map(({ a, b, dist }) => [`${a}|${b}`, dist]));
  const until = performance.now() + BUDGET, steps = Math.ceil(dt / LOOK);
  let known = meet(from);
  for (let i = 0; i < steps; i++) {
    const to = stage((i + 1) / steps), n = looks(from, to);
    for (let k = 1; k <= n; k++) {
      const u = (i + k / n) / steps, now = meet(k < n ? stage(u) : to);
      if ([...now].some(([pair, dist]) => dist < (known.has(pair) ? closest(known.get(pair)) : Infinity))) return u;
      known = now;
    }
    if (performance.now() > until) return (i + 1) / steps;
    from = to;
  }
  return 1;
}
