/** What a car goes through by itself: the primer and the oven, shut behind quick doors, and the arches of light where its paint is looked at. */
import { upon } from '../../frames';
import { becomes } from '../../goods';
import type { Kind, Solid } from '../../kind';
import type { Step } from '../../products/car/steps';
import type { Now, Say } from '../../run/behaviour';
import { WAY, housing, isUnder, leaves, lifted, openings } from './box';
import { type Cars, comesIn, goOn, keepCars, noCars, type Run, roomFor } from './cars';
import { HALF, LINE, SPEED, bed, portOf } from './size';
import { NONE, carField, doneAs } from './start';

export interface TunnelSet extends Record<string, number | string> {
  type: 'primer' | 'oven' | 'light';
  time: number;
  car: string;
  speed: number;
}

export interface TunnelMemory extends Cars {
  /** How far up its doors are (m): where cars come in, and where they go out. */
  in: number;
  out: number;
}

/** The arches: how many, over how much of the line, how wide and high each is and how thick (m). */
export const ARCHES = { many: 6, long: 4.4, wide: 3, high: 2.9, thick: 0.12 };
export const xOfArch = (i: number): number => (i / (ARCHES.many - 1) - 0.5) * ARCHES.long;

/** What has been done to a car that has been through, and what is going on meanwhile. */
const DOES: Record<TunnelSet['type'], { done?: Step; says: string }> = {
  primer: { done: 'primed', says: 'Primes a body' },
  oven: { says: 'Dries the paint' },
  light: { done: 'checked', says: 'Checks a car' },
};

const HALFWAY = LINE.pitch / 2;
const run = (speed: number): Run => ({ long: LINE.pitch, stops: [HALFWAY], speed });
const isShut = ({ type }: TunnelSet): boolean => type !== 'light';

function arches(): Solid[] {
  const { many, wide, high, thick } = ARCHES;
  return Array.from({ length: many }, (_, i) => xOfArch(i)).flatMap((x) => [1, -1].map((s): Solid => ({ part: 'light', shape: 'box', at: upon(0, x, (s * (wide - thick)) / 2), size: [thick, thick, high] })));
}

export const tunnel: Kind<TunnelSet, TunnelMemory> = {
  id: 'cartunnel',
  group: 'machines',
  label: 'Car tunnel',
  hint: 'Primes, dries or checks a car all around',
  fields: {
    type: { type: 'choice', label: 'What it does', options: [['primer', 'Primer'], ['oven', 'Oven'], ['light', 'Light check']], start: 'primer' },
    time: { type: 'number', label: 'Takes', min: 5, max: 600, step: 5, start: 60, unit: 's' },
    car: carField('Car at the start', NONE),
    speed: SPEED,
  },
  solids: ({ set }) => [bed(LINE.pitch), ...(isShut(set) ? [housing()] : arches())],
  ports: () => [portOf('in', -HALFWAY), portOf('out', HALFWAY)],
  opens: openings,
  stock: ({ set }, stands) => (set.car === NONE ? [] : [{ what: 'car', at: upon(LINE.high), done: doneAs(set.car, stands) }]),
  runs: {
    start: ({ set }) => ({ ...noCars(), in: set.car === NONE ? WAY.high : 0, out: 0 }),
    step(now) {
      const { m, dt, it: { set } } = now, { done } = DOES[set.type];
      let calls = false;
      goOn(now, run(set.speed), {
        isDone: () => m.t >= set.time,
        opens: () => (calls = true) && (!isShut(set) || (m.in >= WAY.high && m.out >= WAY.high)),
        goes: (car) => { if (done && !car.done.includes(done)) becomes(car, [...car.done, done]); },
      });
      // The way in stands open until there is a car all the way inside, and again as soon as that one goes on.
      const last = m.rides.at(-1), isIn = !!last && last.stop === 0 && !isUnder(last.s - HALFWAY, -1) && last.s > HALF;
      m.in = lifted(m.in, calls || !isIn, dt);
      m.out = lifted(m.out, calls || leaves(now), dt);
    },
    room: (now) => (isShut(now.it.set) && now.m.in < WAY.high ? 0 : roomFor(now, run(now.it.set.speed))),
    enter: (now, good, _port, over) => comesIn(now, run(now.it.set.speed), good, over),
    frees: () => false,
    lay: () => null,
    says({ rides, stands, full, ends, t }, { set }): Say {
      if (!rides.length) return { state: 'waits', text: 'Waits for a car' };
      if (!stands) return { state: 'works', text: 'A car goes on', passing: true };
      if (ends) return { state: 'blocked', text: 'The line ends here', wrong: true };
      return full ? { state: 'blocked', text: 'Waits for room further on', room: true } : { state: 'works', text: `${DOES[set.type].says}, ${Math.max(1, Math.ceil(set.time - t))} s left` };
    },
    adapt: (now: Now<TunnelSet, TunnelMemory>) => keepCars(now, run(now.it.set.speed)),
  },
};
