/** Pose changes that stop where the robot would touch itself, the floor or another robot. */
import { enforceLimits } from '../../core/chain/limbs/limits';
import { type Contact, contactText } from '../../core/collision/hull';
import { guardMove, probeSteps } from '../../core/collision/move';
import { freeSample } from '../../core/collision/sample';
import type { RobotSession, Touch } from '../robots/session';

export interface Jog {
  q: number[];
  /** What the move ran into, for the UI; null when it got there. */
  contact: string | null;
}

/** What the robot touches: itself or the floor without a `robot`, and each of the others. */
const touches = ({ collision, neighbours }: RobotSession, q: number[]): (Contact & Partial<Touch>)[] => {
  const own = collision?.hit(q);
  return [...(own ? [own] : []), ...(neighbours?.(q) ?? [])];
};

export function jog(s: RobotSession, from: number[], to: number[]): Jog {
  if (!s.collision && !s.neighbours) return { q: to, contact: null };
  const start = enforceLimits(s.joints, from);
  // A robot that touches already must be able to get out, but not into something else.
  const already = new Set(touches(s, start).map((c) => c.robot));
  const g = guardMove((q) => touches(s, q).find((c) => !already.has(c.robot)) ?? null, start, to, probeSteps(s.joints.map((j) => j.type)));
  return { q: g.q, contact: g.contact && contactText(g.contact) };
}

/** A random pose clear of contact; if none turns up, as far as the robot gets towards the last draw. */
export function randomFree(s: RobotSession, from: number[], sample: () => number[]): Jog {
  const q = freeSample((x) => touches(s, x)[0] ?? null, sample);
  return q ? { q, contact: null } : jog(s, from, sample());
}

/** Cut a replayed path (IK iterates) at its first contact. */
export function guardPath(s: RobotSession, from: number[], path: number[][]): { path: number[][]; contact: string | null } {
  const out: number[][] = [];
  let at = from;
  for (const q of path) {
    const step = jog(s, at, q);
    out.push(step.q);
    if (step.contact) return { path: out, contact: step.contact };
    at = step.q;
  }
  return { path: out, contact: null };
}
