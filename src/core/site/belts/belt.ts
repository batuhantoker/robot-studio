/** A straight belt conveyor, and what the other conveyors have in common with it. */
import { endsOf, upon } from '../frames';
import type { Kind, Made, Solid } from '../kind';
import { GOODS } from '../loose/ready';
import type { Say } from '../run/behaviour';
import type { Settings } from '../types';
import { type Ride, type Way, join, keep, layOn, ride, room, settle, straight } from './parts/ride';

export interface Size extends Settings {
  length: number;
  width: number;
  height: number;
}

interface Set extends Size {
  speed: number;
  hold: boolean;
}

export interface BeltMemory {
  rides: Ride[];
  /** How far the belt has run (m). */
  ran: number;
  moving: boolean;
}

/** The frame beside what carries (m), and how deep it hangs below the surface. */
export const SIDE = 0.04, DEEP = 0.12;
const LEGS = 1.5;
/** Room for goods over the surface, and beside the frame or what hangs out over it, where it goes through a wall (m). */
const OVER = 0.4, BESIDE = 0.05, WIDEST = Math.max(...Object.values(GOODS).map((g) => g.size[1]));
/** The drive that hangs under a belt, and how far its middle is from the end it pulls to (m). */
export const DRIVE = { long: 0.3, deep: 0.17, from: 0.45 };

/** By `width`, `height` and `speed` one conveyor is matched to the next. */
export const FIELDS = {
  length: { type: 'number', label: 'Length', min: 0.5, max: 12, step: 0.1, start: 2, unit: 'm' },
  width: { type: 'number', label: 'Width', min: 0.2, max: 1, step: 0.05, start: 0.6, unit: 'm' },
  height: { type: 'number', label: 'Height', min: 0.3, max: 1.2, step: 0.05, start: 0.85, unit: 'm' },
  speed: { type: 'number', label: 'Speed', min: 0.05, max: 1, step: 0.05, start: 0.3, unit: 'm/s' },
  hold: { type: 'switch', label: 'Hold at the end', hint: 'Parts wait there until someone takes them', start: false },
} as const;

/** Legs under a conveyor `length` long: where along it they stand. */
export function legsOf(length: number): number[] {
  const n = Math.max(2, Math.ceil((length - 0.3) / LEGS) + 1);
  return Array.from({ length: n }, (_, i) => -length / 2 + 0.15 + ((length - 0.3) * i) / (n - 1));
}

export const leg = (x: number, wide: number, height: number): Solid => ({ part: 'leg', shape: 'box', at: upon(0, x), size: [0.05, wide, height] });

/** What a conveyor opens in a wall that crosses it anywhere along `length`. */
export const opening = (x: number, length: number, wide: number, height: number): Solid => ({ part: 'gap', shape: 'box', at: upon(0, x), size: [length, Math.max(wide, WIDEST) + 2 * BESIDE, height + OVER] });

/** What a conveyor says of itself, by how many goods ride on it and whether any of them moves. */
export const said = (goods: number, moving: boolean): Say =>
  !goods ? { state: 'waits', text: 'Empty' } : moving ? { state: 'works', text: 'Runs' } : { state: 'blocked', text: 'Parts wait at the end' };

/** The shape of a conveyor that lies straight and level, `part` being what carries, and where people work at it. */
export const level = <S extends Size>(part: string): Required<Pick<Kind<S>, 'solids' | 'ports' | 'opens' | 'grips' | 'stands' | 'nests'>> => ({
  solids: ({ set: { length, width, height } }) => [
    { part, shape: 'box', at: upon(height - DEEP), size: [length, width + 2 * SIDE, DEEP], top: true },
    ...legsOf(length).map((x) => leg(x, width + 2 * SIDE, height - DEEP)),
  ],
  ports: ({ set: { length, width, height } }) => [
    { id: 'in', way: 'in', at: upon(height, -length / 2), width },
    { id: 'out', way: 'out', at: upon(height, length / 2), width },
  ],
  opens: ({ set: { length, width, height } }) => [opening(0, length, width + 2 * SIDE, height)],
  grips: ({ set: { length } }) => endsOf(length).map((at, i) => ({ field: 'length', per: 1, at, across: 1 - i })),
  // From its end back to its start, on both sides, so that every good on it can be reached.
  stands({ set: { width, length } }) {
    const far = Math.max(0, length / 2 - 0.3), n = Math.ceil((2 * far) / 0.7);
    return Array.from({ length: n + 1 }, (_, i) => far - (2 * far * i) / Math.max(1, n)).flatMap((x) => [1, -1].map((side) => ({ x, y: side * (width / 2 + 0.4), yaw: (-side * Math.PI) / 2 })));
  },
  nests: ({ set: { length, height } }) => Array.from({ length: Math.floor(length / 0.1) }, (_, i) => upon(height, -length / 2 + 0.05 + i * 0.1)),
});

const line = ({ set: { length, height } }: Made<Set>): Way => straight(length, height);
const shape = level<Set>('belt');

export const belt: Kind<Set, BeltMemory> = {
  id: 'belt',
  group: 'belts',
  label: 'Belt',
  hint: 'Carries parts straight on',
  fields: FIELDS,
  ...shape,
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
    says: ({ rides, moving }) => said(rides.length, moving),
    adapt: (now) => keep(now, now.m.rides, line(now.it), { port: 'out', hold: now.it.set.hold }),
  },
};
