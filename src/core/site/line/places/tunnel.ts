/** What a unit goes through by itself: the primer and the oven, shut behind quick doors, and the arches of light where its paint is looked at. */
import { upon } from '../../frames';
import { becomes } from '../../goods';
import type { Kind, Solid } from '../../kind';
import { productOf } from '../../products/all';
import { aOf, capital } from '../../products/words';
import type { Now, Say } from '../../run/behaviour';
import { FIRST, LENGTH, PRODUCT, SPEED } from '../fields';
import { housing, isUnder, leaves, lifted, openings } from './box';
import { type Rides, comesIn, goOn, keepRides, noRides, roomFor, runIn } from './rides';
import { LINE, type LineSet, bed, longer, portOf, roomIn } from './size';
import { NONE, startsAs } from './start';

export type TunnelSet = LineSet & { type: 'primer' | 'oven' | 'light'; time: number; first: string };

export interface TunnelMemory extends Rides {
  /** How far up its doors are (m): where units come in, and where they go out. */
  in: number;
  out: number;
}

/** The arches: how thick each is, about how far apart, how far from the ends of the place the outer ones are, and how much wider and higher they are than what goes by (m). */
const ARCH = { thick: 0.12, every: 0.88, in: 0.8, wide: 0.9, high: 0.65 };

export interface Arches {
  /** Where each is along the line. */
  at: readonly number[];
  wide: number;
  high: number;
  thick: number;
}

export function archesOf(set: LineSet): Arches {
  const { passes } = roomIn(set), long = set.length - 2 * ARCH.in, many = Math.max(2, Math.round(long / ARCH.every) + 1);
  return { at: Array.from({ length: many }, (_, i) => (i / (many - 1) - 0.5) * long), wide: +(2 * passes.side + ARCH.wide).toFixed(3), high: +(passes.high + ARCH.high).toFixed(3), thick: ARCH.thick };
}

/** Which step of a product it is there for, what goes on meanwhile, and what is said of a product that hasn't got that step. */
const DOES: Record<TunnelSet['type'], { step: string; says(one: string): string; none: string }> = {
  primer: { step: 'primed', says: (one) => `Primes ${one}`, none: 'get no primer' },
  oven: { step: 'painted', says: () => 'Dries the paint', none: 'have no paint to dry' },
  light: { step: 'checked', says: (one) => `Checks ${one}`, none: 'aren’t checked' },
};

/** The step that this is about. */
const stepIn = ({ type }: TunnelSet): string => DOES[type].step;

/** Whether anything is done in there to what is built; else that only goes through. The oven leaves the paint as it is. */
const isFor = (set: TunnelSet): boolean => productOf(set.product).steps.includes(stepIn(set));
const gives = (set: TunnelSet): boolean => set.type !== 'oven' && isFor(set);

const TYPES = [['primer', 'Primer'], ['oven', 'Oven'], ['light', 'Light check']] as const;
const isShut = ({ type }: TunnelSet): boolean => type !== 'light';

function arches(set: TunnelSet): Solid[] {
  const { at, wide, high, thick } = archesOf(set);
  return at.flatMap((x) => [1, -1].map((s): Solid => ({ part: 'light', shape: 'box', at: upon(0, x, (s * (wide - thick)) / 2), size: [thick, thick, high] })));
}

export const tunnel: Kind<TunnelSet, TunnelMemory> = {
  id: 'tunnel',
  group: 'machines',
  label: 'Tunnel',
  hint: 'Primes, dries or checks what goes through',
  fields: {
    product: PRODUCT,
    type: { type: 'choice', label: 'What it does', options: TYPES, start: 'primer' },
    time: { type: 'number', label: 'Takes', min: 5, max: 600, step: 5, start: 60, unit: 's' },
    first: FIRST,
    length: LENGTH,
    speed: SPEED,
  },
  names: ({ type }) => TYPES.find(([id]) => id === type)![1],
  solids: ({ set }) => [bed(set.length), ...(isShut(set) ? [housing(set)] : arches(set))],
  grips: ({ set: { length } }) => longer(length),
  ports: ({ set: { length } }) => [portOf('in', -length / 2), portOf('out', length / 2)],
  opens: openings,
  does: ({ set }) => (gives(set) ? [stepIn(set)] : []),
  stock({ set }, stands) {
    const product = productOf(set.product);
    return set.first === NONE ? [] : [{ what: product.id, at: upon(LINE.high), done: startsAs(product, set.first, stands) }];
  },
  runs: {
    start: ({ set }) => ({ ...noRides(), in: set.first === NONE ? roomIn(set).way.high : 0, out: 0 }),
    step(now) {
      const { m, dt, it: { set } } = now, step = stepIn(set), { half, way: { high } } = roomIn(set);
      let calls = false;
      goOn(now, runIn(set), {
        isDone: () => !isFor(set) || m.t >= set.time,
        opens: () => (calls = true) && (!isShut(set) || (m.in >= high && m.out >= high)),
        goes: (unit) => { if (gives(set) && !unit.done.includes(step)) becomes(unit, [...unit.done, step]); },
      });
      // The way in stands open until there is a unit all the way inside, and again as soon as that one goes on.
      const last = m.rides.at(-1), isIn = !!last && last.stop === 0 && !isUnder(set, last.s - set.length / 2, -1) && last.s > half;
      m.in = lifted(m.in, calls || !isIn, dt, high);
      m.out = lifted(m.out, calls || leaves(now), dt, high);
    },
    room: (now, _port, good) => (isShut(now.it.set) && now.m.in < roomIn(now.it.set).way.high ? 0 : roomFor(now, runIn(now.it.set), good)),
    enter: (now, good, _port, over) => comesIn(now, runIn(now.it.set), good, over),
    frees: () => false,
    lay: () => null,
    says({ rides, stands, full, ends, t }, { set }): Say {
      const product = productOf(set.product), one = aOf(product);
      if (!isFor(set) && !ends && !full) return { state: 'waits', text: `${capital(product.many)} ${DOES[set.type].none}` };
      if (!rides.length) return { state: 'waits', text: `Waits for ${one}` };
      if (!stands) return { state: 'works', text: `${capital(one)} goes on`, passing: true };
      if (ends) return { state: 'blocked', text: 'The line ends here', wrong: true };
      return full ? { state: 'blocked', text: 'Waits for room further on', room: true } : { state: 'works', text: `${DOES[set.type].says(one)}, ${Math.max(1, Math.ceil(set.time - t))} s left` };
    },
    adapt: (now: Now<TunnelSet, TunnelMemory>) => keepRides(now, runIn(now.it.set)),
  },
};
