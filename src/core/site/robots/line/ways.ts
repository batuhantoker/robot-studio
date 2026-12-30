/** The ways of an arm beside a line that units stop at: one of the planner's, or where none of those is clear one that is searched for bit by bit. */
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
/** It looks every so far (rad), at so many poses at the most and at so many at a time, and for so many ways: the first one will do until there is a quicker one. */
const LOOK = 0.08, MOST = 5000, ONCE = 20, WAYS = 3;
/** What it holds counts as so much thicker while it searches (m), or as less where nothing turns up: it looks more closely at what it has found. */
const MORE = [0.02, 0.008, 0];
/** Corners are rounded over as many poses to each side as there is room for, or it comes to rest there. */
const SOFT = [6, 3, 1];
/** What was clear is looked at again after so long, and a search that has found nothing is begun again after so long (s). */
const SURE = 1, AGAIN = 60;

/** A way that has been searched for; without a leg there was none. */
interface Way {
  poses: Poses;
  leg: Leg | null;
}

/** Brings the first one, then each that is quicker, and in the end the quickest. */
type Search = Generator<Way | void, Way>;

interface Pair {
  from: Stop;
  to: Stop;
  held: Held | null;
  stop: number;
  out: boolean;
}

export interface Wanted {
  fits?: NonNullable<Asked['fits']>;
  /** Whether it may search, which takes it a while. */
  searches?: boolean;
  /** All along out of the way of units that come and go, not only past one that stands there. */
  out?: boolean;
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
  /** Past a unit that stands there, and out of the way of all. */
  private readonly found = [0, 1].map(() => new WeakMap<Stop, WeakMap<Stop, Way & { since: number }>>());
  /** Those that have found nothing yet: one for what it plans to do, and one for where it wants to go now. */
  private readonly searches = [0, 1].map(() => new WeakMap<Stop, WeakMap<Stop, Search>>());
  /** Those that have found a way, and may find a quicker one. */
  private readonly open: { pair: Pair; search: Search }[] = [];

  constructor(private readonly plant: Pick<Plant, 'time'>, private readonly arm: Arm, private readonly planner: Planner, private readonly berth: Berth) {}

  /** From one stop to another past the unit at that one. Null where there is no way, undefined while that isn't known yet. */
  go(from: Stop, to: Stop, held: Held | null, stop: number, { fits = () => true, searches = true, out = false }: Wanted = {}): Leg | null | undefined {
    const { plant: { time }, planner } = this, pair = { from, to, held, stop, out }, known = this.found[Number(out)].get(from)?.get(to), all = this.searches[Number(out)];
    const isFit = (leg: Leg) => this.isPast(leg, pair) && fits(leg);
    if (known?.leg && isFit(known.leg) && (time - known.since < SURE || planner.isClear(known.poses, this.load(held), true))) {
      if (time - known.since >= SURE) known.since = time;
      return known.leg;
    }
    const leg = planner.trip(from, to, this.load(held), { swings: true, long: true, fits: isFit });
    if (leg !== null || !searches || (known && (known.leg || time - known.since < AGAIN))) return leg;
    const mine = all.get(from) ?? new WeakMap<Stop, Search>(), search = mine.get(to) ?? this.quickest(pair);
    all.set(from, mine.set(to, search));
    for (let n = 0; n < ONCE; n++) {
      const { done, value } = search.next();
      if (!value) continue;
      mine.delete(to);
      this.finds(pair, value);
      if (!done) this.open.push({ pair, search });
      return value.leg && fits(value.leg) ? value.leg : null;
    }
    return undefined;
  }

  get isOpen(): boolean {
    return this.open.length > 0;
  }

  /** Looks on for a quicker way than one that it has found. */
  goesOn(): void {
    const [first] = this.open;
    for (let n = 0; first && n < ONCE; n++) {
      const { done, value } = first.search.next();
      if (value) this.finds(first.pair, value);
      if (done) return void this.open.shift();
    }
  }

  private finds({ from, to, out }: Pair, way: Way): void {
    const all = this.found[Number(out)];
    all.set(from, (all.get(from) ?? new WeakMap()).set(to, { ...way, since: this.plant.time }));
  }

  private isPast(leg: Leg, { held, stop, out }: Pick<Pair, 'held' | 'stop' | 'out'>): boolean {
    return out ? this.berth.staysOut(leg, held) : this.berth.passes(leg, stop, held);
  }

  private load(held: Held | null): Load {
    const { min, max } = this.arm.grip;
    return held ? { held, gap: min } : { gap: max };
  }

  private *quickest(pair: Pair): Search {
    const { from, to, held, stop, out } = pair, { arm, planner, berth } = this, [a, b] = [from, to].map(({ out }) => out.at(-1)!);
    let best: Way = { poses: [], leg: null };
    for (const more of held ? MORE : [0]) {
      const big = held && { ...held, more }, load = this.load(big);
      for (let seed = 1; seed <= WAYS; seed++) {
        const corners = yield* searched(arm, a, b, (q) => (out ? berth.isOut(q, big) : berth.isBeside(q, stop, true, big)) && planner.isClear([q], load), seed);
        if (!corners) break;
        for (const by of [...SOFT, 0]) {
          const one = this.drawn(from, corners, to, by), isGood = one.leg!.time < (best.leg?.time ?? Infinity) && this.isPast(one.leg!, pair) && planner.isClear(one.poses, this.load(held), true);
          yield isGood ? (best = one) : undefined;
          if (isGood) break;
        }
      }
      if (best.leg) break;
    }
    return best;
  }

  /** Round its corners `by` so many poses, or for 0 from rest to rest. */
  private drawn(from: Stop, corners: Poses, to: Stop, by: number): Way {
    const pieces = [from.out, ...corners.slice(1).map((q, i) => straight(corners[i], q)), [...to.out].reverse()], line = joined(...pieces);
    let n = 0;
    const rests = pieces.map((p) => (n += p.length - 1)).slice(0, -1), poses = by ? rounded(line, by) : line;
    return { poses, leg: paced(this.arm, poses, by ? [] : rests) };
  }
}
