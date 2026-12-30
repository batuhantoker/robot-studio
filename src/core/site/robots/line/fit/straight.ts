/** The straight ways of an arm with a panel: to its hanger and off that with it, and onto a unit. */
import { matVec } from '../../../../math/linear/mat3';
import type { Transform } from '../../../../math/linear/transform';
import { type Vec3, add, norm, scale, sub } from '../../../../math/linear/vec';
import type { Good } from '../../../goods';
import type { Arm, Poses } from '../../arm/types';
import { type Held, fixedAs } from '../../moves/held';
import type { Planner } from '../../work/planner';
import type { Berth } from '../berth';
import type { Grasp } from './grasps';
import { holdOf, leads, unwound } from './stands';

/** It stops so far before a hanger; lifts a panel so far off its hooks; and is so far before the unit that the panel, as thick as it is, has so much air, or at least so far (m). */
const BEFORE = 0.45, LIFTED = 0.08, AIR = 0.2, LEAST = 0.35;
/** Ways that need more room begin that much further back, and the straight ways are made of such steps (m). */
const FURTHER = 0.3, STEP = 0.03;
/** What is in its hand already is fixed there as it would be by a way to hold it that is no further off than that (m, and as much for the turn). */
const SAME = 5e-3;

export interface There {
  arm: Arm;
  planner: Planner;
  berth: Berth;
  /** What it has in its hand already, which stays as it is held. */
  held?: Held | null;
}

/** From the hanger on back, and up off its hooks and back from there; `corner` is the pose where it has it up. */
export interface Taken { q: number[]; on: Poses; onFurther: Poses; lifts: Poses; liftsFurther: Poses; corner: number }
/** From its place on the unit on back. */
export interface Placed { q: number[]; line: Poses; further: Poses }

const steps = (far: number): number[] => Array.from({ length: Math.round(far / STEP) }, (_, k) => (k + 1) * STEP);

function isAsHeld({ held }: There, { what }: Good, fixed: Transform): boolean {
  const was = held?.good.what === what ? held.fixed : null;
  return !was || (norm(sub(was.p, fixed.p)) < SAME && was.R.every((v, i) => Math.abs(v - fixed.R[i]) < SAME));
}

/** Straight before a hanger and to it, up with the panel and back out; none where it can't, or would be in the way of units. */
export function takes(there: There, at: Transform, grasp: Grasp, q: readonly number[], good: Good): Taken[] {
  const { arm, arm: { grip: { min, max } }, planner, berth } = there, n = matVec(at.R, grasp.n), out = steps(BEFORE + FURTHER).map((d) => scale(n, d)), up = steps(LIFTED).map((d): Vec3 => [0, 0, d]), k = Math.round(BEFORE / STEP) + 1, m = up.length + k;
  const by = unwound(arm, [q], arm.ready), first = q.map((v, j) => v + by[j]), line = leads(arm, at, grasp, out, first), lifts = line.length < k ? [] : leads(arm, at, grasp, [...up, ...out.map((d) => add(d, up.at(-1)!))], first);
  if (line.length < k || lifts.length < m) return [];
  const held = { good, hold: holdOf(arm), fixed: fixedAs(arm, first, at), deep: grasp.deep }, on = line.slice(0, k), off = lifts.slice(0, m);
  const isGood = isAsHeld(there, good, held.fixed) && [on[0], on.at(-1)!].every((p) => berth.isOut(p)) && berth.isOut(off.at(-1)!, held) && planner.isClear(on, { gap: max }) && planner.isClear(off, { held, gap: min });
  return isGood ? [{ q: first, on, onFurther: line.slice(k), lifts: off, liftsFurther: lifts.slice(m), corner: up.length }] : [];
}

/** Straight onto the unit; none where it can't. */
export function puts({ arm, planner, berth }: There, at: Transform, grasp: Grasp, q: readonly number[], good: Good, stop: number): Placed[] {
  const n = matVec(at.R, grasp.n), thick = good.size.reduce((sum, v, j) => sum + v * grasp.n[j] ** 2, 0), far = Math.max(LEAST, thick + AIR), k = Math.round(far / STEP) + 1;
  const line = leads(arm, at, grasp, steps(far + FURTHER).map((d) => scale(n, d)), q), held: Held = { good, hold: holdOf(arm), fixed: fixedAs(arm, q, at), deep: grasp.deep };
  if (line.length < k) return [];
  const poses = line.slice(0, k), isGood = poses.every((p, j) => j % 2 || berth.isBeside(p, stop)) && berth.isBeside(poses.at(-1)!, stop, true, held) && planner.isClear(poses, { held, gap: arm.grip.min });
  return isGood ? [{ q: [...q], line: poses, further: line.slice(k) }] : [];
}
