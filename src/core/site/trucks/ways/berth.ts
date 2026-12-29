/** Where a truck goes in, and how: under a pallet from one of its ends, into a lorry, or back to where it is parked. */
import { INSIDE } from '../../building/parts/lorry';
import { flat, out } from '../../frames';
import type { Placed } from '../../layout';
import { BOARDS } from '../../storage/pallet';
import { PALLET } from '../../storage/parts/stack';
import type { Spot } from '../../types';
import { HOLDS, TRUCK } from '../body';

/** Where it stands once it is in, on the stage; the item it is `of`, for how many metres it has come straight in, its forks first, and how fast (m/s). */
export interface Berth extends Spot {
  of: string;
  straight: number;
  pace: number;
  /** It never has a pallet on its forks there. */
  bare?: boolean;
}

export const isSame = (a: Berth, b: Berth): boolean => a.of === b.of && Math.hypot(a.x - b.x, a.y - b.y) < 1e-6 && Math.abs(a.yaw - b.yaw) < 1e-6;

/** Before it goes in, its forks are so far off what they go into (m); and so far it comes straight to where it is parked. */
const BEFORE = 0.15, PARKS = 0.6;
/** The door of a dock swings nowhere, but nobody should stand right at it (m). */
const DOOR = 0.4;

export function berthsAt({ kind: { id }, item: { id: of, at } }: Placed): Berth[] {
  const berth = (x: number, y: number, yaw: number, straight: number, pace: number): Berth => ({ ...out(at, flat(x, y, yaw)), of, straight, pace });
  if (id === 'pallet') return [BOARDS, -BOARDS].map((yaw) => berth(0, -Math.sign(yaw) * HOLDS, yaw, PALLET.long + BEFORE, 0.45));
  if (id === 'dock') return [berth(INSIDE, 0, 0, INSIDE + TRUCK.long / 2 + DOOR, 0.8)];
  return [{ ...berth(0, 0, 0, PARKS, 0.6), bare: true }];
}
