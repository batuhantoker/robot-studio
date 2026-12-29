/** The closed boxes on the line, with a quick door at either end: where cars come from and go to, and the tunnels. */
import { beyond } from '../../belts/parts/joint';
import { upon } from '../../frames';
import type { Solid } from '../../kind';
import type { Now } from '../../run/behaviour';
import type { Cars } from './cars';
import { HALF, LINE } from './size';

/** The box: longer than a car, so that both its doors shut with one inside (m). */
export const BOX = { long: 5.2, wide: 3.2, high: 3.3 };
/** The way through its doors (m). */
export const WAY = { wide: 2.3, high: 2.45 };
/** Up and down (m/s), as quick doors move; and how near to a car one doesn't come down (m). */
const UP = 2, DOWN = 1.2, NEAR = 0.15;

export const housing = (): Solid => ({ part: 'housing', shape: 'box', at: upon(0), size: [BOX.long, BOX.wide, BOX.high] });

/** Whether a car whose middle is `x` from that of the box is in the way of the door at its front end, 1, or its rear one, -1. */
export const isUnder = (x: number, end: 1 | -1): boolean => Math.abs(x - (end * BOX.long) / 2) < HALF + NEAR;

/** Whether one is on its way out, or not all the way out of the door yet. */
export const leaves = (now: Now<any, Cars>): boolean => now.m.rides.some((r) => r.stop > 0) || beyond(now, 'out', 'next').some((o) => isUnder(o.at.x, 1));

/** How far up a door is after `dt` seconds (m). */
export const lifted = (up: number, isOpen: boolean, dt: number): number => (isOpen ? Math.min(WAY.high, up + UP * dt) : Math.max(0, up - DOWN * dt));

/** What it takes out of a wall that it stands in, or before which its door is. */
export function openings(): Solid[] {
  const side = (LINE.pitch - BOX.long) / 2, gap = (x: number, long: number, wide: number, high: number): Solid => ({ part: 'gap', shape: 'box', at: upon(0, x), size: [long, wide, high] });
  return [gap(0, BOX.long, BOX.wide + 0.1, BOX.high + 0.05), ...[1, -1].map((s) => gap((s * (BOX.long + side)) / 2, side + 0.02, WAY.wide + 0.3, WAY.high + 0.45))];
}
