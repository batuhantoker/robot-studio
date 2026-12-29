/** How fast an arm goes along its poses: as fast as its joints and what it holds may, slower round corners, and from rest to rest. */
import { chainFrames } from '../../../chain/kinematics/frames';
import { type Vec3, norm, sub } from '../../../math/linear/vec';
import type { Arm, Leg, Poses } from './types';
import { endOf } from './upright';

/** Where nobody says how fast a joint turns or slides at the most (rad/s, m/s). None whirls round what hangs on it (rad/s), and it takes so long to be that fast (s). */
const TURNS = 2, SLIDES = 0.7, WHIRLS = 2 * Math.PI, RISES = 2 / 7;
/** No part of it goes faster, nor beside people (m/s), and none is pushed harder (m/s²). */
const PARTS = 1.5, BESIDE = 1, PUSH = 4.5;
/** What of the push is there for corners. */
const BENDS = 0.6;
/** Joints that move less don't move (rad, m), and a tool that turns on the spot counts as if it went so far (m). */
const STAYS = 1e-6, LEAST = 1e-3;

type Paced = Pick<Arm, 'chain' | 'tool' | 'fast' | 'cobot'>;

interface Passed {
  /** How many of its poses are behind it after so long, the last of them by how far it is on to the next. */
  passed(t: number): number;
}

/** How fast its joints go at the most (rad/s, m/s), and any part of it (m/s). */
export const mostOf = ({ chain, fast, cobot }: Pick<Paced, 'chain' | 'fast' | 'cobot'>): { joints: number[]; parts: number } =>
  ({ joints: chain.joints.map((j, k) => Math.min(fast?.[k] ?? (j.type === 'hinge' ? TURNS : SLIDES), WHIRLS)), parts: cobot ? BESIDE : PARTS });

/** Where its joints and its tool's working end are. */
const places = (arm: Paced, q: readonly number[]): Vec3[] => [...chainFrames(arm.chain, q).origins, endOf(arm, q).p];

/** `stops` are poses it comes to rest at on the way, by their place in the list; its tool goes no faster than `pace` (m/s). */
export function paced(arm: Paced, poses: Poses, stops: readonly number[] = [], pace?: number): Leg & Passed {
  const n = poses.length, last = n - 1, { joints, parts } = mostOf(arm), most = joints.map((fast) => ({ fast, hard: fast / RISES }));
  if (poses.every((q) => q.every((v, k) => Math.abs(v - poses[0][k]) < STAYS))) return { time: 0, at: () => [...poses[0]], passed: () => last };
  // It has to get going in between.
  if (n === 2) return paced(arm, [poses[0], poses[0].map((v, k) => (v + poses[1][k]) / 2), poses[1]], [], pace);
  const are = poses.map((q) => places(arm, q)), far = (a: number, b: number) => Math.max(...are[a].map((p, j) => norm(sub(are[b][j], p))), 1e-9), rests = new Set([0, last, ...stops]);
  // Poses count one each, or where the tool has its own pace as far as that goes: they may be nearer to each other here than there.
  const steps = poses.slice(1).map((_, i) => (pace ? Math.max(norm(sub(are[i + 1].at(-1)!, are[i].at(-1)!)), LEAST) : 1));
  // The square of how much of that it passes a second, at the most here, and by how much that may change up to the next.
  const caps = poses.map((q, i) => {
    if (rests.has(i)) return 0;
    const [a, b, g, h] = [poses[i - 1], poses[i + 1], steps[i - 1], steps[i]], bend = 2 / ((g + h) * g * h);
    return Math.min((pace ?? Infinity) ** 2, ((g + h) * parts / far(i - 1, i + 1)) ** 2, ...q.flatMap((v, k) => [(most[k].fast / Math.max(Math.abs(b[k] - a[k]) / (g + h), 1e-9)) ** 2, (BENDS * most[k].hard) / Math.max(Math.abs(g * b[k] - (g + h) * v + h * a[k]) * bend, 1e-9)]));
  });
  const gains = poses.slice(1).map((q, i) => 2 * (1 - BENDS / 2) * Math.min(PUSH / far(i, i + 1), ...q.map((v, k) => most[k].hard / Math.max(Math.abs(v - poses[i][k]), 1e-9))) * steps[i] ** 2);
  const fast = [...caps];
  for (let i = 0; i < last; i++) fast[i + 1] = Math.min(fast[i + 1], fast[i] + gains[i]);
  for (let i = last; i > 0; i--) fast[i - 1] = Math.min(fast[i - 1], fast[i] + gains[i - 1]);
  const speeds = fast.map(Math.sqrt), when = [0];
  for (let i = 0; i < last; i++) when.push(when[i] + (2 * steps[i]) / Math.max(speeds[i] + speeds[i + 1], 1e-6));
  /** The pose it has passed last, and what share of the way to the next one. */
  const behind = (t: number): [i: number, u: number] => {
    let lo = 0, hi = last;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (when[mid] <= t) lo = mid; else hi = mid; }
    const dt = Math.max(t - when[lo], 0);
    return [lo, Math.min((speeds[lo] * dt + ((speeds[hi] - speeds[lo]) / (when[hi] - when[lo])) * dt * dt / 2) / steps[lo], 1)];
  };
  return {
    time: when[last], pace,
    at(t) {
      if (t >= when[last]) return [...poses[last]];
      const [i, u] = behind(t);
      return poses[i].map((v, k) => v + u * (poses[i + 1][k] - v));
    },
    passed(t) {
      const [i, u] = t >= when[last] ? [last, 0] : behind(t);
      return i + u;
    },
  };
}
