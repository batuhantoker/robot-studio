/** A loading dock: a quick door in the wall with a lorry behind it. What a truck takes in there leaves the stage, and what it brings out comes from there, both behind the shut door. */
import { flat, into, out, upon } from '../frames';
import type { Kind, Made, Solid } from '../kind';
import type { Say } from '../run/behaviour';
import { overlap } from '../solids';
import type { Setting } from '../types';
import { lorry } from './parts/lorry';
import { THICK } from './parts/shell';

export interface DockSet extends Record<string, Setting> {
  stands: string;
  look: number;
}

export interface DockMemory {
  /** How far its door is up (m), and for how many seconds yet it is to stay there. */
  up: number;
  wait: number;
  /** Whether somebody is in the way of it. */
  met: boolean;
}

/** Of the way through it, and of the door before it, which runs in two rails and rolls up over the way (m). */
export const DOOR = { wide: 2.4, high: 2.6, x: -0.08, thick: 0.05, rail: 0.12, roll: 0.42 };
/** What it is called for those who wait for it. */
export const LEAF = 'dock door';
/** Up and down (m/s), as quick doors do; how long it stays open for whoever has asked (s), and how near to it somebody is in its way, and how far off nobody is, with all of a truck (m). */
const UP = 1.5, DOWN = 0.9, STAY = 8, IN_WAY = 0.25, FAR = 4;
/** Goods go over a plate from the floor into the lorry, which nobody walks over: how far it reaches into the hall, and how high it is (m). */
export const PLATE = { deep: 0.45, high: 0.06 };

function says({ up, wait, met }: DockMemory): Say {
  if (wait > 0) return { state: 'works', text: up < DOOR.high ? 'Opens' : 'Open' };
  if (up > 0) return met ? { state: 'waits', text: 'Open, somebody is in the way' } : { state: 'works', text: 'Shuts' };
  return { state: 'waits', text: 'Shut, opens for a truck' };
}

function solids({ set: { stands } }: Made<DockSet>, m?: DockMemory): Solid[] {
  const { wide, high, x, thick, rail, roll } = DOOR, free = stands === 'free', side = wide / 2 + rail / 2 + 0.01;
  const frame: Solid[] = [
    { part: LEAF, shape: 'box', at: upon(m?.up ?? 0, x), size: [thick, wide + 0.06, high], moves: true },
    ...[1, -1].map((s): Solid => ({ part: 'dock post', shape: 'box', at: upon(0, x, s * side), size: [0.13, rail, high + 0.02] })),
    { part: 'dock drive', shape: 'box', at: upon(high + 0.02, x - 0.12), size: [0.4, wide + 2 * rail + 0.1, roll] },
  ];
  // In a wall it is cut away with it; without one a frame stands for the wall.
  const wall = [1, -1].map((s): Solid => ({ part: 'dock post', shape: 'box', at: upon(0, THICK / 2, s * (wide / 2 + 0.1)), size: [THICK - 0.02, 0.2, high + roll] }));
  return [
    ...(free ? [...frame, ...wall] : frame.map((s) => ({ ...s, oneWay: true as const }))),
    { part: 'dock plate', shape: 'box', at: upon(0, x + thick - PLATE.deep / 2), size: [PLATE.deep, wide - 0.3, PLATE.high] },
    ...lorry(),
  ];
}

export const dock: Kind<DockSet, DockMemory> = {
  id: 'dock',
  group: 'building',
  label: 'Loading dock',
  hint: 'A door to a lorry, where trucks bring and fetch pallets',
  fields: {
    stands: { type: 'choice', label: 'Stands', options: [['free', 'On its own frame'], ['wall', 'In a wall']], start: 'free' },
    look: { type: 'number', label: 'Looks', min: 1, max: 6, step: 1, start: 1, unit: '' },
  },
  opens({ set: { stands } }) {
    const free = stands === 'free';
    return [{ part: 'way', shape: 'box', at: upon(0, THICK / 2), size: [0.8, DOOR.wide + (free ? 0.44 : 0), DOOR.high + (free ? DOOR.roll + 0.04 : 0)] }];
  },
  solids,
  runs: {
    start: () => ({ up: 0, wait: 0, met: false }),
    step({ m, at, dt, around }) {
      const under: Solid = { part: 'way', shape: 'box', at: { ...out(at, flat(DOOR.x)), z: 0 }, size: [2 * IN_WAY, DOOR.wide, DOOR.high] };
      m.met = around.bodies().some(({ id, part, x, y, r }) => {
        if (Math.hypot(x - at.x, y - at.y) > r + FAR) return false;
        // A truck that is parked beside it isn't in its way.
        if (part !== undefined) return !part && around.solids(id).some((s) => overlap(s, under) > 0);
        const p = into(at, flat(x, y));
        return Math.abs(p.x - DOOR.x) < r + IN_WAY && Math.abs(p.y) < DOOR.wide / 2 + r;
      });
      if (m.up >= DOOR.high) m.wait = Math.max(0, m.wait - dt);
      if (m.wait > 0) m.up = Math.min(DOOR.high, m.up + UP * dt);
      else if (!m.met) m.up = Math.max(0, m.up - DOWN * dt);
    },
    says,
    orders: ({ wait }) => [wait > 0 ? { id: 'shut', label: 'Shut' } : { id: 'open', label: 'Open' }],
    told: ({ m }, order) => void (m.wait = order === 'open' ? STAY : 0),
    adapt: () => {},
  },
};
