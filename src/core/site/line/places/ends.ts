/** Where units come onto the line, and where they leave it: closed boxes with a quick door, so that nobody sees the next one put on its skid, or the last one driven off. */
import { upon } from '../../frames';
import { becomes } from '../../goods';
import type { Kind, Made, NumberField, Solid } from '../../kind';
import { productIn, productOf } from '../../products/all';
import { upTo } from '../../products/steps';
import { aOf } from '../../products/words';
import type { Say } from '../../run/behaviour';
import { housing, isUnder, leaves, lifted, openings } from './box';
import { type Rides, comesIn, goOn, keepRides, noRides, type Run, roomFor } from './rides';
import { LINE, type LineSet, SPEED, bed, lengthOf, portOf, roomIn } from './size';
import { stateField } from './start';

interface EndMemory extends Rides {
  /** How far up its door is (m). */
  up: number;
  /** Seconds until the next one may go, or until the last one is driven off. */
  wait: number;
  count: number;
}

/** So long it takes to drive a unit off its skid (s). */
const OFF = 8;
const run = (set: LineSet): Run => ({ long: lengthOf(set), stops: [lengthOf(set) / 2], speed: set.speed, half: roomIn(set).half });
const start = (): EndMemory => ({ ...noRides(), up: 0, wait: 0, count: 0 });
const solids = ({ set }: Made<LineSet>): Solid[] => [bed(lengthOf(set)), { ...housing(set), beyond: true }];

const every: NumberField = { type: 'number', label: 'One every', hint: '0 is as soon as there is room', min: 0, max: 600, step: 5, start: 0, unit: 's' };

export const lineStart: Kind<LineSet & { what: string; every: number }, EndMemory> = {
  id: 'linestart',
  group: 'belts',
  label: 'Line start',
  hint: 'What is built comes onto its line here',
  fields: { what: stateField('What comes', 'roof', false), every, speed: SPEED },
  solids,
  ports: ({ set }) => [portOf('out', lengthOf(set) / 2)],
  opens: openings,
  runs: {
    start,
    step(now) {
      const { m, dt, it: { set } } = now, product = productOf(set.product), { high } = roomIn(set).way;
      let calls = false;
      goOn(now, run(set), {
        isDone: () => m.wait <= 0,
        opens: () => (calls = true) && m.up >= high,
        goes: () => void ([m.wait, m.count] = [set.every, m.count + 1]),
      });
      m.wait = Math.max(0, m.wait - dt);
      m.up = lifted(m.up, calls || leaves(now), dt, high);
      // Behind the shut door the next one is put on.
      if (!m.rides.length && !m.up) becomes(now.make(product.id, upon(LINE.high)), upTo(product, set.what));
    },
    frees: () => false,
    lay: () => null,
    says: ({ wait, full, ends, stands }, { set }): Say => {
      if (ends) return { state: 'blocked', text: 'The line ends here', wrong: true };
      if (full) return { state: 'blocked', text: 'Waits for room on the line', room: true };
      return { state: 'works', text: stands && wait > 0 ? `Next one in ${Math.ceil(wait)} s` : `Sends ${aOf(productOf(set.product))}` };
    },
    adapt(now) {
      keepRides(now, run(now.it.set));
      for (const unit of now.goods()) if (now.m.rides.some((r) => r.good === unit.id && r.stop === 0)) becomes(unit, upTo(productIn(unit.what), now.it.set.what));
      now.m.wait = Math.min(now.m.wait, now.it.set.every);
    },
  },
};

export const lineEnd: Kind<LineSet, EndMemory> = {
  id: 'lineend',
  group: 'belts',
  label: 'Line end',
  hint: 'What is finished leaves its line here and is counted',
  fields: { speed: SPEED },
  solids,
  ports: ({ set }) => [portOf('in', -lengthOf(set) / 2)],
  opens: openings,
  runs: {
    start: ({ set }) => ({ ...start(), up: roomIn(set).way.high }),
    step(now) {
      const { m, dt, it: { set } } = now, isIn = (r: Rides['rides'][number]) => !isUnder(set, r.s - lengthOf(set) / 2, -1);
      goOn(now, run(set), { isDone: () => false });
      const [unit] = m.rides;
      m.wait = Math.max(0, m.wait - dt);
      m.up = lifted(m.up, unit ? !isIn(unit) : !m.wait, dt, roomIn(set).way.high);
      if (!unit || m.up) return;
      now.drop(now.goods().find((g) => g.id === unit.good)!);
      [m.rides, m.count, m.wait] = [[], m.count + 1, OFF];
    },
    room: (now) => (now.m.up >= roomIn(now.it.set).way.high ? roomFor(now, run(now.it.set)) : 0),
    enter: (now, good, _port, over) => comesIn(now, run(now.it.set), good, over),
    frees: () => false,
    lay: () => null,
    says({ rides, wait }, { set }): Say {
      const one = aOf(productOf(set.product));
      return rides.length ? { state: 'works', text: `Takes ${one}` } : wait > 0 ? { state: 'works', text: `Takes ${one} off its skid` } : { state: 'waits', text: `Waits for ${one}` };
    },
    adapt: (now) => keepRides(now, run(now.it.set)),
  },
};
