/** How fast an arm goes along its poses: as fast as its joints and what it holds may, slower round corners, and from rest to rest. */
import { norm, sub } from '../../../math/linear/vec';
import type { Arm, Leg, Poses } from './types';
import { endOf } from './upright';

/** At the most: a joint that turns or slides, by how fast (rad/s, m/s) and how hard (per second again), and its tool (m/s). */
const TURNS = { fast: 2, hard: 7 }, SLIDES = { fast: 0.7, hard: 2.5 }, TOOL = { fast: 1.5, hard: 4.5 };
/** What of the push is there for corners. */
const BENDS = 0.6;
/** Joints that move less don't move (rad, m). */
const STAYS = 1e-6;

/** `stops` are poses it comes to rest at on the way, by their place in the list. */
export function paced(arm: Pick<Arm, 'chain' | 'tool'>, poses: Poses, stops: readonly number[] = []): Leg {
  const n = poses.length, last = n - 1, most = arm.chain.joints.map((j) => (j.type === 'hinge' ? TURNS : SLIDES));
  if (poses.every((q) => q.every((v, k) => Math.abs(v - poses[0][k]) < STAYS))) return { time: 0, at: () => [...poses[0]] };
  // It has to get going in between.
  if (n === 2) return paced(arm, [poses[0], poses[0].map((v, k) => (v + poses[1][k]) / 2), poses[1]]);
  const ends = poses.map((q) => endOf(arm, q).p), rests = new Set([0, last, ...stops]);
  // The square of how many poses a second it passes, at the most here, and by how much that may change up to the next.
  const caps = poses.map((q, i) => {
    if (rests.has(i)) return 0;
    const [a, b] = [poses[i - 1], poses[i + 1]], far = norm(sub(ends[i + 1], ends[i - 1])) / 2;
    return Math.min((TOOL.fast / Math.max(far, 1e-9)) ** 2, ...q.flatMap((v, k) => [(most[k].fast / Math.max(Math.abs(b[k] - a[k]) / 2, 1e-9)) ** 2, (BENDS * most[k].hard) / Math.max(Math.abs(b[k] - 2 * v + a[k]), 1e-9)]));
  });
  const gains = poses.slice(1).map((q, i) => 2 * (1 - BENDS / 2) * Math.min(TOOL.hard / Math.max(norm(sub(ends[i + 1], ends[i])), 1e-9), ...q.map((v, k) => most[k].hard / Math.max(Math.abs(v - poses[i][k]), 1e-9))));
  const fast = [...caps];
  for (let i = 0; i < last; i++) fast[i + 1] = Math.min(fast[i + 1], fast[i] + gains[i]);
  for (let i = last; i > 0; i--) fast[i - 1] = Math.min(fast[i - 1], fast[i] + gains[i - 1]);
  const speeds = fast.map(Math.sqrt), when = [0];
  for (let i = 0; i < last; i++) when.push(when[i] + 2 / Math.max(speeds[i] + speeds[i + 1], 1e-6));
  return {
    time: when[last],
    at(t) {
      if (t >= when[last]) return [...poses[last]];
      let lo = 0, hi = last;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (when[mid] <= t) lo = mid; else hi = mid; }
      const dt = Math.max(t - when[lo], 0), u = Math.min(speeds[lo] * dt + ((speeds[hi] - speeds[lo]) / (when[hi] - when[lo])) * dt * dt / 2, 1);
      return poses[lo].map((v, k) => v + u * (poses[hi][k] - v));
    },
  };
}
