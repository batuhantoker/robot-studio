/** Stand-ins for kinds that take time and hold parts up as the real ones do: a mill, an operator, a station parts ride through, a merge, a split, and rollers that small parts can't go onto. */
import { belt } from '@/core/site/belts/belt';
import { infeed, outfeed } from '@/core/site/belts/feeds';
import { type Ride, type Way, join, keep, ride, room, straight } from '@/core/site/belts/parts/ride';
import { upon } from '@/core/site/frames';
import type { ItemField, Kind, NumberField } from '@/core/site/kind';
import type { Say } from '@/core/site/run/behaviour';

const number = (label: string, start: number): NumberField => ({ type: 'number', label, min: 0, max: 1000, step: 0.05, start, unit: '' });
const place = (label: string): ItemField => ({ type: 'item', label, start: '', takes: () => true });
const HIGH = 0.85, OUT = { port: 'out' };
const riding = (goods: number, moving: boolean): Say => (!goods ? { state: 'waits', text: 'Empty' } : moving ? { state: 'works', text: 'Runs' } : { state: 'blocked', text: 'Parts wait at the end' });

/** Works for `cycle` seconds on what is laid in it, and then waits to be emptied. */
export const mill: Kind<{ cycle: number }, { left: number; has: '' | 'raw' | 'done' }> = {
  id: 'mill', group: 'machines', label: 'CNC mill', hint: '', takes: ['blank'],
  fields: { cycle: number('Time a part', 20) },
  solids: () => [{ part: 'base', shape: 'box', at: upon(0), size: [1, 1, 1], top: true }],
  stands: () => [{ x: 1, y: 0, yaw: Math.PI }],
  nests: () => [upon(1)],
  runs: {
    start: () => ({ left: 0, has: '' }),
    step(now) {
      const { m } = now, [good] = now.goods();
      if (!good) m.has = '';
      if (m.has !== 'raw' || (m.left -= now.dt) > 0) return;
      good.done.push(now.id);
      m.has = 'done';
    },
    lay: (now, good) => (now.goods().length || good.what !== 'blank' || good.done.includes(now.id) ? null : upon(1)),
    laid: ({ m, it }) => void ([m.left, m.has] = [it.set.cycle, 'raw']),
    frees: ({ m }) => m.has === 'done',
    says: ({ has, left }) => (has === 'raw' ? { state: 'works', text: `Milling, ${Math.ceil(left)} s left` } : has ? { state: 'blocked', text: 'Done, waits to be emptied' } : { state: 'waits', text: 'Waits for a metal block' }),
    adapt: () => {},
  },
};

interface Job extends Record<string, string | number> { from: string; at: string; to: string; trip: number; work: number; lost: number }

/**
 * Takes from one place, works `at` another, brings to a third; every way with or without a part takes `trip` seconds.
 * At a bench they work on each part for `work` seconds, and are never seen idle. Whoever is `lost` gets nowhere.
 */
export const operator: Kind<Job, { left: number; goes: string; work: number; say: Say }> = {
  id: 'operator', group: 'people', label: 'Operator', hint: '',
  fields: { from: place('Takes from'), at: place('Works at'), to: place('Brings to'), trip: number('Seconds a way', 2), work: number('Seconds a part', 10), lost: number('Finds no way', 0) },
  solids: () => [{ part: 'person', shape: 'drum', at: upon(0), size: [0.5, 0.5, 1.75], moves: true }],
  runs: {
    start: () => ({ left: 0, goes: '', work: 0, say: { state: 'waits', text: 'Waits for a part' } }),
    step(now) {
      const { m, around, it: { set: { from, at, to, trip, work, lost } } } = now, [good] = now.goods(), is = (id: string) => around.layout.items.has(id);
      const bench = is(at) && !around.says(at), raw = bench && !good ? around.offers(at).find((g) => !g.done.includes(at)) : undefined;
      if (lost) return void (m.say = { state: 'blocked', text: 'Can’t get to CNC mill' });
      if (raw) {
        m.say = { state: 'works', text: 'Works at it' };
        if ((m.work += now.dt) >= work) [m.work] = [0, raw.done.push(at)];
        return;
      }
      const done = (id: string) => (is(id) ? around.offers(id) : []).filter((g) => id === from || g.done.includes(id));
      const goal = good ? (is(at) && !good.done.includes(at) ? at : to) : done(at).length ? at : done(from).length && (!is(at) || !around.says(at) || around.says(at)!.state === 'waits') ? from : '';
      const [spot] = good && is(goal) ? around.places(good, goal) : [];
      if (!goal || (good && !spot)) return void (m.say = { state: bench && !good ? 'works' : 'waits', text: good ? 'Waits for room' : is(at) ? 'Waits for CNC mill' : 'Waits for a part' });
      if (m.goes !== goal) [m.goes, m.left] = [goal, trip];
      m.say = { state: 'works', text: 'Carries a part' };
      if ((m.left -= now.dt) > 0) return;
      if (good ? around.put(good, goal, spot) : around.take(done(goal)[0])) m.goes = '';
    },
    frees: () => false,
    says: ({ say }) => say,
    adapt: () => {},
  },
};

interface Station extends Record<string, number> { time: number; bad: number; speed: number }

/** Parts ride through, each stands in the middle for `time` seconds, and every `bad`th is turned down there: it goes out at the side, or is gone where nothing is joined to that. */
export const station: Kind<Station, { rides: Ride[]; left: number; seen: string; count: number; moves: boolean }> = {
  id: 'station', group: 'machines', label: 'Inspection', hint: '',
  fields: { time: number('Time a part', 2), bad: number('Turns down one in', 0), speed: number('Speed', 0.3) },
  solids: () => [{ part: 'belt', shape: 'box', at: upon(0), size: [1, 0.6, HIGH] }],
  ports: () => [{ id: 'in', way: 'in', at: upon(HIGH, -0.5), width: 0.6 }, { id: 'out', way: 'out', at: upon(HIGH, 0.5), width: 0.6 }, { id: 'side', way: 'out', at: upon(HIGH, 0, 0.5, Math.PI / 2), width: 0.6 }],
  runs: {
    start: () => ({ rides: [], left: 0, seen: '', count: 0, moves: false }),
    step(now) {
      const { m, it: { set } } = now, next = m.rides.find((r) => r.s >= 0.5), good = next && now.goods().find((g) => g.id === next.good);
      if (good && !good.done.includes('checked') && m.seen !== good.id) [m.seen, m.left, m.count] = [good.id, set.time, m.count + 1];
      if (m.left > 0) {
        if ((m.left -= now.dt) > 0 || !good) return;
        good.done.push(set.bad && m.count % set.bad === 0 ? 'rejected' : 'checked');
      }
      if (good?.done.includes('rejected')) {
        const aside = now.around.layout.next.has(`${now.id}.side`);
        if (aside && now.ahead('side', good) < good.size[0]) return void (m.moves = false);
        if (!aside) now.drop(good);
        else {
          good.at = upon(HIGH, 0, 0.5, Math.PI / 2);
          now.pass(good, 'side', 0);
        }
      }
      m.moves = ride(now, m.rides, straight(1, HIGH), set.speed * now.dt, OUT) > 0;
    },
    room: (now, _port, good) => room(now, now.m.rides, straight(1, HIGH), OUT, good),
    enter: (now, good, _port, over) => join(now.m.rides, straight(1, HIGH), good, over),
    lay: () => null,
    frees: () => false,
    says: ({ rides, left, moves }) => (left > 0 ? { state: 'works', text: 'Checks a part' } : riding(rides.length, moves)),
    adapt: (now) => keep(now, now.m.rides, straight(1, HIGH), OUT),
  },
};

type Lane = 'in' | 'side';
const LANES: Record<Lane, Way> = { in: straight(1.4, HIGH), side: { length: 1.4, at: (s) => (s < 0.7 ? { x: 0, y: 0.7 - s, z: HIGH, yaw: -Math.PI / 2 } : { x: s - 0.7, y: 0, z: HIGH, yaw: 0 }) } };

const ROUND: Way = { length: 0.35 * Math.PI, radius: 0.7, at: (s) => ({ x: 0.7 * Math.sin(s / 0.7), y: 0.7 - 0.7 * Math.cos(s / 0.7), z: HIGH, yaw: s / 0.7 }) };

/** Two lines become one: one part at a time, by turns while both have one. */
export const merge: Kind<{ speed: number }, { in: Ride[]; side: Ride[]; open: Lane | ''; last: Lane; moves: boolean }> = {
  id: 'merge', group: 'belts', label: 'Merge', hint: '',
  fields: { speed: number('Speed', 0.3) },
  solids: () => [{ part: 'belt', shape: 'box', at: upon(0), size: [1.4, 0.6, HIGH] }],
  ports: () => [{ id: 'in', way: 'in', at: upon(HIGH, -0.7), width: 0.6 }, { id: 'side', way: 'in', at: upon(HIGH, 0, 0.7, -Math.PI / 2), width: 0.6 }, { id: 'out', way: 'out', at: upon(HIGH, 0.7), width: 0.6 }],
  runs: {
    start: () => ({ in: [], side: [], open: '', last: 'side', moves: false }),
    step(now) {
      const { m } = now, near = (l: Lane) => now.coming(l) > -0.1, had = m.in.length + m.side.length, runs = (['in', 'side'] as const).map((l) => ride(now, m[l], LANES[l], now.it.set.speed * now.dt, OUT));
      m.moves = had > 0 && Math.min(...runs) > 0;
      // Whoever is past the joint already goes first.
      if (m.in.length || m.side.length || (m.open && now.coming(m.open) > 1e-6)) return;
      const other: Lane = m.last === 'in' ? 'side' : 'in';
      m.open = near(other) ? other : near(m.last) ? m.last : '';
    },
    room: (now, port, good) => (now.m.open === port && !now.m[port as Lane].some((r) => r.good !== good.id) ? 1.4 : 0),
    enter: ({ m }, good, port, over) => (join(m[port as Lane], LANES[port as Lane], good, over), void (m.last = port as Lane)),
    lay: () => null,
    says: (m) => riding(m.in.length + m.side.length, m.moves),
  },
};

/** One line becomes two: by turns, past a way that is full, or with one kind of part sent to the side and waited for. */
export const split: Kind<{ sends: string; speed: number }, { rides: Ride[]; last: string; moves: boolean }> = {
  id: 'split', group: 'belts', label: 'Split', hint: '',
  fields: { sends: { type: 'choice', label: 'Sends aside', options: [['turn', 'In turn'], ['blank', 'Blanks']], start: 'turn' }, speed: number('Speed', 0.3) },
  solids: () => [{ part: 'belt', shape: 'box', at: upon(0), size: [1, 0.6, HIGH] }],
  ports: () => [{ id: 'in', way: 'in', at: upon(HIGH, -0.5), width: 0.6 }, { id: 'out', way: 'out', at: upon(HIGH, 0.5), width: 0.6 }, { id: 'side', way: 'out', at: upon(HIGH, 0, 0.5, Math.PI / 2), width: 0.6 }],
  runs: {
    start: () => ({ rides: [], last: 'side', moves: false }),
    step(now) {
      const { m, it: { set } } = now, first = now.goods().find((g) => g.id === m.rides[0]?.good), next = m.last === 'side' ? 'out' : 'side', free = (port: string) => !!first && now.ahead(port, first) >= first.size[0];
      m.moves = ride(now, m.rides, straight(1, HIGH), set.speed * now.dt, { port: 'none' }) > 0;
      const port = set.sends === 'turn' ? (free(next) ? next : m.last) : first?.what === set.sends ? 'side' : 'out';
      if (!first || m.moves || !free(port)) return;
      first.at = port === 'out' ? upon(HIGH, 0.5) : upon(HIGH, 0, 0.5, Math.PI / 2);
      [m.last, m.moves] = [port, true];
      m.rides.shift();
      now.pass(first, port, 0);
    },
    room: (now, _port, good) => room(now, now.m.rides, straight(1, HIGH), { port: 'none' }, good),
    enter: ({ m }, good, _port, over) => join(m.rides, straight(1, HIGH), good, over),
    lay: () => null,
    says: ({ rides, moves }) => riding(rides.length, moves),
  },
};

/** To the left by a quarter turn. */
export const bend: Kind<{ speed: number }, { rides: Ride[]; moves: boolean }> = {
  id: 'bend', group: 'belts', label: 'Curve', hint: '',
  fields: { speed: number('Speed', 0.3) },
  solids: () => [{ part: 'belt', shape: 'box', at: upon(0), size: [0.7, 0.7, HIGH] }],
  ports: () => [{ id: 'in', way: 'in', at: upon(HIGH), width: 0.6 }, { id: 'out', way: 'out', at: upon(HIGH, 0.7, 0.7, Math.PI / 2), width: 0.6 }],
  runs: {
    start: () => ({ rides: [], moves: false }),
    step: (now) => void (now.m.moves = ride(now, now.m.rides, ROUND, now.it.set.speed * now.dt, OUT) > 0),
    room: (now, _port, good) => room(now, now.m.rides, ROUND, OUT, good),
    enter: ({ m }, good, _port, over) => join(m.rides, ROUND, good, over),
    says: ({ rides, moves }) => riding(rides.length, moves),
  },
};

/** Metal blocks would tip over on them, and stand before them. */
export const rollers: typeof belt = {
  ...belt, id: 'rollers', label: 'Rollers',
  runs: {
    ...belt.runs!,
    room: (now, port, good) => (good.what === 'blank' ? 0 : belt.runs!.room!(now, port, good)),
    says: (m) => (m.rides.length ? riding(m.rides.length, m.moving) : { state: 'blocked', text: 'Metal blocks are too small for rollers', wrong: true }),
  },
};

/** Its belt has a speed to set like any other. */
const feed: Kind = { ...infeed, fields: { ...infeed.fields, speed: number('Speed', 0.3) } };

export const BELTS = [belt, feed, outfeed, merge, split, bend, rollers], MACHINES = [mill, station], PEOPLE = [operator];
