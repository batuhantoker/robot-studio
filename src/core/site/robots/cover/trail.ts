/** How an arm gets off a part again from any place on it: over the part to where it came on to it, and on from there the way it came. */
import { type Rows, beside } from '../../surface/rows';
import type { Leg, Poses, Stop } from '../arm/types';

type Pose = readonly number[];

/** An arm all over a part. */
interface Walked {
  readonly rows: Rows;
  /** Its joints at a place, null where it can't work; and with its tool lifted off there. */
  pose(at: number): Pose | null;
  above(at: number): Pose;
  /** Whether it goes straight on from one place to the next. */
  follows(a: number, b: number): boolean;
  /** How far its tool is there from where it is when the arm is ready (m), and the poses it is ready in: first as it stands there, then as it usually does. */
  off(at: number): number;
  ready(at: number): Poses;
}

/** A way is remembered by where it was so often (s). */
const EVERY = 0.05;

/** For each place the next one on its way back: itself for the last, and -1 where there is none. The last is the first in `order` of those that hang together, as far as it `goes` from one to the other. */
export function trails(rows: Rows, order: readonly number[], goes: (a: number, b: number) => boolean): Int32Array {
  const next = new Int32Array(rows.us.length * rows.vs.length).fill(-1);
  for (const last of order) {
    if (next[last] >= 0) continue;
    next[last] = last;
    const all = [last];
    for (const at of all) for (const j of beside(rows, at)) if (next[j] < 0 && goes(at, j)) {
      next[j] = at;
      all.push(j);
    }
  }
  return next;
}

const apart = (a: Pose, b: Pose): number => Math.max(...a.map((v, k) => Math.abs(v - b[k])));

export class Trail {
  private next: Int32Array | null = null;
  /** Where it has come on to the part, where from, and its poses on the way back there. */
  private readonly came = new Map<number, { from: Stop; poses: Poses }>();

  constructor(private readonly on: Walked) {}

  /** It has come to a place that way. */
  enters(at: number, from: Stop, leg: Leg): void {
    if (this.came.has(this.to(at).at(-1)!)) return;
    const all = Array.from({ length: Math.ceil(leg.time / EVERY) + 1 }, (_, i) => leg.at(Math.max(leg.time - i * EVERY, 0))), out = from.out.at(-1)!, off = all.map((q) => apart(q, out));
    // It needn't go down again to where it came off another place.
    this.came.set(at, { from, poses: [...all.slice(0, off.indexOf(Math.min(...off))), out] });
    this.next = null;
  }

  /** From a place on back over the part and away from it, and the poses it is ready in after that. */
  back(at: number): ReturnType<NonNullable<Stop['back']>> {
    const { on, came } = this, places = this.to(at), last = places.at(-1)!, over = places.map((i) => on.above(i)), way = came.get(last), then = way?.from.back?.();
    return way ? { over: [...over, ...way.poses, ...(then?.over ?? [])], ready: then?.ready ?? [] } : { over, ready: on.ready(last) };
  }

  /** The places from there to where it came on to the part. */
  private to(at: number): number[] {
    const next = (this.next ??= trails(this.on.rows, this.order(), (a, b) => this.on.follows(a, b))), all = [at];
    while (next[all.at(-1)!] !== all.at(-1)) all.push(next[all.at(-1)!]);
    return all;
  }

  /** All the places it works at: first those where it has come on to the part, then the nearest to where it is ready. */
  private order(): number[] {
    const { on, on: { rows: { us, vs } }, came } = this, all = Array.from({ length: us.length * vs.length }, (_, at) => at).filter((at) => on.pose(at)).map((at) => ({ at, off: on.off(at) }));
    return [...came.keys(), ...all.sort((a, b) => a.off - b.off).map(({ at }) => at)];
  }
}
