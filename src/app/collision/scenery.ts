/** What robots touch of the stage that is built: the shapes round what is drawn of them, against its boxes and drums. */
import { Box3, Vector3 } from 'three';
import { type Support, meet } from '../../core/collision/gjk';
import type { BodyShape } from '../../core/collision/shape';
import { type Transform, applyTransform, compose, quatToMat } from '../../core/math/linear/transform';
import { type Vec3, add, dot, norm, scale, sub } from '../../core/math/linear/vec';
import { into } from '../../core/site/frames';
import type { Solid } from '../../core/site/kind';
import type { Thing } from '../../core/site/run/things';
import type { Spot } from '../../core/site/types';
import { groundingOf } from '../robots/body';
import { type Placed, shapesOf } from './stage';

/** A robot, by its key, the part of it that touches, and the thing it touches, by its id. */
export interface Scrape {
  robot: string;
  part: string;
  id: string;
}

/** `to` is where its joints go from there: then all counts that it is in on the way. */
type Going = Placed & { to?: number[] };

/** The shapes are a little larger than what they are round: a robot is this far in a thing before it counts, and one that works on parts plans for less (m). */
const DEEP = 0.004;
export const PLANNED = 0.003;

interface Ball {
  c: Vec3;
  r: number;
}

/** A shape where it is on the stage and where it goes from there, and the ball round it. */
interface Posed extends Ball {
  shape: BodyShape;
  at: Transform;
  to?: Transform;
}

const balls = new WeakMap<BodyShape, Ball>();

/** In the frame of its body. */
function ballOf(shape: BodyShape): Ball {
  const known = balls.get(shape), { points: p } = shape;
  if (known) return known;
  const c = [0, 1, 2].map((k) => { const v = p.filter((_, i) => i % 3 === k); return (Math.min(...v) + Math.max(...v)) / 2; }) as Vec3;
  let r = 0;
  for (let i = 0; i < p.length; i += 3) r = Math.max(r, Math.hypot(p[i] - c[0], p[i + 1] - c[1], p[i + 2] - c[2]));
  balls.set(shape, { c, r });
  return { c, r };
}

const hull = ({ points }: BodyShape, { R, p }: Transform): Support => ([dx, dy, dz]) => {
  const x = R[0] * dx + R[3] * dy + R[6] * dz, y = R[1] * dx + R[4] * dy + R[7] * dz, z = R[2] * dx + R[5] * dy + R[8] * dz;
  let best = -Infinity, at = 0;
  for (let i = 0; i < points.length; i += 3) {
    const far = x * points[i] + y * points[i + 1] + z * points[i + 2];
    if (far > best) [best, at] = [far, i];
  }
  return applyTransform({ R, p }, [points[at], points[at + 1], points[at + 2]]);
};

/** Round a shape on its way too: a joint turns so little from one pose to the next that it goes straight on. */
function round({ shape, at, to }: Posed): Support {
  const a = hull(shape, at), b = to && hull(shape, to);
  if (!b) return a;
  return (d) => { const p = a(d), q = b(d); return dot(p, d) > dot(q, d) ? p : q; };
}

function solid({ shape, at, size }: Solid, deep: number): Support {
  const [l, w, h] = size.map((s) => Math.max(s / 2 - deep, s / 4)), z = at.z + size[2] / 2, c = Math.cos(at.yaw), s = Math.sin(at.yaw);
  if (shape === 'drum') return ([x, y, up]) => { const n = Math.hypot(x, y) || 1; return [at.x + (l * x) / n, at.y + (l * y) / n, up < 0 ? z - h : z + h]; };
  return ([x, y, up]) => {
    const i = c * x + s * y < 0 ? -l : l, j = c * y - s * x < 0 ? -w : w;
    return [at.x + c * i - s * j, at.y + s * i + c * j, up < 0 ? z - h : z + h];
  };
}

function posed({ session, q, at, body }: Placed): Posed[] {
  if (!session.collision) return [];
  const { xpos, xquat } = session.collision.frames(q), frames = new Map<unknown, Transform>();
  const all = shapesOf(session).map((shape): Posed => {
    const { body: b, on } = shape, known = frames.get(on ?? b), { c, r } = ballOf(shape);
    const own: Transform = known ?? compose(at, { R: quatToMat(xquat.subarray(4 * b, 4 * b + 4)), p: [xpos[3 * b], xpos[3 * b + 1], xpos[3 * b + 2]] });
    const to = known ?? (on ? compose(own, on()) : own);
    frames.set(on ?? b, to);
    return { shape, at: to, c: applyTransform(to, c), r };
  });
  if (body || groundingOf(session) !== 'settle') return all;
  // On its feet, whatever height that is in this pose.
  const low = Math.min(...all.map(({ shape, at: to }) => hull(shape, to)([0, 0, -1])[2]));
  return all.map((s) => ({ ...s, at: { R: s.at.R, p: [s.at.p[0], s.at.p[1], s.at.p[2] - low] }, c: [s.c[0], s.c[1], s.c[2] - low] }));
}

function going({ to, ...robot }: Going): Posed[] {
  const all = posed(robot), then = to ? posed({ ...robot, q: to }) : [];
  return to ? all.map((s, i) => { const { at, c } = then[i], way = sub(c, s.c); return { ...s, to: at, c: add(s.c, scale(way, 0.5)), r: s.r + norm(way) / 2 }; }) : all;
}

/** Whether a ball reaches into the box round a solid. */
function near({ c, r }: Ball, { at, size: [l, w, h] }: Solid, cos: number, sin: number): boolean {
  const x = c[0] - at.x, y = c[1] - at.y;
  const u = Math.max(Math.abs(cos * x + sin * y) - l / 2, 0), v = Math.max(Math.abs(cos * y - sin * x) - w / 2, 0), z = Math.max(Math.abs(c[2] - at.z - h / 2) - h / 2, 0);
  return u * u + v * v + z * z < r * r;
}

/** The first of these shapes that is in something. */
function hit(shapes: readonly Posed[], solids: readonly Solid[], deep: number): Posed | undefined {
  for (const s of solids) {
    const cos = Math.cos(s.at.yaw), sin = Math.sin(s.at.yaw), close = shapes.filter((p) => near(p, s, cos, sin)), box = close.length ? solid(s, deep) : null;
    const found = close.find((p) => meet(round(p), box!, sub([s.at.x, s.at.y, s.at.z + s.size[2] / 2], p.c)));
    if (found) return found;
  }
  return undefined;
}

/** What each robot touches of these things, its own stand aside; goods are there to be taken. */
export function scrapes(robots: readonly Going[], things: readonly Thing[], deep = DEEP): Scrape[] {
  return robots.flatMap((robot) => {
    const shapes = going(robot);
    if (!shapes.length) return [];
    const [[x0, x1], [y0, y1], [z0, z1]] = [0, 1, 2].map((k) => [Math.min(...shapes.map((s) => s.c[k] - s.r)), Math.max(...shapes.map((s) => s.c[k] + s.r))]);
    // Most of what stands on a stage is nowhere near it: one look for all of its shapes.
    const isOff = ({ at, size: [l, w, h] }: Solid, r = (l + w) / 2): boolean => at.x + r < x0 || at.x - r > x1 || at.y + r < y0 || at.y - r > y1 || at.z + h < z0 || at.z > z1;
    const tool = Math.max(...shapes.map((s) => s.shape.body));
    return things.flatMap(({ id, x, y, r, good, held, solids }): Scrape[] => {
      if (good || id === robot.key || x + r < x0 || x - r > x1 || y + r < y0 || y - r > y1) return [];
      const found = hit(held ? shapes.filter((s) => s.shape.body < tool) : shapes, solids.filter((s) => !isOff(s)), deep);
      return found ? [{ robot: robot.key, part: found.shape.part, id }] : [];
    });
  });
}

/** The room a robot takes up in this pose: a box round each of its shapes, seen from `base`. */
export const roomOf = (robot: Placed, base: Spot): Box3[] => posed(robot).map(({ shape: { points: p }, at }) => {
  const box = new Box3(), v = new Vector3();
  for (let i = 0; i < p.length; i += 3) {
    const [x, y, z] = applyTransform(at, [p[i], p[i + 1], p[i + 2]]), own = into(base, { x, y, yaw: 0 });
    box.expandByPoint(v.set(own.x, own.y, z));
  }
  return box;
});
