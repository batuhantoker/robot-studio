/** The ways a spray gun goes over a product, worked out from the boxes it is made up of: row beside row on each side and on top. */
import { type Vec3, add, norm, scale, sub } from '../../../math/linear/vec';
import { casts } from '../cast';
import type { Place, Stroke } from '../product';
import { type Body, offFrom, within } from './body';
import type { Side } from './data';
import { OUT, around, axisOf, faceOf } from './faces';

/** From one row to the next, how far in from the edges the outer ones are and all of them end, and from one place of a row to the next at the most (m). */
const APART = 0.2, IN = 0.06, STEP = 0.2;
/** A longer one is painted half by half, and robots may stand at another place for each (m). */
const HALVES = 2.5;

/** A piece of a side: from where to where it goes along the way round, and from one row to the next across that. */
interface Area {
  side: Side;
  along: 0 | 1 | 2;
  from: number;
  to: number;
  low: number;
  high: number;
}

const spread = (from: number, to: number, most: number): number[] => {
  const s = Math.sign(to - from) || 1, long = Math.max(0, Math.abs(to - from) - 2 * IN), n = Math.max(1, Math.ceil(long / most - 1e-9));
  return long ? Array.from({ length: n + 1 }, (_, i) => from + s * (IN + (long * i) / n)) : [(from + to) / 2];
};

/** Rows along whichever is longer, the way round or square to it, each to and fro as a gun gets on from one to the next. */
function rows({ side, along, from, to, low, high }: Area, whole: Pick<Body, 'lo' | 'hi'>, hit: (from: Vec3, side: Side) => Place | null): Place[][] {
  const k = axisOf(side), other = (3 - k - along) as 0 | 1 | 2, isAlong = Math.abs(to - from) >= Math.abs(high - low), [us, vs] = [spread(from, to, isAlong ? STEP : APART), spread(low, high, isAlong ? APART : STEP)];
  const place = (u: number, v: number): Place | null => { const p: Vec3 = [0, 0, 0]; [p[k], p[along], p[other]] = [faceOf(whole, side) + OUT[side][k], u, v]; return hit(p, side); };
  const lines = isAlong ? vs.map((v) => us.map((u) => place(u, v))) : us.map((u) => vs.map((v) => place(u, v)));
  return lines.map((line, i) => { const there = line.filter((p) => !!p); return i % 2 ? there.reverse() : there; }).filter((line) => line.length > 1);
}

const longOf = (way: readonly Place[]): number => way.slice(1).reduce((sum, { p }, i) => sum + norm(sub(p, way[i].p)), 0);

/** Over all of these from the outside; on the right side the other way round, or two guns would meet over the middle. */
export function strokesOf(bodies: readonly Body[]): Stroke[] {
  if (!bodies.length) return [];
  const whole = around(bodies), { lo, hi } = whole, { outOf } = casts((p) => Math.min(...bodies.map((b) => offFrom(b, p)))), middle = (lo[0] + hi[0]) / 2;
  const hit = (from: Vec3, side: Side): Place | null => {
    const way = scale(OUT[side], -1), far = Math.min(...bodies.map((b) => within(b, from, way)?.[0] ?? Infinity)), p = add(from, scale(way, far));
    return far < Infinity ? { p, n: outOf(p) } : null;
  };
  return (['left', 'right'] as const).flatMap((beside) => {
    const edge = beside === 'left' ? hi[1] : lo[1], up = { low: lo[2], high: hi[2] }, across = { low: edge, high: 0 };
    const over = (side: Side, along: 0 | 1, from: number, to: number, by = up): Area => ({ side, along, from, to, ...by }), front = over('front', 1, 0, edge), back = over('back', 1, edge, 0);
    const flank = (from: number, to: number) => over(beside, 0, from, to), top = (from: number, to: number) => over('top', 0, from, to, across);
    const halves: Record<string, Area[]> = hi[0] - lo[0] > HALVES
      ? { front: [front, flank(hi[0], middle), top(middle, hi[0])], back: [back, flank(lo[0], middle), top(middle, lo[0])] }
      : { side: [front, flank(hi[0], lo[0]), back, top(lo[0], hi[0])] };
    return Object.entries(halves).flatMap(([half, areas]) => {
      const all = areas.flatMap((area) => rows(area, whole, hit)).map((way): Stroke => ({ seam: `${half}-${beside}`, way, long: longOf(way) }));
      return beside === 'left' ? all : all.reverse().map((s) => ({ ...s, way: [...s.way].reverse() }));
    });
  });
}
