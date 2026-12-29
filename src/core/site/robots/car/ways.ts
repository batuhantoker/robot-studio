/** The ways of an arm beside a line that cars stop at: one of the planner's, or where none of those is clear one that is searched for bit by bit. */
import type { Vec3 } from '../../../math/linear/vec';
import { detour } from '../../../trajectory/detour';
import type { Plant } from '../../run/plant';
import { paced } from '../arm/pace';
import { joined, rounded, swung } from '../arm/path';
import type { Arm, Leg, Poses, Stop } from '../arm/types';
import type { Held, Load } from '../moves/held';
import type { Asked, Planner } from '../work/planner';
import type { Berth } from './berth';

/** The joints may turn so much further than they have to, the first one less, or it would go all round its foot (rad). */
const PAST = 1.2, ROUND = 0.6;
/** It looks every so far (rad), at so many poses at the most and at so many at a time, and takes the quickest of so many ways. */
const LOOK = 0.08, MOST = 5000, ONCE = 20, WAYS = 3;
/** What it holds counts as so much larger while it searches (m), or as less where nothing turns up: it looks more closely at what it has found. */
const MORE = [0.04, 0.015, 0];
/** Corners are rounded over as many poses to each side as there is room for, or it comes to rest there. */
const SOFT = [6, 3, 1];
/** What was clear is looked at again after so long, and a search that has found nothing is begun again after so long (s). */
const SURE = 1, AGAIN = 60;

/** A way that has been searched for; without a leg there was none. */
interface Found {
  poses: Poses;
  leg: Leg | null;
  since: number;
}

interface Pair {
  from: Stop;
  to: Stop;
  held: Held | null;
  stop: number;
}

export interface Wanted {
  fits?: NonNullable<Asked['fits']>;
  /** Whether it may search, which takes it a while. */
  searches?: boolean;
}

/** Always with a pose in between, or it couldn't get going from one corner to the next. */
function straight(a: readonly number[], b: readonly number[]): number[][] {
  const mid = a.map((v, k) => (v + b[k]) / 2);
  return [...swung(a, mid), ...swung(mid, b).slice(1)];
}

/** The corners of a way from one pose to another, both among them; null when none turns up. */
export function* searched({ chain: { joints } }: Pick<Arm, 'chain'>, a: readonly number[], b: readonly number[], free: (q: number[]) => boolean, seed = 1): Generator<void, number[][] | null> {
  const ranges = joints.map(({ type, continuous, limits: [lo, hi] }, k): [number, number] => {
    const past = type === 'hinge' ? (k ? PAST : ROUND) : 0, [from, to] = [Math.min(a[k], b[k]) - past, Math.max(a[k], b[k]) + past];
    return continuous ? [from, to] : [Math.max(from, lo), Math.min(to, hi)];
  });
  const way = yield* detour({ free, ranges, look: LOOK, most: MOST }, [...a], [...b], seed);
  return way && [[...a], ...way];
}

export class Ways {
  private readonly found = new WeakMap<Stop, WeakMap<Stop, Found>>();
  private search: { from: Stop; to: Stop; steps: Generator<void, Omit<Found, 'since'>> } | null = null;

  constructor(private readonly plant: Pick<Plant, 'time'>, private readonly arm: Arm, private readonly planner: Planner, private readonly berth: Berth) {}

  /** From one stop to another past the car at that one. Null where there is no way, undefined while that isn't known yet. */
  go(from: Stop, to: Stop, held: Held | null, stop: number, { fits = () => true, searches = true }: Wanted = {}): Leg | null | undefined {
    const { plant: { time }, planner, berth } = this, pair = { from, to, held, stop }, known = this.found.get(from)?.get(to);
    const isFit = (leg: Leg) => berth.passes(leg, stop, held) && fits(leg);
    if (known?.leg && isFit(known.leg) && (time - known.since < SURE || planner.isClear(known.poses, this.load(held)))) {
      if (time - known.since >= SURE) known.since = time;
      return known.leg;
    }
    const leg = planner.trip(from, to, this.load(held), { swings: true, long: true, fits: isFit });
    if (leg !== null || !searches || (known && (known.leg || time - known.since < AGAIN))) return leg;
    if (this.search?.from !== from || this.search.to !== to) this.search = { from, to, steps: this.quickest(pair) };
    for (let n = 0; n < ONCE; n++) {
      const { done, value } = this.search.steps.next();
      if (!done) continue;
      this.search = null;
      this.found.set(from, (this.found.get(from) ?? new WeakMap<Stop, Found>()).set(to, { ...value, since: time }));
      return value.leg && fits(value.leg) ? value.leg : null;
    }
    return undefined;
  }

  private load(held: Held | null): Load {
    const { min, max } = this.arm.grip;
    return held ? { held, gap: min } : { gap: max };
  }

  private *quickest({ from, to, held, stop }: Pair): Generator<void, Omit<Found, 'since'>> {
    const { arm, planner, berth } = this, [a, b] = [from, to].map(({ out }) => out.at(-1)!);
    let best: Omit<Found, 'since'> = { poses: [], leg: null };
    for (const more of held ? MORE : [0]) {
      const big = held && { ...held, good: { ...held.good, size: held.good.size.map((v) => v + more) as Vec3 } }, load = { ...this.load(big), at: [held?.good ?? null] };
      for (let seed = 1; seed <= WAYS; seed++) {
        const corners = yield* searched(arm, a, b, (q) => berth.isBeside(q, stop, true, big) && planner.isClear([q], load), seed);
        if (!corners) break;
        for (const by of [...SOFT, 0]) {
          const one = this.drawn(from, corners, to, by), isGood = one.leg!.time < (best.leg?.time ?? Infinity) && berth.passes(one.leg!, stop, held) && planner.isClear(one.poses, this.load(held));
          yield;
          if (!isGood) continue;
          best = one;
          break;
        }
      }
      if (best.leg) break;
    }
    return best;
  }

  /** Round its corners `by` so many poses, or for 0 from rest to rest. */
  private drawn(from: Stop, corners: Poses, to: Stop, by: number): Omit<Found, 'since'> {
    const pieces = [from.out, ...corners.slice(1).map((q, i) => straight(corners[i], q)), [...to.out].reverse()], line = joined(...pieces);
    let n = 0;
    const rests = pieces.map((p) => (n += p.length - 1)).slice(0, -1), poses = by ? rounded(line, by) : line;
    return { poses, leg: paced(this.arm, poses, by ? [] : rests) };
  }
}
