/** A straight belt conveyor. */
import { endsOf, upon } from '../frames';
import type { Kind, Made, Solid } from '../kind';
import type { Pose } from '../types';
import { type Ride, type Way, join, keep, layOn, ride, room, settle, straight } from './ride';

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
/** Room for goods over the surface, and beside the frame, where it goes through a wall (m). */
const OVER = 0.4, BESIDE = 0.05;

/** Legs under a conveyor `length` long: where along it they stand. */
export function legsOf(length: number): number[] {
  const n = Math.max(2, Math.ceil((length - 0.3) / LEGS) + 1);
  return Array.from({ length: n }, (_, i) => -length / 2 + 0.15 + ((length - 0.3) * i) / (n - 1));
}

const line = ({ set: { length, height } }: Made<Set>): Way => straight(length, height);

export const belt: Kind<Set, BeltMemory> = {
  id: 'belt',
  group: 'belts',
  label: 'Belt',
  hint: 'Carries goods straight on',
  fields: {
    length: { type: 'number', label: 'Length', min: 0.5, max: 12, step: 0.1, start: 2, unit: 'm' },
    width: { type: 'number', label: 'Width', min: 0.2, max: 1, step: 0.05, start: 0.6, unit: 'm' },
    height: { type: 'number', label: 'Height', min: 0.3, max: 1.2, step: 0.05, start: 0.85, unit: 'm' },
    speed: { type: 'number', label: 'Speed', min: 0.05, max: 1, step: 0.05, start: 0.3, unit: 'm/s' },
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
  opens: ({ set: { length, width, height } }) => [{ part: 'gap', shape: 'box', at: upon(0), size: [length, width + 2 * (SIDE + BESIDE), height + OVER] }],
  grips: ({ set: { length } }) => endsOf(length).map((at, i) => ({ field: 'length', per: 1, at, across: 1 - i })),
  // From its end back to its start, on both sides, so that every good on it can be reached.
  stands({ set: { width, length } }) {
    const far = Math.max(0, length / 2 - 0.3), n = Math.ceil((2 * far) / 0.7);
    return Array.from({ length: n + 1 }, (_, i) => far - (2 * far * i) / Math.max(1, n)).flatMap((x) => [1, -1].map((side) => ({ x, y: side * (width / 2 + 0.4), yaw: (-side * Math.PI) / 2 })));
  },
  nests: ({ set: { length, height } }) => Array.from({ length: Math.floor(length / 0.1) }, (_, i): Pose => upon(height, -length / 2 + 0.05 + i * 0.1)),
  runs: {
    start: () => ({ rides: [], ran: 0, moving: false }),
    step(now) {
      const { speed, hold } = now.it.set, m = now.m, run = ride(now, m.rides, line(now.it), speed * now.dt, { port: 'out', hold });
      m.moving = run > 0;
      m.ran = (m.ran + run) % 1000;
    },
    room: (now, _port, good) => room(now, now.m.rides, line(now.it), { port: 'out', hold: now.it.set.hold }, good),
    enter: (now, good, _port, over) => join(now.m.rides, line(now.it), good, over),
    lay: (now, good, at) => layOn(now, now.m.rides, line(now.it), now.it.set.width, good, at),
    laid: (now, good) => settle(now.m.rides, line(now.it), good),
    says: ({ rides, moving }) => (!rides.length ? { state: 'waits', text: 'Empty' } : moving ? { state: 'works', text: 'Runs' } : { state: 'blocked', text: 'Goods wait at the end' }),
    adapt: (now) => keep(now, now.m.rides, line(now.it), { port: 'out', hold: now.it.set.hold }),
  },
};
