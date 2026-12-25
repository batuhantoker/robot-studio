/** Sites with little room and with a lot in them, for those who walk there. */
import type { Item, Site } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

const Q = Math.PI / 2;

/** Two benches beside a lane along x, and more behind them, so that nobody is quicker round them; `shut` puts one across its far end. */
export function lane(gap: number, x: number, long: number, shut = false): Item[] {
  const beside = [1, -1].flatMap((side) => [0.375, 1.125].map((off) => side * (gap / 2 + off)));
  return [...beside.map((y, i) => item(`bench-${i + 1}`, x, y, Q, { length: long })), ...(shut ? [item('bench-5', x + long / 2 + 0.375, 0, 0, { length: gap })] : [])];
}

/** Two rooms with a lane between them as their only door, straight or round a corner, and two carriers who go to and fro with it. */
export function twoRooms(corner: boolean, what: string): Site {
  const D = 0.5, h = 0.45;
  let n = 0;
  /** Benches as a wall, from one corner to the other. */
  const wall = (x0: number, y0: number, x1: number, y1: number): Item[] => {
    const along = x1 - x0 > y1 - y0, long = Math.max(x1 - x0, y1 - y0), parts = Math.ceil(long / 3), each = long / parts, at = (from: number, i: number) => from + (i + 0.5) * each;
    return Array.from({ length: parts }, (_, i) => item(`bench-${++n}`, along ? at(x0, i) : (x0 + x1) / 2, along ? (y0 + y1) / 2 : at(y0, i), along ? Q : 0, { length: each, depth: Math.min(x1 - x0, y1 - y0) }));
  };
  const comes = (i: number, x: number, y: number, yaw: number) => [item(`infeed-${i}`, x - 1.45 * Math.cos(yaw), y - 1.45 * Math.sin(yaw), yaw, { every: 7, what }), item(`belt-${2 * i - 1}`, x, y, yaw, { length: 2 })];
  const goes = (i: number, x: number, y: number, yaw: number) => [item(`belt-${2 * i}`, x, y, yaw, { length: 2 }), item(`outfeed-${i}`, x + 1.45 * Math.cos(yaw), y + 1.45 * Math.sin(yaw), yaw)];
  if (corner) return site(
    ...wall(-8, h, 1 + D, h + D), ...wall(-2.5, -h - D, 0.1, -h), ...wall(1, -3 - D, 1 + D, h), ...wall(0.1 - D, -3 - D, 0.1, -h - D),
    ...wall(-8, -5.5, -8 + D, h), ...wall(-8 + D, -5.5, -2.5 + D, -5), ...wall(-2.5, -5, -2.5 + D, -h - D),
    ...wall(1 + D, -3 - D, 6, -3), ...wall(-1.9, -3 - D, 0.1 - D, -3), ...wall(-1.9, -9, -1.4, -3 - D), ...wall(-1.4, -9, 6, -8.5), ...wall(5.5, -8.5, 6, -3 - D),
    ...comes(1, -6.5, -2.4, Q), ...goes(2, -4, -2, -Q), ...comes(2, 4.6, -6.15, Q), ...goes(1, 0.5, -6.6, Math.PI),
    item('carrier-1', -3.4, -0.6, 0, { from: 'belt-1', to: 'belt-2' }), item('carrier-2', 3.4, -5, 0, { from: 'belt-3', to: 'belt-4' }));
  return site(
    ...wall(-1.5, h, 1.5, h + D), ...wall(-1.5, -h - D, 1.5, -h), ...wall(-1.5, h + D, -1, 5), ...wall(-1.5, -5, -1, -h - D), ...wall(-6.5, 5, -1, 5.5), ...wall(-6.5, -5.5, -1, -5), ...wall(-7, -5.5, -6.5, 5.5),
    ...wall(1, h + D, 1.5, 5), ...wall(1, -5, 1.5, -h - D), ...wall(1, 5, 6.5, 5.5), ...wall(1, -5.5, 6.5, -5), ...wall(6.5, -5.5, 7, 5.5),
    ...comes(1, -5.4, -0.75, Q), ...goes(1, 5.4, 0.75, Q), ...comes(2, 3.85, -3.6, 0), ...goes(2, -3.4, 3.4, Math.PI),
    item('carrier-1', -3.4, -0.6, 0, { from: 'belt-1', to: 'belt-2' }), item('carrier-2', 3.4, -2, 0, { from: 'belt-3', to: 'belt-4' }));
}

/** A hall of 60 by 30 m with 150 things in rows, and people of all three kinds in it. */
export function hall(people: number): Site {
  const all: Item[] = [], of = (kind: string) => all.filter((i) => i.kind === kind).map((i) => i.id);
  for (let j = 0; j < 6; j++) {
    const y = 2 + j * 4.6;
    for (let i = 0; i < 9; i++) all.push(item(`belt-${all.length + 1}`, 5 + i * 3, y, 0, { length: 3 }));
    all.push(item(`infeed-${j + 1}`, 3.05, y, 0, { every: 6 }), item(`outfeed-${j + 1}`, 30.95, y));
    for (let i = 0; i < 14; i++) all.push(item(`bench-${all.length + 1}`, 34 + (i % 7) * 3.4, y + (i > 6 ? 2 : 0), i % 2 ? Q : 0));
  }
  const belts = of('belt'), benches = of('bench');
  let r = 7;
  const next = (n: number) => Math.floor(((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648) * n), one = (ids: readonly string[]) => ids[next(ids.length)];
  for (let n = 1; n <= people; n++) {
    const kind = ['passer', 'carrier', 'operator', 'passer', 'carrier'][n % 5], x = 2 + next(56), y = 4.3 + 4.6 * next(5), yaw = next(6);
    if (kind === 'passer') all.push(item(`passer-${n}`, x, y, yaw, { pace: 1 + 0.1 * next(5), stops: 3 * next(3) }, [[0, 0], [next(30) - 15, (next(3) - 1) * 4.6], [next(20) - 10, 4.6 * (next(3) - 1)]]));
    if (kind === 'carrier') all.push(item(`carrier-${n}`, x, y, yaw, { from: one(belts), to: one(benches) }));
    if (kind === 'operator') all.push(item(`operator-${n}`, x, y, yaw, { at: one(benches), from: one(belts), to: one(benches) }));
  }
  return site(...all);
}
