/** The edges of a panel that are bent over. All corners on them are pulled back from the neighbour together, and mitred where the line turns, so that no two bent edges leave a hole between them. */
import { type Vec3, add, cross, dot, norm, normalize, scale, sub } from '../../../../../core/math/linear/vec';
import { outOf } from '../../../../../core/site/products/car/body/cast';
import type { Cuts, Net } from './net';
import { points } from './net';
import type { Sheet } from './sheet';

/** A step of a bent edge: so far over the edge and so far down from the last one (m), how light it is there, and on which sheet if not on the panel's own. */
export interface Bend {
  over?: number;
  down?: number;
  shade?: number;
  on?: Sheet;
}

/** How an edge is bent, and how far back from the line it begins (m). */
export interface Hem {
  back: number;
  bends: readonly Bend[];
}

export interface Rim extends Hem {
  /** Its corners before they are pulled back, the way out of the sheet at each, and how it moves for every metre over the edge. */
  p: Vec3[];
  n: Vec3[];
  over: Vec3[];
}

const SAME = 2e-4;
const same = (a: Vec3, b: Vec3): boolean => Math.abs(a[0] - b[0]) < SAME && Math.abs(a[1] - b[1]) < SAME && Math.abs(a[2] - b[2]) < SAME;
/** As far from both edges as 1 is from each. */
const mitre = (a: Vec3, b: Vec3): Vec3 => scale(add(a, b), 1 / Math.max(0.45, 1 + dot(a, b)));

/** An edge along a line; which side of it the panel is on, the nets tell. */
export function rim(hem: Hem, path: Cuts): Rim {
  const p = points(path), n = p.map(outOf), sides = p.slice(1).map((q, i) => normalize(cross(sub(q, p[i]), add(n[i], n[i + 1])))), last = sides.length - 1, closed = same(p[0], p[last + 1]);
  return { ...hem, p, n, over: p.map((_, i) => mitre(sides[i ? i - 1 : closed ? last : 0], sides[i <= last ? i : closed ? 0 : last])) };
}

/** The corner next to one on the edge of a net, further in. */
function inside({ p }: Net, i: number, j: number): Vec3 {
  const rows = p.length - 1, last = p[0].length - 1;
  return p[i === 0 ? 1 : i === rows ? rows - 1 : i][j === 0 ? 1 : j === last ? last - 1 : j];
}
const isEdge = ({ p }: Net, i: number, j: number): boolean => i === 0 || j === 0 || i === p.length - 1 || j === p[0].length - 1;

/** Turned away from the panel, and mitred where one rim goes on from another. */
export function joined(rims: readonly Rim[], nets: readonly Net[]): Rim[] {
  const all = rims.map((r) => {
    let away = 0;
    for (const net of nets) net.p.forEach((row, i) => row.forEach((q, j) => {
      const k = isEdge(net, i, j) ? r.p.findIndex((c) => same(c, q)) : -1;
      if (k >= 0) away += dot(sub(q, inside(net, i, j)), r.over[k]) / (norm(sub(q, inside(net, i, j))) || 1);
    }));
    return { ...r, over: away < 0 ? r.over.map((o) => scale(o, -1)) : r.over };
  });
  const own = all.map(({ over }) => [over[0], over.at(-1)!]);
  all.forEach((r, a) => [0, r.p.length - 1].forEach((k, end) => all.forEach((o, b) => {
    const e = b === a ? -1 : [0, o.p.length - 1].findIndex((c) => same(o.p[c], r.p[k]));
    if (e >= 0) r.over[k] = mitre(own[a][end], own[b][e]);
  })));
  return all;
}

export const pulled = ({ p, over, back }: Rim): Vec3[] => p.map((q, i) => add(q, scale(over[i], -back)));

/** The net with its corners on these edges pulled back. */
export function drawnBack(net: Net, rims: readonly Rim[]): Net {
  const moved = rims.map(pulled);
  return { n: net.n, p: net.p.map((row, i) => row.map((q, j) => {
    if (isEdge(net, i, j)) for (const [k, r] of rims.entries()) {
      const at = r.p.findIndex((c) => same(c, q));
      if (at >= 0) return moved[k][at];
    }
    return q;
  })) };
}
