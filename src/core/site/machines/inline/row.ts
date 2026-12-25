/** Short conveyors one behind the other: each moves all it carries, or stands with the first good on it that can't go on. */
import { lieOn } from '../../belts/parts/rails';
import { GAP, type Ride, type Way } from '../../belts/parts/ride';
import { type Good, lengthAlong } from '../../goods';
import type { Now } from '../../run/behaviour';

export interface Row {
  way: Way;
  /** How far along the way each conveyor ends (m), the last one at its end. */
  ends: readonly number[];
}

export const toward = (v: number, to: number, by: number): number => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

/** How far a good reaches along the way from its middle, and across it from one side to the other. */
export const halfOf = (good: Good, { turn }: Pick<Ride, 'turn'>): number => lengthAlong(good, turn) / 2;
export const across = (good: Good, { turn }: Pick<Ride, 'turn'>): number => lengthAlong(good, turn + Math.PI / 2);

/** The goods that ride, by their id; rides of goods that are gone are forgotten. */
export function riding(now: Now, rides: Ride[]): Map<string, Good> {
  const goods = new Map(now.goods().map((g) => [g.id, g]));
  rides.splice(0, Infinity, ...rides.filter((r) => goods.has(r.good)));
  return goods;
}

/** Move everything on by up to `step` metres, the front of each good no further than `until`, and hand on what has passed the end; returns how far each conveyor ran. */
export function carry(now: Now, rides: Ride[], { way, ends }: Row, step: number, until: (r: Ride, good: Good) => number): number[] {
  const goods = riding(now, rides), of = (r: Ride) => goods.get(r.good)!, ran = ends.map(() => step);
  let before: Ride | undefined;
  for (let k = ends.length; k--;) {
    const on = rides.filter((r) => r.s > (ends[k - 1] ?? -Infinity) && r.s <= ends[k]);
    on.forEach((r, i) => {
      const free = i ? Infinity : before ? before.s - halfOf(of(before), before) - GAP : way.length + now.ahead('out', of(r));
      ran[k] = Math.min(ran[k], Math.max(0, Math.min(free, until(r, of(r))) - halfOf(of(r), r) - r.s));
    });
    for (const r of on) {
      r.s += ran[k];
      of(r).at = lieOn(way, r);
      before = r;
    }
  }
  while (rides.length && rides[0].s > way.length) {
    const r = rides.shift()!;
    now.pass(of(r), 'out', r.s - way.length);
  }
  return ran;
}
