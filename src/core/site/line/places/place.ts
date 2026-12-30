/** One place of a line that something is built on: each unit stops there, once or twice, until the robots that work on it are through and out of its way. */
import { upon } from '../../frames';
import type { Kind, Made, NumberField } from '../../kind';
import { productOf } from '../../products/all';
import { COLOURS, type ColourId } from '../../products/colours';
import { aOf, capital } from '../../products/words';
import type { Now, Say } from '../../run/behaviour';
import { isToPaint } from '../crafts/paint';
import { FIRST, LENGTH, PRODUCT, SPEED } from '../fields';
import { type Rides, type Run, comesIn, goOn, keepRides, noRides, roomFor, runIn, standing } from './rides';
import { LINE, type LineSet, bed, longer, portOf } from './size';
import { BY_TURNS, NONE, colourOn, startsAs } from './start';

export type PlaceSet = LineSet & { stops: '1' | '2'; apart: number; wait: number; colour: string; first: string };

export interface PlaceMemory extends Rides {
  /** So many robots are still at work on the unit that stands there, or have yet to begin; where none does, so many are in the way of the next one. */
  busy: number;
  /** So many units have been given their colour here. */
  painted: number;
}

const APART: NumberField = { type: 'number', label: 'Between the stops', min: 0.5, max: 3, step: 0.05, start: 2, unit: 'm', when: ['stops', '2'] };
/** Robots that find no room at the ends of a unit have some if the place is so much longer (m); and those that don't get to all of it may from two stops, best so far apart that either shows them one half of it. */
const LONGER = [1, 2], HALVES = [0.5, 0.35, 0.2];

export const isTwice = ({ stops }: PlaceSet): boolean => stops === '2';
/** A place where units stop twice is that much longer, so that they have as much room as ever. */
export const longOf = (set: PlaceSet): number => set.length + (isTwice(set) ? set.apart : 0);

/** Where the middle of a unit is when it stands there, from the middle of the place. */
export const stopsOf = (set: PlaceSet): number[] => (isTwice(set) ? [-set.apart / 2, set.apart / 2] : [0]);

export const runOf = ({ set }: Made<PlaceSet>): Run => runIn(set, stopsOf(set), longOf(set));

/** A body gets its colour from the place where it is painted, as soon as it stands there. */
function colours(now: Now<PlaceSet, PlaceMemory>): void {
  const { m, it: { set }, id, around } = now, ride = standing(m), unit = ride && now.goods().find((g) => g.id === ride.good);
  if (!unit || unit.begun?.colour || !isToPaint(unit) || !around.crew(id).some((c) => c.does === 'paint')) return;
  unit.begun = { ...unit.begun, colour: set.colour === BY_TURNS ? colourOn(productOf(set.product), around.layout.items.get(id)!.item.at, -m.painted) : (set.colour as ColourId) };
  m.painted++;
}

/** All who work on it are through with the unit as it stands there, and out of its way. */
function isDone({ m, it: { set }, id, around }: Now<PlaceSet, PlaceMemory>): boolean {
  m.busy = around.crew(id).filter((c) => c.gets && (c.through !== m.n || !c.clear)).length;
  return !m.busy && m.t >= set.wait;
}

const inTheWay = ({ id, around }: Now<PlaceSet, PlaceMemory>): number => around.crew(id).filter((c) => c.gets && !c.clear).length;

function says({ rides, stands, busy, full, ends, t }: PlaceMemory, { set }: Made<PlaceSet>): Say {
  const product = productOf(set.product), one = aOf(product);
  if (!rides.length) return { state: 'waits', text: busy ? 'Waits for a robot to make way' : `Waits for ${one}` };
  if (!stands) return { state: 'works', text: `${capital(one)} goes on`, passing: true };
  if (busy) return { state: 'works', text: `${busy > 1 ? `${busy} robots work` : 'A robot works'} on ${one}` };
  if (ends) return { state: 'blocked', text: 'The line ends here', wrong: true };
  return full ? { state: 'blocked', text: 'Waits for room further on', room: true } : { state: 'works', text: `The ${product.one} goes on in ${Math.max(1, Math.ceil(set.wait - t))} s` };
}

export const place: Kind<PlaceSet, PlaceMemory> = {
  id: 'station',
  group: 'belts',
  label: 'Station',
  hint: 'What is built stops here for robots to work on it',
  fields: {
    product: PRODUCT,
    stops: { type: 'choice', label: 'Each one stops', hint: 'Twice where robots can’t get to all of it at once', options: [['1', 'Once'], ['2', 'Twice']], start: '1' },
    apart: APART,
    wait: { type: 'number', label: 'Stands for at least', min: 0, max: 600, step: 5, start: 0, unit: 's' },
    colour: { type: 'choice', label: 'Paint', hint: 'Where robots paint it', when: ({ product }) => productOf(product).steps.includes('painted'), options: [[BY_TURNS, 'All colors by turns'], ...Object.entries(COLOURS).map(([id, { label }]) => [id, label] as const)], start: BY_TURNS },
    first: FIRST,
    length: LENGTH,
    speed: SPEED,
  },
  solids: ({ set }) => [bed(longOf(set))],
  stops: ({ set }) => stopsOf(set),
  eases({ set }) {
    const { min, max, step } = APART, long = productOf(set.product).box.map(([x]) => x), apart = (share: number) => +Math.min(Math.max(Math.round((share * (long[1] - long[0])) / step) * step, min), max).toFixed(2);
    const longer = LONGER.map((by) => ({ length: set.length + by })).filter(({ length }) => length <= LENGTH.max), twice = [...new Set(HALVES.map(apart))].filter((by) => !isTwice(set) || by !== set.apart).map((by) => ({ stops: '2', apart: by }));
    // Another distance costs no time, a second stop does.
    return isTwice(set) ? [...twice, ...longer] : [...longer, ...twice];
  },
  ports: ({ set }) => { const half = longOf(set) / 2; return [portOf('in', -half), portOf('out', half)]; },
  grips: ({ set }) => longer(longOf(set)),
  stock({ set }, stands) {
    const product = productOf(set.product);
    return set.first === NONE ? [] : [{ what: product.id, at: upon(LINE.high, stopsOf(set)[0]), done: startsAs(product, set.first, stands) }];
  },
  runs: {
    start: () => ({ ...noRides(), busy: 0, painted: 0 }),
    step(now) {
      goOn(now, runOf(now.it), { isDone: () => isDone(now) });
      colours(now);
      if (!now.m.stands) now.m.busy = inTheWay(now);
    },
    says,
    room: (now, _port, good) => (inTheWay(now) ? 0 : roomFor(now, runOf(now.it), good)),
    enter: (now, good, _port, over) => comesIn(now, runOf(now.it), good, over),
    lay: () => null,
    frees: () => false,
    adapt: (now) => keepRides(now, runOf(now.it)),
  },
};
