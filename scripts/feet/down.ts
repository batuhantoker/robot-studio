/** How far out an arm gets with its tool pointing straight down, height by height. */
import { applyTransform, compose, invert } from '@/core/math/linear/transform';
import { rng, uniform } from '@/core/math/random/rng';
import { solveWholeBody } from '@/core/solvers/ik/multi';
import { type Arm, flangeAt, touchesAt } from './arm';
import type { Stand } from './foot';

export interface Reaching {
  arm: Arm;
  foot: Stand;
  /** Stretched out level (m). */
  reach: number;
}

export interface Spot {
  /** Ahead of the foot (m). */
  out: number;
  q: number[];
}

interface Walk extends Spot {
  /** Where it set out from. The arm still bends there; stretched out it is stuck, and no way into the next height. */
  start: Spot;
}

/** What still counts as straight down (rad), and as there (m). */
const PLUMB = (3 * Math.PI) / 180;
const NEAR = 1e-3;
/** Getting this much farther is worth another step, as a share of the reach. */
const GAIN = 1e-3;
/** Between heights (m), and how many heights make a table. */
const STEPS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.4];
const FEW = 8;
const MANY = 16;
/** Random poses drawn, how many of them each height tries, and how many more where only its neighbours were found. */
const DRAWN = 1500;
const TRIES = 20;
const AGAIN = 40;

/** Puts the flange `out` ahead of the foot and `height` above it, pointing down; null when the arm can't from `from`, or touches itself. */
export function pointDown({ arm, foot, reach }: Reaching, height: number, { out, q: from }: Spot): Spot | null {
  const point = applyTransform(foot.frame, [out, 0, height]);
  const { q } = solveWholeBody([arm.limb], arm.joints, [{ limb: 0, point, level: [0, 0, -1], weight: 0.1 * reach }], from, { restarts: 0, maxIter: 60, tol: 1e-4 });
  const { p, R } = flangeAt(arm, q);
  const there = Math.hypot(...p.map((v, k) => v - point[k])) < NEAR && Math.acos(Math.min(1, -R[8])) < PLUMB;
  return there && !touchesAt(arm, q) ? { out: applyTransform(invert(foot.frame), p)[0], q } : null;
}

/** From a spot outwards at one height until the arm can't go on; null unless it gets past `best`. Where it can't start there, it tries nearer. */
function walkOut(r: Reaching, height: number, from: Spot, best: Walk | null): Walk | null {
  let start: Spot | null = null;
  for (const share of [1, 0.9, 0.7, 0.4]) if ((start = pointDown(r, height, { ...from, out: share * from.out }))) break;
  if (!start) return null;
  // Walking is slow, so first a jump to where it would be the best.
  let at = best && start.out <= best.out ? pointDown(r, height, { out: best.out + GAIN * r.reach, q: start.q }) : start;
  for (let step = r.reach / 10; at && step > GAIN * r.reach; ) {
    const next: Spot | null = pointDown(r, height, { out: at.out + step, q: at.q });
    // At the edge a step can end within NEAR of its aim without getting any farther.
    if (next && next.out > at.out + step / 2) at = next;
    else step /= 2;
  }
  return at && (!best || at.out > best.out) ? { ...at, start } : null;
}

/** Poses to try at a height: random ones that come near it, far out and pointing down, and some that just are random. */
function drawer({ arm, foot, reach }: Reaching): (height: number, tries: number) => Spot[] {
  const next = rng(1), toFoot = invert(foot.frame);
  const poses = Array.from({ length: DRAWN }, () => {
    const q = arm.joints.map((j) => uniform(next, ...j.limits)), { p, R } = compose(toFoot, flangeAt(arm, q));
    return { out: Math.hypot(p[0], p[1]), q, z: p[2], tilt: Math.acos(Math.min(1, Math.max(-1, -R[8]))) };
  });
  return (h, tries) => {
    const off = (x: (typeof poses)[number]) => (Math.abs(x.z - h) - 0.4 * x.out) / reach + 0.3 * x.tilt;
    const near = [...poses].sort((a, b) => off(a) - off(b)).slice(0, 0.6 * tries);
    return [...near, ...Array.from({ length: 0.4 * tries }, () => ({ ...poses[Math.floor(DRAWN * next())], out: uniform(next, 0.3, 0.8) * reach }))];
  };
}

/** The farthest spot at each height, null where there is none. */
export function spotsAt(r: Reaching, heights: number[], tries = TRIES): (Spot | null)[] {
  const draw = drawer(r), home = { out: 0.5 * r.reach, q: r.arm.home }, spots: (Walk | null)[] = heights.map(() => null);
  const search = (i: number, from: Spot[]) => from.forEach((x) => (spots[i] = walkOut(r, heights[i], x, spots[i]) ?? spots[i]));
  heights.forEach((h, i) => search(i, [home, ...draw(h, tries)]));
  // A good way to bend at one height mostly is at the next, so each learns from its neighbours, upwards and then down.
  const learn = (i: number, from: Walk | null) => from && search(i, [from.start, from]);
  const pass = () => {
    for (let i = 1; i < heights.length; i++) learn(i, spots[i - 1]);
    for (let i = heights.length - 2; i >= 0; i--) learn(i, spots[i + 1]);
  };
  pass();
  const open = spots.flatMap((s, i) => (!s && (spots[i - 1] || spots[i + 1]) ? [i] : []));
  open.forEach((i) => search(i, draw(heights[i], AGAIN)));
  if (open.some((i) => spots[i])) pass();
  return spots;
}

type Row = [height: number, out: number];
const rowsAt = (r: Reaching, heights: number[]): Row[] => spotsAt(r, heights).flatMap((s, i): Row[] => (s ? [[heights[i], s.out]] : []));

/** Where the arm stops between the last height of the table, on the way up or down, and the next one: to a tenth of a step, and not past `most`. */
function endOf(r: Reaching, from: number, step: number, most: number): Row[] {
  const heights = Array.from({ length: 9 }, (_, i) => from + ((i + 1) * step) / 10).filter((h) => (step > 0 ? h <= most : h >= most));
  return rowsAt(r, heights).slice(-1);
}

/** Rows of height and way out, lowest first, at steps that suit the arm's size and at both ends. `lowest` and `top` are how far the flange goes pointing any way. */
export function downOf(r: Reaching, lowest: number, top: number): Row[] {
  const rows = (step: number) => {
    const first = Math.ceil(lowest / step), heights = Array.from({ length: Math.floor(top / step) - first + 1 }, (_, i) => (first + i) * step);
    return rowsAt(r, heights);
  };
  let k = STEPS.findIndex((s) => s > 0.09 * r.reach), found = rows(STEPS[k]);
  while (found.length < FEW && k > 0) found = rows(STEPS[--k]);
  while (found.length > MANY && k < STEPS.length - 1) found = rows(STEPS[++k]);
  return [...endOf(r, found[0][0], -STEPS[k], lowest), ...found, ...endOf(r, found[found.length - 1][0], STEPS[k], top)];
}
