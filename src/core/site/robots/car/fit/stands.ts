/** How an arm stands to hold a panel that is there, and how it goes straight away from there with its tool turned the same way. */
import { matVec } from '../../../../math/linear/mat3';
import { type Transform, applyTransform, compose, invert } from '../../../../math/linear/transform';
import { type Vec3, add, scale } from '../../../../math/linear/vec';
import { fixed } from '../../arm/fixed';
import type { Arm, Hold, Poses } from '../../arm/types';
import { facing } from '../../arm/upright';
import type { Grasp } from './grasps';

/** A panel is held whichever way it is turned, so none of this counts but how far the jaws are open. */
export const holdOf = ({ grip: { min, max } }: Pick<Arm, 'grip'>): Hold => ({ at: [0, 0, 0], turn: 0, lean: 0, gap: min, open: max });

const WHOLE = 2 * Math.PI;
/** Poses are the same when no joint is further off than that; and one that turns further from one to the next has jumped to another way of standing (rad). */
const SAME = 0.03, JUMP = 0.35;

/** Whole turns of each joint that bring it as near as its stops let it to how it is in `to`, all along these poses. */
export function unwound({ chain: { joints } }: Pick<Arm, 'chain'>, poses: Poses, to: readonly number[]): number[] {
  return joints.map(({ type, continuous, limits: [lo, hi] }, k) => {
    const near = type === 'hinge' ? Math.round((to[k] - poses[0][k]) / WHOLE) : 0, fits = (n: number) => continuous || poses.every((q) => q[k] + n * WHOLE >= lo && q[k] + n * WHOLE <= hi);
    return WHOLE * ([near, near - Math.sign(near)].find(fits) ?? 0);
  });
}

const like = (a: readonly number[], b: readonly number[]): boolean => a.every((v, k) => Math.abs(Math.sin((v - b[k]) / 2)) < SAME / 2);

/** Where the tool goes in the arm's own frame: its working end `by` so much off the place, on the stage. */
function aim(arm: Arm, at: Transform, { p, n, side }: Grasp, by: Vec3, from: readonly number[]): number[] | null {
  const to = compose(invert(arm.base), at), back = invert(arm.base).R;
  return fixed(arm, add(applyTransform(to, p), matVec(back, by)), scale(matVec(to.R, n), -1), matVec(to.R, side), from);
}

/** All the ways it can stand to hold it like that, from every way it usually stands and with its wrist the other way round. */
export function standsAt(arm: Arm, at: Transform, grasp: Grasp): number[][] {
  const { ready, others = [], chain: { joints } } = arm, own = applyTransform(compose(invert(arm.base), at), grasp.p), last = joints.length - 1, found: number[][] = [];
  const adds = (q: number[] | null) => { if (q && !found.some((f) => like(f, q))) found.push(q); return q; };
  for (const seed of [ready, ...others]) {
    const q = adds(aim(arm, at, grasp, [0, 0, 0], facing(arm, seed, own)));
    if (!q || last < 5) continue;
    const by = (k: number) => (q[k] > 0 ? -Math.PI : Math.PI);
    adds(aim(arm, at, grasp, [0, 0, 0], q.map((v, k) => (k === last - 1 ? -v : k === last || k === last - 2 ? v + by(k) : v))));
  }
  return found;
}

/** From how it stands there on, off by each of these on the stage, as far as it gets. */
export function leads(arm: Arm, at: Transform, grasp: Grasp, off: readonly Vec3[], from: readonly number[]): number[][] {
  const poses: number[][] = [[...from]];
  for (const by of off) {
    const last = poses.at(-1)!, q = aim(arm, at, grasp, by, last);
    if (!q || q.some((v, k) => Math.abs(v - last[k]) > JUMP)) break;
    poses.push(q);
  }
  return poses;
}
