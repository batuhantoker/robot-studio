/** The pose an arm stands on a deck with: its model's own home where that will do, else a compact one, found by a cost. */
import { compose, invert } from '@/core/math/linear/transform';
import { dot } from '@/core/math/linear/vec';
import { rng, uniform } from '@/core/math/random/rng';
import { type Arm, flangeAt, jointsAt, touchesAt } from './arm';
import { type Stand, lowestSwinging } from './foot';

/** A flange farther out than this share of the reach is awkward to drive with. */
const FAR = 0.605;
/** What swings stays this far above the deck (m). */
const CLEAR = 0.02;

/** Why an arm shouldn't stand on a deck like this, or null. */
export function trouble(arm: Arm, foot: Stand, reach: number, q: number[]): string | null {
  const { p, R } = compose(invert(foot.frame), flangeAt(arm, q)), out = Math.hypot(p[0], p[1]) / reach;
  const touch = touchesAt(arm, q);
  if (touch) return `${touch.a} touches ${touch.b}`;
  if (out > FAR) return `the flange is ${Math.round(100 * out)}% of its reach out`;
  if (lowestSwinging(arm, foot, q) < CLEAR) return 'part of it is too close to the deck';
  if (R[2] < 0.5 && R[8] > -0.5) return R[8] > 0.5 ? 'the tool points up' : 'the tool points sideways';
  return null;
}

/** What makes a pose good to drive with, each part zero when it is just right. `rolls` are the joints that don't bend the arm. */
function costOf(arm: Arm, foot: Stand, reach: number, elbow: number, rolls: number[]): (q: number[]) => number {
  const toFoot = invert(foot.frame), height = Math.max(foot.shoulder + 0.2 * reach, 5 * arm.tool + 0.15 * reach);
  return (q) => {
    const f = jointsAt(arm, q), { p, R } = compose(toFoot, f.tip), bend = f.origins[arm.limb.index.indexOf(elbow)][2] - foot.frame.p[2];
    const off = [
      (p[0] / reach - 0.42) / 0.1,
      (p[2] - height) / (0.15 * reach),
      Math.acos(Math.min(1, Math.max(-1, -R[8]))) / 0.2,
      Math.max(0, Math.max(p[2], foot.shoulder) + 0.15 * reach - bend) / (0.1 * reach),
      // A roll of a quarter or half turn suits some wrists; anything in between looks crooked.
      ...rolls.map((k) => Math.sin(2 * q[k]) / 0.2),
      ...q.map((v, k) => v / (rolls.includes(k) ? 3 : 8)),
      ...arm.joints.map(({ limits: [lo, hi] }, k) => Math.max(0, 0.15 - Math.min(q[k] - lo, hi - q[k])) / 0.05),
    ];
    return off.reduce((sum, v) => sum + v * v, 0);
  };
}

/** Downhill one joint at a time, in ever smaller steps. */
function settle(cost: (q: number[]) => number, start: number[], free: number[], limits: [number, number][]): { q: number[]; at: number } {
  let q = start, at = cost(q);
  for (let step = 0.4; step > 0.004; ) {
    const before = at;
    for (const k of free) for (const by of [step, -step]) {
      const to = q.map((v, i) => (i === k ? Math.min(Math.max(v + by, limits[k][0]), limits[k][1]) : v)), c = cost(to);
      if (c < at) [q, at] = [to, c];
    }
    if (at > before - 1e-9) step /= 2;
  }
  return { q, at };
}

/** A compact pose: elbow up, the tool ahead of the arm and pointing down. The first joint stays as it is, and so does a last one that only spins the tool. */
export function compact(arm: Arm, foot: Stand, reach: number): number[] {
  const next = rng(1), f = jointsAt(arm, arm.home), axes = arm.joints.map((_, k) => f.axes[arm.limb.index.indexOf(k)]);
  const level = axes.find((a) => Math.abs(a[2]) < 0.3), spins = Math.abs(dot(axes[axes.length - 1], [f.tip.R[2], f.tip.R[5], f.tip.R[8]])) > 0.9;
  if (!level) throw new Error(`${arm.id} has no joint to raise its tool with: give it a home in homes.json`);
  const free = arm.joints.map((_, k) => k).slice(1, spins ? -1 : undefined), limits = arm.joints.map((j) => j.limits);
  const bends = free.filter((k) => Math.abs(dot(axes[k], level)) > 0.9), rolls = free.filter((k) => !bends.includes(k));
  const cost = costOf(arm, foot, reach, bends[1], rolls);
  const starts = Array.from({ length: 100 }, () => arm.home.map((v, k) => (bends.includes(k) ? uniform(next, ...limits[k]) : rolls.includes(k) ? (Math.floor(3 * next()) - 1) * (Math.PI / 2) : v)));
  const found = starts.map((q) => settle(cost, q, free, limits)).sort((a, b) => a.at - b.at);
  return (found.find(({ q }) => !trouble(arm, foot, reach, q)) ?? found[0]).q.map((v) => +v.toFixed(2));
}
