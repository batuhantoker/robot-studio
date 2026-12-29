/** The exits of a sorter: short lanes of rollers that parcels are thrown onto, where a few can wait to go on. */
import { out } from '../../frames';
import { type Good, lengthAlong, newGood } from '../../goods';
import type { Now } from '../../run/behaviour';
import type { Pose } from '../../types';
import { GAP, type Ride, type Way, ride } from '../parts/ride';
import { ROLLS, dropOf } from './drop';
import type { Exit, Plan } from './oval';

/** From the middle of the loop to the end of an exit, and how wide its rollers are there (m). */
export const REACH = 2, WIDE = 0.6;
const USUAL = newGood('parcel');

/** Let go so long ago (s), by a carrier that was so fast (m/s); `turn` is against the way out. */
export interface Thrown {
  good: string;
  t: number;
  pace: number;
  turn: number;
}

export interface ExitMemory {
  rides: Ride[];
  /** On their way from a carrier to the rollers. */
  thrown: Thrown[];
  ran: number;
  /** It has no room for another one. */
  full: boolean;
}

export const emptyExit = (): ExitMemory => ({ rides: [], thrown: [], ran: 0, full: false });

export const laneOf = ({ at }: Exit, height: number): Way => ({ length: REACH, at: (s) => ({ ...out(at, { x: s, y: 0, yaw: 0 }), z: height }) });

/** Move on what is there. */
export function moveExit(now: Now, m: ExitMemory, exit: Exit, plan: Plan, height: number, goods: ReadonlyMap<string, Good>): void {
  const lane = laneOf(exit, height);
  if (m.rides.length) ride(now, m.rides, lane, ROLLS * now.dt, { port: exit.id, apart: true });
  m.ran = (m.ran + ROLLS * now.dt) % 1000;
  m.thrown = m.thrown.filter((o) => goods.get(o.good)?.on === now.id);
  for (const o of m.thrown) o.t += now.dt;
  for (const o of [...m.thrown]) {
    const { takes, far } = dropOf(o.pace), on = o.t - takes, s = far + ROLLS * on;
    if (on < 0) break;
    m.thrown.shift();
    m.rides.push({ good: o.good, s, side: 0, turn: o.turn });
    goods.get(o.good)!.at = { ...out(lane.at(s), { x: 0, y: 0, yaw: o.turn }), z: height };
  }
  layThrown(m, exit, height, goods);
  // A parcel comes to lie across.
  m.full = m.rides.length > 1 && !hasRoom(now, m, exit, plan, USUAL, Math.PI / 2, goods);
}

const thrownAt = ({ at }: Exit, { t, pace, turn }: Thrown, height: number): Pose => ({ ...out(at, { ...dropOf(pace).at(t), yaw: turn }), z: height });

export function layThrown({ thrown }: ExitMemory, exit: Exit, height: number, goods: ReadonlyMap<string, Good>): void {
  for (const o of thrown) goods.get(o.good)!.at = thrownAt(exit, o, height);
}

/** Whether there is room for one more by the time it gets there, even if nothing goes on past the end until then but what can now. */
export function hasRoom(now: Now, m: ExitMemory, { id }: Exit, { drop }: Plan, good: Good, turn: number, goods: ReadonlyMap<string, Good>): boolean {
  const there = [...m.rides.map((r) => ({ ...r, on: r.s + ROLLS * drop.takes })), ...m.thrown.map((o) => ({ ...o, on: dropOf(o.pace).far + ROLLS * (o.t + drop.takes - dropOf(o.pace).takes) }))].filter((o) => goods.has(o.good));
  let end = REACH + now.ahead(id, goods.get(there[0]?.good) ?? good);
  for (const o of there) {
    const half = lengthAlong(goods.get(o.good)!, o.turn) / 2;
    end = Math.min(end - half, o.on) - half - GAP;
  }
  return drop.far + lengthAlong(good, turn) / 2 <= end + 1e-9;
}
