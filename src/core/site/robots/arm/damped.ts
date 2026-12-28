/** One damped step of an arm's joints towards closing what is still off, however it is measured. */
import { solveN } from '../../../math/decompose/solve-n';
import type { Arm } from './types';

/** Metres one radian counts for, and the longest step (rad). */
export const RADIAN = 0.3, LONGEST = 0.4;
/** Near enough (m), and what keeps a step finite where an arm is stretched out. */
export const NEAR = 3e-5;
const DAMP = 1e-7;

export const square = (e: readonly number[]): number => e.reduce((s, v) => s + v * v, 0);

/** `J` is by how much each joint closes each of `e`. A joint that would push into its stop stays, and the others do the work; those that are left over follow `spare`. */
export function step({ chain: { joints } }: Pick<Arm, 'chain'>, q: readonly number[], J: readonly number[][], e: readonly number[], spare?: readonly number[]): number[] {
  const damp = square(e) + DAMP, free = q.map(() => true), rest = spare ? e.map((v, r) => v - J[r].reduce((s, x, k) => s + x * spare[k], 0)) : [...e];
  for (;;) {
    const A = J.map((a, i) => J.map((b, j) => a.reduce((s, v, k) => (free[k] ? s + v * b[k] : s), i === j ? damp : 0))), y = solveN(A, rest);
    const dq = q.map((_, k) => (free[k] ? J.reduce((s, row, r) => s + row[k] * y[r], spare ? spare[k] : 0) : 0));
    const stuck = dq.findIndex((v, k) => free[k] && !joints[k].continuous && ((v > 0 && q[k] >= joints[k].limits[1] - 1e-9) || (v < 0 && q[k] <= joints[k].limits[0] + 1e-9)));
    if (stuck < 0) return dq;
    free[stuck] = false;
  }
}

/** The joints that much further, none past its stops, and none by more than the longest step. */
export function moved({ chain: { joints } }: Pick<Arm, 'chain'>, q: readonly number[], dq: readonly number[]): number[] {
  const by = Math.min(1, LONGEST / Math.max(Math.hypot(...dq), 1e-12));
  return q.map((v, j) => { const [lo, hi] = joints[j].limits, to = v + by * dq[j]; return joints[j].continuous ? to : Math.min(Math.max(to, lo), hi); });
}
