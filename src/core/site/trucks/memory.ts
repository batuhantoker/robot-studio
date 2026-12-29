/** What a truck remembers, and what is left of that once it is put elsewhere. */
import { out } from '../frames';
import { say } from '../people/jobs/words';
import type { Say } from '../run/behaviour';
import { LIFTS } from './body';
import { HOME } from './moves/drive';
import type { Goer, Going } from './moves/mates';

export type Does = 'rests' | 'fetches' | 'lifts' | 'takes' | 'changes' | 'brings' | 'lowers';

export interface TruckMemory extends Goer {
  does: Does;
  /** Seconds it has been at what takes a while. */
  t: number;
  /** The place it changes the pallet of, those it didn't get to, until when it leaves them alone and why, and the dock it has to itself. */
  place: string;
  misses: Record<string, { until: number; say: Say }>;
  dock: string;
  say: Say;
}
export type Trucker = Going<TruckMemory> & { readonly it: { readonly set: { readonly pace: number } } };

export const PARKED = say('waits', 'Parked, no pallet to change');

export const atHome = (): TruckMemory => ({
  at: { x: 0, y: 0, yaw: 0 }, speed: 0, lift: 0, load: null, way: null, in: HOME, berth: null, spin: 0, met: '', stuck: 0, lost: 0, after: '', asks: '', wants: [], yields: '', until: 0, stays: '', does: 'rests', t: 0, place: '', misses: {}, dock: '', say: PARKED,
});

export function does({ m }: Trucker, what: Does, place = m.place): void {
  [m.does, m.t, m.place, m.lost, m.after] = [what, 0, place, 0, ''];
}

/** What it has on its forks goes where they go. */
export function carries(now: Trucker): void {
  const { at, lift, load } = now.m;
  for (const good of now.goods()) {
    const on = load?.goods[good.id];
    if (on) good.at = { ...out(at, on), z: on.z + lift };
  }
}

/** Put elsewhere, it goes on from there with what it has. */
export function moved(now: Trucker): void {
  const { m } = now;
  Object.assign(m, { at: { x: 0, y: 0, yaw: 0 }, speed: 0, spin: 0, way: null, berth: null, in: HOME, met: '', stuck: 0, lost: 0, after: '', asks: '', wants: [], yields: '', until: 0, stays: '', dock: '', lift: m.load ? LIFTS : 0 });
  if (m.does === 'lifts') does(now, 'takes');
  else if (m.does === 'lowers') does(now, 'brings');
  else if (m.does === 'changes') does(now, m.load ? 'takes' : 'rests', m.load ? m.place : '');
  carries(now);
}
