/** Playback halts just before a contact, like a controller's protective stop: for every robot on the stage at once. */
import { probeSteps } from '../../core/collision/move';
import type { Touch } from '../robots/session';
import type { Stop } from '../state/types';
import type { Placed, StageCheck } from './stage';
import { closest } from './touched';

/** What touches, by who: a robot's key for itself or the floor, `a|b` for two robots, `dist` apart (m). A simulation `passes`: nothing can hold it back. */
export type Touches = ReadonlyMap<string, Stop & { dist?: number; passes?: true }>;

export interface Advance {
  /** How much of the step was made, 0 to 1. */
  u: number;
  /** What stopped it; null when it went through. */
  stop: Stop | null;
  /** What touches at `u`. */
  touches: Touches;
}

const REFINE = 8;

/**
 * Go up to `to` of a step, and stop before anything touches that didn't in `known`. What touches already may
 * go on, or it could never come apart, but two robots not into each other; once they part, it counts again.
 */
export function advance(touches: (u: number) => Touches, known: Touches, steps: number, to = 1): Advance {
  const limit = (id: string) => (known.has(id) ? closest(known.get(id)!.dist) : Infinity);
  const fresh = (now: Touches) => [...now].find(([id, t]) => !t.passes && (t.dist ?? 0) < limit(id))?.[1] ?? null;
  let free = 0;
  for (let i = 1; i <= steps; i++) {
    const u = (to * i) / steps, now = touches(u);
    let stop = fresh(now);
    if (!stop) {
      [free, known] = [u, now];
      continue;
    }
    for (let k = 0, hi = u; k < REFINE; k++) {
      const mid = (free + hi) / 2, at = touches(mid), hit = fresh(at);
      if (hit) [hi, stop] = [mid, hit];
      else [free, known] = [mid, at];
    }
    return { u: free, stop, touches: free ? known : touches(0) };
  }
  return { u: to, stop: null, touches: known };
}

/** Seconds, and checks in a frame, between two looks at robots on the move. */
const LOOK = 0.02, MOST_LOOKS = 24;

/** Enough looks that thin parts can't pass through each other in between. */
function looks(from: Placed[], to: Placed[], dt: number): number {
  if (to.length < 2) return 1;
  const turns = to.flatMap((r, i) => {
    const steps = probeSteps(r.session.joints.map((j) => j.type));
    return r.q.map((v, k) => Math.abs(v - from[i].q[k]) / steps[k]);
  });
  return Math.min(MOST_LOOKS, Math.max(1, Math.ceil(Math.max(dt / LOOK, ...turns))));
}

const near = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

const unmoved = (a: Placed[], b: Placed[]) => a.length === b.length && a.every((r) => {
  const was = b.find((x) => x.key === r.key);
  return was?.session === r.session && near(r.q, was.q) && near(r.at.p.slice(0, 2), was.at.p.slice(0, 2)) && near(r.at.R, was.at.R) && near(r.jaws ?? [], was.jaws ?? []);
});

/** A robot on its feet is settled after its pose is drawn, so its height follows a frame later. */
const level = (a: Placed[], b: Placed[]) => near(a.map((r) => r.at.p[2]), b.map((r) => r.at.p[2]));

export interface Halt {
  /** How much of the frame's step the stage may make. */
  u: number;
  stop: Stop | null;
  /** Robots that touch each other where that leaves them. */
  touching: string | null;
  /** Everyone stands where the last frame left them. */
  still: boolean;
}

/**
 * `stage(u)` is every robot at a fraction of this frame's step of `dt` seconds. `run` names what plays, so that a
 * path that starts in contact with itself may leave it; null while paused. `meets` is what one touches of the stage's things.
 */
export function stageGuard(check: StageCheck, name: (key: string) => string, meets: (robot: Placed) => Touch[] = () => []) {
  let pairs: Touches = new Map(), own: Touches = new Map();
  let last: Placed[] = [], running: string | null = null;

  const meetings = (stage: Placed[]): Touches => {
    const simulated = new Set(stage.filter((r) => r.simulated).map((r) => r.key));
    return new Map(check.meetings(stage).map(({ a, b, contact, dist }) =>
      [[a, b].sort().join('|'), { robots: [a, b], contact, dist, ...(simulated.has(a) || simulated.has(b) ? { passes: true } : {}) }]));
  };
  const alone = (stage: Placed[]): Touches => new Map(stage.flatMap((robot): [string, Stop][] => {
    const { key, q, running, simulated, session } = robot, contact = running ? session.collision?.hit(q) : null;
    const things = running || simulated ? meets(robot) : [];
    return [...(contact ? [[key, { robots: [key], contact }] as [string, Stop]] : []),
      ...things.map(({ a, b, robot: thing }): [string, Stop] => [`${key}|${thing}`, { robots: [key], contact: { a, b }, thing }])];
  }));
  const touching = () => [...pairs.keys()].map((id) => id.split('|').map(name).join(' ↔ ')).join(', ') || null;

  return (stage: (u: number) => Placed[], dt: number, run: string | null): Halt => {
    const from = stage(0);
    if (run !== null && run !== running) own = alone(from);
    running = run;
    const to = run === null ? from : stage(1), still = unmoved(to, last);
    if (run === null || (still && !to.some((r) => r.running))) {
      if (!still || !level(to, last)) pairs = meetings(to);
      last = to;
      return { u: 1, stop: null, touching: touching(), still };
    }
    const met = advance((u) => meetings(stage(u)), pairs, looks(from, to, dt));
    const step = advance((u) => alone(stage(u)), own, 1, met.u);
    const { u } = step;
    last = stage(u);
    own = step.touches;
    pairs = u < met.u ? meetings(last) : met.touches;
    const stop = step.stop ?? met.stop;
    return { u, stop: stop && { robots: stop.robots, contact: stop.contact, ...(stop.thing && { thing: stop.thing }) }, touching: touching(), still: false };
  };
}
