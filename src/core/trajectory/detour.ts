/**
 * A way for the joints between two poses round what is in it: a tree of free poses is grown from either end until
 * the two meet (RRT-Connect), and the way found is then drawn tight.
 */
import { rng } from '../math/random/rng';

/** How far a tree grows at a time, and how close the poses looked at on the way are if nobody says more (rad, or m for a slide). */
const STRIDE = 0.35, LOOK = 0.02;
/** Poses looked at before giving up if nobody says more, and tries at a shorter way. */
const MOST = 20000, TIGHTEN = 40;

export interface Space {
  free(q: number[]): boolean;
  /** Range of each joint. */
  ranges: [number, number][];
  look?: number;
  most?: number;
}

/** Yields after each pose looked at, so that a search can be spread over frames. */
export type Search<T> = Generator<void, T>;
type Node = { q: number[]; from: Node | null };

const lerp = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
const gap = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(b[i] - v)));
const square = (a: number[], b: number[]) => a.reduce((s, v, i) => s + (b[i] - v) ** 2, 0);

const back = (n: Node): number[][] => {
  const out: number[][] = [];
  for (let at: Node | null = n; at; at = at.from) out.push(at.q);
  return out;
};

/** Whether the straight way from `a` to `b` is free after `a`. */
export function* straight({ free, look = LOOK }: Space, a: number[], b: number[]): Search<boolean> {
  const n = Math.max(1, Math.ceil(gap(a, b) / look));
  for (let i = 1; i <= n; i++) {
    if (!free(lerp(a, b, i / n))) return false;
    yield;
  }
  return true;
}

/** The poses to go through after `from`, each straight from the one before, the last one `to`; null when none turns up. */
export function* detour(space: Space, from: number[], to: number[], seed = 1): Search<number[][] | null> {
  if (!space.free(to)) return null;
  let looks = 0;
  const random = rng(seed), { ranges, most = MOST } = space, counted: Space = { ...space, free: (q) => (looks++, space.free(q)) };

  /** Grow a tree toward `goal`: its new end, or null when there was no room. */
  function* grow(tree: Node[], goal: number[]): Search<Node | null> {
    const near = tree.reduce((a, b) => (square(b.q, goal) < square(a.q, goal) ? b : a)), way = gap(near.q, goal);
    const q = way <= STRIDE ? goal : lerp(near.q, goal, STRIDE / way);
    if (!(yield* straight(counted, near.q, q))) return null;
    const node = { q, from: near };
    tree.push(node);
    return node;
  }

  let [one, other]: Node[][] = [[{ q: from, from: null }], [{ q: to, from: null }]], ahead = true;
  while (looks < most) {
    const end = yield* grow(one, ranges.map(([lo, hi]) => lo + random() * (hi - lo)));
    let met = end && (yield* grow(other, end.q));
    while (end && met && met.q !== end.q) met = yield* grow(other, end.q);
    if (end && met) {
      const [here, there] = ahead ? [end, met] : [met, end];
      return yield* tighten(space, [...back(here).reverse(), ...back(there).slice(1)], random);
    }
    [one, other, ahead] = [other, one, !ahead];
  }
  return null;
}

/** Cut corners wherever the straight way between two points of the way is free. */
function* tighten(space: Space, way: number[][], random: () => number): Search<number[][]> {
  for (let i = 0; i < TIGHTEN && way.length > 2; i++) {
    const [a, b] = [random(), random()].map((u) => u * (way.length - 1)).sort((x, y) => x - y), [i0, i1] = [Math.floor(a), Math.floor(b)];
    if (i0 === i1) continue;
    const p = lerp(way[i0], way[i0 + 1], a - i0), q = lerp(way[i1], way[i1 + 1] ?? way[i1], b - i1);
    if (yield* straight(space, p, q)) way = [...way.slice(0, i0 + 1), p, q, ...way.slice(i1 + 1)];
  }
  return way.slice(1);
}
