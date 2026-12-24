/** Robots that touch already may still move, or they could never part, but not into each other. */
import type { Contact } from '../../core/collision/hull';
import type { Touch } from '../robots/session';

/** What a robot touches: itself or the floor without a `robot`. */
export type Touched = Contact & Partial<Touch>;

/** The least air (m) left between two that touch; a robot that takes a step needs the rest. */
const LEAST = 0.0005;
/** Deeper in each other than this (m), they may go any way: the way out can lead further in at first. */
const BURIED = 0.003;
/** More than the same gap differs by when it is measured again (m). */
const NOISE = 1e-9;

/** How close (m) a step may bring two that touch with `dist` between them; any way it likes where that wasn't measured. */
export const closest = (dist = -Infinity): number => (dist > -BURIED ? Math.min(dist, LEAST) - NOISE : -Infinity);

/** Picks what stops a step out of all it would touch, by what touches before it. */
export function stopper(already: Touched[]): (touches: Touched[]) => Touched | null {
  const limits = new Map(already.map((c) => [c.robot, closest(c.dist)]));
  return (touches) => touches.find((c) => (c.dist ?? 0) < (limits.get(c.robot) ?? Infinity)) ?? null;
}
