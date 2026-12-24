/** How far past a robot's own edge its tool gets on one side at one height, with the robot itself in the way. */
import type { Side } from '../checks/types';
import { type Pointing, STEP, type Spot } from './ways';

/** What stops an arm at a pose: itself or the floor, whichever way it faces; else its own foot; and 'base' where nothing but the base does. */
export type Stop = 'arm' | 'foot' | 'base';

export interface Asked {
  at: Pointing;
  ways: Spot[][];
  /** From the arm's upright axis to the robot's own edge on each side (m). */
  edges: Record<Side, number>;
  /** Kept free between the tool and that edge (m). */
  clear: number;
  stops(q: number[]): Stop | null;
}

export interface Found {
  /** Past the edge (m); null where it can't touch down. */
  past: number | null;
  /** What keeps it from touching down there. */
  by: Stop | null;
  /** The pose that proves it. */
  q: number[] | null;
}

/** The way each side is (rad, to the left), and which sides are to the left and the right of someone looking there. */
const LOOK: Record<Side, { way: number; left: Side; right: Side }> = {
  ahead: { way: 0, left: 'left', right: 'right' }, behind: { way: Math.PI, left: 'right', right: 'left' },
  left: { way: Math.PI / 2, left: 'behind', right: 'ahead' }, right: { way: -Math.PI / 2, left: 'ahead', right: 'behind' },
};
/** Between the lines straight out from a side that it looks along, and how closely it looks along one (m). */
const APART = 0.06;
const FINE = 0.004;
/** As good as all there is (m): the arm's table goes from height to height in a straight line. */
const SAME = 0.012;

/** From the arm to the robot's own edge, how far aside each line is. */
function asides(edge: number): number[] {
  const n = Math.ceil(Math.abs(edge) / APART);
  return Array.from({ length: n }, (_, i) => (edge * (i + 1)) / n);
}

/** A pose that has the tool's end this far past the edge. */
interface There {
  past: number;
  q: number[];
}

/** One way along one line, looked at from its outer end inwards. */
interface Lane {
  spots: Spot[];
  line: number | null;
  k: number;
  there: There;
}

/** `most` is what the arm reaches with nothing in its way: no more is looked for. */
export function* pastEdge({ at, ways, edges, clear, stops }: Asked, side: Side, most: number): Generator<void, Found> {
  const { way, left, right } = LOOK[side], own = new Set<Spot>();
  /** A spot turned until it is on the line this far aside, to the left; on none (null) as nearly straight out as the first joint goes. */
  const on = ({ out, q }: Spot, line: number | null): There | null => {
    const off = line === null ? at.nearest(q, way) - way : Math.asin(line / out);
    const there = Math.abs(off) < Math.PI / 2 && at.turned(q, way + off);
    return there ? { past: out * Math.cos(off) - edges[side], q: there } : null;
  };
  /** The lane at its next spot inwards that the first joint can turn there; null once it gets to the edge. */
  const inwards = ({ spots, line, k }: Omit<Lane, 'there'>): Lane | null => {
    while (k--) {
      const there = on(spots[k], line);
      if (there && there.past < most + SAME) return there.past > clear - 1e-6 ? { spots, line, k, there } : null;
    }
    return null;
  };
  const stopOf = (spot: Spot, q: number[]): Stop | null => {
    const by = own.has(spot) ? 'arm' : stops(q);
    if (by === 'arm') own.add(spot);
    return by;
  };

  // Further aside than the robot is wide isn't in front of it any more, unless its first joint stops before the arm points there.
  const lines = [...(ways.some((w) => w.some((s) => at.turned(s.q, way))) ? [] : [null]), 0, ...asides(edges[left]), ...asides(-edges[right])];
  const lanes = ways.flatMap((spots) => lines.flatMap((line) => inwards({ spots, line, k: spots.length }) ?? []));
  if (!lanes.length) return { past: most, by: null, q: null };

  const outermost = () => lanes.reduce((m, l, i) => (l.there.past > lanes[m].there.past ? i : m), 0);
  const all = Math.min(most, Math.max(lanes[outermost()].there.past, most - STEP)) - SAME;
  let best: There | null = null, by: Stop | null = null;
  while (lanes.length) {
    const i = outermost(), { spots, line, k, there } = lanes[i];
    if (best && there.past + STEP < best.past) break;
    const stop = stopOf(spots[k], there.q), next = stop && inwards(lanes[i]);
    if (next) lanes[i] = next;
    else lanes.splice(i, 1);
    yield;
    if (stop) {
      if (by !== 'base') by = stop;
      continue;
    }
    if (!best || there.past > best.past) best = there;
    if (best.past > all) break;
    if (!spots[k + 1]) continue;
    // Something stops it before the next spot: a closer look at how far it gets.
    let [lo, hi, from] = [spots[k].out, spots[k + 1].out, spots[k].q];
    while (hi - lo > FINE) {
      const mid = (lo + hi) / 2, spot = at.at(mid, from), nearer = spot && on(spot, line);
      if (nearer && (nearer.past <= best.past || !stopOf(spot, nearer.q))) {
        [lo, from] = [mid, spot.q];
        if (nearer.past > best.past) best = nearer;
      } else hi = mid;
      yield;
    }
  }
  return best ? { past: best.past > all ? most : best.past, by: null, q: best.q } : { past: null, by, q: null };
}
