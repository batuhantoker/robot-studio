/** How an arm gets from one spot to another with what it holds upright: out where there is room, round its base, and in again. Poses are a list, one behind the other. */
import { chainFrames } from '../../../chain/kinematics/frames';
import { type Vec3, add, norm, scale, sub } from '../../../math/linear/vec';
import { turned } from '../../frames';
import type { Arm, Poses, Stop } from './types';
import { endOf, pointed } from './upright';

type Jointed = Pick<Arm, 'chain' | 'tool'>;

/** From one pose to the next (m), and how far a joint turns in between: at the most without having jumped to another way of standing, and by itself (rad). */
export const STEP = 0.02;
const JUMP = 0.35, TURNS = 0.06;
/** Corners are rounded over so many poses to each side. */
const ROUND = 6;

/** Points along a line with corners, both its ends among them. */
function dotted(line: readonly Vec3[]): Vec3[] {
  return line.flatMap((to, i) => {
    if (!i) return [to];
    const way = sub(to, line[i - 1]), n = Math.max(1, Math.ceil(norm(way) / STEP));
    return Array.from({ length: n }, (_, k) => add(line[i - 1], scale(way, (k + 1) / n)));
  });
}

const jumps = ({ chain }: Jointed, a: readonly number[], b: readonly number[]): boolean =>
  chain.joints.some((j, k) => Math.abs(a[k] - b[k]) > (j.type === 'hinge' ? JUMP : 3 * STEP));

/** Along a line with corners in its own frame, turned the same way all along; null where it can't follow. `from` is near its beginning. */
export function along(arm: Jointed, line: readonly Vec3[], turn: number, from: readonly number[], lean = 0): number[][] | null {
  const poses: number[][] = [];
  for (const p of dotted(line)) {
    const last = poses.at(-1), q = pointed(arm, p, turn, last ?? from, lean);
    if (!q || (last && jumps(arm, last, q))) return null;
    poses.push(q);
  }
  return poses;
}

/** From where one stop has room to where another has, round the first joint, `high` up on the way and with the arm pulled in by that share. The tool comes round and over as the joints do. */
export function round(arm: Jointed, from: Stop, to: Stop, high: number, pull = 0): number[][] | null {
  const { chain } = arm, a = from.out.at(-1)!, b = to.out.at(-1)!, [start, stop] = [a, b].map((q) => endOf(arm, q).p), swings = chain.joints[0].type === 'hinge', [cx, cy] = swings ? chainFrames(chain, a).origins[0] : [0, 0];
  const polar = ([x, y]: Vec3) => ({ r: Math.hypot(x - cx, y - cy), way: Math.atan2(y - cy, x - cx) }), [s, e] = [polar(start), polar(stop)];
  // The way its first joint goes, which may be the long one.
  const short = turned(e.way - s.way), goes = b[0] - a[0], by = swings && Math.abs(goes) > Math.PI && Math.abs(goes - short) > Math.PI ? short + 2 * Math.PI * Math.sign(goes) : short;
  const at = (u: number, z: number): Vec3 => {
    if (!swings) return [start[0] + u * (stop[0] - start[0]), start[1] + u * (stop[1] - start[1]), z];
    const r = (s.r + u * (e.r - s.r)) * (1 - pull * Math.sin(Math.PI * u)), way = s.way + u * by;
    return [cx + r * Math.cos(way), cy + r * Math.sin(way), z];
  };
  const up = Math.ceil(Math.abs(high - start[2]) / STEP), down = Math.ceil(Math.abs(high - stop[2]) / STEP), far = swings ? Math.hypot(by * Math.max(s.r, e.r), e.r - s.r) : Math.hypot(stop[0] - start[0], stop[1] - start[1]);
  // Turning on the spot takes its time too.
  const over = Math.max(1, Math.ceil(far / STEP), ...a.map((v, k) => Math.ceil(Math.abs(b[k] - v) / TURNS))), all = up + over + down, poses: number[][] = [[...a]];
  for (let i = 1; i <= all; i++) {
    const u = Math.min(Math.max((i - up) / over, 0), 1), z = i <= up ? start[2] + (i / up) * (high - start[2]) : i > up + over ? high + ((i - up - over) / down) * (stop[2] - high) : high;
    const q = i === all ? [...b] : pointed(arm, at(u, z), null, a.map((v, k) => v + u * (b[k] - v)), from.lean + u * (to.lean - from.lean));
    if (!q || jumps(arm, poses.at(-1)!, q)) return null;
    poses.push(q);
  }
  return poses;
}

/** From one pose to the other by the joints, wherever the tool points meanwhile; `folded` up in between when it is said how that is. */
export function swung(a: readonly number[], b: readonly number[], folded?: readonly number[]): number[][] {
  const line = folded ? [a, [a[0], ...folded.slice(1)], [b[0], ...folded.slice(1)], b] : [a, b];
  return [[...a], ...line.slice(1).flatMap((to, i) => {
    const from = line[i], n = Math.max(1, ...from.map((v, k) => Math.ceil(Math.abs(to[k] - v) / TURNS)));
    return Array.from({ length: n }, (_, j) => from.map((v, k) => v + ((j + 1) / n) * (to[k] - v)));
  })];
}

/** Back from one stop the way it came, and on to the other, by no more of both than it takes. Where that is as far as to where it is ready, it is turned aside there `by` so much (rad). Null where that is no way, or none of its own. */
export function backed({ chain: { joints: [{ type, continuous, limits: [lo, hi] }] } }: Jointed, from: Stop, to: Stop, by = 0): number[][] | null {
  const [a, b] = [from, to].map((s) => { const { over = [], ready = [] } = s.back?.() ?? {}; return { over: [...s.out, ...over], ready }; }), meet = (p: Poses, q: Poses) => { const i = p.findIndex((v) => q.includes(v)); return i < 0 ? null : [...p.slice(0, i), ...q.slice(0, q.indexOf(p[i]) + 1).reverse()]; };
  const short = meet(a.over, b.over), ready = (meet(a.ready, b.ready) ?? [...a.ready, ...[...b.ready].reverse()]).map(([first, ...rest]) => [first + by, ...rest]);
  if (short ? by : !(from.back || to.back) || (by && (type !== 'hinge' || !ready.length)) || (!continuous && ready.some(([v]) => v < lo || v > hi))) return null;
  const line = short ?? [...a.over, ...ready, ...b.over.reverse()];
  return line.slice(1).reduce<number[][]>((all, q) => [...all, ...swung(all.at(-1)!, q).slice(1)], [[...line[0]]]);
}

/** How far the joint turns that turns the most on the way from one to the other. */
export const apart = (a: Stop, b: Stop): number => { const to = b.out.at(-1)!; return Math.max(...a.out.at(-1)!.map((v, k) => Math.abs(v - to[k]))); };

/** One behind the other: each begins where the one before ends. */
export const joined = (...parts: Poses[]): Poses => parts.reduce((all, p) => (all.length ? [...all, ...p.slice(1)] : p), []);

/** With its corners rounded: every pose is the middle of those around it, of fewer and fewer towards the ends. */
export const rounded = (poses: Poses, by = ROUND): Poses => poses.map((q, i) => {
  const w = Math.min(by, i, poses.length - 1 - i);
  return q.map((_, k) => { let sum = 0; for (let j = i - w; j <= i + w; j++) sum += poses[j][k]; return sum / (2 * w + 1); });
});
