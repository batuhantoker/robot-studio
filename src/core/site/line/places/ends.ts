/** Where cars come onto the line, and where they leave it: closed boxes with a quick door, so that nobody sees the next one put on its skid, or the last one driven off. */
import { upon } from '../../frames';
import { becomes } from '../../goods';
import type { Kind, NumberField, Solid } from '../../kind';
import { type Step, upTo } from '../../products/car/steps';
import type { Say } from '../../run/behaviour';
import { WAY, housing, isUnder, leaves, lifted, openings } from './box';
import { type Cars, comesIn, goOn, keepCars, noCars, type Run, roomFor } from './cars';
import { LINE, SPEED, bed, portOf } from './size';
import { carField } from './start';

interface EndMemory extends Cars {
  /** How far up its door is (m). */
  up: number;
  /** Seconds until the next one may go, or until the last one is driven off. */
  wait: number;
  count: number;
}

const HALFWAY = LINE.pitch / 2;
/** So long it takes to drive a car off its skid (s). */
const OFF = 8;
const run = (speed: number): Run => ({ long: LINE.pitch, stops: [HALFWAY], speed });
const start = (): EndMemory => ({ ...noCars(), up: 0, wait: 0, count: 0 });
const solids = (): Solid[] => [bed(LINE.pitch), { ...housing(), beyond: true }];
const xOf = (s: number): number => s - HALFWAY;

const every: NumberField = { type: 'number', label: 'One every', hint: '0 is as soon as there is room', min: 0, max: 600, step: 5, start: 0, unit: 's' };

export const carsIn: Kind<{ what: string; every: number; speed: number }, EndMemory> = {
  id: 'carsin',
  group: 'belts',
  label: 'Cars in',
  hint: 'Car bodies come onto their line here',
  fields: { what: carField('What comes', 'roof', false), every, speed: SPEED },
  solids,
  ports: () => [portOf('out', HALFWAY)],
  opens: openings,
  runs: {
    start,
    step(now) {
      const { m, dt, it: { set } } = now;
      let calls = false;
      goOn(now, run(set.speed), {
        isDone: () => m.wait <= 0,
        opens: () => (calls = true) && m.up >= WAY.high,
        goes: () => void ([m.wait, m.count] = [set.every, m.count + 1]),
      });
      m.wait = Math.max(0, m.wait - dt);
      m.up = lifted(m.up, calls || leaves(now), dt);
      // Behind the shut door the next one is put on.
      if (!m.rides.length && !m.up) becomes(now.make('car', upon(LINE.high)), upTo(set.what as Step));
    },
    frees: () => false,
    lay: () => null,
    says: ({ wait, full, ends, stands }): Say => {
      if (ends) return { state: 'blocked', text: 'The line ends here', wrong: true };
      if (full) return { state: 'blocked', text: 'Waits for room on the line', room: true };
      return { state: 'works', text: stands && wait > 0 ? `Next one in ${Math.ceil(wait)} s` : 'Sends a car' };
    },
    adapt(now) {
      keepCars(now, run(now.it.set.speed));
      for (const car of now.goods()) if (now.m.rides.some((r) => r.good === car.id && r.stop === 0)) becomes(car, upTo(now.it.set.what as Step));
      now.m.wait = Math.min(now.m.wait, now.it.set.every);
    },
  },
};

export const carsOut: Kind<{ speed: number }, EndMemory> = {
  id: 'carsout',
  group: 'belts',
  label: 'Cars out',
  hint: 'Cars leave their line here and are counted',
  fields: { speed: SPEED },
  solids,
  ports: () => [portOf('in', -HALFWAY)],
  opens: openings,
  runs: {
    start: () => ({ ...start(), up: WAY.high }),
    step(now) {
      const { m, dt, it: { set } } = now, isIn = (r: Cars['rides'][number]) => !isUnder(xOf(r.s), -1);
      goOn(now, run(set.speed), { isDone: () => false });
      const [car] = m.rides;
      m.wait = Math.max(0, m.wait - dt);
      m.up = lifted(m.up, car ? !isIn(car) : !m.wait, dt);
      if (!car || m.up) return;
      now.drop(now.goods().find((g) => g.id === car.good)!);
      [m.rides, m.count, m.wait] = [[], m.count + 1, OFF];
    },
    room: (now) => (now.m.up >= WAY.high ? roomFor(now, run(now.it.set.speed)) : 0),
    enter: (now, good, _port, over) => comesIn(now, run(now.it.set.speed), good, over),
    frees: () => false,
    lay: () => null,
    says: ({ rides, wait }): Say => (rides.length ? { state: 'works', text: 'Takes a car' } : wait > 0 ? { state: 'works', text: 'Drives a car off' } : { state: 'waits', text: 'Waits for a car' }),
    adapt: (now) => keepCars(now, run(now.it.set.speed)),
  },
};
