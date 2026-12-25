/** A guard rail along a way, on posts: one ribbed rail, or two above each other. */
import { flat, out, upon } from '../frames';
import type { Kind, Made } from '../kind';
import type { Spot } from '../types';
import { type Side, sidesOf } from './parts/sides';

export interface RailSet extends Record<string, string> {
  rails: string;
}

/** Posts are this thick; a rail is this high and this deep (m). */
export const RAIL = { post: 0.102, high: 0.356, deep: 0.0635 };
/** How high it is with one rail and with two, and how long a rail can be between two posts (m). */
const TOPS = [0.473, 1.083], LONGEST = 3;

export const topsOf = ({ rails }: RailSet): number[] => TOPS.slice(0, Number(rails));

export interface RailPlan {
  posts: Spot[];
  /** From post to post: the middle, looking along it. */
  rails: { at: Spot; length: number }[];
  sides: Side[];
}

export function planRail({ path, gaps }: Pick<Made, 'path' | 'gaps'>): RailPlan {
  const { posts, sides } = sidesOf(path, RAIL.post, gaps), rails: RailPlan['rails'] = [];
  for (const { at, free } of sides) for (const [a, b] of free) {
    const n = Math.max(1, Math.ceil((b - a + RAIL.post) / (LONGEST + RAIL.post) - 1e-9)), length = (b - a - (n - 1) * RAIL.post) / n;
    for (let i = 0; i < n; i++) {
      const from = a + i * (length + RAIL.post);
      rails.push({ at: out(at, flat(from + length / 2)), length });
      if (i) posts.push(out(at, flat(from - RAIL.post / 2)));
    }
  }
  return { posts, rails, sides };
}

export const rail: Kind<RailSet, undefined> = {
  id: 'rail',
  group: 'building',
  label: 'Guard rail',
  hint: 'Keeps trucks out of a walkway or away from a machine',
  fields: {
    rails: { type: 'choice', label: 'Height', options: [['1', '0.5 m, one rail'], ['2', '1.1 m, two rails']], start: '2' },
  },
  path: [[-2, 0], [2, 0]],
  wall: true,
  solids(it) {
    const { posts, sides } = planRail(it), tall = topsOf(it.set).at(-1)!;
    if (!sides.length) return posts.map(({ x, y }) => ({ part: 'rail', shape: 'box', at: upon(0, x, y), size: [RAIL.post, RAIL.post, tall] }));
    return sides.flatMap(({ at, own }) => own.map(([a, b]) => {
      const { x, y, yaw } = out(at, flat((a + b) / 2));
      return { part: 'rail', shape: 'box' as const, at: upon(0, x, y, yaw), size: [b - a, RAIL.post, tall] as const };
    }));
  },
};
