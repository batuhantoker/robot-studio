/** The closed boxes on the line, with a quick door at either end: where products come from and go to, and the tunnels. */
import { beyond } from '../../belts/parts/joint';
import { upon } from '../../frames';
import type { Solid } from '../../kind';
import type { Product } from '../../products/product';
import type { Now } from '../../run/behaviour';
import type { Rides } from './rides';
import { AIR, type LineSet, roomIn, roomOf } from './size';

/** Between a box and either end of its place, where its door hangs (m). */
const DOORS = 0.4;
/** How long a box is on a place of that length: so that both its doors shut with one inside (m). */
export const boxed = (long: number): number => +(long - 2 * DOORS).toFixed(3);
/** Up and down (m/s), as quick doors move; and how near to a unit one doesn't come down (m). */
const UP = 2, DOWN = 1.2, NEAR = 0.15;

/** How long a place has to be: so that two skids at places behind each other don't touch, and the doors of a closed box shut behind one (m). */
export const leastOf = (product: Product, isBox: boolean): number => 2 * roomOf(product).half + (isBox ? 2 * (DOORS + NEAR) : AIR);

export function housing(set: LineSet): Solid {
  const { box } = roomIn(set);
  return { part: 'housing', shape: 'box', at: upon(0), size: [boxed(set.length), box.wide, box.high] };
}

/** Whether a unit whose middle is `x` from that of the box is in the way of the door at its front end, 1, or its rear one, -1. */
export const isUnder = (set: LineSet, x: number, end: 1 | -1): boolean => Math.abs(x - (end * boxed(set.length)) / 2) < roomIn(set).half + NEAR;

/** Whether one is on its way out, or not all the way out of the door yet. */
export const leaves = (now: Now<any, Rides>): boolean => now.m.rides.some((r) => r.stop > 0) || beyond(now, 'out', 'next').some((o) => isUnder(now.it.set, o.at.x, 1));

/** How far up a door is after `dt` seconds, `high` at the most (m). */
export const lifted = (up: number, isOpen: boolean, dt: number, high: number): number => (isOpen ? Math.min(high, up + UP * dt) : Math.max(0, up - DOWN * dt));

/** What it takes out of a wall that it stands in, or before which its door is. */
export function openings({ set }: { set: LineSet }): Solid[] {
  const { box, way } = roomIn(set), long = set.length, inner = boxed(long), side = (long - inner) / 2, gap = (x: number, l: number, wide: number, high: number): Solid => ({ part: 'gap', shape: 'box', at: upon(0, x), size: [l, wide, high] });
  return [gap(0, inner, box.wide + 0.1, box.high + 0.05), ...[1, -1].map((s) => gap((s * (inner + side)) / 2, side + 0.02, way.wide + 0.3, way.high + 0.45))];
}
