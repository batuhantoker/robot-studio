/** Where goods come onto the site, and where they leave it. */
import { upon } from '../frames';
import { GOODS, type GoodId, lengthAlong } from '../goods';
import type { Kind, Port, Solid } from '../kind';
import { type Ride, join, ride, room, straight } from './ride';

const LONG = 0.9, SPEED = 0.25;

interface Size extends Record<string, number | string> {
  width: number;
  height: number;
}

const size = {
  width: { type: 'number', label: 'Width', min: 0.3, max: 1, step: 0.05, start: 0.5, unit: 'm' },
  height: { type: 'number', label: 'Height', min: 0.3, max: 1.2, step: 0.05, start: 0.75, unit: 'm' },
} as const;

const hood = ({ width, height }: Size): Solid[] => [{ part: 'hood', shape: 'box', at: upon(0), size: [LONG, width + 0.12, height + 0.5] }];
const mouth = (way: 'in' | 'out', { width, height }: Size): Port => ({ id: way, way, at: upon(height, way === 'out' ? LONG / 2 : -LONG / 2), width });

export interface FeedMemory {
  rides: Ride[];
  ran: number;
  /** Seconds until the next one, and how many have gone through. */
  wait: number;
  count: number;
}

const start = (): FeedMemory => ({ rides: [], ran: 0, wait: 0, count: 0 });

export const infeed: Kind<Size & { what: string; every: number }, FeedMemory> = {
  id: 'infeed',
  group: 'belts',
  label: 'Goods in',
  hint: 'Goods come onto the stage here',
  fields: {
    what: { type: 'choice', label: 'Goods', options: Object.entries(GOODS).map(([id, g]) => [id, g.label] as const), start: 'carton' },
    every: { type: 'number', label: 'One every', min: 1, max: 60, step: 0.5, start: 6, unit: 's' },
    ...size,
  },
  solids: ({ set }) => hood(set),
  ports: ({ set }) => [mouth('out', set)],
  runs: {
    start,
    step(now) {
      const { what, every, height } = now.it.set, m = now.m, way = straight(LONG, height), half = GOODS[what as GoodId].size[0] / 2;
      m.ran += ride(now, m.rides, way, SPEED * now.dt, { port: 'out' });
      m.wait -= now.dt;
      const free = room(now, m.rides, way, 'out') - 2 * half;
      if (m.wait > 1e-9) return;
      if (free < 0) return void (m.wait = 0);
      // It was due a moment before this step ended, and has come that much further.
      join(m.rides, way, now.make(what as GoodId, upon(height, half - LONG / 2)), half + Math.min(free, -m.wait * SPEED));
      [m.wait, m.count] = [m.wait + every, m.count + 1];
    },
    says: ({ wait, count }) => (wait > 0 ? { state: 'works', text: `${count} in, the next in ${Math.ceil(wait - 1e-6)} s` } : { state: 'blocked', text: `${count} in, no room for more` }),
    adapt: (m) => m,
  },
};

export const outfeed: Kind<Size, FeedMemory> = {
  id: 'outfeed',
  group: 'belts',
  label: 'Goods out',
  hint: 'Goods leave here and are counted',
  fields: size,
  solids: ({ set }) => hood(set),
  ports: ({ set }) => [mouth('in', set)],
  runs: {
    start,
    step(now) {
      const m = now.m, way = straight(LONG, now.it.set.height);
      m.ran += ride(now, m.rides, way, SPEED * now.dt, { port: 'out' });
      const [first] = m.rides, good = first && now.goods().find((g) => g.id === first.good);
      if (!good || first.s + lengthAlong(good, first.turn) / 2 < LONG - 1e-6) return;
      m.count++;
      now.drop(good);
    },
    room: (now) => room(now, now.m.rides, straight(LONG, now.it.set.height), 'out'),
    enter: (now, good, _port, over) => join(now.m.rides, straight(LONG, now.it.set.height), good, over),
    says: ({ count, rides }) => ({ state: rides.length ? 'works' : 'waits', text: `${count} out` }),
    adapt: (m) => m,
  },
};
