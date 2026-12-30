/** A product like another one, drawn out to a size of its own: whatever robots and the line have to know of it is that of the other one, moved along. */
import { type Vec3, add, dot, norm, normalize, scale, sub } from '../../../math/linear/vec';
import { casts } from '../cast';
import type { Dab, Part, Place, Product, Spot, Stroke } from '../product';
import { type Axis, drawnOut, spanOf } from './axis';

const three = (fn: (k: 0 | 1 | 2) => number): Vec3 => [fn(0), fn(1), fn(2)];

/** Two places so far apart show how a surface goes on between them (m). */
const NEAR = 0.01;
/** What is in the middle stays exactly there. */
const tidy = (v: number): number => Math.round(v * 1e9) / 1e9 + 0;

/** The least and the most it can measure. */
export function rangeOf({ box: [lo, hi], gives }: Pick<Product, 'box' | 'gives'>): [least: Vec3, most: Vec3] | null {
  if (!gives) return null;
  const all = gives.map((zones, k) => spanOf(zones, lo[k], hi[k]));
  return [three((k) => all[k][0]), three((k) => all[k][1])];
}

/** Two of its three sides make up most of a sheet. */
const sheet = (size: Vec3): number => { const [, a, b] = [...size].sort((p, q) => p - q); return a * b; };

export function alike(like: Product, size: Vec3): Omit<Product, 'id' | 'label' | 'one' | 'many' | 'colours'> {
  const { box: [lo, hi], gives, steps, sets, states, pieces } = like, axes = gives!.map((zones, k): Axis => drawnOut(zones, [lo[k], hi[k]], size[k], k === 2));
  const moves = (p: Vec3): Vec3 => three((k) => tidy(axes[k].to(p[k]))), back = (p: Vec3): Vec3 => three((k) => axes[k].from(p[k]));
  const turns = (p: Vec3, n: Vec3): Vec3 => normalize(three((k) => n[k] / axes[k].slope(p[k]))), leads = (p: Vec3, way: Vec3): Vec3 => normalize(three((k) => way[k] * axes[k].slope(p[k])));
  const place = ({ p, n }: Place): Place => ({ p: moves(p), n: turns(p, n) });
  const partly = (part: Part): Part => {
    const { at: [u, v, w], size: [l, b, h], whole } = part, low = moves([u - l / 2, v - b / 2, w]), high = moves([u + l / 2, v + b / 2, w + h]), now = sub(high, low);
    return { ...part, size: now, at: [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2]], hold: place(part.hold), mass: +((part.mass * sheet(now)) / sheet(part.size)).toFixed(1), ...(whole && { whole: axes[2].to(whole) }) };
  };
  const parts = Object.fromEntries(Object.entries(like.parts).map(([name, part]) => [name, partly(part)]));
  const outside = (p: Vec3): number => { const q = back(p); return like.outside(q) * Math.min(1, axes[0].slope(q[0]), axes[1].slope(q[1]), axes[2].slope(q[2])); }, { through } = casts(outside);
  // How fast its own measure of how far off something is grows there, once it is drawn out.
  const steep = (p: Vec3): number => norm(three((k) => { const by = three((j) => (j === k ? NEAR : 0)); return (like.outside(back(add(p, by))) - like.outside(back(sub(p, by)))) / (2 * NEAR); }));
  let spots: readonly Spot[] | null = null, strokes: readonly Stroke[] | null = null;
  const beads: Record<string, readonly Dab[]> = {};
  return {
    pieces, steps, sets, states, parts, outside, feet: like.feet.map((x) => axes[0].to(x)), box: [moves(lo), moves(hi)], gives, like, moves, turns,
    through: (_, from, way) => through(from, way),
    fills(part, p, far) {
      const at = add(p, parts[part].at);
      return like.fills(part, sub(back(at), like.parts[part].at), far * steep(at));
    },
    spots: () => (spots ??= like.spots().map((spot) => {
      const { p, n } = place(spot), free = leads(spot.p, spot.free);
      return { ...spot, p, n, free: normalize(sub(free, scale(n, dot(free, n)))) };
    })),
    strokes: () => (strokes ??= like.strokes().map(({ seam, way: was }) => {
      const way = was.map(place);
      return { seam, way, long: way.slice(1).reduce((sum, { p }, i) => sum + norm(sub(p, way[i].p)), 0) };
    })),
    bead: (part) => (beads[part] ??= like.bead(part).map((dab) => ({ ...place(dab), way: leads(dab.p, dab.way) }))),
  };
}
