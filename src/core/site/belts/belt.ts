/** A straight belt conveyor. */
import { endsOf, upon } from '../frames';
import type { Kind, Solid } from '../kind';
import type { Pose } from '../types';
import { type Ride, join, layOn, ride, room, straight } from './ride';

interface Set extends Record<string, number | boolean> {
  length: number;
  width: number;
  height: number;
  speed: number;
  hold: boolean;
}

export interface BeltMemory {
  rides: Ride[];
  /** How far the belt has run (m). */
  ran: number;
  moving: boolean;
}

/** The frame beside the belt (m), and how deep it hangs below the surface. */
const SIDE = 0.04, DEEP = 0.12;
const LEGS = 1.5;

/** Legs under a conveyor `length` long: where along it they stand. */
export function legsOf(length: number): number[] {
  const n = Math.max(2, Math.ceil((length - 0.3) / LEGS) + 1);
  return Array.from({ length: n }, (_, i) => -length / 2 + 0.15 + ((length - 0.3) * i) / (n - 1));
}

export const belt: Kind<Set, BeltMemory> = {
  id: 'belt',
  group: 'belts',
  label: 'Belt conveyor',
  hint: 'Carries goods straight on',
  fields: {
    length: { type: 'number', label: 'Length', min: 0.5, max: 12, step: 0.1, start: 2, unit: 'm' },
    width: { type: 'number', label: 'Width', min: 0.2, max: 1, step: 0.05, start: 0.5, unit: 'm' },
    height: { type: 'number', label: 'Height', min: 0.3, max: 1.2, step: 0.05, start: 0.75, unit: 'm' },
    speed: { type: 'number', label: 'Speed', min: 0.05, max: 1, step: 0.05, start: 0.25, unit: 'm/s' },
    hold: { type: 'switch', label: 'Hold goods at the end', hint: 'Until someone takes them', start: false },
  },
  solids: ({ set: { length, width, height } }): Solid[] => [
    { part: 'belt', shape: 'box', at: upon(height - DEEP), size: [length, width + 2 * SIDE, DEEP], top: true },
    ...legsOf(length).map((x): Solid => ({ part: 'leg', shape: 'box', at: upon(0, x), size: [0.05, width + 2 * SIDE, height - DEEP] })),
  ],
  ports: ({ set: { length, width, height } }) => [
    { id: 'in', way: 'in', at: upon(height, -length / 2), width },
    { id: 'out', way: 'out', at: upon(height, length / 2), width },
  ],
  grips: ({ set: { length } }) => endsOf(length).map((at, i) => ({ field: 'length', per: 1, at, across: 1 - i })),
  stands: ({ set: { width, length } }) => [1, -1].map((side) => ({ x: length / 2 - 0.3, y: side * (width / 2 + 0.4), yaw: (-side * Math.PI) / 2 })),
  nests: ({ set: { length, height } }) => Array.from({ length: Math.floor(length / 0.1) }, (_, i): Pose => upon(height, -length / 2 + 0.05 + i * 0.1)),
  runs: {
    start: () => ({ rides: [], ran: 0, moving: false }),
    step(now) {
      const { set: { length, height, speed, hold } } = now.it, m = now.m;
      const run = ride(now, m.rides, straight(length, height), speed * now.dt, { port: 'out', hold });
      m.moving = run > 0;
      m.ran = (m.ran + run) % 1000;
    },
    room: (now) => room(now, now.m.rides, straight(now.it.set.length, now.it.set.height), 'out'),
    enter: (now, good, _port, over) => join(now.m.rides, straight(now.it.set.length, now.it.set.height), good, over),
    lay: (now, good, at) => layOn(now, now.m.rides, straight(now.it.set.length, now.it.set.height), now.it.set.width, good, at),
    says: ({ rides, moving }) => (!rides.length ? { state: 'waits', text: 'Empty' } : moving ? { state: 'works', text: 'Runs' } : { state: 'blocked', text: 'Goods wait at the end' }),
    // Goods keep their distance from the start; those past a shorter belt's end are gone with the next step.
    adapt: (m, { set }) => ({ ...m, rides: m.rides.filter((r) => r.s <= set.length) }),
  },
};
