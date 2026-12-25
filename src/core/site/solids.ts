/** What stands where: the top under a point, what a ray meets first, and which solids stand in each other. */
import type { Vec3 } from '../math/linear/vec';
import { into } from './frames';
import type { Solid } from './kind';
import type { Spot } from './types';

/** Something on the floor: where it stands, and its solids on the stage. */
export interface Standing {
  at: Spot;
  solids: readonly Solid[];
  /** How far a robot that stays in its place reaches from there (m). */
  reach?: number;
}

/** Whether a point on the floor is under or over a solid, grown by `more`. */
export function covers({ shape, at, size }: Solid, x: number, y: number, more = 0): boolean {
  const p = into(at, { x, y, yaw: 0 });
  if (shape === 'drum') return Math.hypot(p.x, p.y) <= size[0] / 2 + more;
  return Math.abs(p.x) <= size[0] / 2 + more && Math.abs(p.y) <= size[1] / 2 + more;
}

export const topOf = ({ at, size }: Solid): number => at.z + size[2];

/** The highest solid that ends at or below `z` over a point on the floor; null for the floor itself. */
export function under(solids: Iterable<Solid>, x: number, y: number, z: number, only: (s: Solid) => boolean = () => true): Solid | null {
  let best: Solid | null = null;
  for (const s of solids) if (topOf(s) <= z && (!best || topOf(s) > topOf(best)) && only(s) && covers(s, x, y)) best = s;
  return best;
}

export interface Hit {
  solid: Solid;
  /** Along the ray, in lengths of its direction. */
  t: number;
  /** It meets the solid's upper side. */
  top: boolean;
}

/** Where a ray enters one solid, as [t, whether through its top]; null when it passes it by or starts inside. */
function enters({ shape, at, size, oneWay }: Solid, from: Vec3, dir: Vec3): [number, boolean] | null {
  const o = into(at, { x: from[0], y: from[1], yaw: 0 }), d = into({ x: 0, y: 0, yaw: at.yaw }, { x: dir[0], y: dir[1], yaw: 0 });
  if (oneWay && d.x < 0) return null;
  let near = -Infinity, far = Infinity, top = false;
  const slab = (p: number, v: number, lo: number, hi: number, upright = false) => {
    if (Math.abs(v) < 1e-12) return void (p < lo || p > hi ? (far = -Infinity) : 0);
    const a = (lo - p) / v, b = (hi - p) / v, enter = Math.min(a, b);
    if (enter > near) [near, top] = [enter, upright && v < 0];
    far = Math.min(far, Math.max(a, b));
  };
  slab(from[2], dir[2], at.z, at.z + size[2], true);
  if (shape === 'box') {
    slab(o.x, d.x, -size[0] / 2, size[0] / 2);
    slab(o.y, d.y, -size[1] / 2, size[1] / 2);
  } else {
    const a = d.x * d.x + d.y * d.y, b = o.x * d.x + o.y * d.y, c = o.x * o.x + o.y * o.y - (size[0] / 2) ** 2, disc = b * b - a * c;
    if (a < 1e-12 ? c > 0 : disc < 0) return null;
    if (a >= 1e-12) {
      const enter = (-b - Math.sqrt(disc)) / a;
      if (enter > near) [near, top] = [enter, false];
      far = Math.min(far, (-b + Math.sqrt(disc)) / a);
    }
  }
  return near <= far && near >= 0 ? [near, top] : null;
}

export function firstHit(solids: Iterable<Solid>, from: Vec3, dir: Vec3): Hit | null {
  let best: Hit | null = null;
  for (const solid of solids) {
    const hit = enters(solid, from, dir);
    if (hit && (!best || hit[0] < best.t)) best = { solid, t: hit[0], top: hit[1] };
  }
  return best;
}

const corners = ({ at, size: [l, w] }: Solid): [number, number][] => {
  const c = Math.cos(at.yaw), s = Math.sin(at.yaw);
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => [at.x + (c * i * l - s * j * w) / 2, at.y + (s * i * l + c * j * w) / 2]);
};

/** How deep two solids stand in each other on the floor plan (m); 0 when they are clear, one is above the other, or one is a mark. A drum counts as the square round it. */
export function overlap(a: Solid, b: Solid): number {
  if (a.mark || b.mark || topOf(a) <= b.at.z + 1e-6 || topOf(b) <= a.at.z + 1e-6) return 0;
  if (Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y) >= (Math.hypot(a.size[0], a.size[1]) + Math.hypot(b.size[0], b.size[1])) / 2) return 0;
  const [p, q] = [corners(a), corners(b)];
  let least = Infinity;
  for (const yaw of [a.at.yaw, a.at.yaw + Math.PI / 2, b.at.yaw, b.at.yaw + Math.PI / 2]) {
    const along = (pts: [number, number][]) => pts.map(([x, y]) => x * Math.cos(yaw) + y * Math.sin(yaw));
    const [u, v] = [along(p), along(q)];
    least = Math.min(least, Math.min(Math.max(...u), Math.max(...v)) - Math.max(Math.min(...u), Math.min(...v)));
  }
  return Math.max(0, least);
}
