/** A robot as a few round bars, one for every part that moves by itself: rough, and quick to compare with another robot; and more exactly as one for every shape of that part. */
import type { Assembly } from '../../cad/assembly/types';
import { between } from '../../core/math/linear/segment';
import { type Transform, applyTransform, compose, quatToMat } from '../../core/math/linear/transform';
import { type Vec3, add, cross, dot, norm, normalize, scale, sub } from '../../core/math/linear/vec';
import { EFFECTOR_KINDS } from '../../core/robot/effectors/kinds';
import type { Bar } from '../../core/site/robots/arm/types';
import type { RobotSession } from '../robots/session';
import { shapesOf } from './stage';

interface Part {
  body: number;
  on?: () => Transform;
  bar: Bar;
  shapes: Bar[];
  tool: boolean;
}

const known = new WeakMap<Assembly, Part[]>();

/** Along the way from one of these points to the one furthest from it, through their middle. */
export function barRound(points: readonly Vec3[]): Bar {
  const furthest = (p: Vec3): Vec3 => points.reduce((a, b) => (norm(sub(b, p)) > norm(sub(a, p)) ? b : a)), a = furthest(points[0]), b = furthest(a);
  if (a === b) return { from: a, to: a, wide: 0 };
  const way = normalize(sub(b, a)), side = normalize(cross(way, Math.abs(way[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), axes = [way, side, cross(way, side)];
  const [[lo, hi], ...across] = axes.map((v) => { const all = points.map((p) => dot(p, v)); return [Math.min(...all), Math.max(...all)]; });
  const at = (u: number): Vec3 => [u, ...across.map(([l, h]) => (l + h) / 2)].map((v, i) => scale(axes[i], v)).reduce(add), off = (from: Vec3, to: Vec3) => Math.max(...points.map((p) => between(p, p, from, to)));
  // Its round ends stand out by half of what they would.
  const end = Math.min(off(at(lo), at(hi)), hi - lo) / 2, [from, to] = [at(lo + end), at(hi - end)];
  return { from, to, wide: off(from, to) };
}

/** What stands still with the robot's foot is left out. */
function partsOf(session: RobotSession): Part[] {
  const { assembly, rigs } = session, was = known.get(assembly), tools = new Set(rigs.flatMap((r) => (r ? [EFFECTOR_KINDS[r.kind].label] : [])));
  if (was) return was;
  const all = new Map<unknown, { body: number; on?: () => Transform; shapes: Vec3[][]; tool: boolean }>();
  for (const { body, on, points: p, part: name } of shapesOf(session)) {
    if (!body) continue;
    const part = all.get(on ?? body) ?? { body, on, shapes: [], tool: false };
    part.tool ||= tools.has(name);
    part.shapes.push(Array.from({ length: p.length / 3 }, (_, i) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]]));
    all.set(on ?? body, part);
  }
  const parts = [...all.values()].sort((a, b) => a.body - b.body).map(({ body, on, shapes, tool }) => ({ body, on, bar: barRound(shapes.flat()), shapes: shapes.map(barRound), tool }));
  known.set(assembly, parts);
  return parts;
}

const placed = (at: Transform, { from, to, wide }: Bar): Bar => ({ from: applyTransform(at, from), to: applyTransform(at, to), wide });

/** On the stage, `at` its own frame there, from its foot on. */
export function barsOf(session: RobotSession, q: number[], at: Transform): Bar[] {
  if (!session.collision) return [];
  const { xpos, xquat } = session.collision.frames(q);
  return partsOf(session).map(({ body: b, on, bar, shapes, tool }) => {
    let fine: Bar[] | undefined;
    const own = compose(at, { R: quatToMat(xquat.subarray(4 * b, 4 * b + 4)), p: [xpos[3 * b], xpos[3 * b + 1], xpos[3 * b + 2]] }), there = on ? compose(own, on()) : own;
    return { ...placed(there, bar), ...(tool && { tool }), ...(shapes.length > 1 && { fine: () => (fine ??= shapes.map((s) => placed(there, s))) }) };
  });
}
