/** A sectional door, in a wall or on a frame of its own: it opens when someone comes near, and shuts behind them. */
import { into, upon } from '../frames';
import type { Kind, Made, Solid } from '../kind';
import type { Setting } from '../types';
import { BESIDE, THICK } from './parts/shell';

export interface GateSet extends Record<string, Setting> {
  /** Of the way through it. */
  width: number;
  height: number;
  opens: string;
  stands: string;
}

export interface GateMemory {
  /** How far its leaf is up (m). */
  up: number;
  /** Seconds it stays open yet, counted once it is all the way up. */
  wait: number;
  /** Whether someone comes or is in the way of the leaf, and where everyone before it was a moment ago, in its own frame; a truck is there in two parts. */
  near: boolean;
  seen: Record<string, [number, number]>;
}

/** Up and down (m/s): the quickest of real sectional doors. */
const UP = 1, DOWN = 0.3;
/** How far before it someone is seen who moves (m), how fast that is at least (m/s), and how long it stays open after them (s). */
const SEES = 3, MOVES = 0.05, STAY = 4;
/** So near to the leaf nobody is under it when it comes down (m). */
const IN_WAY = 0.3;

/**
 * Its frame is the inner face of the wall, x going out of the hall. The leaf hangs on the inside in two rails that turn
 * under the roof, `TURN` over the way, so that all of it lies there when it is open (m).
 */
export const LEAF = { x: -0.07, deep: 0.042, more: 0.03 }, TURN = 0.36, RAIL = 0.1;

/** How far the rails under the roof go into the hall, and how much of a wall it takes (m). */
export const under = (height: number): number => height + 0.35;
export const along = (width: number): number => width + 2 * BESIDE;

const start = ({ set: { height, opens } }: Made<GateSet>): GateMemory => ({ up: opens === 'open' ? height : 0, wait: 0, near: false, seen: {} });

export const gate: Kind<GateSet, GateMemory> = {
  id: 'gate',
  group: 'building',
  label: 'Gate',
  hint: 'A door that opens when someone comes near',
  fields: {
    width: { type: 'number', label: 'Width', min: 1.5, max: 8, step: 0.1, start: 3, unit: 'm' },
    height: { type: 'number', label: 'Height', min: 2.2, max: 6, step: 0.1, start: 3, unit: 'm' },
    opens: { type: 'choice', label: 'Opens', options: [['near', 'When someone comes'], ['open', 'Stays open'], ['shut', 'Stays shut']], start: 'near' },
    stands: { type: 'choice', label: 'Stands', options: [['free', 'On its own frame'], ['wall', 'In a wall']], start: 'free' },
  },
  // Deeper than any wall, so that it opens one it doesn't stand in quite exactly; its own frame takes more out of it than the way.
  opens({ set: { width, height, stands } }) {
    const free = stands === 'free';
    return [{ part: 'way', shape: 'box', at: upon(0, THICK / 2), size: [0.8, width + (free ? 0.24 : 0), height + (free ? TURN + 0.25 : 0)] }];
  },
  solids(it, m) {
    const { width, height, stands } = it.set, { up } = m ?? start(it), side = width / 2 + RAIL / 2 + 0.01, top = height + TURN, far = under(height), free = stands === 'free';
    // Just off the face of the wall: touching it would by rounding count as standing in it.
    const all: Solid[] = [
      ...[1, -1].map((s): Solid => ({ part: 'gate post', shape: 'box', at: upon(0, free ? 0 : -RAIL / 2, s * side), size: [free ? 2 * RAIL : RAIL - 0.01, RAIL, top] })),
      { part: 'gate drive', shape: 'box', at: upon(height + 0.08, -0.13), size: [0.25, width + 0.32, TURN + 0.2] },
      { part: 'gate rails', shape: 'box', at: upon(top - 0.06, -(far + 0.26) / 2), size: [far - 0.26, width + 0.24, 0.16] },
      { part: 'gate leaf', shape: 'box', at: upon(up, LEAF.x), size: [LEAF.deep, width + 2 * LEAF.more, height], moves: true },
      ...(free ? [1, -1].map((s): Solid => ({ part: 'gate post', shape: 'box', at: upon(0, 0.08 - far, s * side), size: [0.08, 0.08, top - 0.06] })) : []),
    ];
    // In a wall it is cut away with it.
    return free ? all : all.map((s) => ({ ...s, oneWay: true }));
  },
  grips: ({ set: { width } }) => [1, -1].map((s, i) => ({ field: 'width', per: 1, at: { x: 0, y: (s * width) / 2, yaw: (s * Math.PI) / 2 }, across: 1 - i })),
  runs: {
    start,
    step({ m, it: { set: { width, height, opens } }, at, dt, around }) {
      const was = m.seen;
      [m.seen, m.near] = [{}, false];
      for (const { id, part = '', x, y, r } of around.bodies()) {
        const p = into(at, { x, y, yaw: 0 }), who = id + part, before = was[who];
        if (Math.abs(p.x) > SEES + r || Math.abs(p.y) > width / 2 + r) continue;
        m.seen[who] = [p.x, p.y];
        // Those who only stand before it don't keep it open, as a robot at its place would.
        const moves = opens === 'near' && !!before && Math.hypot(p.x - before[0], p.y - before[1]) > MOVES * dt;
        m.near ||= moves || Math.abs(p.x) < r + IN_WAY;
      }
      if (opens !== 'near') m.wait = 0;
      else if (m.near) m.wait = STAY;
      else if (m.up >= height) m.wait = Math.max(0, m.wait - dt);
      if (opens === 'open' || m.wait > 0) m.up = Math.min(height, m.up + UP * dt);
      else if (!m.near) m.up = Math.max(0, m.up - DOWN * dt);
    },
    says({ up, wait, near }, { set: { height, opens } }) {
      if (opens === 'open' || wait > 0) {
        if (up < height) return { state: 'works', text: 'Opens' };
        return opens === 'open' ? { state: 'off', text: 'Stays open' } : { state: 'works', text: near ? 'Open, someone is near' : `Open, shuts in ${Math.ceil(wait)} s` };
      }
      if (up > 0) return near ? { state: 'blocked', text: 'Someone stands in the way' } : { state: 'works', text: 'Shuts' };
      return opens === 'shut' ? { state: 'off', text: 'Stays shut' } : { state: 'waits', text: 'Shut, opens when someone comes' };
    },
    orders: ({ wait }, { set: { opens } }) => (opens !== 'near' ? [] : [wait > 0 ? { id: 'shut', label: 'Shut' } : { id: 'open', label: 'Open' }]),
    told: ({ m }, order) => void (m.wait = order === 'open' ? STAY : 0),
    adapt: ({ m, it }) => void (m.up = Math.min(m.up, it.set.height)),
  },
};
