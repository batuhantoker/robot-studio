/** A driverless pallet truck as those who send it about and those who draw it both know it. */
import { flat, out } from '../frames';
import type { Round, Solid } from '../kind';
import { PALLET } from '../storage/parts/stack';
import type { Pose, Spot } from '../types';

/**
 * Its frame is the middle of all of it, with what is on its forks; x goes the way the forks point (m). `head` is how long
 * the part before them is, which has the drive in it, and `forks` how wide they are.
 */
export const TRUCK = { long: 1.7, wide: 0.8, high: 1.3, head: 0.42, forks: 0.56 };
/** How far before its middle that of the pallet on its forks is, and how high it lifts it (m). */
export const HOLDS = TRUCK.long / 2 - PALLET.long / 2, LIFTS = 0.1;
/** What it is where nobody gets nearer to it: two circles, one behind the other, that cover all of it. */
const ROUND = { x: 0.42, r: 0.59 };

/** The pallet on its forks: its look, which way it is turned, and the goods on it by their ids, each in the truck's frame as if it stood on the floor. */
export interface Load {
  look: number;
  yaw: number;
  goods: Record<string, Pose>;
}

export interface TruckBody {
  /** Where it is, in the item's own frame: it starts where the item stands. */
  at: Spot;
  /** m/s now, whichever way it goes. */
  speed: number;
  /** How high its forks are over where they go into a pallet (m). */
  lift: number;
  load: Load | null;
}

/** All of it as one box over the floor, with some air round it. */
export const boxAt = ({ x, y, yaw }: Spot, air = 0): Solid => ({ part: 'truck', shape: 'box', at: { x, y, z: 0, yaw }, size: [TRUCK.long + 2 * air, TRUCK.wide + 2 * air, TRUCK.high] });

/** The part with the drive, and the one with the forks and what is on them. */
export function halvesAt(at: Spot): readonly [head: Solid, rest: Solid] {
  const { long, wide, high, head } = TRUCK, part = (x: number, l: number): Solid => ({ part: 'truck', shape: 'box', at: { ...out(at, flat(x)), z: 0 }, size: [l, wide, high] });
  return [part((head - long) / 2, head), part(head / 2, long - head)];
}

export const solidsOf = ({ at }: Pick<TruckBody, 'at'>): Solid[] => [
  { part: 'forks', shape: 'box', at: { ...at, z: 0 }, size: [TRUCK.long, TRUCK.forks, 0.12], moves: true },
  { ...halvesAt(at)[0], moves: true },
];

export const roundsOf = ({ at }: Pick<TruckBody, 'at'>): Round[] => [ROUND.x, -ROUND.x].map((x) => ({ ...xy(out(at, { x, y: 0, yaw: 0 })), r: ROUND.r }));

const xy = ({ x, y }: Spot) => ({ x, y });
