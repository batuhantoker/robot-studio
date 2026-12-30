/** An inclined belt from one height to another, level at both ends, with rails that keep goods on it. */
import { THICK } from '../building/parts/shell';
import { endsOf, leaning, upon } from '../frames';
import { type Good, lengthAlong } from '../goods';
import type { Kind, Made, Solid } from '../kind';
import { GOODS } from '../loose/ready';
import type { Now } from '../run/behaviour';
import { type BeltMemory, DEEP, FIELDS, SIDE, type Size, leg, legsOf, opening, said } from './belt';
import { type Incline, incline, resting } from './parts/incline';
import { beyond } from './parts/joint';
import { GAP, type Ride, join, keep, ride, room } from './parts/ride';

interface Set extends Size {
  rise: number;
  speed: number;
}

/** The rails: where along the way they begin, wide open, and where they have closed to what is `clear` between them; how high they reach over the belt, and how far their brackets reach out (m). */
export const RAILS = { from: 0.3, closed: 0.45, end: 0.12, up: 0.085, out: 0.045 };
/** Goods that lie across fit between them too. */
export const clearOf = (width: number): number => Math.max(width + 0.04, 0.64);

const TALL = Math.max(...Object.values(GOODS).map((g) => g.size[2]));
const TINY = 1e-6;

const kept = new WeakMap<Made<Set>, Incline>();

/** The way of a slope. It ends at a height that other conveyors have, and is never too steep for its length. */
export function wayOf(it: Made<Set>): Incline {
  const { length, height, rise } = it.set, { min, max } = FIELDS.height;
  const way = kept.get(it) ?? incline(length, height, Math.min(Math.max(height + rise, min), max) - height);
  kept.set(it, way);
  return way;
}

/** The metre along the way that lies over a place on the floor. */
export function overFloor(way: Incline, x: number): number {
  let [low, high] = [0, way.length];
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (way.at(mid).x < x) low = mid;
    else high = mid;
  }
  return high;
}

/** Between goods, so that their upper edges don't meet where one of them is on the slope already (m). */
const airOf = ({ tilt }: Incline): number => GAP + TALL * Math.sin(Math.abs(tilt));

/** The rails push a good to the middle, and straight, until it fits between them; as far as the belt has run. */
function squeeze(r: Ride, good: Good, width: number, run: number): void {
  const front = r.s + lengthAlong(good, r.turn) / 2, open = clearOf(width) + 2 * Math.max(0, RAILS.closed - front), wide = () => lengthAlong(good, r.turn + Math.PI / 2);
  if (front < RAILS.from) return;
  const square = Math.round(r.turn / (Math.PI / 2)) * (Math.PI / 2);
  if (wide() > open) r.turn += Math.sign(square - r.turn) * Math.min(Math.abs(square - r.turn), 3 * run);
  const free = Math.max(0, (open - wide()) / 2);
  r.side -= Math.sign(r.side) * Math.min(Math.max(0, Math.abs(r.side) - free), run);
}

/** On its way down a good leans forward: how far the first one can go before its upper edge comes up to what lies on the next conveyor. */
function leeway(now: Now<Set, BeltMemory>, step: number): number {
  const way = wayOf(now.it), goods = new Map(now.goods().map((g) => [g.id, g])), r = now.m.rides.find((o) => goods.has(o.good)), good = r && goods.get(r.good);
  if (!r || !good || way.tilt >= 0) return step;
  const half = lengthAlong(good, r.turn) / 2, wide = lengthAlong(good, r.turn + Math.PI / 2), { tilt } = resting(way, r.s, half);
  const edge = way.at(r.s).x + half * Math.cos(tilt) + good.size[2] * Math.sin(-tilt), ahead = tilt ? beyond(now, 'out', 'next').filter((o) => Math.abs(o.at.y - r.side) < (o.wide + wide) / 2) : [];
  return Math.min(step, ...ahead.map((o) => Math.max(0, o.at.x - o.half - GAP - edge)));
}

/** Lay every good on the belt as it is under it. */
function lie(now: Now<Set, BeltMemory>, run: number): void {
  const way = wayOf(now.it), goods = new Map(now.goods().map((g) => [g.id, g]));
  for (const r of now.m.rides) {
    const good = goods.get(r.good);
    if (!good) continue;
    squeeze(r, good, now.it.set.width, run);
    const { z, tilt } = resting(way, r.s, lengthAlong(good, r.turn) / 2);
    good.at = { x: way.at(r.s).x, y: r.side, z, yaw: r.turn, ...(tilt && leaning(tilt, r.turn)) };
  }
}

/** The bed in pieces along the floor, each as high as the belt gets in it. */
function pieces(it: Made<Set>): { x: number; long: number; low: number; high: number }[] {
  const way = wayOf(it), [from, , , to] = way.bends, n = Math.min(9, 12 - legsOf(it.set.length).length);
  const cuts = [0, ...Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n), way.length].map(way.at);
  return cuts.slice(1).map((b, i) => ({ x: (cuts[i].x + b.x) / 2, long: b.x - cuts[i].x, low: Math.min(cuts[i].z, b.z), high: Math.max(cuts[i].z, b.z) }));
}

const wideOf = (width: number): number => Math.max(width + 2 * SIDE, clearOf(width) + 2 * RAILS.out);
const metres = (m: number): string => `${Number(Math.abs(m).toFixed(2))} m`;

export const slope: Kind<Set, BeltMemory> = {
  id: 'slope',
  group: 'belts',
  label: 'Slope',
  hint: 'Takes parts up or down',
  fields: {
    length: { ...FIELDS.length, min: 1.5, max: 6, start: 2.5 },
    width: { ...FIELDS.width, min: 0.4 },
    height: { ...FIELDS.height, hint: 'Where parts come in' },
    rise: { type: 'number', label: 'Rise', hint: 'Below 0 it leads down', min: -0.9, max: 0.9, step: 0.05, start: 0.35, unit: 'm' },
    speed: FIELDS.speed,
  },
  solids(it) {
    const { width, length } = it.set, wide = wideOf(width), way = wayOf(it), all = pieces(it);
    return [
      ...all.map(({ x, long, low, high }, i): Solid => {
        const rail = i > 0 && i < all.length - 1 ? RAILS.up : 0;
        return { part: 'slope', shape: 'box', at: upon(low - DEEP, x), size: [long, rail ? wide : width + 2 * SIDE, high - low + DEEP + rail] };
      }),
      ...legsOf(length).map((x) => leg(x, width + 2 * SIDE, way.at(overFloor(way, x)).z - DEEP)),
    ];
  },
  ports(it) {
    const { length, height, width } = it.set;
    return [
      { id: 'in', way: 'in', at: upon(height, -length / 2), width },
      { id: 'out', way: 'out', at: upon(height + wayOf(it).rise, length / 2), width },
    ];
  },
  // Each reaches past its piece by as much as a wall is thick, so that there is always one that goes right through it.
  opens(it) {
    const way = wayOf(it), half = it.set.length / 2, z = (x: number) => way.at(overFloor(way, x)).z;
    return pieces(it).map(({ x, long }) => {
      const [a, b] = [Math.max(x - long / 2 - THICK, -half), Math.min(x + long / 2 + THICK, half)];
      return opening((a + b) / 2, b - a, wideOf(it.set.width), Math.max(z(a), z(b)));
    });
  },
  grips: ({ set: { length } }) => endsOf(length).map((at, i) => ({ field: 'length', per: 1, at, across: 1 - i })),
  runs: {
    start: () => ({ rides: [], ran: 0, moving: false }),
    step(now) {
      const m = now.m, run = ride(now, m.rides, wayOf(now.it), leeway(now, now.it.set.speed * now.dt), { port: 'out' });
      lie(now, run);
      m.moving = run > TINY;
      m.ran = (m.ran + run) % 1000;
    },
    room(now, _port, good) {
      const way = wayOf(now.it), { rides } = now.m;
      return room(now, rides, way, { port: 'out' }, good) - (rides.length ? airOf(way) - GAP : 0);
    },
    enter(now, good, _port, over) {
      join(now.m.rides, wayOf(now.it), good, over);
      lie(now, 0);
    },
    says({ rides, moving }, it) {
      const { rise, tilt } = wayOf(it), asked = it.set.rise, say = said(rides.length, moving);
      if (Math.abs(asked - rise) < 0.005) return say;
      const steep = Math.abs(tilt) > 0.314, up = asked > 0;
      return { ...say, text: steep ? `${up ? 'Rises' : 'Drops'} ${metres(rise)}, a longer one ${up ? 'rises' : 'drops'} more` : `Goes ${up ? 'up' : 'down'} to ${metres(it.set.height + rise)} at most` };
    },
    adapt(now) {
      const { rides } = now.m, way = wayOf(now.it), air = airOf(way);
      keep(now, rides, way, { port: 'out' });
      const half = (r: Ride) => lengthAlong(now.goods().find((g) => g.id === r.good)!, r.turn) / 2;
      for (let i = 1; i < rides.length;) {
        if (rides[i - 1].s - half(rides[i - 1]) - rides[i].s - half(rides[i]) > air - TINY) i++;
        else now.drop(now.goods().find((g) => g.id === rides.splice(i, 1)[0].good)!);
      }
      lie(now, 0);
    },
  },
};
