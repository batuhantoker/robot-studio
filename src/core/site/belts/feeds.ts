/** Where goods come onto the site, and where they leave it: closed housings, with strips that hide what happens inside. */
import { THICK } from '../building/parts/shell';
import { into, upon } from '../frames';
import { type GoodId, lengthAlong, newGood, wordsOf } from '../goods';
import type { Kind, Port, Solid } from '../kind';
import { READY, goodsField } from '../loose/field';
import { aOf, capital } from '../products/words';
import type { Now } from '../run/behaviour';
import type { Settings } from '../types';
import { FIELDS } from './belt';
import { type Seen, beyond, nextAt, seen } from './parts/joint';
import { type Ride, type Way, join, keep, ride, room } from './parts/ride';
import { type StripMemory, brush, closed, hanging } from './parts/strips';

/** The housing: its length, how far its mouth is from the middle of the item, how far its roof is over the belt, and its walls (m). */
export const HOUSING = { long: 1.1, mouth: 0.45, over: 0.5, wall: 0.02 };
const { long: LONG, mouth: MOUTH, over: OVER } = HOUSING;
/** Strips hang this far inside the mouth, and where goods come in a second time, so that nobody sees the next one being made (m). */
export const CURTAINS = { first: 0.04, second: 0.4 };
/** Goods are made and dropped this far from its back (m). */
const BACK = 0.04;
/** Stands on the roof of the way out, near its mouth: along the way, across it, and up (m). */
export const COUNTER = { long: 0.36, wide: 0.24, high: 0.15, from: 0.27 };

interface Set extends Settings {
  width: number;
  height: number;
  speed: number;
}

export interface FeedMemory extends StripMemory {
  /** Of the second strips. */
  inner: StripMemory;
  rides: Ride[];
  ran: number;
  /** Seconds until the next one, and how many have gone through. */
  wait: number;
  count: number;
  /** Why what stands before the mouth can't go in; '' for nothing. */
  refused: string;
}

const OUT = { port: 'out' };
const size = { width: { ...FIELDS.width, min: 0.3 }, height: FIELDS.height, speed: FIELDS.speed };
const start = (): FeedMemory => ({ ...hanging(), inner: hanging(), rides: [], ran: 0, wait: 0, count: 0, refused: '' });
/** From the back to the mouth, and from the mouth to the back: past where goods are dropped, so that none stops there for the rest of a step and holds up the others. */
const outwards = (z: number): Way => ({ length: LONG, at: (s) => upon(z, s + MOUTH - LONG) });
const inwards = (z: number): Way => ({ length: LONG, at: (s) => upon(z, s - MOUTH) });

/** Over the frame of its belt, and wide enough for every good on a narrow one. */
export const wideOf = (width: number): number => Math.max(width, 0.4) + 0.12;

/** From the middle of the mouth to its sides: as far as rails are that lead to it, or enough for the widest good on a narrow belt. */
export const openOf = (width: number): number => Math.max(width, 0.4) / 2 + 0.02;

/** On these goods lie as somebody has set them down; on all others there are rails that push them straight. */
const LOOSE = ['belt', 'rollers'];

/** Why a good can't go in at a mouth; '' when it can. */
function why(now: Now, { good, at, wide }: Seen, width: number): string {
  const from = now.around.layout.items.get(good.on ?? '')?.kind.id ?? '', open = openOf(width);
  if (!LOOSE.includes(from) || Math.abs(at.y) + wide / 2 < open + HOUSING.wall) return '';
  const what = aOf(wordsOf(good.what)), straight = Math.round(at.yaw / (Math.PI / 2)) * (Math.PI / 2);
  return lengthAlong(good, straight + Math.PI / 2) / 2 > open ? `Too narrow for ${what}` : `${capital(what)} hangs too far over the edge`;
}

/** `mouth` is the side goods go through: 1 at the end of its way, -1 at the start. */
const housing = ({ width, height }: Set, mouth: 1 | -1): Solid => ({ part: 'housing', shape: 'box', at: upon(0, mouth * (MOUTH - LONG / 2)), size: [LONG, wideOf(width), height + OVER] });
const counter = ({ height }: Set): Solid => ({ part: 'counter', shape: 'box', at: upon(height + OVER, COUNTER.from - MOUTH), size: [COUNTER.long, COUNTER.wide, COUNTER.high] });
const gap = ({ width }: Set, from: number, to: number, high: number): Solid => ({ part: 'gap', shape: 'box', at: upon(0, (from + to) / 2), size: [to - from, wideOf(width) + 0.1, high + 0.05] });
/** Round the way out: as high as its counter at the front, as its roof behind that. The two overlap by a wall's thickness, so that one of them goes right through. */
function openings(set: Set): Solid[] {
  const roof = set.height + OVER, behind = COUNTER.from + COUNTER.long / 2 - MOUTH;
  return [gap(set, -MOUTH, behind + THICK, roof + COUNTER.high), gap(set, behind, LONG - MOUTH, roof)];
}
const mouth = (way: 'in' | 'out', { width, height }: Set): Port => ({ id: way, way, at: upon(height, way === 'out' ? MOUTH : -MOUTH), width });

export const infeed: Kind<Set & { what: string; every: number }, FeedMemory> = {
  id: 'infeed',
  group: 'belts',
  label: 'Parts in',
  hint: 'Parts come onto the stage here',
  fields: {
    what: goodsField('what', { label: 'What comes', options: READY, start: 'carton' }),
    every: { type: 'number', label: 'One every', hint: 'Every 6 s is 10 a minute', min: 1, max: 60, step: 0.5, start: 6, unit: 's' },
    ...size,
  },
  solids: ({ set }) => [housing(set, 1)],
  ports: ({ set }) => [mouth('out', set)],
  opens: ({ set }) => [gap(set, MOUTH - LONG, MOUTH, set.height + OVER)],
  runs: {
    start,
    step(now) {
      const { what, every, height, speed } = now.it.set, m = now.m, way = outwards(height), next = newGood(what as GoodId), half = next.size[0] / 2;
      m.ran = (m.ran + ride(now, m.rides, way, speed * now.dt, OUT)) % 1000;
      m.wait -= now.dt;
      const due = m.wait < 1e-9, free = due ? room(now, m.rides, way, OUT, next) - 2 * half - BACK : 0;
      if (due && free >= 0) {
        // It was due a moment before this step ended, and has come that much further.
        join(m.rides, way, now.make(what as GoodId, way.at(half + BACK)), half + BACK + Math.min(free, -m.wait * speed));
        [m.wait, m.count] = [m.wait + every, m.count + 1];
      } else if (due) m.wait = 0;
      const goods = [...now.goods().map((g) => seen(g, g.at)), ...beyond(now, 'out', 'next')];
      brush(now, m, MOUTH - CURTAINS.first, goods);
      brush(now, m.inner, MOUTH - CURTAINS.second, goods);
    },
    // Nobody reaches into the housing.
    frees: () => false,
    says: ({ wait, count }) => (wait > 0 || !count ? { state: 'works', text: wait > 0 ? `Next one in ${Math.ceil(wait - 1e-6)} s` : 'Next one now' } : { state: 'blocked', text: 'Waits for room on the line' }),
    adapt(now) {
      keep(now, now.m.rides, outwards(now.it.set.height), OUT);
      now.m.wait = Math.min(now.m.wait, now.it.set.every);
    },
  },
};

export const outfeed: Kind<Set, FeedMemory> = {
  id: 'outfeed',
  group: 'belts',
  label: 'Parts out',
  hint: 'Parts leave here and are counted',
  fields: size,
  solids: ({ set }) => [housing(set, -1), counter(set)],
  ports: ({ set }) => [mouth('in', set)],
  opens: ({ set }) => openings(set),
  runs: {
    start,
    step(now) {
      const m = now.m, { height, speed } = now.it.set;
      m.ran = (m.ran + ride(now, m.rides, inwards(height), speed * now.dt, OUT)) % 1000;
      brush(now, m, CURTAINS.first - MOUTH, [...now.goods().map((g) => seen(g, g.at)), ...beyond(now, 'in', 'from')]);
      const next = nextAt(now, 'in');
      m.refused = next ? why(now, next, now.it.set.width) : '';
      const [first] = m.rides, good = first && now.goods().find((g) => g.id === first.good);
      if (good && first.s + lengthAlong(good, first.turn) / 2 > LONG - BACK - 1e-6 && closed(m, now.time)) {
        m.count++;
        now.drop(good);
      }
    },
    room(now, _port, good) {
      const free = room(now, now.m.rides, inwards(now.it.set.height), OUT, good);
      return why(now, seen(good, into(now.at, now.around.where(good))), now.it.set.width) ? Math.min(0, free) : free;
    },
    enter: (now, good, _port, over) => join(now.m.rides, inwards(now.it.set.height), good, over),
    frees: () => false,
    says({ rides, under, refused }) {
      if (refused) return { state: 'blocked', text: refused, wrong: true };
      return rides.length || under.length ? { state: 'works', text: 'Takes a part' } : { state: 'waits', text: 'Waits for a part' };
    },
    adapt: (now) => keep(now, now.m.rides, inwards(now.it.set.height), OUT),
  },
};
